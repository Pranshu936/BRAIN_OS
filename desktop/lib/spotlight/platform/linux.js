import fs from "fs";
import path from "path";

import { buildNodeId } from "../../file_scanner/file.js";
const APP_DIRS = [
    "/usr/share/applications",
    `${process.env.HOME}/.local/share/applications`,
];

export function getLinuxApps() {
    const apps = [];

    for (const dir of APP_DIRS) {
        if (!fs.existsSync(dir)) continue;

        const files = fs.readdirSync(dir);

        for (const file of files) {
            if (!file.endsWith(".desktop")) continue;

            const fullPath = path.join(dir, file);

            try {
                const content = fs.readFileSync(fullPath, "utf-8");

                const nameMatch = content.match(/^Name=(.*)$/m);
                const execMatch = content.match(/^Exec=(.*)$/m);
                const iconMatch = content.match(/^Icon=(.*)$/m);

                if (!nameMatch || !execMatch) continue;

                const name = nameMatch[1];

                // Remove Linux placeholders like %U %F etc
                const exec = execMatch[1]
                    .replace(/%[fFuUdDnNickvm]/g, "")
                    .trim();

                const icon = iconMatch?.[1] || "";

                apps.push({
                    id: buildNodeId(fullPath),
                    name,
                    exec,
                    icon,
                });

            } catch (err) {
                console.error("[Spotlight] Failed parsing:", file);
            }
        }
    }

    return apps;
}