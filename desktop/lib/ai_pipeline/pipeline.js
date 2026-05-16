import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { DATABASE } from "../paths.js";
import { backendRequest } from "../BackendRequest.js";
import { understandQuery } from "./queryUnderstanding.js";
import { loadSQLiteVec } from "../sqlite/loadSQLiteVec.js";

const VECTOR_TIMEOUT_MS = 2500;
const MAX_RESULTS = 20;
const RRF_K = 60;

const DOMAIN_SYNONYMS = {
    auth: ["login", "token", "jwt", "oauth", "session"],
    bug: ["error", "exception", "failure", "crash", "fix"],
    database: ["sqlite", "postgres", "schema", "migration", "query"],
    encryption: ["crypto", "cipher", "aes", "key", "hash"],
    file: ["path", "document", "node", "folder"],
    frontend: ["react", "component", "tsx", "ui"],
    search: ["fts", "semantic", "vector", "retrieval"],
};

const TIME_UNSUPPORTED_ANSWER =
    "BrainOS is not ready for time based queries yet. Session monitoring is being repaired, so I can't reliably answer activity or time-window questions right now.";

function openDb() {
    const dbDir = path.dirname(DATABASE);
    if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
    const db = new Database(DATABASE);
    db.pragma("journal_mode = WAL");
    db.pragma("synchronous = NORMAL");
    try {
        loadSQLiteVec(db);
        db.vec_loaded = true;
    } catch (_) {
        db.vec_loaded = false;
    }
    return db;
}

export async function answerQuery(query) {
    const earlyAnalysis = understandQuery(query);
    if (earlyAnalysis.timeRange) {
        return {
            success: true,
            answer: TIME_UNSUPPORTED_ANSWER,
            notes: [],
            sources: [],
            confidence: "low",
            intent: earlyAnalysis.intent.primary,
            timeUnsupported: true,
        };
    }

    const db = openDb();
    try {
        ensureBaseTables(db);
        ensureFtsTables(db);
        refreshFtsTables(db);

        const analysis = understandQuery(query, loadKnownEntities(db));

        const retrieval = await retrieve(db, analysis);
        let fused = fuseResults(retrieval.paths);
        let confidence = assessConfidence(fused);
        let expanded = false;

        if (confidence.level === "low" && analysis.keywords.length > 0) {
            const expandedAnalysis = {
                ...analysis,
                keywords: expandKeywords(analysis.keywords),
            };
            const expandedRetrieval = await retrieve(db, expandedAnalysis);
            const expandedFused = fuseResults(expandedRetrieval.paths);
            const expandedConfidence = assessConfidence(expandedFused);
            if (expandedConfidence.score >= confidence.score) {
                fused = expandedFused;
                confidence = expandedConfidence;
                expanded = true;
            }
        }

        const candidates = hydrateCandidates(db, fused.slice(0, MAX_RESULTS));
        const answer = await generateAnswer(analysis, confidence.level, candidates.slice(0, 3), expanded);
        const validated = validateAnswer(answer, confidence.level, candidates.slice(0, 5));

        return {
            success: true,
            answer: validated,
            notes: candidates.slice(0, 5).map(toSearchResult),
            sources: candidates.slice(0, 5).map(toSource),
            confidence: confidence.level,
            intent: analysis.intent.primary,
            expanded,
        };
    } catch (err) {
        return {
            success: false,
            error: err.message,
            answer: "Sorry, I hit a local search error while querying your BrainOS index.",
            notes: [],
            sources: [],
            confidence: "low",
        };
    } finally {
        db.close();
    }
}

function loadKnownEntities(db) {
    const topDirs = db.prepare(`
        SELECT DISTINCT parent_path
        FROM fs_nodes
        WHERE parent_path IS NOT NULL
        LIMIT 200
    `).all().map((row) => path.basename(row.parent_path)).filter(Boolean);

    const fileNames = db.prepare(`
        SELECT name FROM fs_nodes
        WHERE node_type = 'file'
        ORDER BY indexed_at IS NULL ASC, indexed_at DESC, modified_ts DESC
        LIMIT 500
    `).all().map((row) => row.name).filter(Boolean);

    return { topDirs, fileNames };
}

