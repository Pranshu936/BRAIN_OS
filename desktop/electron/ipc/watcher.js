import { ipcMain, app, BrowserWindow } from "electron";
import watcher from "@parcel/watcher";
import os from "os";
import fs from "fs";
import path from "path";

let subscription = null;

function getLogFile() {
  return path.join(app.getPath("userData"), "file-activity.log");
}

function broadcastToWindows(channel, data) {
  BrowserWindow.getAllWindows().forEach((win) => {
    if (!win.isDestroyed()) win.webContents.send(channel, data);
  });
}

function persistEvent(entry) {
  fs.appendFile(getLogFile(), JSON.stringify(entry) + "\n", () => {});
}

function findNodeModuleDirs(rootPath, depth = 0) {
  if (depth > 4) return [];
  const results = [];
  try {
    const entries = fs.readdirSync(rootPath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const fullPath = path.join(rootPath, entry.name);
      if (entry.name === "node_modules") {
        results.push(fullPath);
      } else if (!entry.name.startsWith(".")) {
        results.push(...findNodeModuleDirs(fullPath, depth + 1));
      }
    }
  } catch {
    // skip unreadable dirs
  }
  return results;
}

// ─── Platform-specific system dirs to ignore ─────────────────────────────────
function getSystemIgnoreDirs(home) {
  const platform = process.platform;

  if (platform === "win32") {
    return [
      path.join(home, "AppData"),              // blocks Chrome, WhatsApp, OMEN, all app noise
      path.join(home, "AppData", "Local"),
      path.join(home, "AppData", "Roaming"),
      path.join(home, "AppData", "LocalLow"),
    ];
  }

  if (platform === "darwin") {
    return [
      path.join(home, "Library"),              // macOS equivalent of AppData
      path.join(home, ".Trash"),
      path.join(home, ".cache"),
    ];
  }

  // Linux
  return [
    path.join(home, ".config"),
    path.join(home, ".cache"),
    path.join(home, ".local"),
    path.join(home, ".npm"),
    path.join(home, ".vscode"),
    path.join(home, ".mozilla"),
    path.join(home, ".electron"),
    path.join(home, ".dbus"),
    path.join(home, ".thumbnails"),
    path.join(home, ".var"),
    path.join(home, "snap"),
    path.join(home, ".gradle"),
    path.join(home, ".android"),
    path.join(home, ".docker"),
    path.join(home, ".kube"),
    path.join(home, ".ssh"),
  ];
}

// ─── Filter noisy file extensions at runtime ─────────────────────────────────
function isNoisyFile(filePath) {
  const noisyExtensions = [
    ".tmp", ".log", ".lock", ".ldb",
    ".journal", ".vscdb", ".vscdb-journal",
    ".indexeddb", ".leveldb",
  ];

  const noisyNames = [
    "QuotaManager", "QuotaManager-journal",
    "Network Persistent State",
    "Secure Preferences",
    "MANIFEST",
  ];

  const name = path.basename(filePath);

  return (
    noisyExtensions.some((e) => filePath.endsWith(e)) ||
    noisyNames.some((n) => name.startsWith(n))
  );
}

export async function startGlobalWatcher() {
  if (subscription) return;

  const home = os.homedir();
  const LOG_DIR = path.dirname(getLogFile());

  const ignoreDirs = [
    LOG_DIR,
    ...getSystemIgnoreDirs(home),
    ...findNodeModuleDirs(home),
  ].filter(fs.existsSync);

  try {
    subscription = await watcher.subscribe(
      home,
      (err, events) => {
        if (err) return console.error("[WATCHER ERROR]", err.message);

        events.forEach((event) => {
          // Runtime safety net — catches anything that slipped past ignore list
          const isIgnored = ignoreDirs.some((dir) =>
            event.path.startsWith(dir)
          );
          if (isIgnored) return;

          // Filter noisy file types
          if (isNoisyFile(event.path)) return;

          const entry = {
            type: normalizeEvent(event.type),
            path: event.path,
            name: path.basename(event.path),
            dir: path.dirname(event.path),
            time: new Date().toISOString(),
          };

          persistEvent(entry);
          broadcastToWindows("watch:event", entry);
        });
      },
      { ignore: ignoreDirs },
    );

    console.log(`[WATCHER] Started on ${process.platform} → ${home}`);
    console.log(`[WATCHER] Ignoring ${ignoreDirs.length} directories`);

  } catch (err) {
    console.error("[WATCHER] Failed to start:", err.message);
  }
}

export async function stopGlobalWatcher() {
  if (subscription) {
    await subscription.unsubscribe();
    subscription = null;
    console.log("[WATCHER] Stopped");
  }
}

function normalizeEvent(type) {
  switch (type) {
    case "create": return "CREATED";
    case "update": return "MODIFIED";
    case "delete": return "DELETED";
    default:       return type.toUpperCase();
  }
}

export function watcherIPC() {
  ipcMain.handle("watch:start", async () => {
    await startGlobalWatcher();
    return "Watcher started";
  });

  ipcMain.handle("watch:stop", async () => {
    await stopGlobalWatcher();
    return "Watcher stopped";
  });

  ipcMain.handle("watch:status", () => ({
    running: subscription !== null,
    platform: process.platform,
    logFile: getLogFile(),
  }));

  ipcMain.handle("watch:get-logs", () => {
    try {
      return fs.readFileSync(getLogFile(), "utf-8")
        .trim().split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
        .reverse();
    } catch {
      return [];
    }
  });

  ipcMain.handle("watch:clear-logs", () => {
    fs.writeFileSync(getLogFile(), "");
    return "Logs cleared";
  });
}