import {
  findNodeByPath,
  insertNode,
} from "./file.js";
import os from "os";
import fs from "fs";
import path from "path";
import { BRAINOS_DIR, INITIAL_FS_SYNC_FILE, SCAN_QUEUE_FILE } from "../paths.js";

function normalizePath(inputPath) {
  const resolved = path.resolve(inputPath);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function isPathInside(candidatePath, parentPath) {
  const candidate = normalizePath(candidatePath);
  const parent = normalizePath(parentPath);
  return candidate === parent || candidate.startsWith(`${parent}${path.sep}`);
}

const PLATFORM_PROFILE_DIR_NAMES = {
  win32: [
    "AppData", "Application Data", "Cookies", "Local Settings", "NetHood", "PrintHood",
    "Recent", "SendTo", "Start Menu", "Templates",
  ],
  darwin: [
    "Library",
  ],
  linux: [
    "snap",
  ],
};

const GENERATED_DIR_NAMES = new Set([
  "__pycache__",
  ".cache",
  ".electron",
  ".git",
  ".gradle",
  ".next",
  ".npm",
  ".parcel-cache",
  ".pnpm-store",
  ".pytest_cache",
  ".turbo",
  ".vscode",
  "build",
  "cache",
  "coverage",
  "dist",
  "indexeddb",
  "leveldb",
  "log",
  "logs",
  "node_modules",
  "out",
  "target",
  "temp",
  "tmp",
]);

const NOISY_EXTENSIONS = [
  ".bak",
  ".cache",
  ".crdownload",
  ".db",
  ".db-journal",
  ".download",
  ".dmp",
  ".idx",
  ".indexeddb",
  ".journal",
  ".ldb",
  ".lock",
  ".log",
  ".part",
  ".sqlite",
  ".sqlite3",
  ".swp",
  ".tmp",
  ".vscdb",
  ".vscdb-journal",
];

const NOISY_FILE_NAMES = new Set([
  "desktop.ini",
  "thumbs.db",
]);

const NOISY_FILE_PREFIXES = [
  "manifest",
  "network persistent state",
  "quotamanager",
  "secure preferences",
];

function splitPathSegments(filePath) {
  return path
    .normalize(filePath)
    .split(path.sep)
    .filter(Boolean);
}

function isHiddenSegment(segment) {
  return segment.length > 1 && segment.startsWith(".");
}

function getProfileIgnoreDirs(home) {
  const dirNames = PLATFORM_PROFILE_DIR_NAMES[process.platform] || [];
  return dirNames.map((dirName) => path.join(home, dirName));
}

function isGeneratedOrHiddenPath(filePath, home) {
  const segments = splitPathSegments(path.relative(home, filePath));

  return segments.some((segment) => {
    const normalizedSegment = segment.toLowerCase();

    return isHiddenSegment(segment) || GENERATED_DIR_NAMES.has(normalizedSegment);
  });
}

function isNoisyFile(filePath) {
  const lowerPath = filePath.toLowerCase();
  const lowerName = path.basename(lowerPath);

  return (
    NOISY_EXTENSIONS.some((extension) => lowerPath.endsWith(extension)) ||
    NOISY_FILE_NAMES.has(lowerName) ||
    NOISY_FILE_PREFIXES.some((prefix) => lowerName.startsWith(prefix))
  );
}

function shouldIgnoreEventPath(filePath, { home, ignoredDirs, ignoredExactPaths }) {
  if (ignoredExactPaths.some((ignoredPath) => normalizePath(filePath) === normalizePath(ignoredPath))) {
    return true;
  }

  if (ignoredDirs.some((dir) => isPathInside(filePath, dir))) {
    return true;
  }

  if (isGeneratedOrHiddenPath(filePath, home)) {
    return true;
  }

  return isNoisyFile(filePath);
}

function isInitialFileSystemSyncComplete() {
  return fs.existsSync(INITIAL_FS_SYNC_FILE);
}

function markInitialFileSystemSyncComplete(result) {
  fs.mkdirSync(path.dirname(INITIAL_FS_SYNC_FILE), { recursive: true });
  fs.writeFileSync(
    INITIAL_FS_SYNC_FILE,
    JSON.stringify({
      status: "complete",
      completed_at: Date.now(),
      ...result,
    }, null, 2),
    "utf8",
  );
}

export const syncFileSystem = async () => {
  if (isInitialFileSystemSyncComplete()) {
    console.log("[FS Sync] Initial file-system sync already complete. Skipping.");
    return { skipped: true, inserted: 0, visited: 0 };
  }

  const home = os.homedir();
  const ignoredExactPaths = [SCAN_QUEUE_FILE].filter(fs.existsSync);
  const ignoredDirs = [
    BRAINOS_DIR,
    ...getProfileIgnoreDirs(home),
  ].filter(fs.existsSync);

  const stack = [home];
  let visited = 0;
  let inserted = 0;
  let skipped = 0;
  let failed = 0;

  console.log(`[FS Sync] Starting initial file-system sync from ${home}`);

  while (stack.length > 0) {
    const currentPath = stack.pop();
    if (!currentPath) continue;

    if (shouldIgnoreEventPath(currentPath, { home, ignoredDirs, ignoredExactPaths })) {
      skipped += 1;
      continue;
    }

    let stat;
    try {
      stat = fs.lstatSync(currentPath);
    } catch {
      failed += 1;
      continue;
    }

    if (stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile())) {
      skipped += 1;
      continue;
    }

    visited += 1;

    if (stat.isFile()) {
      try {
        if (!findNodeByPath(currentPath)) {
          insertNode(currentPath);
          inserted += 1;
        }
      } catch (err) {
        failed += 1;
        console.warn(`[FS Sync] Failed to insert ${currentPath}:`, err.message);
      }
    }

    if (!stat.isDirectory()) continue;

    let entries = [];
    try {
      entries = fs.readdirSync(currentPath, { withFileTypes: true });
    } catch {
      failed += 1;
      continue;
    }

    for (const entry of entries) {
      const childPath = path.join(currentPath, entry.name);
      if (!shouldIgnoreEventPath(childPath, { home, ignoredDirs, ignoredExactPaths })) {
        stack.push(childPath);
      }
    }

    if (visited % 1000 === 0) {
      await new Promise((resolve) => setImmediate(resolve));
    }
  }

  const result = { skipped: false, inserted, visited, ignored: skipped, failed };
  markInitialFileSystemSyncComplete(result);
  console.log(`[FS Sync] Complete. visited=${visited} inserted=${inserted} skipped=${skipped} failed=${failed}`);

  return result;
}
