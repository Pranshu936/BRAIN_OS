import "dotenv/config";
import { app } from "electron";
import { createWindow } from "./window.js";
import { registerAuthIPC } from "../ipc/auth.ipc.js";
import { registerSemanticIPC } from "../ipc/semantic.ipc.js";
import { registerFileIPC } from "../ipc/file.ipc.js";
import { handleDeepLink } from "../Oauth/deepLinkHandler.js";
import { installHook } from "../../lib/installShellHook.js";
import { startCommandWatcher, replayMissedEvents } from "../../lib/commandWatcher.js";
import { startLogRotationService, stopLogRotationService } from "../../lib/logRotation.js";
import { backendRequest } from "../../lib/BackendRequest.ts";
import { getLastSeenTimestamp, saveLastSeenTimestamp } from "../../lib/lastSeen.js";
import express from "express";
import pairRouter from "../api/pair.js";

const LOCAL_PORT = 3456;

// ─── Deep link handler ────────────────────────────────────────────────────
app.on("open-url", (event, url) => {
    event.preventDefault();
    handleDeepLink(url);
});

// ─── Main startup ─────────────────────────────────────────────────────────
app.whenReady().then(async () => {

    // 1. Register IPC handlers first (renderer may need them immediately)
    registerAuthIPC();
    registerSemanticIPC();
    registerFileIPC();

    // 2. Install shell hooks (non-fatal — user may not have a shell yet)
    try {
        await installHook();
    } catch (err) {
        console.warn("[BrainOS] installHook failed:", err.message);
    }

    // 3. Send any commands that arrived while the app was closed
    //    ⚠️  await the replay so _cursor is set to EOF before the watcher starts.
    try {
        const lastSeen = await getLastSeenTimestamp();
        await replayMissedEvents(
            (event) => sendToBackend(event),
            lastSeen
        );
    } catch (err) {
        console.warn("[BrainOS] replayMissedEvents failed:", err.message);
    }

    // 4. Start watching for new commands in real time
    const watcher = startCommandWatcher((event) => sendToBackend(event));

    // 5. Start log rotation background service
    startLogRotationService();

    // 6. Open the main window
    createWindow();

    // 7. Start the local HTTP server for browser extension pairing
    const server = express();
    server.use("/api", pairRouter);
    server.listen(LOCAL_PORT, () => {
        console.log(`[BrainOS] Local server running on port ${LOCAL_PORT}`);
    });

    // ─── Teardown ─────────────────────────────────────────────────────────
    app.on("before-quit", async () => {
        watcher.stop();
        stopLogRotationService();
        // Persist the current time so next launch knows what to replay from
        await saveLastSeenTimestamp(Date.now());
    });
});

// ─── Backend sender ───────────────────────────────────────────────────────
/**
 * Ship a single terminal event to your backend.
 * Retries once after 3 s on network failure — keeping it simple and
 * non-blocking. A proper retry queue can be added later.
 */
async function sendToBackend(event, isRetry = false) {
    try {
        const response = await backendRequest("/api/v1/context/terminal", "POST", {
            command:    event.command,
            exit_code:  String(event.exitCode),
            cwd:        event.cwd,
            timestamp:  event.timestamp,
            user_id:    "user_id", // replace with real auth user id
        });

        if (response.ok) {
            const data = await response.json();
            console.log("[BrainOS] Terminal event saved:", data);
            await saveLastSeenTimestamp(event.timestamp);
        } else {
            console.warn("[BrainOS] Backend rejected event:", response.status, await response.text());
        }
    } catch (err) {
        console.warn("[BrainOS] Failed to send terminal event:", err.message);
        if (!isRetry) {
            setTimeout(() => sendToBackend(event, true), 3000);
        }
    }
}