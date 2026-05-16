import Database from "better-sqlite3";
import { DATABASE } from "../paths.js";
import { loadSQLiteVec } from "../sqlite/loadSQLiteVec.js";
import path from "path";
import fs from "fs";
import crypto from "crypto";

// Ensure the db directory exists.
const dbDir = path.dirname(DATABASE);
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize db connection
const db = new Database(DATABASE);
db.pragma("journal_mode = WAL");
loadSQLiteVec(db);

db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
        id          TEXT PRIMARY KEY,          -- uuid
        started_at  INTEGER NOT NULL,          -- epoch ms
        ended_at    INTEGER,                   -- null = still open
        duration_ms INTEGER,                   -- computed on close
        
        session_type    TEXT,                  -- 'coding' | 'browsing' | 'writing' | 'mixed'
        dominant_app    TEXT,                  -- most-used app name
        dominant_dir    TEXT,                  -- most-active directory / git root
        title           TEXT,                  -- LLM-generated: "Debugging sqlite-vec integration"
        summary         TEXT,                  -- LLM-generated: 2-3 sentence description
        embedding       F32_BLOB(384),         -- sqlite-vec 384-dim float32 vector
        importance      REAL DEFAULT 0.5,      -- 0-1, used for retention decisions
        
        status      TEXT DEFAULT 'open',       -- 'open' | 'closed' | 'processed' | 'failed'
        
        prev_session_id TEXT                   -- linked list backward in time
    )
`);

export const openSession = (session) => {
    const sessionId = crypto.randomUUID();
    const stmt = db.prepare(`
        INSERT INTO sessions (id, started_at, status)
        VALUES (@id, @started_at, 'open')
    `);
    stmt.run({ id: sessionId, started_at: session.startedAt });
    return sessionId;
}

export const closeSession = (session) => {
    const stmt = db.prepare(`
        UPDATE sessions
        SET ended_at = @ended_at,
            duration_ms = @duration_ms,
            dominant_dir = @dominant_dir,
            status = 'closed'
        WHERE id = @id
    `);
    stmt.run({
        id: session.id,
        ended_at: session.endedAt,
        duration_ms: session.endedAt - session.startedAt,
        dominant_dir: session.dominantDir ?? null,
    });
}

export const getAllSessions = () => {
    const stmt = db.prepare(`SELECT * FROM sessions ORDER BY started_at DESC`);
    return stmt.all();
}


// Ensure clean shutdown
process.on("exit", () => db.close());
process.on("SIGHUP", () => process.exit(128 + 1));
process.on("SIGINT", () => process.exit(128 + 2));
process.on("SIGTERM", () => process.exit(128 + 15));