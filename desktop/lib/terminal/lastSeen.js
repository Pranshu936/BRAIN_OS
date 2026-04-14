import fs from "fs";
import path from "path";
import { LAST_SEEN_FILE } from "../paths.js";

export async function getLastSeenTimestamp() {
    try {
        const raw = fs.readFileSync(LAST_SEEN_FILE, "utf8");
        const { timestamp } = JSON.parse(raw);
        return typeof timestamp === "number" ? timestamp : 0;
    } catch {
        return 0;
    }
}

export async function saveLastSeenTimestamp(timestampMs) {
    try {
        const file = LAST_SEEN_FILE;
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify({ timestamp: timestampMs }), "utf8");
    } catch (err) {
        console.warn("[BrainOS] Could not save last_seen timestamp:", err.message);
    }
}