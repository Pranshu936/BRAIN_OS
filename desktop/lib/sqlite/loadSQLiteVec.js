import * as sqliteVec from "sqlite-vec";
import { app } from "electron";
import path from "path";

export function loadSQLiteVec(db) {
    try {
        if (app?.isPackaged) {
            const extensionPath = path.join(
                process.resourcesPath,
                "app.asar.unpacked",
                "node_modules",
                "sqlite-vec-windows-x64",
                "vec0.dll"
            );

            console.log("[sqlite-vec] Loading:", extensionPath);

            db.loadExtension(extensionPath);
            return true;
        }

        sqliteVec.load(db);
        return true;
    } catch (err) {
        console.error("[sqlite-vec] Failed:", err);
        return false;
    }
}