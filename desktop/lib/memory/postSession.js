import Database from "better-sqlite3";
import { DATABASE } from "../paths.js";
import path from "path";
import fs from "fs";

// Ensure the db directory exists.
const dbDir = path.dirname(DATABASE);
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize db connection
const db = new Database(DATABASE);
db.pragma("journal_mode = WAL");

export async function postSession(session) {
    const sessionId = session.id;
    const events = session.events;
    const dominantApp = "BrainOS";
    const dominantDir = session.dominantDir;
    const {title, sessionType, summary, importance} = getOverview(events);
    const embedding = getEmbedding(title + "\n" + summary);
    const prevSessionId = session.prevSessionId;
    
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
        embedding,
        importance,
        prev_session_id: prevSessionId,
    });
}