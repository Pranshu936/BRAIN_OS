import "dotenv/config";
import { app } from "electron";
import { createWindow } from "./window.js";
import { registerAuthIPC } from "../ipc/auth.ipc.js";
import { registerSemanticIPC } from "../ipc/semantic.ipc.js";
import { registerFileIPC } from "../ipc/file.ipc.js";
// import { startGoogleAuth } from "../Oauth/googleAuth.js";
import { handleDeepLink } from "../Oauth/deepLinkHandler.js";
import { installHook } from "../../lib/installShellHook.js";
import { startCommandServer } from "./commandServer.js";
import { setupLogger } from "../../lib/setupLogger.js";
import express from "express";
import pairRouter from "../api/pair.js";
import { backendRequest } from "../../lib/BackendRequest.ts";
import { watcherIPC, startGlobalWatcher } from "../ipc/watcher.js";

const LOCAL_PORT = 3456;

// app.setAsDefaultProtocolClient("BRAINOS")

app.on("open-url", (event, url) => {
  event.preventDefault();
  handleDeepLink(url);
});

app.whenReady().then(async () => {
  registerAuthIPC();
  registerSemanticIPC();
  registerFileIPC();
  watcherIPC();
  await startGlobalWatcher();
  // startGoogleAuth()

  // --- Terminal capture setup (non-fatal) ---
  try {
    setupLogger();
  } catch (err) {
    console.warn("[BrainOS] setupLogger failed:", err.message);
  }

  try {
    installHook();
  } catch (err) {
    console.warn("[BrainOS] installHook failed:", err.message);
  }

  startCommandServer(async (event) => {
    console.log("event", event);

    try {
      const response = await backendRequest(
        "/api/v1/context/terminal",
        "POST",
        {
          command: event.command,
          exit_code: String(event.exitCode),
          cwd: event.cwd,
          timestamp: event.timestamp,
          user_id: "user_id",
        },
      );

      if (response.ok) {
        const data = await response.json();
        console.log("Terminal context saved:", data);
      } else {
        console.warn(
          "[BrainOS] Failed to save terminal context:",
          response.status,
          await response.text(),
        );
      }
    } catch (err) {
      console.warn("[BrainOS] Failed to save terminal context:", err.message);
    }
  });

  createWindow();

  // http request for the Browser Extension
  const server = express();
  server.use("/api", pairRouter);

  server.listen(LOCAL_PORT, () => {
    console.log(`Server running on port ${LOCAL_PORT}`);
  });
});
