import { extractChunks } from "../../lib/file_event/chunking.js";
import {
    findNodeByPath,
    insertNode,
    replaceChunks,
    saveFile,
    softDeleteNode,
    snapshotIfSignificant,
    updateNode,
    updateNodeStatus,
} from "./file.js";
import { backendFormRequest, backendRequest } from "../../lib/BackendRequest.js";
import { FILE_WATCHER_LOG } from "../../lib/paths.js";
import path from "path";
import fs from "fs";

const TEXT_EXTENSIONS = new Set([
    ".txt", ".md", ".py", ".js", ".ts", ".tsx", ".jsx",
    ".java", ".c", ".cpp", ".h", ".hpp", ".html", ".css",
    ".json", ".xml", ".yml", ".yaml", ".sh", ".bat",
    ".go", ".rs", ".kt", ".swift", ".rb", ".php",
    ".sql", ".toml", ".ini", ".cfg", ".env",
]);
 
const IMAGE_EXTENSIONS = new Set([
    ".png", ".jpg", ".jpeg", ".gif", ".tif", ".tiff", ".bmp", ".pdf",
    ".webp", ".svg",
]);
 
const EXT_TO_LANGUAGE = {
    ".py": "python",   ".js": "javascript", ".ts": "typescript",
    ".tsx": "typescript", ".jsx": "javascript", ".java": "java",
    ".cpp": "cpp",     ".c": "c",           ".h": "c",
    ".hpp": "cpp",     ".html": "html",     ".css": "css",
    ".json": "json",   ".xml": "xml",       ".yml": "yaml",
    ".yaml": "yaml",   ".sh": "shell",      ".bat": "shell",
    ".md": "markdown", ".txt": "text",      ".go": "go",
    ".rs": "rust",     ".kt": "kotlin",     ".sql": "sql",
    ".toml": "toml",   ".rb": "ruby",       ".php": "php",
};

const SETTLE_DELAY_MS     = 45_000;   // 45 seconds quiet = file has settled
const AUTOSAVE_SETTLE_MS  = 60_000;   // 60 seconds for rapid autosave patterns
const MANUAL_SAVE_SETTLE_MS = 15_000; // 15 seconds for deliberate slow saves
 
// nodeId → { timer, filePath, eventTimes: number[] }
let _watcher = null;
let _processingLog = false;
let _processLogAgain = false;
const _debounceMap = new Map();

