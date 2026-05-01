import fs from "fs";
import path from "path";
import { rotateLog } from "./commandWatcher.js";
import { EVENTS_LOG } from "../paths.js";

// Rotate when log exceeds 5 MB
const MAX_LOG_SIZE_BYTES = 5 * 1024 * 1024;

// Keep archived logs for 30 days
const MAX_ARCHIVE_AGE_MS = 30 * 24 * 60 * 60 * 1000;

// Check every 6 hours
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

let _intervalId = null;

function deleteOldArchives() {
    const logDir = path.dirname(EVENTS_LOG);
    let entries;
    try {
        entries = fs.readdirSync(logDir);
    } catch {
        return;
    }

    const now = Date.now();
    for (const entry of entries) {
        if (!entry.startsWith("events-") || !entry.endsWith(".log")) continue;
        const fullPath = path.join(logDir, entry);
        try {
            const stat = fs.statSync(fullPath);
            if (now - stat.mtimeMs > MAX_ARCHIVE_AGE_MS) {
                fs.unlinkSync(fullPath);
                console.log(`[BrainOS] Deleted old archive: ${entry}`);
            }
        } catch {
            // ignore if already gone
        }
    }
}

function checkAndRotate() {
    const logFile = EVENTS_LOG;
    try {
        const stat = fs.statSync(logFile);
        if (stat.size >= MAX_LOG_SIZE_BYTES) {
            rotateLog();
        }
    } catch {
        // file doesn't exist yet — no-op
    }
    deleteOldArchives();
}

export function startLogRotationService() {
    // Run once immediately on startup
    checkAndRotate();

    _intervalId = setInterval(checkAndRotate, CHECK_INTERVAL_MS);

    // Don't let this timer keep the process alive on its own
    if (_intervalId.unref) _intervalId.unref();

    console.log("[BrainOS] Log rotation service started.");
}

export function stopLogRotationService() {
    if (_intervalId) {
        clearInterval(_intervalId);
        _intervalId = null;
    }
}
