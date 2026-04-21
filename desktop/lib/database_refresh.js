import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";
import { DATABASE } from "./paths.js";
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
sqliteVec.load(db);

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

export const closeOpenSession = async () => {
    // Pass 1: sessions that have a chronologically later session.
    // ended_at = that next session's started_at.
    const stmtWithSuccessor = db.prepare(`
        UPDATE sessions
        SET status      = 'closed',
            ended_at    = (
                SELECT MIN(next.started_at)
                FROM   sessions AS next
                WHERE  next.started_at > sessions.started_at
            ),
            duration_ms = (
                SELECT MIN(next.started_at)
                FROM   sessions AS next
                WHERE  next.started_at > sessions.started_at
            ) - sessions.started_at
        WHERE  status = 'open'
          AND  (
                SELECT MIN(next.started_at)
                FROM   sessions AS next
                WHERE  next.started_at > sessions.started_at
               ) IS NOT NULL
    `);

    // Pass 2: remaining open sessions with no successor (agent was killed mid-session).
    // ended_at = highest event timestamp seen within their time window + 1ms.
    const stmtNoSuccessor = db.prepare(`
        UPDATE sessions
        SET status      = 'closed',
            ended_at    = (
                SELECT MAX(ts) + 1 FROM (
                    SELECT MAX(timestamp_ms) AS ts FROM terminal_events
                      WHERE timestamp_ms BETWEEN sessions.started_at AND (strftime('%s','now') * 1000)
                    UNION ALL
                    SELECT MAX(timestamp_ms)        FROM file_events
                      WHERE timestamp_ms BETWEEN sessions.started_at AND (strftime('%s','now') * 1000)
                    UNION ALL
                    SELECT MAX(timestamp_ms)        FROM browser_events
                      WHERE timestamp_ms BETWEEN sessions.started_at AND (strftime('%s','now') * 1000)
                )
            ),
            duration_ms = (
                SELECT MAX(ts) + 1 FROM (
                    SELECT MAX(timestamp_ms) AS ts FROM terminal_events
                      WHERE timestamp_ms BETWEEN sessions.started_at AND (strftime('%s','now') * 1000)
                    UNION ALL
                    SELECT MAX(timestamp_ms)        FROM file_events
                      WHERE timestamp_ms BETWEEN sessions.started_at AND (strftime('%s','now') * 1000)
                    UNION ALL
                    SELECT MAX(timestamp_ms)        FROM browser_events
                      WHERE timestamp_ms BETWEEN sessions.started_at AND (strftime('%s','now') * 1000)
                )
            ) - sessions.started_at
        WHERE status = 'open'
    `);

    const r1 = stmtWithSuccessor.run();
    const r2 = stmtNoSuccessor.run();
    return r1.changes + r2.changes;
}

const getEvents = (session) => {
    const stmt1 = db.prepare(`
        SELECT * FROM terminal_events
        WHERE timestamp_ms BETWEEN @started_at AND @ended_at
    `);
    const stmt2 = db.prepare(`
        SELECT * FROM file_events
        WHERE timestamp_ms BETWEEN @started_at AND @ended_at
    `);
    const stmt3 = db.prepare(`
        SELECT * FROM browser_events
        WHERE timestamp_ms BETWEEN @started_at AND @ended_at
    `);
    const result1 = stmt1.all({ started_at: session.started_at, ended_at: session.ended_at });
    const result2 = stmt2.all({ started_at: session.started_at, ended_at: session.ended_at });
    const result3 = stmt3.all({ started_at: session.started_at, ended_at: session.ended_at });
    return [...result1, ...result2, ...result3];
}

export const fixUnSummarized = async (postSession) => {
    const stmt = db.prepare(`
        SELECT * FROM sessions
        WHERE status = 'closed'
          AND (title IS NULL OR summary IS NULL OR embedding IS NULL)
    `);
    const rows = stmt.all();
    for (const row of rows) {
        const events = getEvents(row);

        // Map DB snake_case columns → camelCase shape that postSession expects,
        // mirroring the object built by SessionDetector._closeSession().
        const session = {
            id:            row.id,
            startedAt:     row.started_at,
            endedAt:       row.ended_at,
            dominantDir:   row.dominant_dir ?? null,
            prevSessionId: row.prev_session_id ?? null,
            events,
        };

        postSession(session);
    }
    return rows.length;
}