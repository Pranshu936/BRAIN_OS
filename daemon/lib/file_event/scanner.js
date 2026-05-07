import { extractChunks } from "./chunking.js";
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
import { backendFormRequest, backendRequest } from "../BackendRequest.js";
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
const _debounceMap = new Map();
 
/**
 * Compute settle delay based on recent event frequency for this node.
 * Rapid autosave (< 5s intervals) → longer wait.
 * Slow manual saves (> 15s intervals) → shorter wait.
 */
function computeSettleDelay(nodeId) {
    const entry = _debounceMap.get(nodeId);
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

function scheduleReindex(nodeId, filePath, sessionUuid) {
    const now    = Date.now();
    const entry  = _debounceMap.get(nodeId);
 
    // Clear existing timer if any
    if (entry?.timer) clearTimeout(entry.timer);
 
    // Track event times for adaptive delay
    const eventTimes = entry?.eventTimes ?? [];
    eventTimes.push(now);
    if (eventTimes.length > 10) eventTimes.shift(); // keep last 10 only
 
    const delay = computeSettleDelay(nodeId);
 
    const timer = setTimeout(async () => {
        _debounceMap.delete(nodeId);
        console.log(`[scanner] File settled, re-indexing: ${filePath}`);
        await _reindexFile(filePath, nodeId, sessionUuid);
    }, delay);
 
    // Keep the process from staying alive for the timer alone
    if (timer.unref) timer.unref();
 
    _debounceMap.set(nodeId, { timer, filePath, eventTimes, sessionUuid });
}

async function _reindexFile(filePath, nodeId, sessionUuid) {
    const oldNode = findNodeByPath(filePath);

    // Update disk metadata on the node
    const updatedId = updateNode(filePath);
    if (!updatedId) {
        console.warn(`[scanner] File disappeared before re-index: ${filePath}`);
        softDeleteNode(filePath);
        return;
    }
 
    const ext = path.extname(filePath).toLowerCase();
 
    if (IMAGE_EXTENSIONS.has(ext)) {
        await scanImage(filePath);
        return;
    }
 
    if (!TEXT_EXTENSIONS.has(ext)) return;
 
    // ── Extract new chunks ────────────────────────────────────
    const chunks = extractChunks(filePath, { maxChunks: 10, charLimit: 500 });
    if (!chunks || chunks.length === 0) {
        updateNodeStatus(nodeId, "indexed");
        return;
    }
 
    // ── Embed all new chunks ──────────────────────────────────
    const chunkEmbeddings = await _embedChunks(filePath, chunks);
 
    // ── Generate new file-level summary + embedding ───────────
    const newFileSummary = await _generateSummary(filePath, chunks);
    if (!newFileSummary || newFileSummary.error) {
        updateNodeStatus(nodeId, "failed", newFileSummary?.error || "Unknown error");
        return;
    }
 
    const newEmbedding = newFileSummary.embedding;
    const newSizeBytes = fs.statSync(filePath).size;
 
    // ── Snapshot BEFORE overwriting if change is significant ──
    snapshotIfSignificant(nodeId, newEmbedding, chunks, { oldNode, newSizeBytes, sessionUuid });
 
    // ── Overwrite chunks and metadata with new versions ───────
    replaceChunks(nodeId, chunks, chunkEmbeddings);
    saveFile({ nodeId, summary: newFileSummary.summary, embedding: newEmbedding });
    updateNodeStatus(nodeId, "indexed");
 
    console.log(`[scanner] Re-indexed: ${filePath}`);
}

async function _embedChunks(filePath, chunks) {
    const embeddings = [];
    for (const chunk of chunks) {
        try {
            const res = await backendRequest("/file-system/embed", "POST", {
                text: chunk.text,
            });
            if (!res.ok) {
                console.warn(`[scanner] Embed failed (${res.status}) for chunk in ${filePath}`);
                embeddings.push(null);
                continue;
            }
            const raw       = await res.json();
            const embedding = Array.isArray(raw[0]) ? raw[0] : raw;
            embeddings.push(embedding);
        } catch (err) {
            console.warn(`[scanner] Chunk embed error for ${filePath}:`, err.message);
            embeddings.push(null);
        }
    }
    return embeddings;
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
        return { summary: data.summary, embedding: embeddingFlat };
    } catch (err) {
        console.warn(`[scanner] Summary error for ${filePath}:`, err.message);
        return { error: err.message };
    }
}

