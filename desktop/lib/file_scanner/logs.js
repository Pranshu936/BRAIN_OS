import fs from "fs";
import path from "path";

import { SCAN_QUEUE_FILE } from "../paths.js";
import { scanFile, scanImage } from "./scanner.js";

const TEXT_EXTENSIONS = new Set([
    ".txt", ".md", ".py", ".js", ".ts", ".tsx", ".jsx",
    ".java", ".c", ".cpp", ".h", ".hpp", ".html", ".css",
    ".json", ".xml", ".yml", ".yaml", ".sh", ".bat",
]);

const IMAGE_EXTENSIONS = new Set([
    ".png", ".jpg", ".jpeg", ".gif", ".tif", ".tiff", ".bmp", ".pdf",
]);

// ── Module state ──────────────────────────────────────────────────────────────
// We keep a Set of already-processed paths so a queue entry is never scanned
// twice within the same session (mirrors _lastProcessedTimestamp in commandWatcher).
let _scannedPaths = new Set();
let _watcher = null;

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Ensure the queue file exists and is a valid JSON array. */
function ensureQueueFile() {
    try {
        const stat = fs.statSync(SCAN_QUEUE_FILE);
        if (stat.isDirectory()) {
            fs.rmSync(SCAN_QUEUE_FILE, { recursive: true, force: true });
        }
    } catch { /* file not created yet — that's fine */ }

    if (!fs.existsSync(SCAN_QUEUE_FILE)) {
        fs.mkdirSync(path.dirname(SCAN_QUEUE_FILE), { recursive: true });
        fs.writeFileSync(SCAN_QUEUE_FILE, "[]", "utf8");
    }
}

/**
 * Read, drain, and clear the queue file.
 * Returns the array of entries that were in the file.
 */
function drainQueue() {
    let entries = [];
    try {
        const raw = fs.readFileSync(SCAN_QUEUE_FILE, "utf8").trim();
        entries = raw ? JSON.parse(raw) : [];
    } catch (err) {
        console.error("[ScanQueue] Failed to read queue file:", err.message);
        return [];
    }

    if (entries.length > 0) {
        // Clear the file immediately so the watcher doesn't re-process
        try {
            fs.writeFileSync(SCAN_QUEUE_FILE, "[]", "utf8");
        } catch (err) {
            console.error("[ScanQueue] Failed to clear queue file:", err.message);
        }
    }

    return entries;
}

/**
 * Attempt to scan a single queue entry.
 * Skips entries that have already been scanned this session.
 *
 * @param {{ path: string, name: string }} entry
 * @param {(result: object) => void} [onScan]
 */
async function processEntry(entry, onScan) {
    if (!entry?.path) return;

    const filePath = entry.path;

    // Skip if already processed in this session
    if (_scannedPaths.has(filePath)) return;

    // Guard: file must still exist
    if (!fs.existsSync(filePath)) {
        console.log(`[ScanQueue] Skipping (no longer exists): ${filePath}`);
        return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const isTextFile = TEXT_EXTENSIONS.has(ext);
    const isImageFile = IMAGE_EXTENSIONS.has(ext);

    if (!isTextFile && !isImageFile) {
        console.log(`[ScanQueue] Skipping unsupported file type: ${filePath}`);
        return;
    }

    _scannedPaths.add(filePath);

    try {
        console.log(`[ScanQueue] Scanning: ${filePath}`);
        const result = isImageFile
            ? await scanImage(filePath)
            : await scanFile(filePath);
        if (result) {
            console.log(`[ScanQueue] Scanned OK — ${result.chunkCount} chunk(s): ${filePath}`);
            onScan?.(result);
        }
    } catch (err) {
        const scannerName = isImageFile ? "scanImage" : "scanFile";
        console.error(`[ScanQueue] ${scannerName} threw for ${filePath}:`, err.message);
    }
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Scan every entry that was written to the queue while the app was closed.
 * Call once at startup BEFORE starting the live watcher.
 *
 * @param {{ onScan?: (result: object) => void }} [options]
 * @returns {Promise<void>}
 */
export async function replayMissedScans({ onScan } = {}) {
    ensureQueueFile();

    const entries = drainQueue();
    if (entries.length === 0) {
        console.log("[ScanQueue] No missed files to scan.");
        return;
    }

    console.log(`[ScanQueue] Replaying ${entries.length} missed file(s)...`);
    for (const entry of entries) {
        await processEntry(entry, onScan);
    }
    console.log("[ScanQueue] Replay complete.");
}

/**
 * Watch the scan-queue file for new CREATED entries appended while the app
 * is running.  When the watcher detects a write, it drains and scans the
 * queue immediately.
 *
 * This mirrors startCommandWatcher() from commandWatcher.js.
 *
 * @param {{ onScan?: (result: object) => void }} [options]
 * @returns {{ stop: () => void }}
 */
export function startScanQueueWatcher({ onScan } = {}) {
    ensureQueueFile();

    const queueDir  = path.dirname(SCAN_QUEUE_FILE);
    const queueFile = path.basename(SCAN_QUEUE_FILE);

    // Watch the parent directory so file recreation (e.g. after a clear) doesn't
    // detach us — identical strategy to commandWatcher.js.
    _watcher = fs.watch(queueDir, { persistent: false }, (eventType, filename) => {
        if (filename && filename.toString() !== queueFile) return;
        if (eventType === "change" || eventType === "rename") {
            ensureQueueFile();
            // Read & process new entries asynchronously without blocking the watcher
            void (async () => {
                const entries = drainQueue();
                for (const entry of entries) {
                    await processEntry(entry, onScan);
                }
            })();
        }
    });

    _watcher.on("error", (err) => {
        console.error("[ScanQueue] fs.watch error:", err.message);
        // Re-attach after a short back-off
        setTimeout(() => {
            stop();
            startScanQueueWatcher({ onScan });
        }, 2000);
    });

    console.log("[ScanQueue] Watcher started →", SCAN_QUEUE_FILE);

    return { stop };
}

function stop() {
    if (_watcher) {
        _watcher.close();
        _watcher = null;
        console.log("[ScanQueue] Watcher stopped.");
    }
}