function ensureBaseTables(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS fs_nodes (
            id               TEXT PRIMARY KEY,
            path             TEXT NOT NULL UNIQUE,
            name             TEXT NOT NULL,
            extension        TEXT,
            node_type        TEXT NOT NULL,
            parent_path      TEXT,
            size_bytes       INTEGER,
            created_ts       INTEGER,
            modified_ts      INTEGER,
            last_accessed_ts INTEGER,
            index_status     TEXT DEFAULT 'pending',
            indexed_at       INTEGER,
            chunk_count      INTEGER DEFAULT 0,
            is_deleted       INTEGER DEFAULT 0,
            failed_reason    TEXT,
            deleted_ts       INTEGER,
            recorded_at      INTEGER DEFAULT (unixepoch('now') * 1000)
        );

        CREATE TABLE IF NOT EXISTS fs_metadata (
            id         TEXT PRIMARY KEY,
            node_id    TEXT NOT NULL,
            summary    TEXT,
            embedding  BLOB,
            updated_at INTEGER DEFAULT (unixepoch('now') * 1000)
        );

        CREATE TABLE IF NOT EXISTS fs_chunks (
            id               TEXT PRIMARY KEY,
            node_id          TEXT NOT NULL,
            chunk_index      INTEGER NOT NULL,
            chunk_text       TEXT NOT NULL,
            char_offset      INTEGER,
            importance_score REAL DEFAULT 0.5,
            selection_reason TEXT,
            embedding        BLOB,
            created_at       INTEGER DEFAULT (unixepoch('now') * 1000)
        );

        CREATE TABLE IF NOT EXISTS pipeline_meta (
            key   TEXT PRIMARY KEY,
            value TEXT
        );
    `);
}

function ensureFtsTables(db) {
    db.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS fs_nodes_fts USING fts5(
            node_id UNINDEXED,
            path,
            name,
            extension,
            summary
        );

        CREATE VIRTUAL TABLE IF NOT EXISTS fs_content_fts USING fts5(
            node_id UNINDEXED,
            chunk_id UNINDEXED,
            path,
            name,
            chunk_text
        );
    `);
}

function refreshFtsTables(db) {
    // Check if FTS is out of sync
    const lastFtsSync = db.prepare("SELECT value FROM pipeline_meta WHERE key = 'last_fts_sync'").get()?.value;
    const lastNodeUpdate = db.prepare("SELECT MAX(recorded_at) as max_at FROM fs_nodes").get()?.max_at;

    if (lastFtsSync && lastNodeUpdate && Number(lastFtsSync) >= Number(lastNodeUpdate)) {
        return; // Already in sync
    }

    const tx = db.transaction(() => {
        db.prepare("DELETE FROM fs_nodes_fts").run();
        db.prepare("DELETE FROM fs_content_fts").run();

        db.prepare(`
            INSERT INTO fs_nodes_fts (node_id, path, name, extension, summary)
            SELECT n.id, n.path, n.name, COALESCE(n.extension, ''), COALESCE(m.summary, '')
            FROM fs_nodes n
            LEFT JOIN fs_metadata m ON m.node_id = n.id
            WHERE n.is_deleted = 0
        `).run();

        db.prepare(`
            INSERT INTO fs_content_fts (node_id, chunk_id, path, name, chunk_text)
            SELECT n.id, c.id, n.path, n.name, c.chunk_text
            FROM fs_chunks c
            JOIN fs_nodes n ON n.id = c.node_id
            WHERE n.is_deleted = 0
        `).run();

        db.prepare("INSERT OR REPLACE INTO pipeline_meta (key, value) VALUES ('last_fts_sync', ?)").run(String(Date.now()));
    });
    tx();
}

async function retrieve(db, analysis) {
    const paths = [];

    paths.push(Promise.resolve({ name: "structural", results: structuralSearch(db, analysis) }));

    if (analysis.keywords.length > 0) {
        paths.push(Promise.resolve({ name: "keyword", results: keywordSearch(db, analysis.keywords) }));
    }

    if (analysis.intent.all.includes("topic_search") || analysis.keywords.length === 0) {
        paths.push(withTimeout(semanticSearch(db, analysis.original), VECTOR_TIMEOUT_MS, {
            name: "semantic",
            results: [],
            timedOut: true,
        }));
    }

    const settled = await Promise.allSettled(paths);
    return {
        paths: settled
            .filter((item) => item.status === "fulfilled")
            .map((item) => item.value),
    };
}