function normalizePath(inputPath) {
    const resolved = path.resolve(inputPath);
    return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function ensureFileWatcherLog() {
    try {
        const stat = fs.statSync(FILE_WATCHER_LOG);
        if (stat.isDirectory()) {
            fs.rmSync(FILE_WATCHER_LOG, { recursive: true, force: true });
        }
    } catch {}

    if (!fs.existsSync(FILE_WATCHER_LOG)) {
        fs.mkdirSync(path.dirname(FILE_WATCHER_LOG), { recursive: true });
        fs.writeFileSync(FILE_WATCHER_LOG, "[]", "utf8");
    }
}

function readFileWatcherLog() {
    ensureFileWatcherLog();
    try {
        const raw = fs.readFileSync(FILE_WATCHER_LOG, "utf8").trim();
        if (!raw) return [];
        const entries = JSON.parse(raw);
        return Array.isArray(entries)
            ? entries.filter((entry) => entry?.id && entry?.path && entry?.type)
            : [];
    } catch (err) {
        console.error("[FileScannerLog] Failed to read watcher log:", err.message);
        return [];
    }
}

function writeFileWatcherLog(entries) {
    fs.writeFileSync(FILE_WATCHER_LOG, JSON.stringify(entries, null, 2), "utf8");
}

function clearResolvedLogEntries(resolvedIds) {
    if (!resolvedIds?.length) return;

    const resolved = new Set(resolvedIds);
    const entries = readFileWatcherLog();
    const remaining = entries.filter((entry) => !resolved.has(entry.id));

    if (remaining.length !== entries.length) {
        writeFileWatcherLog(remaining);
    }
}

function clearResolvedPathEntries(filePath, processedThroughMs = Date.now()) {
    const normalized = normalizePath(filePath);
    const entries = readFileWatcherLog();
    const remaining = entries.filter((entry) => {
        if (normalizePath(entry.path) !== normalized) return true;
        return Number(entry.timestamp_ms || 0) > processedThroughMs;
    });

    if (remaining.length !== entries.length) {
        writeFileWatcherLog(remaining);
    }
}
 
/**
 * Compute settle delay based on recent event frequency for this node.
 * Rapid autosave (< 5s intervals) → longer wait.
 * Slow manual saves (> 15s intervals) → shorter wait.
 */
function computeSettleDelay(debounceKey) {
    const entry = _debounceMap.get(debounceKey);
    if (!entry || entry.eventTimes.length < 3) return SETTLE_DELAY_MS;
 
    const times     = entry.eventTimes.slice(-5); // last 5 events
    const intervals = [];
    for (let i = 1; i < times.length; i++) {
        intervals.push(times[i] - times[i - 1]);
    }
    const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
 
    if (avg < 5_000)  return AUTOSAVE_SETTLE_MS;    // rapid autosave
    if (avg < 15_000) return SETTLE_DELAY_MS;        // normal autosave
    return MANUAL_SAVE_SETTLE_MS;                    // slow/manual saves
}

function eventTimestamp(entry) {
    const timestamp = Number(entry?.timestamp_ms);
    return Number.isFinite(timestamp) ? timestamp : 0;
}

function latestEntry(entries) {
    return [...entries].sort((a, b) => eventTimestamp(a) - eventTimestamp(b)).at(-1);
}

function latestEntryOfType(entries, type) {
    return [...entries]
        .filter((entry) => entry.type === type)
        .sort((a, b) => eventTimestamp(a) - eventTimestamp(b))
        .at(-1);
}

async function scanSettledCreatedFile(filePath, nodeId, eventId) {
    const scanner = getScanner(filePath);
    if (!scanner) {
        updateNodeStatus(nodeId, "skipped");
        return { path: filePath, nodeId, skipped: true };
    }

    updateNode(filePath);
    return scanner(filePath, { eventId });
}

function scheduleReindex(nodeId, filePath, entries = []) {
    const debounceKey = normalizePath(filePath);
    const now    = Date.now();
    const entry  = _debounceMap.get(debounceKey);
 
    // Clear existing timer if any
    if (entry?.timer) clearTimeout(entry.timer);
 
    // Track event times for adaptive delay
    const eventTimes = entry?.eventTimes ?? [];
    eventTimes.push(now);
    if (eventTimes.length > 10) eventTimes.shift(); // keep last 10 only
 
    const mergedEntries = [...(entry?.entries ?? []), ...entries];
    const dedupedEntries = [...new Map(mergedEntries.map((item) => [item.id, item])).values()];
    const delay = computeSettleDelay(debounceKey);
 
    const timer = setTimeout(async () => {
        _debounceMap.delete(debounceKey);
        console.log(`[scanner] File settled, re-indexing: ${filePath}`);
        const createEvent = latestEntryOfType(dedupedEntries, "CREATED");
        const modifyEvent = latestEntryOfType(dedupedEntries, "MODIFIED");
        const result = createEvent
            ? await scanSettledCreatedFile(filePath, nodeId, createEvent.id)
            : await _reindexFile(filePath, nodeId, { eventId: modifyEvent?.id });

        if (result?.summary || result?.skipped || result?.deleted || result?.failed) {
            clearResolvedLogEntries(dedupedEntries.map((item) => item.id));
        }
    }, delay);
 
    // Keep the process from staying alive for the timer alone
    if (timer.unref) timer.unref();
 
    _debounceMap.set(debounceKey, { timer, filePath, eventTimes, entries: dedupedEntries });
}

async function _reindexFile(filePath, nodeId, options = {}) {
    const oldNode = findNodeByPath(filePath);

    // Update disk metadata on the node
    const updatedId = updateNode(filePath);
    if (!updatedId) {
        console.warn(`[scanner] File disappeared before re-index: ${filePath}`);
        softDeleteNode(filePath);
        return { path: filePath, nodeId, deleted: true };
    }
 
    const ext = path.extname(filePath).toLowerCase();
 
    if (IMAGE_EXTENSIONS.has(ext)) {
        return scanImage(filePath, { eventId: options.eventId });
    }
 
    if (!TEXT_EXTENSIONS.has(ext)) {
        updateNodeStatus(nodeId, "skipped");
        return { path: filePath, nodeId, skipped: true };
    }
 
    // ── Extract new chunks ────────────────────────────────────
    const chunks = extractChunks(filePath, { maxChunks: 10, charLimit: 500 });
    if (!chunks || chunks.length === 0) {
        const emptySummary = `${path.basename(filePath)}: empty or unreadable file.`;
        saveFile({ nodeId, summary: emptySummary, embedding: null });
        updateNodeStatus(nodeId, "indexed");
        return { path: filePath, nodeId, chunkCount: 0, summary: emptySummary };
    }
 
    // ── Embed all new chunks ──────────────────────────────────
    const chunkEmbeddings = await _embedChunks(filePath, chunks);
 
    // ── Generate new file-level summary + embedding ───────────
    const newFileSummary = await _generateSummary(filePath, chunks);
    if (!newFileSummary || newFileSummary.error) {
        updateNodeStatus(nodeId, "failed", newFileSummary?.error || "Unknown error");
        return { path: filePath, nodeId, chunkCount: chunks.length, summary: null, failed: true };
    }
 
    const newEmbedding = newFileSummary.embedding;
    const newSizeBytes = fs.statSync(filePath).size;
 
    // ── Snapshot BEFORE overwriting if change is significant ──
    snapshotIfSignificant(nodeId, newEmbedding, chunks, {
        oldNode,
        newSizeBytes,
        historyId: options.eventId,
    });
 
    // ── Overwrite chunks and metadata with new versions ───────
    replaceChunks(nodeId, chunks, chunkEmbeddings);
    saveFile({ nodeId, summary: newFileSummary.summary, embedding: newEmbedding });
    updateNodeStatus(nodeId, "indexed");
 
    console.log(`[scanner] Re-indexed: ${filePath}`);
    return { path: filePath, nodeId, chunkCount: chunks.length, summary: newFileSummary.summary };
}

async function _embedChunks(filePath, chunks) {
    if (!chunks.length) return [];

    try {
        const res = await backendRequest("/file-system/chunks-embed", "POST", {
            chunks: chunks.map((chunk) => chunk.text),
        });
        if (!res.ok) {
            console.warn(`[scanner] Batch embed failed (${res.status}) for ${filePath}`);
            return Array(chunks.length).fill(null);
        }

        const raw = await res.json();
        const embeddings = raw.embeddings;
        if (!Array.isArray(embeddings)) {
            console.warn(`[scanner] Batch embed returned an invalid response for ${filePath}`);
            return Array(chunks.length).fill(null);
        }

        return chunks.map((_, index) => (
            Array.isArray(embeddings[index]) ? embeddings[index] : null
        ));
    } catch (err) {
        console.warn(`[scanner] Batch embed error for ${filePath}:`, err.message);
        return Array(chunks.length).fill(null);
    }
}

async function _generateSummary(filePath, chunks) {
    const ext      = path.extname(filePath).toLowerCase();
    let sizeBytes  = 0;
    try { sizeBytes = fs.statSync(filePath).size; } catch (_) {}
 
    const payload = {
        file_name:  path.basename(filePath),
        extension:  ext,
        language:   EXT_TO_LANGUAGE[ext] ?? "text",
        size_bytes: sizeBytes,
        chunks,
    };
 
    try {
        const res = await backendRequest("/file-system/summary", "POST", payload);
        if (!res.ok) {
            const errText = await res.text().catch(() => "");
            console.warn(`[scanner] Summary failed (${res.status}) for ${filePath}: ${errText}`);
            return { error: errText };
        }
        const data           = await res.json();
        const embeddingFlat  = Array.isArray(data.embedding?.[0])
            ? data.embedding[0]
            : data.embedding;
        if (typeof data.summary !== "string" || !Array.isArray(embeddingFlat) || embeddingFlat.length === 0) {
            console.warn(`[scanner] Summary returned an invalid response for ${filePath}`);
            return { error: "Summary response did not contain a summary and embedding" };
        }
        return { summary: data.summary, embedding: embeddingFlat };
    } catch (err) {
        console.warn(`[scanner] Summary error for ${filePath}:`, err.message);
        return { error: err.message };
    }
}

export const scanFile = async (filePath, options = {}) => {
    let node = findNodeByPath(filePath);
    if (!node) {
        try {
            insertNode(filePath);
            node = findNodeByPath(filePath);
            if (!node) throw new Error("Insert failed");
        } catch (e) {
            console.log(`[scanner] Node not found and could not be inserted, skipping: ${filePath}`, e.message);
            return null;
        }
    }
 
    // ── Extract chunks ────────────────────────────────────────
    const chunks = extractChunks(filePath, { maxChunks: 10, charLimit: 500 });
    if (!chunks || chunks.length === 0) {
        // Empty or unreadable file — record a placeholder summary
        const emptySummary = `${path.basename(filePath)}: empty or unreadable file.`;
        // No embedding for empty files — save metadata only
        saveFile({ id: options.eventId, nodeId: node.id, summary: emptySummary, embedding: null });
        updateNodeStatus(node.id, "indexed");
        return { path: filePath, nodeId: node.id, chunkCount: 0, summary: emptySummary };
    }
 
    // ── Embed chunks ──────────────────────────────────────────
    const chunkEmbeddings = await _embedChunks(filePath, chunks);
 
    // ── Save chunks (replace any stale chunks from prior attempt) ─
    replaceChunks(node.id, chunks, chunkEmbeddings);
 
    // ── Generate file summary + embedding ─────────────────────
    const fileSummary = await _generateSummary(filePath, chunks);
    if (!fileSummary || fileSummary.error) {
        updateNodeStatus(node.id, "failed", fileSummary?.error || "Unknown error");
        return { path: filePath, nodeId: node.id, chunkCount: chunks.length, summary: null, failed: true };
    }
 
    saveFile({ id: options.eventId, nodeId: node.id, summary: fileSummary.summary, embedding: fileSummary.embedding });
    updateNodeStatus(node.id, "indexed");
 
    return {
        path:       filePath,
        nodeId:     node.id,
        chunkCount: chunks.length,
        summary:    fileSummary.summary,
    };
};
 
export const scanImage = async (filePath, options = {}) => {
    let node = findNodeByPath(filePath);
    if (!node) {
        try {
            insertNode(filePath);
            node = findNodeByPath(filePath);
            if (!node) throw new Error("Insert failed");
        } catch (e) {
            console.log(`[scanner] Node not found and could not be inserted for image, skipping: ${filePath}`, e.message);
            return null;
        }
    }
 
    try {
        const imageBuffer = fs.readFileSync(filePath);
        const ext = path.extname(filePath).toLowerCase();
        const mimeTypes = {
            ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
            ".gif": "image/gif", ".bmp": "image/bmp", ".webp": "image/webp",
            ".tif": "image/tiff", ".tiff": "image/tiff", ".svg": "image/svg+xml",
            ".pdf": "application/pdf",
        };
        const formData    = new FormData();
        formData.append("image", new Blob([imageBuffer], { type: mimeTypes[ext] || "application/octet-stream" }), path.basename(filePath));
 
        const res = await backendFormRequest("/image/summarize", "POST", formData);
        if (!res.ok) {
            const errText = await res.text().catch(() => "");
            updateNodeStatus(node.id, "failed", errText);
            console.warn(`[scanner] Image summary failed (${res.status}) for ${filePath}: ${errText}`);
            return { path: filePath, nodeId: node.id, chunkCount: 0, summary: null, failed: true };
        }
 
        const data      = await res.json();
        const embedding = Array.isArray(data.embedding?.[0])
            ? data.embedding[0]
            : data.embedding;
 
        saveFile({ id: options.eventId, nodeId: node.id, summary: data.summary, embedding });
        updateNodeStatus(node.id, "indexed");
 
        return { path: filePath, nodeId: node.id, chunkCount: 0, summary: data.summary };
 
    } catch (err) {
        console.warn(`[scanner] Image scan error for ${filePath}:`, err.message);
        updateNodeStatus(node.id, "failed", err.message);
        return { path: filePath, nodeId: node.id, chunkCount: 0, summary: null, failed: true };
    }
};

const getScanner = (filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    return {
        [IMAGE_EXTENSIONS.has(ext)]: scanImage,
        [TEXT_EXTENSIONS.has(ext)]: scanFile,
    }.true ?? null;
};

const cancelPendingReindex = (filePath) => {
    const debounceKey = normalizePath(filePath);
    const entry = _debounceMap.get(debounceKey);
    if (entry?.timer) clearTimeout(entry.timer);
    _debounceMap.delete(debounceKey);
};

const ACTIONS = {
    CREATED: async (filePath, entry, entries = [entry]) => {
        const scanner = getScanner(filePath);
        if (!scanner) return { path: filePath, skipped: true };

        const nodeId = insertNode(filePath) || updateNode(filePath);
        if (!nodeId) return { path: filePath, skipped: true };

        scheduleReindex(nodeId, filePath, entries);
        return { path: filePath, nodeId, scheduled: true };
    },
    MODIFIED: async (filePath, entry) => {
        const scanner = getScanner(filePath);
        if (!scanner) return { path: filePath, skipped: true };

        const node = findNodeByPath(filePath);
        if (!node) return ACTIONS.CREATED(filePath, entry);

        updateNode(filePath);
        scheduleReindex(node.id, filePath, [entry]);
        return { path: filePath, nodeId: node.id, scheduled: true };
    },
    DELETED: async (filePath) => {
        const node = findNodeByPath(filePath);
        if (!node) return null;

        cancelPendingReindex(filePath);
        softDeleteNode(filePath);
        return { path: filePath, nodeId: node.id, deleted: true };
    },
}

export async function processFileWatcherEntry(entry) {
    if (!entry?.path || !entry?.type) return null;

    const action = ACTIONS[entry.type];
    if (!action) {
        clearResolvedLogEntries([entry.id]);
        return null;
    }

    if ((entry.type === "CREATED" || entry.type === "MODIFIED") && !fs.existsSync(entry.path)) {
        const deleted = await ACTIONS.DELETED(entry.path);
        clearResolvedLogEntries([entry.id]);
        return deleted;
    }

    try {
        const result = await action(entry.path, entry);
        if ((entry.type === "CREATED" || entry.type === "MODIFIED") && result?.scheduled) return result;

        if (result?.summary || result?.skipped || result?.deleted || result?.failed) {
            clearResolvedLogEntries([entry.id]);
        }
        return result;
    } catch (err) {
        console.error(`[FileScannerLog] Failed to process ${entry.type} ${entry.path}:`, err.message);
        return null;
    }
}

async function processPendingLogEntries() {
    if (_processingLog) {
        _processLogAgain = true;
        return;
    }
    _processingLog = true;

    try {
        do {
            _processLogAgain = false;
            const entries = readFileWatcherLog()
                .sort((a, b) => eventTimestamp(a) - eventTimestamp(b));

            const grouped = new Map();
            for (const entry of entries) {
                const key = normalizePath(entry.path);
                if (!grouped.has(key)) grouped.set(key, []);
                grouped.get(key).push(entry);
            }

            for (const pathEntries of grouped.values()) {
                const finalEntry = latestEntry(pathEntries);
                if (!finalEntry) continue;

                if (finalEntry.type === "DELETED") {
                    const result = await ACTIONS.DELETED(finalEntry.path);
                    if (result?.deleted || !findNodeByPath(finalEntry.path)) {
                        clearResolvedLogEntries(pathEntries.map((entry) => entry.id));
                    }
                    continue;
                }

            if (finalEntry.type === "CREATED") {
                const result = await ACTIONS.CREATED(finalEntry.path, finalEntry, pathEntries);
                if (result?.skipped) {
                    clearResolvedLogEntries(pathEntries.map((entry) => entry.id));
                }
                continue;
            }

            const node = findNodeByPath(finalEntry.path);
            if (!node) {
                const createEntry = latestEntryOfType(pathEntries, "CREATED") ?? finalEntry;
                const result = await ACTIONS.CREATED(finalEntry.path, createEntry, pathEntries);
                if (result?.skipped) {
                    clearResolvedLogEntries(pathEntries.map((entry) => entry.id));
                }
                continue;
            }

                updateNode(finalEntry.path);
                scheduleReindex(node.id, finalEntry.path, pathEntries);
            }
        } while (_processLogAgain);
    } finally {
        _processingLog = false;
    }
}

export async function replayMissedFileWatcherEvents() {
    ensureFileWatcherLog();
    await processPendingLogEntries();
}

export function startFileWatcherLogWatcher() {
    ensureFileWatcherLog();

    const logDir = path.dirname(FILE_WATCHER_LOG);
    const logFile = path.basename(FILE_WATCHER_LOG);

    _watcher = fs.watch(logDir, { persistent: false }, (eventType, filename) => {
        if (filename && filename.toString() !== logFile) return;
        if (eventType === "change" || eventType === "rename") {
            ensureFileWatcherLog();
            void processPendingLogEntries();
        }
    });

    _watcher.on("error", (err) => {
        console.error("[FileScannerLog] fs.watch error:", err.message);
        setTimeout(() => {
            stopFileWatcherLogWatcher();
            startFileWatcherLogWatcher();
        }, 2000);
    });

    console.log("[FileScannerLog] Watcher started ->", FILE_WATCHER_LOG);
    return { stop: stopFileWatcherLogWatcher };
}

export function stopFileWatcherLogWatcher() {
    if (_watcher) {
        _watcher.close();
        _watcher = null;
        console.log("[FileScannerLog] Watcher stopped.");
    }

    for (const entry of _debounceMap.values()) {
        if (entry?.timer) clearTimeout(entry.timer);
    }
    _debounceMap.clear();
}
