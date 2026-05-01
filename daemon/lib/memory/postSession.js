import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";
import { DATABASE, SUMMARY_BINARY, SUMMARY_SCRIPT } from "../paths.js";
import path from "path";
import fs from "fs";
import { spawn } from "child_process";

// Ensure the db directory exists.
const dbDir = path.dirname(DATABASE);
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize db connection
const db = new Database(DATABASE);
db.pragma("journal_mode = WAL");
sqliteVec.load(db);

export async function postSession(session) {
    const sessionId = session.id;
    const events = session.events;
    const dominantApp = "BrainOS";
    const dominantDir = session.dominantDir;

    const command = fs.existsSync(SUMMARY_BINARY) ? SUMMARY_BINARY : "python";
    const args = fs.existsSync(SUMMARY_BINARY) ? [] : [SUMMARY_SCRIPT];
    const summaryProcess = spawn(command, args, {
        stdio: "pipe",
        windowsHide: true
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
            console.error("[Memory] Summary process returned invalid JSON:", stdout);
            return;
        }

        if (code !== 0 || message.error) {
            console.error("[Memory] Summary process failed:", message.error || `exit code ${code}`);
            return;
        }

        const {title, sessionType, summary, importance, embedding} = message;
        const prevSessionId = session.prevSessionId;

        // sqlite-vec accepts a Float32Array directly — no manual Buffer conversion needed.
        let embeddingVec = null;
        if (Array.isArray(embedding) && embedding.length > 0) {
            embeddingVec = new Float32Array(embedding);
        }

        // Ensure importance is a plain number (SQLite REAL), defaulting to 0.5.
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
                prev_session_id = @prev_session_id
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
    });

    summaryProcess.on("error", (error) => {
        console.error("[Memory] Failed to start summary process:", error);
    });

    summaryProcess.stdin.write(JSON.stringify(events));
    summaryProcess.stdin.end();
}