function structuralSearch(db, analysis) {
    const clauses = [];
    const params = {};

    for (const [index, value] of analysis.filenameMatches.entries()) {
        clauses.push(`(n.name LIKE @file${index} OR n.path LIKE @file${index})`);
        params[`file${index}`] = `%${value}%`;
    }

    for (const [index, ext] of analysis.entities.extensions.entries()) {
        clauses.push(`n.extension = @ext${index}`);
        params[`ext${index}`] = ext;
    }

    for (const [index, dir] of analysis.entities.dirs.entries()) {
        clauses.push(`n.path LIKE @dir${index}`);
        params[`dir${index}`] = `%${dir}%`;
    }

    if (clauses.length === 0 && analysis.intent.primary === "find_file") {
        analysis.keywords.slice(0, 4).forEach((keyword, index) => {
            clauses.push(`(n.name LIKE @kw${index} OR n.path LIKE @kw${index})`);
            params[`kw${index}`] = `%${keyword}%`;
        });
    }

    if (clauses.length === 0) return [];

    return db.prepare(`
        SELECT n.id AS node_id, n.path, n.name, n.extension, n.parent_path,
               n.modified_ts, n.last_accessed_ts, n.is_deleted, n.deleted_ts,
               m.summary, 0.75 AS score, 'structural' AS source
        FROM fs_nodes n
        LEFT JOIN fs_metadata m ON m.node_id = n.id
        WHERE ${clauses.join(" OR ")}
        ORDER BY n.is_deleted ASC, n.last_accessed_ts DESC, n.modified_ts DESC
        LIMIT 25
    `).all(params);
}

function keywordSearch(db, keywords) {
    const match = buildFtsQuery(keywords);
    if (!match) return [];

    try {
        const nodeRows = db.prepare(`
            SELECT node_id, path, name, bm25(fs_nodes_fts) AS raw_rank, snippet(fs_nodes_fts, 4, '', '', '...', 12) AS passage
            FROM fs_nodes_fts
            WHERE fs_nodes_fts MATCH @match
            ORDER BY raw_rank
            LIMIT 20
        `).all({ match });

        const chunkRows = db.prepare(`
            SELECT node_id, path, name, bm25(fs_content_fts) AS raw_rank, snippet(fs_content_fts, 4, '', '', '...', 18) AS passage
            FROM fs_content_fts
            WHERE fs_content_fts MATCH @match
            ORDER BY raw_rank
            LIMIT 20
        `).all({ match });

        return [...nodeRows, ...chunkRows].map((row) => ({
            ...row,
            score: 1 / (1 + Math.abs(row.raw_rank || 0)),
            source: "keyword",
        }));
    } catch (_) {
        return [];
    }
}

async function semanticSearch(db, query) {
    let embedding;
    try {
        const res = await backendRequest("/file-system/embed", "POST", { text: query });
        if (!res.ok) return { name: "semantic", results: [] };
        const raw = await res.json();
        embedding = Array.isArray(raw[0]) ? raw[0] : raw;
    } catch (_) {
        return { name: "semantic", results: [] };
    }

    const embeddingBlob = Buffer.from(new Float32Array(embedding).buffer);

    // Try using sqlite-vec if available for faster search
    if (db.vec_loaded) {
        try {
            const results = db.prepare(`
                SELECT n.id AS node_id, n.path, n.name, n.parent_path, n.modified_ts,
                       n.last_accessed_ts, n.is_deleted, n.deleted_ts, m.summary,
                       1 - vec_distance_cosine(m.embedding, ?) AS score, 'semantic' AS source
                FROM fs_metadata m
                JOIN fs_nodes n ON n.id = m.node_id
                WHERE m.embedding IS NOT NULL
                ORDER BY score DESC
                LIMIT 40
            `).all(embeddingBlob);
            
            if (results.length > 0) return { name: "semantic", results };
        } catch (e) {
            // Fallback to JS if sqlite-vec query fails
        }
    }

    const metadataRows = db.prepare(`
        SELECT n.id AS node_id, n.path, n.name, n.parent_path, n.modified_ts,
               n.last_accessed_ts, n.is_deleted, n.deleted_ts, m.summary, m.embedding
        FROM fs_metadata m
        JOIN fs_nodes n ON n.id = m.node_id
        WHERE m.embedding IS NOT NULL
        LIMIT 50000
    `).all();

    const fileResults = metadataRows
        .map((row) => ({ ...row, score: cosineSimilarity(embedding, blobToFloatArray(row.embedding)), source: "semantic" }))
        .filter((row) => Number.isFinite(row.score))
        .sort((a, b) => b.score - a.score)
        .slice(0, 30);

    if ((fileResults[0]?.score ?? 0) >= 0.5) {
        return { name: "semantic", results: fileResults };
    }

    const ids = fileResults.slice(0, 30).map((row) => row.node_id);
    if (ids.length === 0) return { name: "semantic", results: fileResults };

    const placeholders = ids.map((_, index) => `@id${index}`).join(",");
    const params = Object.fromEntries(ids.map((id, index) => [`id${index}`, id]));
    const chunkRows = db.prepare(`
        SELECT n.id AS node_id, n.path, n.name, n.parent_path, n.modified_ts,
               n.last_accessed_ts, n.is_deleted, n.deleted_ts, m.summary,
               c.chunk_text AS passage, c.importance_score, c.embedding
        FROM fs_chunks c
        JOIN fs_nodes n ON n.id = c.node_id
        LEFT JOIN fs_metadata m ON m.node_id = n.id
        WHERE c.embedding IS NOT NULL AND c.node_id IN (${placeholders})
    `).all(params);

    const chunkResults = chunkRows
        .map((row) => ({ ...row, score: cosineSimilarity(embedding, blobToFloatArray(row.embedding)), source: "semantic" }))
        .filter((row) => Number.isFinite(row.score))
        .sort((a, b) => b.score - a.score)
        .slice(0, 25);

    return { name: "semantic", results: mergeByBestScore([...fileResults, ...chunkResults]) };
}

