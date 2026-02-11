import { Pool } from "pg";

const POSTGRES_PORT = process.env.POSTGRES_PORT;

const pool = new Pool({
    host: "localhost",
    port: POSTGRES_PORT,
    user: "brainos",
    database: "brainos"
});

function preprocessText(text) {
    return text.toLowerCase().trim().toLowerCase().split(" ").join(" ");
}

const THRESHOLD = 0.3;
const MODEL_URL = process.env.MODEL_URL;

async function modelCall(url, content) {
    console.log("Fetching URL:", url);
    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ content })
        });

        if (!response.ok) {
            console.error(`HTTP error! status: ${response.status}`);
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error("Fetch error:", error);
        throw error;
    }
}

export async function insertNote(title, content, path) {
    try {

        const clean = preprocessText(content);

        const summaryRes = await modelCall(MODEL_URL + "infer", clean);
        const summary = summaryRes.summary;

        const embeddingRes = await modelCall(MODEL_URL + "embed", summary);
        const embedding = JSON.stringify(embeddingRes.embedding);

        await pool.query(
            "INSERT INTO notes (file_name, summary, embedding, path) VALUES ($1, $2, $3, $4)",
            [title, summary, embedding, path]
        );

        return { success: true, message: "Note inserted successfully" };
    } catch (error) {
        return { success: false, message: "Error inserting note: " + error };
    }
}

export async function insertNotesBatch(notes) {
    try {
        console.log("Inserting notes in batch: ", notes);
        for (const note of notes) {
            const res = await insertNote(note.title, note.content, note.path);
            if (!res.success) return res;
            console.log("Note inserted successfully: ", note.title);
        }
        return { success: true, message: "Notes inserted successfully" };
    } catch (error) {
        return { success: false, message: "Error inserting note batch: " + error };
    }
}

export async function searchNotes(query, top_k = 5) {
    try {
        const clean = preprocessText(query);
        const embeddingRes = await modelCall(MODEL_URL + "embed", clean);
        const embedding = embeddingRes.embedding;

        try {
            const result = await pool.query(
                "SELECT *, embedding <=> $1 as distance FROM notes ORDER BY embedding <=> $1 LIMIT $2",
                [JSON.stringify(embedding), top_k]
            );

            const res = result.rows.filter((row) => (1 - row.distance) > THRESHOLD).map((row) => ({
                file: row.file_name,
                path: row.path,
                similarity: Math.round((1 - row.distance) * 100) / 100,
                summary: row.summary || ""
            }));

            if (!res.length) {
                return { success: false, message: "No matches found" };
            }
            return { success: true, message: "Success", results: res };

        } catch (dbError) {
            // Check for specific vector-related errors
            if (dbError.message.includes("operator does not exist") ||
                dbError.message.includes("vector") ||
                dbError.message.includes("type \"vector\" does not exist")) {

                console.warn("Vector search failed, falling back to manual JS search:", dbError.message);

                // Fallback: Fetch all notes and compute similarity manually
                const result = await pool.query("SELECT * FROM notes");
                const notes = result.rows;

                const scoredNotes = notes.map(note => {
                    let noteEmbedding;
                    try {
                        // Handle if embedding is already an array or a JSON string
                        noteEmbedding = typeof note.embedding === 'string'
                            ? JSON.parse(note.embedding)
                            : note.embedding;
                    } catch {
                        console.warn("Failed to parse embedding for note:", note.id);
                        return null;
                    }

                    if (!Array.isArray(noteEmbedding)) return null;

                    const similarity = cosineSimilarity(embedding, noteEmbedding);
                    return {
                        ...note,
                        similarity,
                        distance: 1 - similarity // Mock distance for consistency
                    };
                })
                    .filter(n => n !== null && n.similarity > THRESHOLD)
                    .sort((a, b) => b.similarity - a.similarity)
                    .slice(0, top_k);


                const res = scoredNotes.map((row) => ({
                    file: row.file_name,
                    path: row.path,
                    similarity: Math.round(row.similarity * 100) / 100,
                    summary: row.summary || ""
                }));

                if (!res.length) {
                    return { success: false, message: "No matches found (manual search)" };
                }
                return { success: true, message: "Success", results: res };
            }

            throw dbError; // Re-throw other errors
        }

    } catch (error) {
        return { success: false, message: "Error searching notes: " + error };
    }
}

function cosineSimilarity(vecA, vecB) {
    if (vecA.length !== vecB.length) return 0;
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
