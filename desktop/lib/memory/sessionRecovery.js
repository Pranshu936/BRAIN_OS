import fs from "fs";
import path from "path";
import { closeSession } from "./sessionStore.js";
import { postSession as defaultPostSession } from "./postSession.js";
import { MEMORY_SESSION, TRASH } from "../paths.js";

function sessionFiles() {
    fs.mkdirSync(MEMORY_SESSION, { recursive: true });
    return fs.readdirSync(MEMORY_SESSION)
        .filter((name) => name.endsWith(".json"))
        .map((name) => path.join(MEMORY_SESSION, name));
}

function readPayload(filePath) {
    const raw = fs.readFileSync(filePath, "utf8");
    const payload = JSON.parse(raw);
    return { ...payload, session: payload.session ?? payload };
}

function writePayload(filePath, payload) {
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), "utf8");
}

function normalizeSession(session, filePath) {
    return {
        ...session,
        dirs: Array.isArray(session.dirs) ? session.dirs : [...(session.dirs ?? [])],
        files: Array.isArray(session.files) ? session.files : [...(session.files ?? [])],
        events: Array.isArray(session.events) ? session.events : [],
        sessionFilePath: filePath,
    };
}

function eventTimestamp(event) {
    const timestamp = Number(event?.timestamp_ms ?? event?.timestamp);
    return Number.isFinite(timestamp) ? timestamp : 0;
}

function closeRecoveredSession(filePath, payload) {
    const session = normalizeSession(payload.session, filePath);
    const latestEventAt = session.events.reduce((latest, event) => {
        return Math.max(latest, eventTimestamp(event));
    }, 0);
    const fallbackEndedAt = Math.max(Date.now(), Number(session.startedAt ?? 0));
    const endedAt = latestEventAt > 0
        ? Math.max(latestEventAt + 1, Number(session.startedAt ?? 0))
        : fallbackEndedAt;
    const dominantDir = session.dominantDir ?? session.dirs[0] ?? null;
    const closed = {
        ...session,
        endedAt,
        reason: session.reason ?? "recovered",
        dominantDir,
        prevSessionId: session.prevSessionId ?? null,
    };

    closeSession(closed);
    const updated = {
        ...payload,
        status: "closed",
        closedAt: endedAt,
        recoveredAt: Date.now(),
        session: closed,
    };
    writePayload(filePath, updated);
    return closed;
}

function trashEmptySessionFile(filePath, sessionId) {
    fs.mkdirSync(TRASH, { recursive: true });
    const trashPath = path.join(TRASH, `${sessionId || path.basename(filePath, ".json")}.json`);
    fs.renameSync(filePath, trashPath);
}

export async function recoverMemorySessions({ postSession = defaultPostSession, recoverOpen = true } = {}) {
    let recovered = 0;
    let posted = 0;
    let trashed = 0;

    for (const filePath of sessionFiles()) {
        let payload;
        try {
            payload = readPayload(filePath);
        } catch (err) {
            console.error("[MemoryRecovery] Failed to read session file:", filePath, err.message);
            continue;
        }

        let session = normalizeSession(payload.session, filePath);
        if (!session.id) continue;

        if (!recoverOpen && payload.status === "processing") {
            continue;
        }

        if (!recoverOpen && (payload.status === "open" || !session.endedAt)) {
            continue;
        }

        if (payload.status === "open" || !session.endedAt) {
            session = closeRecoveredSession(filePath, payload);
            recovered += 1;
        }

        if (!session.events.length) {
            trashEmptySessionFile(filePath, session.id);
            trashed += 1;
            continue;
        }

        try {
            await postSession(filePath);
            posted += 1;
        } catch (err) {
            console.error("[MemoryRecovery] postSession failed:", session.id, err.message);
        }
    }

    return { recovered, posted, trashed };
}