function buildFtsQuery(keywords) {
    return keywords
        .map((keyword) => keyword.replace(/["*]/g, "").trim())
        .filter(Boolean)
        .map((keyword) => `"${keyword}"*`)
        .join(" OR ");
}

function fuseResults(paths) {
    const byNode = new Map();

    for (const pathResult of paths) {
        const results = pathResult.results || [];
        results.forEach((result, index) => {
            const nodeId = result.node_id;
            if (!nodeId) return;
            const existing = byNode.get(nodeId) || {
                node_id: nodeId,
                rrf: 0,
                pathCount: 0,
                best: result,
                sources: [],
            };
            existing.rrf += 1 / (RRF_K + index + 1);
            existing.pathCount += 1;
            existing.sources.push(pathResult.name);
            if ((result.score ?? 0) > (existing.best.score ?? 0)) existing.best = result;
            byNode.set(nodeId, existing);
        });
    }

    return [...byNode.values()]
        .map((item) => {
            const recency = normalizeRecency(item.best.last_accessed_ts || item.best.modified_ts);
            const deletedPenalty = item.best.is_deleted ? 0.85 : 1;
            const importance = item.best.importance_score ?? 0.5;
            return {
                ...item.best,
                fused_score: (item.rrf + recency * 0.003 + importance * 0.002) * deletedPenalty,
                matched_paths: [...new Set(item.sources)],
            };
        })
        .sort((a, b) => b.fused_score - a.fused_score);
}

function hydrateCandidates(db, fused) {
    if (fused.length === 0) return [];
    const getBestChunk = db.prepare(`
        SELECT chunk_text
        FROM fs_chunks
        WHERE node_id = ?
        ORDER BY importance_score DESC, chunk_index ASC
        LIMIT 1
    `);

    return fused.map((item) => {
        const chunk = item.passage ? null : getBestChunk.get(item.node_id);
        return {
            ...item,
            summary: item.summary || "Indexed file with no summary available yet.",
            passage: item.passage || chunk?.chunk_text || "",
        };
    });
}

function assessConfidence(results) {
    if (results.length === 0) return { level: "low", score: 0 };

    const top = results[0].fused_score;
    const second = results[1]?.fused_score ?? 0;
    const gap = top - second;
    const topDirs = results.slice(0, 5).map((row) => projectKey(row.path));
    const dominantCount = Math.max(...Object.values(countBy(topDirs)));
    const coherence = dominantCount / Math.min(results.length, 5);
    const pathCount = results[0].matched_paths?.length ?? 1;
    const score = top + gap + coherence * 0.01 + pathCount * 0.004;

    if ((pathCount > 1 && coherence >= 0.5) || (gap > 0.006 && coherence >= 0.6)) {
        return { level: "high", score };
    }
    if (top > 0.012 || coherence >= 0.4) return { level: "medium", score };
    return { level: "low", score };
}

async function generateAnswer(analysis, confidence, candidates, expanded) {
    if (candidates.length === 0) {
        return "I couldn't find a confident match in your indexed files.";
    }

    const payload = {
        query: analysis.original,
        intent: analysis.intent.primary,
        confidence,
        expanded,
        time_range: null,
        results: candidates.map(toSource),
    };

    try {
        const res = await backendRequest("/file-system/answer", "POST", payload);
        if (res.ok) {
            const json = await res.json();
            if (json.answer) return json.answer;
        }
    } catch (_) {
        // Fall through to local deterministic answer.
    }

    return localAnswer(analysis, confidence, candidates);
}

function localAnswer(analysis, confidence, candidates) {
    const lead = confidence === "low"
        ? "I couldn't find a confident match, but the closest result is"
        : analysis.intent.primary === "find_file"
            ? "The best match is"
            : "The strongest match I found is";
    const top = candidates[0];
    return `${lead} ${top.path}. ${top.summary}`;
}

function validateAnswer(answer, confidence, sources) {
    let cleaned = String(answer || "").trim();
    if (!cleaned) return localAnswer({ intent: { primary: "topic_search" } }, confidence, sources);

    const sourceText = sources.map((source) => `${source.path} ${source.name}`).join("\n").toLowerCase();
    const mentionedFiles = cleaned.match(/\b[\w .-]+\.[a-z0-9]{1,10}\b/gi) || [];
    for (const file of mentionedFiles) {
        if (!sourceText.includes(file.toLowerCase())) {
            cleaned = cleaned.replaceAll(file, "a file outside the retrieved sources");
        }
    }

    if (confidence === "low" && /^(the|your|you were|it is|it's)\b/i.test(cleaned)) {
        cleaned = `I couldn't find a confident match. ${cleaned}`;
    }

    return cleaned;
}

function expandKeywords(keywords) {
    const expanded = new Set(keywords);
    for (const keyword of keywords) {
        for (const synonym of DOMAIN_SYNONYMS[keyword] || []) expanded.add(synonym);
    }
    return [...expanded].slice(0, 18);
}

function mergeByBestScore(results) {
    const map = new Map();
    for (const row of results) {
        const existing = map.get(row.node_id);
        if (!existing || row.score > existing.score) map.set(row.node_id, row);
    }
    return [...map.values()].sort((a, b) => b.score - a.score);
}

function blobToFloatArray(blob) {
    if (!blob) return [];
    const buffer = Buffer.isBuffer(blob) ? blob : Buffer.from(blob);
    return new Float32Array(buffer.buffer, buffer.byteOffset, Math.floor(buffer.byteLength / 4));
}

function cosineSimilarity(a, b) {
    const length = Math.min(a.length, b.length);
    if (!length) return 0;
    let dot = 0;
    let aNorm = 0;
    let bNorm = 0;
    for (let i = 0; i < length; i++) {
        dot += a[i] * b[i];
        aNorm += a[i] * a[i];
        bNorm += b[i] * b[i];
    }
    if (!aNorm || !bNorm) return 0;
    return dot / (Math.sqrt(aNorm) * Math.sqrt(bNorm));
}

function normalizeRecency(timestamp) {
    if (!timestamp) return 0;
    const ageDays = Math.max(0, (Date.now() - Number(timestamp)) / 86400000);
    return 1 / (1 + ageDays);
}

function projectKey(filePath) {
    const parts = String(filePath || "").split(/[\\/]+/).filter(Boolean);
    return parts.length >= 2 ? parts.slice(0, -1).pop() : parts[0] || "";
}

function countBy(values) {
    return values.reduce((acc, value) => {
        acc[value] = (acc[value] || 0) + 1;
        return acc;
    }, {});
}

function toSearchResult(item) {
    return {
        id: item.node_id,
        title: item.name || path.basename(item.path || ""),
        path: item.path,
        summary: item.summary,
        similarity: Number((item.fused_score || item.score || 0).toFixed(4)),
        confidence: item.matched_paths?.join(", ") || item.source || "local",
    };
}

function toSource(item) {
    return {
        path: item.path,
        name: item.name || path.basename(item.path || ""),
        summary: item.summary,
        last_accessed: formatRelativeTime(item.last_accessed_ts || item.modified_ts),
        deleted: Boolean(item.is_deleted),
        deleted_at: item.deleted_ts ? new Date(item.deleted_ts).toISOString() : null,
        passage: String(item.passage || "").slice(0, 700),
        score: item.fused_score || item.score || 0,
    };
}

function formatRelativeTime(timestamp) {
    if (!timestamp) return "unknown";
    const diff = Date.now() - Number(timestamp);
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes} minutes ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hours ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} days ago`;
    return new Date(Number(timestamp)).toLocaleDateString();
}

function withTimeout(promise, ms, fallback) {
    return Promise.race([
        promise,
        new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
    ]);
}
