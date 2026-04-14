import watcher from "@parcel/watcher";
import os from "os";
import fs from "fs";
import path from "path";
import { insertFileEvent } from "./file_event.js";
import { BRAINOS_DIR } from "../paths.js";

let subscription = null;
let activeLogFile = null;
let broadcastEvent = null;

function defaultLogFile() {
  return path.join(BRAINOS_DIR, "file-activity.log");
}

function resolveLogFile() {
  return activeLogFile || defaultLogFile();
}

function normalizePath(inputPath) {
  const resolved = path.resolve(inputPath);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function isPathInside(candidatePath, parentPath) {
  const candidate = normalizePath(candidatePath);
  const parent = normalizePath(parentPath);
  return candidate === parent || candidate.startsWith(`${parent}${path.sep}`);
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

export async function startGlobalWatcher(options = {}) {
  if (subscription) return;

  const home = os.homedir();
  activeLogFile = options.logFile || defaultLogFile();
  broadcastEvent = typeof options.broadcast === "function" ? options.broadcast : null;
  const ignoredExactPaths = [resolveLogFile()].filter(fs.existsSync);

  const ignoreDirs = [
    BRAINOS_DIR,
    ...getSystemIgnoreDirs(home),
  ].filter(fs.existsSync);

  try {
    subscription = await watcher.subscribe(
      home,
      (err, events) => {
        if (err) return console.error("[WATCHER ERROR]", err.message);

        events.forEach((event) => {
          // Runtime safety net — catches anything that slipped past ignore list
          const isIgnored = ignoreDirs.some((dir) =>
            isPathInside(event.path, dir)
          );
          if (isIgnored) return;

          if (ignoredExactPaths.some((ignoredPath) => normalizePath(event.path) === normalizePath(ignoredPath))) {
            return;
          }

          // Filter noisy file types
          if (isNoisyFile(event.path)) return;

          const entry = {
            type: normalizeEvent(event.type),
            path: event.path,
            name: path.basename(event.path),
            dir: path.dirname(event.path),
            timestamp_ms: Date.now(),
          };

          try {
            insertFileEvent(entry);
          } catch (err) {
            console.error("[WATCHER DB ERROR]", err.message);
          }
          if (broadcastEvent) {
            broadcastEvent("watch:event", entry);
          }
        });
      },
      { ignore: ignoreDirs },
    );

    console.log(`[WATCHER] Started on ${process.platform} → ${home}`);
    console.log(`[WATCHER] Ignoring ${ignoreDirs.length} directories`);

  } catch (err) {
    subscription = null;
    console.error("[WATCHER] Failed to start:", err.message);
    throw err;
  }
}

export async function stopGlobalWatcher() {
  if (subscription) {
    await subscription.unsubscribe();
    subscription = null;
    broadcastEvent = null;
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

export function isWatcherRunning() {
  return subscription !== null;
}
