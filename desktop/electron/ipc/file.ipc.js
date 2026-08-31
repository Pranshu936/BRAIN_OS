import { ipcMain, dialog, shell } from "electron";
import fs from "fs";
import path from "path";
import os from "os";
import { scanFile, scanImage } from "../../services/file_system/scanner.js";
import { getAllNodes, getNodeDetails, getIndexedFilesCount, getImages, getImagesCount } from "../../services/file_system/file.js";

const GENERATED_DIR_NAMES = new Set([
    "__pycache__", ".cache", ".electron", ".git", ".gradle", ".next",
    ".npm", ".parcel-cache", ".pnpm-store", ".pytest_cache", ".turbo",
    ".vscode", "build", "cache", "coverage", "dist", "indexeddb",
    "leveldb", "log", "logs", "node_modules", "out", "target", "temp", "tmp",
]);

const NOISY_EXTENSIONS = new Set([
    ".bak", ".cache", ".crdownload", ".db", ".db-journal", ".download",
    ".dmp", ".idx", ".indexeddb", ".journal", ".ldb", ".lock", ".log",
    ".part", ".sqlite", ".sqlite3", ".swp", ".tmp", ".vscdb", ".vscdb-journal",
]);

const NOISY_FILE_NAMES = new Set(["desktop.ini", "thumbs.db"]);

const NOISY_FILE_PREFIXES = [
    "manifest", "network persistent state", "quotamanager", "secure preferences",
];

const PLATFORM_PROFILE_DIR_NAMES = {
    win32:  ["AppData", "Application Data", "Cookies", "Local Settings", "NetHood", "PrintHood", "Recent", "SendTo", "Start Menu", "Templates"],
    darwin: ["Library"],
    linux:  ["snap"],
};

function isHiddenSegment(segment) {
    return segment.length > 1 && segment.startsWith(".");
}

function isGeneratedOrHiddenDir(dirName) {
    const lower = dirName.toLowerCase();
    return isHiddenSegment(dirName) || GENERATED_DIR_NAMES.has(lower);
}

function isNoisyFile(filePath) {
    const lowerPath = filePath.toLowerCase();
    const lowerName = path.basename(lowerPath);
    return (
        NOISY_EXTENSIONS.has(path.extname(lowerName)) ||
        NOISY_FILE_NAMES.has(lowerName) ||
        NOISY_FILE_PREFIXES.some((prefix) => lowerName.startsWith(prefix))
    );
}

function getProfileIgnoreDirs(home) {
    const names = PLATFORM_PROFILE_DIR_NAMES[process.platform] || [];
    return new Set(names.map((n) => path.join(home, n).toLowerCase()));
}

const TEXT_EXTENSIONS = new Set([
    ".txt", ".md", ".py", ".js", ".ts", ".tsx", ".jsx",
    ".java", ".c", ".cpp", ".h", ".hpp", ".html", ".css",
    ".json", ".xml", ".yml", ".yaml", ".sh", ".bat",
]);

const IMAGE_EXTENSIONS = new Set([
    ".png", ".jpg", ".jpeg", ".gif", ".tif", ".tiff", ".bmp", ".pdf",
])

export function registerFileIPC() {
    let isScanCancelled = false;

    ipcMain.handle("cancel-scan", () => {
        isScanCancelled = true;
        return { success: true };
    });

    ipcMain.handle("get-desktop-files", async (event) => {
        // ── 1. Ask the user to pick a directory ───────────────
        const { canceled, filePaths } = await dialog.showOpenDialog({
            properties: ["openDirectory"],
        });

        if (canceled) return { canceled: true, scanned: 0, failed: 0 };

        isScanCancelled = false;
        const rootDir = filePaths[0];
        const stack   = [rootDir];
        const visited = new Set();
        const profileIgnoreDirs = getProfileIgnoreDirs(os.homedir());

        const filesToScan = [];

        // ── 2. Walk the directory tree (First pass to collect files) ───────────
        while (stack.length) {
            if (isScanCancelled) {
                return { canceled: true, root: rootDir, scanned: 0, failed: 0 };
            }
            const currentDir = stack.pop();
            if (visited.has(currentDir)) continue;
            visited.add(currentDir);

            let entries;
            try {
                entries = fs.readdirSync(currentDir, { withFileTypes: true });
            } catch {
                continue;
            }

            for (const entry of entries) {
                const fullPath = path.join(currentDir, entry.name);

                if (entry.isDirectory()) {
                    // Skip hidden, generated, and OS-profile directories
                    if (isGeneratedOrHiddenDir(entry.name)) continue;
                    if (profileIgnoreDirs.has(fullPath.toLowerCase())) continue;
                    stack.push(fullPath);
                } else if (entry.isFile()) {
                    // Skip noisy / system-generated files
                    if (isNoisyFile(fullPath)) continue;

                    const ext = path.extname(entry.name).toLowerCase();
                    const isTextFile = TEXT_EXTENSIONS.has(ext);
                    const isImageFile = IMAGE_EXTENSIONS.has(ext);
                    if (!isTextFile && !isImageFile) continue;

                    filesToScan.push({ fullPath, isImageFile });
                }
            }
        }

        if (isScanCancelled) {
            return { canceled: true, root: rootDir, scanned: 0, failed: 0 };
        }

        let scanned = 0;
        let failed  = 0;
        const total = filesToScan.length;

        // ── 3. Process collected files ──────────────────────────────────────────
        for (let i = 0; i < total; i++) {
            if (isScanCancelled) {
                return { canceled: true, root: rootDir, scanned, failed };
            }

            const fileInfo = filesToScan[i];
            try {
                const result = fileInfo.isImageFile
                    ? await scanImage(fileInfo.fullPath)
                    : await scanFile(fileInfo.fullPath);
                if (result) {
                    scanned++;
                }
            } catch (err) {
                console.error(`[file.ipc] Failed to scan ${fileInfo.fullPath}:`, err.message);
                failed++;
            }

            // Report progress
            const progress = total > 0 ? Math.round(((i + 1) / total) * 100) : 100;
            const currentFile = fileInfo.fullPath;
            if (event && event.sender) {
                event.sender.send("scan-progress", { progress, scanned, total, currentFile });
            }
        }

        // ── 4. Return a summary (plain serialisable object) ────
        return { canceled: false, root: rootDir, scanned, failed };
    });

    ipcMain.handle("open-file", async (_event, filePath) => {
        const errorMessage = await shell.openPath(filePath);

        if (errorMessage) {
            return { success: false, error: errorMessage };
        }
        return { success: true };
    });

    ipcMain.handle("get-all-nodes", async () => {
        try {
            const nodes = getAllNodes();
            return { success: true, nodes };
        } catch (error) {
            console.error("Failed to get all nodes:", error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle("get-node-details", async (_event, nodeId) => {
        try {
            const details = getNodeDetails(nodeId);
            return { success: true, details };
        } catch (error) {
            console.error("Failed to get node details:", error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle("get-indexed-files-count", async () => {
        try {
            const count = getIndexedFilesCount();
            return { success: true, count };
        } catch (error) {
            console.error("Failed to get indexed files count:", error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle("get-images", async () => {
        try {
            const images = getImages();
            return { success: true, images };
        } catch (error) {
            console.error("Failed to get images:", error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle("get-images-count", async () => {
        try {
            const count = getImagesCount();
            return { success: true, count };
        } catch (error) {
            console.error("Failed to get images count:", error);
            return { success: false, error: error.message };
        }
    });
}
