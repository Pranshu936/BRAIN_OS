import { Client } from "pg";

const POSTGRES_PORT = "5433";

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
    const client = new Client({
        host: "localhost",
        port: POSTGRES_PORT,
        user: "brainos",
        database: "brainos"
    });

    try {
        await client.connect();

        const clean = preprocessText(content);

        const summaryRes = await modelCall(MODEL_URL + "infer", clean);
        const summary = summaryRes.summary;

        const embeddingRes = await modelCall(MODEL_URL + "embed", clean);
        const embedding = JSON.stringify(embeddingRes.embedding);

        await client.query(
            "INSERT INTO notes (file_name, summary, embedding, path) VALUES ($1, $2, $3, $4)",
            [title, summary, embedding, path]
        );

        await client.end();
        return { success: true, message: "Note inserted successfully" };
    } catch (error) {
        await client.end().catch(() => { });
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
    const client = new Client({
        host: "localhost",
        port: POSTGRES_PORT,
        user: "brainos",
        database: "brainos"
    });

    try {
        await client.connect();

        const clean = preprocessText(query);
        const embeddingRes = await modelCall(MODEL_URL + "embed", clean);
        const embedding = embeddingRes.embedding;

        const result = await client.query(
            "SELECT *, embedding <=> $1 as distance FROM notes ORDER BY embedding <=> $1 LIMIT $2",
            [JSON.stringify(embedding), top_k]
        );

        const res = result.rows.filter((row) => (1 - row.distance) > THRESHOLD).map((row) => ({
            file: row.file_name,
            path: row.path,
            similarity: Math.round((1 - row.distance) * 100) / 100,
            summary: row.summary || ""
        }));

        await client.end();

        if (!res.length) {
            return { success: false, message: "No matches found" };
        }
        return { success: true, message: "Success", results: res };
    } catch (error) {
        await client.end().catch(() => { });
        return { success: false, message: "Error searching notes: " + error };
    }
}
