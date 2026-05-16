import fs from "fs";
import path from "path";

const ICON_DIRS = [
    "/usr/share/pixmaps",

    "/usr/share/icons/hicolor/512x512/apps",
    "/usr/share/icons/hicolor/256x256/apps",
    "/usr/share/icons/hicolor/128x128/apps",
    "/usr/share/icons/hicolor/64x64/apps",
    "/usr/share/icons/hicolor/48x48/apps",
    "/usr/share/icons/hicolor/scalable/apps",
];

export function resolveLinuxIcon(iconName) {
    if (!iconName) return null;

    // already full path
    if (iconName.startsWith("/")) {
        return iconName;
    }

    const exts = [".png", ".svg", ".xpm"];

    for (const dir of ICON_DIRS) {
        for (const ext of exts) {
            const full = path.join(dir, iconName + ext);

            if (fs.existsSync(full)) {
                return full;
            }
        }
    }

    return null;
}