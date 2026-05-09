import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";
import { DATABASE, SUMMARY_BINARY, SUMMARY_SCRIPT, TRASH } from "../paths.js";
import path from "path";
import fs from "fs";
import { spawn } from "child_process";
import { getFile } from "../../services/file_system/file.js";

const dbDir = path.dirname(DATABASE);
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(DATABASE);
db.pragma("journal_mode = WAL");
sqliteVec.load(db);

function readSession(sessionOrPath) {
    if (typeof sessionOrPath !== "string") return { session: sessionOrPath, filePath: null };

    const raw = fs.readFileSync(sessionOrPath, "utf8");
    const payload = JSON.parse(raw);
    return { session: payload.session ?? payload, filePath: sessionOrPath };
}

function markSessionFile(filePath, patch) {
    if (!filePath || !fs.existsSync(filePath)) return;

    const raw = fs.readFileSync(filePath, "utf8");
    const payload = JSON.parse(raw);
    fs.writeFileSync(filePath, JSON.stringify({ ...payload, ...patch }, null, 2), "utf8");
}

function trashSessionFile(filePath, sessionId) {
    if (!filePath || !fs.existsSync(filePath)) return null;

    fs.mkdirSync(TRASH, { recursive: true });
    const trashPath = path.join(TRASH, `${sessionId || path.basename(filePath, ".json")}.json`);
    fs.renameSync(filePath, trashPath);
    return trashPath;
}

function processSession(events) {
    // Placeholder for any synchronous processing needed before summarization
    const processedEvents = [];
    for(const event of events) {
        if(event.entryType === "file") {
            if(event.type === "CREATED") {
                const metadata = getFile(event.id);
                if(!metadata || !metadata.summary) continue;

                event.fileSummary = metadata.summary;
            }else if(event.type === "MODIFIED") {
                const history = getLastHistory(event.id);
                if(!history || !history.summary) continue;

                const metadata = getFile(event.id);
                if(!metadata || !metadata.summary) continue;

                event.currentSummary = metadata.summary;
                event.previousSummary = history.summary;
            }
        }
        processedEvents.push(event);
    }
    return processedEvents;
}

export async function postSession(sessionOrPath) {
    const { session, filePath } = readSession(sessionOrPath);
    const sessionId = session.id;
    const events = processSession(session.events ?? []);
    const dominantApp = "BrainOS";
    const dominantDir = session.dominantDir;

    markSessionFile(filePath, { status: "processing", processingStartedAt: Date.now() });

    const command = fs.existsSync(SUMMARY_BINARY) ? SUMMARY_BINARY : "python";
    const args = fs.existsSync(SUMMARY_BINARY) ? [] : [SUMMARY_SCRIPT];

    return new Promise((resolve, reject) => {
        const summaryProcess = spawn(command, args, {
            stdio: "pipe",
            windowsHide: true,
        });
        let stdout = "";
        let stderr = "";

        summaryProcess.stdout.on("data", (chunk) => {
            stdout += chunk.toString();
        });

        summaryProcess.stderr.on("data", (chunk) => {
            stderr += chunk.toString();
        });

        summaryProcess.on("close", (code) => {
            if (stderr) {
                console.error("[Memory] Error in postSession:", stderr);
            }

            let message;
            try {
                message = JSON.parse(stdout);
            } catch {
                const err = new Error(`Summary process returned invalid JSON: ${stdout}`);
                markSessionFile(filePath, { status: "closed", processingError: err.message });
                console.error("[Memory]", err.message);
                reject(err);
                return;
            }

            if (code !== 0 || message.error) {
                const err = new Error(message.error || `exit code ${code}`);
                markSessionFile(filePath, { status: "closed", processingError: err.message });
                console.error("[Memory] Summary process failed:", err.message);
                reject(err);
                return;
            }

            const { title, sessionType, summary, importance, embedding } = message;
            const prevSessionId = session.prevSessionId;
            let embeddingVec = null;
            if (Array.isArray(embedding) && embedding.length > 0) {
                embeddingVec = new Float32Array(embedding);
            }

            const importanceValue = typeof importance === "number" ? importance : parseFloat(importance) || 0.5;

            const stmt = db.prepare(`
                UPDATE sessions
                SET title = @title,
                    session_type = @session_type,
                    dominant_app = @dominant_app,
                    dominant_dir = @dominant_dir,
                    summary = @summary,
                    embedding = @embedding,
                    importance = @importance,
                    prev_session_id = @prev_session_id,
                    status = 'processed'
                WHERE id = @id
            `);

            stmt.run({
                id: sessionId,
                title,
                session_type: sessionType,
                dominant_app: dominantApp,
                dominant_dir: dominantDir,
                summary,
                embedding: embeddingVec,
                importance: importanceValue,
                prev_session_id: prevSessionId ?? null,
            });

            const trashPath = trashSessionFile(filePath, sessionId);
            resolve({ sessionId, trashPath });
        });

        summaryProcess.on("error", (error) => {
            markSessionFile(filePath, { status: "closed", processingError: error.message });
            console.error("[Memory] Failed to start summary process:", error);
            reject(error);
        });

        summaryProcess.stdin.write(JSON.stringify(events));
        summaryProcess.stdin.end();
    });
}
