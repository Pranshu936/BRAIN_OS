import { ipcMain, shell } from "electron";
import { spawn } from "child_process";
import { getApps } from "../../lib/spotlight/app.cache.js";
import { searchApps } from "../../lib/spotlight/fuse.js";

function parseExec(execString) {
    return execString
        .replace(/%[fFuUdDnNickvm]/g, "")
        .trim()
        .split(/\s+/);
}

export function registerSpotlightIPC() {
    ipcMain.handle("spotlight:search-apps", async (_, query) => {
        try {
            const filtered = searchApps(query);
            return filtered;
        } catch (err) {
            console.error("[Spotlight] Failed to search apps:", err);
            return [];
        }
    });

    ipcMain.handle("spotlight:execute-app", async (_, appOrId) => {
        try {
            let app;
            if (typeof appOrId === "string") {
                app = getApps().find((a) => a.id === appOrId);
            } else {
                app = appOrId;
            }

            if (!app || !app.exec) {
                return false;
            }

            if (process.platform === "win32" || process.platform === "darwin") {
                await shell.openPath(app.exec);
                return true;
            }

            const parts = parseExec(app.exec);
            const command = parts[0];
            const args = parts.slice(1);

            const child = spawn(command, args, {
                detached: true,
                stdio: "ignore",
            });

            child.unref();
            return true;
        } catch (err) {
            console.error("[Spotlight] Failed to launch app:", err);
            return false;
        }
    });
}