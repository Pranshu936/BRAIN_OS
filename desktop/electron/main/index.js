import "dotenv/config";
import { app } from "electron";
import { createWindow, createSpotlightWindow, toggleSpotlightWindow } from "./window.js";
import { registerAuthIPC } from "../ipc/auth.ipc.js";
import { registerSemanticIPC } from "../ipc/semantic.ipc.js";
import { registerFileIPC } from "../ipc/file.ipc.js";
import { handleDeepLink } from "../Oauth/deepLinkHandler.js";
import { registerAgentIPC } from "../ipc/agent.js";
import { registerStartup } from "./startup.js";
import { installHook } from "../../lib/terminal/installShellHook.js";
import { ensureAgentRunning } from "../daemon/ensureAgent.js";
import { replayMissedScans, startScanQueueWatcher } from "../../lib/file_scanner/logs.js";
import { syncFileSystem } from "../../lib/file_scanner/fs_node.js";
import { registerSessionIPC } from "../ipc/sessions.js";
import { registerSpotlightShortcut } from "../shortcut/spotlight.shortcut.js";

// app.setAsDefaultProtocolClient("BRAINOS")

app.commandLine.appendSwitch(
  "enable-features",
  "GlobalShortcutsPortal"
);

app.on("open-url", (event, url) => {
  event.preventDefault();
  handleDeepLink(url);
});

app.whenReady().then(async () => {
  try {
    const isBackgroundStartup = process.argv.includes("--background-startup");

    // 1. Install terminal hook
    await installHook();

    // 2. Register startup with OS (idempotent — safe every run)
    registerStartup();

    // 3. One-time agent health check — launch or fix if broken
    const agentStatus = await ensureAgentRunning();
    console.log("[BrainOS] agent status:", agentStatus);

    // 4. Scan files that were created while the app was closed
    await replayMissedScans();

    // 5. Watch for new files created while the app is running
    startScanQueueWatcher();

    // 6. Sync all local files to the database
    await syncFileSystem();

    if (isBackgroundStartup) {
      app.quit();
      return;
    }

    // 7. Register all IPC handlers
    registerAuthIPC();
    registerSemanticIPC();
    registerFileIPC();
    registerAgentIPC();
    registerSessionIPC();
    // startGoogleAuth();

    // Spotlight window — global shortcut toggle
    registerSpotlightShortcut(toggleSpotlightWindow);
    // Pre-create the window so first trigger is instant
    createSpotlightWindow();

    // 8. Create main window
    createWindow();
  } catch (err) {
    console.warn("[BrainOS] App ready failed:", err.message);
  }
});

// On macOS, clicking the dock icon re-creates the window if closed
app.on("activate", async () => {
  const { BrowserWindow } = await import("electron");
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
}); 
