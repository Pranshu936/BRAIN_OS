import Database from "better-sqlite3";
import { DATABASE } from "../paths.js";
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

// Initialize the table
db.exec(`
    CREATE TABLE IF NOT EXISTS file_events (
        id TEXT PRIMARY KEY,
        type TEXT,
        path TEXT,
        name TEXT,
        dir TEXT,
        timestamp_ms INTEGER NOT NULL,
        recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

/**
 * Insert a file event into the database.
 * @param {Object} event - The file event
 * @param {string} [event.id] - Optional UUID
 * @param {string} [event.type] - The type of event
 * @param {string} [event.path] - Full file path
 * @param {string} [event.name] - File name
 * @param {string} [event.dir] - File directory
 * @param {string} [event.time] - Timestamp
 * @returns {Object} The inserted event with its ID
 */
export function insertFileEvent(event) {
    const { type, path, name, dir } = event;
    const timestamp_ms = event.timestamp_ms;
    if (!Number.isFinite(Number(timestamp_ms)) || Number(timestamp_ms) <= 0) {
        throw new Error("file event requires a valid timestamp_ms");
    }

    const eventId = event.id || crypto.randomUUID();

    const stmt = db.prepare(`
        INSERT OR IGNORE INTO file_events (id, type, path, name, dir, timestamp_ms)
        VALUES (@id, @type, @path, @name, @dir, @timestamp_ms)
    `);

    // Convert undefined to null to avoid errors in better-sqlite3.
    const result = stmt.run({
        id: eventId,
        type: type ?? null,
        path: path ?? null,
        name: name ?? null,
        dir: dir ?? null,
        timestamp_ms: Number(timestamp_ms),
    });

    return {
        ...event,
        id: eventId,
        timestamp_ms: Number(timestamp_ms),
        lastInsertRowid: result.lastInsertRowid,
        changes: result.changes,
    };
}

/**
 * Read file events from the database.
 * @param {number} limit - Number of events to fetch (default: 100)
 * @param {number} offset - Offset for pagination (default: 0)
 * @returns {Array} Array of file events
 */
export function readFileEvents(limit = 100, offset = 0) {
    const stmt = db.prepare(`
        SELECT
            id,
            type,
            path,
            name,
            dir,
            timestamp_ms,
            datetime(timestamp_ms / 1000, 'unixepoch') AS time,
            recorded_at
        FROM file_events
        ORDER BY timestamp_ms DESC
        LIMIT ? OFFSET ?
    `);

    return stmt.all(limit, offset);
}

export function lastFileEvent() {
    const stmt = db.prepare(`
        SELECT
            id,
            type,
            path,
            name,
            dir,
            timestamp_ms,
            datetime(timestamp_ms / 1000, 'unixepoch') AS time,
            recorded_at
        FROM file_events
        ORDER BY timestamp_ms DESC
        LIMIT 1
    `);

    return stmt.get();
}

export function updateFileEvent(oldEvent, newEvent){
    const { type, path, name, dir } = newEvent;
    const timestamp_ms = newEvent.timestamp_ms;
    if (!Number.isFinite(Number(timestamp_ms)) || Number(timestamp_ms) <= 0) {
        throw new Error("file event requires a valid timestamp_ms");
    }

    const stmt = db.prepare(`
        UPDATE file_events
        SET type = @type, path = @path, name = @name, dir = @dir, timestamp_ms = @timestamp_ms
        WHERE id = @id
    `);

    // Convert undefined to null to avoid errors in better-sqlite3.
    const result = stmt.run({
        id: oldEvent.id,
        type: type ?? null,
        path: path ?? null,
        name: name ?? null,
        dir: dir ?? null,
        timestamp_ms: Number(timestamp_ms),
    });

    return {
        ...newEvent,
        id: oldEvent.id,
        timestamp_ms: Number(timestamp_ms),
        lastInsertRowid: result.lastInsertRowid,
        changes: result.changes,
    };
}

// Ensure clean shutdown
process.on("exit", () => db.close());
process.on("SIGHUP", () => process.exit(128 + 1));
process.on("SIGINT", () => process.exit(128 + 2));
process.on("SIGTERM", () => process.exit(128 + 15));
