// windows.ts
import fs from "fs";
import path from "path";

import { buildNodeId } from "../../file_scanner/file.js";

const START_MENU_DIRS = [
    "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs",
    `${process.env.APPDATA}\\Microsoft\\Windows\\Start Menu\\Programs`,
];

export function getWindowsApps() {
    const apps = [];

    function scanDir(dir) {
        if (!fs.existsSync(dir)) return;

        const entries = fs.readdirSync(dir, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);

            if (entry.isDirectory()) {
                scanDir(fullPath);
                continue;
            }

            // Windows shortcuts
            if (!entry.name.endsWith(".lnk")) continue;

            const name = path.basename(entry.name, ".lnk");

            apps.push({
                id: buildNodeId(fullPath),
                name,
                exec: fullPath,
                icon: fullPath,
            });
        }
    }

    for (const dir of START_MENU_DIRS) {
        scanDir(dir);
    }

    return apps;
}