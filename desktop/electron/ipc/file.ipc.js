import { ipcMain } from "electron";
import dialog from "electron";
import fs from "fs";
import path from "path";
import shell from "electron";

export function registerFileIPC() {
    ipcMain.handle("get-desktop-files", async () => {
        const { canceled, filePaths } = await dialog.showOpenDialog({
            properties: ["openDirectory"],
        });

        if (canceled) return null;

        const TEXT_EXTENSIONS = new Set([
            ".txt",
            ".md",
            ".py",
            ".js",
            ".ts",
            ".tsx",
            ".jsx",
            ".java",
            ".c",
            ".cpp",
            ".h",
            ".hpp",
            ".html",
            ".css",
            ".json",
            ".xml",
            ".yml",
            ".yaml",
            ".sh",
            ".bat",
        ]);

        const results = [];
        const stack = [filePaths[0]];
        const visited = new Set();

        while (stack.length) {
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
                    stack.push(fullPath);
                } else if (entry.isFile()) {
                    const ext = path.extname(entry.name).toLowerCase();
                    if (TEXT_EXTENSIONS.has(ext)) {
                        try {
                            const content = fs.readFileSync(fullPath, "utf-8");
                            results.push({
                                title: entry.name,
                                path: fullPath,
                                content: content,
                            });
                        } catch (err) {
                            console.error(`Failed to read ${fullPath}:`, err);
                        }
                    }
                }
            }
        }

        return results;
    });

    ipcMain.handle('open-file', async (event, filePath) => {

        const dir = path.dirname(filePath);

        const errorMessage = await shell.openPath(dir);

        if (errorMessage) {
            return { success: false, error: errorMessage };
        }

        return { success: true };
    })
}