export const scanFile = async (filePath) => {
    const node = findNodeByPath(filePath);
    if (!node) {
        console.log(`[scanner] Node not found, skipping: ${filePath}`);
        return null;
    }
 
    // ── Extract chunks ────────────────────────────────────────
    const chunks = extractChunks(filePath, { maxChunks: 10, charLimit: 500 });
    if (!chunks || chunks.length === 0) {
        // Empty or unreadable file — record a placeholder summary
        const emptySummary = `${path.basename(filePath)}: empty or unreadable file.`;
        // No embedding for empty files — save metadata only
        saveFile({ nodeId: node.id, summary: emptySummary, embedding: null });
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
        return { path: filePath, nodeId: node.id, chunkCount: chunks.length, summary: null };
    }
 
    saveFile({ nodeId: node.id, summary: fileSummary.summary, embedding: fileSummary.embedding });
    updateNodeStatus(node.id, "indexed");
 
    return {
        path:       filePath,
        nodeId:     node.id,
        chunkCount: chunks.length,
        summary:    fileSummary.summary,
    };
};
 
export const scanImage = async (filePath) => {
    const node = findNodeByPath(filePath);
    if (!node) {
        console.log(`[scanner] Node not found for image, skipping: ${filePath}`);
        return null;
    }
 
    try {
        const imageBuffer = fs.readFileSync(filePath);
        const formData    = new FormData();
        formData.append("image", new Blob([imageBuffer]), path.basename(filePath));
 
        const res = await backendFormRequest("/image/summarize", "POST", formData);
        if (!res.ok) {
            const errText = await res.text().catch(() => "");
            updateNodeStatus(node.id, "failed", errText);
            console.warn(`[scanner] Image summary failed (${res.status}) for ${filePath}: ${errText}`);
            return { path: filePath, nodeId: node.id, chunkCount: 0, summary: null };
        }
 
        const data      = await res.json();
        const embedding = Array.isArray(data.embedding?.[0])
            ? data.embedding[0]
            : data.embedding;
 
        saveFile({ nodeId: node.id, summary: data.summary, embedding });
        updateNodeStatus(node.id, "indexed");
 
        return { path: filePath, nodeId: node.id, chunkCount: 0, summary: data.summary };
 
    } catch (err) {
        console.warn(`[scanner] Image scan error for ${filePath}:`, err.message);
        updateNodeStatus(node.id, "failed", err.message);
        return { path: filePath, nodeId: node.id, chunkCount: 0, summary: null };
    }
};

const getScanner = (filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    return {
        [IMAGE_EXTENSIONS.has(ext)]: scanImage,
        [TEXT_EXTENSIONS.has(ext)]: scanFile,
    }.true ?? null;
};

const cancelPendingReindex = (nodeId) => {
    const entry = _debounceMap.get(nodeId);
    if (entry?.timer) clearTimeout(entry.timer);
    _debounceMap.delete(nodeId);
};

const ACTIONS = {
    CREATED: async (filePath) => {
        const scanner = getScanner(filePath);
        if (!scanner) return null;

        insertNode(filePath);
        updateNode(filePath);
        return scanner(filePath);
    },
    MODIFIED: async (filePath, sessionUuid) => {
        const scanner = getScanner(filePath);
        if (!scanner) return null;

        const node = findNodeByPath(filePath);
        if (!node) return ACTIONS.CREATED(filePath, sessionUuid);

        updateNode(filePath);
        scheduleReindex(node.id, filePath, sessionUuid);
        return { path: filePath, nodeId: node.id, scheduled: true };
    },
    DELETED: async (filePath) => {
        const node = findNodeByPath(filePath);
        if (!node) return null;

        cancelPendingReindex(node.id);
        softDeleteNode(filePath);
        return { path: filePath, nodeId: node.id, deleted: true };
    },
}

export const scanPath = async (filePath, type = "CREATED", sessionUuid = null) => {
    return ACTIONS[type]?.(filePath, sessionUuid) ?? null;
}
