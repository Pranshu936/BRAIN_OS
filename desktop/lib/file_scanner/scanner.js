import { extractChunks } from "./chunking.js";
import { insertNode, findNodeByPath, saveChunk, saveFile, updateNodeStatus } from "./file.js";
import { backendFormRequest, backendRequest } from "../BackendRequest.js";
import path from "path";
import fs from "fs";


export const scanFile = async (filePath) => {
    // ── 1. Ensure node record exists ──────────────────────────
    let node = findNodeByPath(filePath);
    if (!node) {
        try {
            insertNode(filePath);
            node = findNodeByPath(filePath);
        } catch (err) {
            console.error(`[scanner] Failed to insert node for ${filePath}:`, err.message);
            return null;
        }
    }

    if (!node) {
        console.warn(`[scanner] Node still null after insert for ${filePath}`);
        return null;
    }

    // ── 2. Extract chunks ────────────────────────────────────
    const chunks = extractChunks(filePath, { maxChunks: 10, charLimit: 500 });
    if (!chunks || chunks.length === 0) {
        updateNodeStatus(node.id, 'skipped', 'No extractable text chunks found');
        return null;
    }

    // ── 3. Embed each chunk and save ─────────────────────────
    for (const chunk of chunks) {
        try {
            const embeddingRes = await backendRequest("/file-system/embed", "POST", {
                text: chunk.text,
            });

            if (!embeddingRes.ok) {
                console.warn(`[scanner] Embed request failed (${embeddingRes.status}) for chunk in ${filePath}`);
                continue;
            }

            // HF feature_extraction returns shape (1, 384) → [[f0..f383]]
            // Flatten to 1D so sqlite-vec receives a plain float array
            const raw = await embeddingRes.json();
            const embedding = Array.isArray(raw[0]) ? raw[0] : raw;
            saveChunk(node.id, chunk, embedding);
        } catch (err) {
            console.warn(`[scanner] Chunk embed error for ${filePath}:`, err.message);
        }
    }

    // ── 4. Build the complete SummaryRequest payload ──────────
    const ext = path.extname(filePath).toLowerCase();
    const extToLanguage = {
        ".py": "python", ".js": "javascript", ".ts": "typescript",
        ".tsx": "typescript", ".jsx": "javascript", ".java": "java",
        ".cpp": "cpp", ".c": "c", ".h": "c", ".hpp": "cpp",
        ".html": "html", ".css": "css", ".json": "json",
        ".xml": "xml", ".yml": "yaml", ".yaml": "yaml",
        ".sh": "shell", ".bat": "shell", ".md": "markdown", ".txt": "text",
    };

    let sizeBytes = 0;
    try {
        sizeBytes = fs.statSync(filePath).size;
    } catch (_) {}

    const summaryPayload = {
        file_name:  path.basename(filePath),
        extension:  ext,
        language:   extToLanguage[ext] ?? "text",
        size_bytes: sizeBytes,
        chunks,
    };

    // ── 5. Generate file summary + embedding ──────────────────
    let summary = null;
    try {
        const summaryRes = await backendRequest("/file-system/summary", "POST", summaryPayload);

        if (summaryRes.ok) {
            const file_summary = await summaryRes.json();
            // Flatten in case embedding is 2D [[...]] from the model
            const summaryEmbedding = Array.isArray(file_summary.embedding?.[0])
                ? file_summary.embedding[0]
                : file_summary.embedding;
            const file = {
                nodeId:    node.id,
                summary:   file_summary.summary,
                embedding: summaryEmbedding,
            };
            saveFile(file);
            summary = file_summary.summary;
            updateNodeStatus(node.id, 'indexed');
        } else {
            const errText = await summaryRes.text().catch(() => "");
            console.warn(`[scanner] Summary request failed (${summaryRes.status}) for ${filePath}: ${errText}`);
            updateNodeStatus(node.id, 'failed', `Summary request failed (${summaryRes.status}): ${errText}`);
        }
    } catch (err) {
        console.warn(`[scanner] Summary error for ${filePath}:`, err.message);
        updateNodeStatus(node.id, 'failed', err.message);
    }

    return {
        path:       filePath,
        nodeId:     node.id,
        chunkCount: chunks.length,
        summary,
    };
};

export const scanImage = async (filePath) => {
    // ── 1. Ensure node record exists ──────────────────────────
    let node = findNodeByPath(filePath);
    if (!node) {
        try {
            insertNode(filePath);
            node = findNodeByPath(filePath);
        } catch (err) {
            console.error(`[scanner] Failed to insert node for ${filePath}:`, err.message);
            return null;
        }
    }

    if (!node) {
        console.warn(`[scanner] Node still null after insert for ${filePath}`);
        return null;
    }

    let summary = null;
    try {
        const imageBuffer = fs.readFileSync(filePath);
        const formData = new FormData();
        formData.append("image", new Blob([imageBuffer]), path.basename(filePath));

        const summaryRes = await backendFormRequest("/image/summarize", "POST", formData);

        if (summaryRes.ok) {
            const imageSummary = await summaryRes.json();
            const summaryEmbedding = Array.isArray(imageSummary.embedding?.[0])
                ? imageSummary.embedding[0]
                : imageSummary.embedding;
            const file = {
                nodeId:    node.id,
                summary:   imageSummary.summary,
                embedding: summaryEmbedding,
            };
            saveFile(file);
            summary = imageSummary.summary;
            updateNodeStatus(node.id, 'indexed');
        } else {
            const errText = await summaryRes.text().catch(() => "");
            console.warn(`[scanner] Image summary request failed (${summaryRes.status}) for ${filePath}: ${errText}`);
            updateNodeStatus(node.id, 'failed', `Image summary request failed (${summaryRes.status}): ${errText}`);
        }
    } catch (err) {
        console.warn(`[scanner] Image summary error for ${filePath}:`, err.message);
        updateNodeStatus(node.id, 'failed', err.message);
    }

    return {
        path: filePath,
        nodeId: node.id,
        chunkCount: 0,
        summary,
    };
};
