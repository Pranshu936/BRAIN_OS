// mac.ts
import fs from "fs";
import path from "path";

import { buildNodeId } from "../../file_scanner/file.js";

const APP_DIRS = [
    "/Applications",
    "/System/Applications",
    `${process.env.HOME}/Applications`,
];

export function getMacApps() {
    const apps = [];

    function scanDir(dir) {
        if (!fs.existsSync(dir)) return;

        const entries = fs.readdirSync(dir, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);

            if (entry.isDirectory()) {
                if (entry.name.endsWith(".app")) {
                    const name = path.basename(entry.name, ".app");

                    apps.push({
                        id: buildNodeId(fullPath),
                        name,
                        exec: fullPath,
                        icon: fullPath,
                    });

                    continue;
                }

                scanDir(fullPath);
            }
        }
    }

    for (const dir of APP_DIRS) {
        scanDir(dir);
    }

    return apps;
}