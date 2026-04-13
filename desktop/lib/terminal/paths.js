import fs from "fs";
import os from "os";
import path from "path";
import { app } from "electron";

export const BRAINOS_DIR   = path.join(os.homedir(), ".brainos");
export const EVENTS_LOG    = path.join(BRAINOS_DIR, "events.log");
export const LAST_SEEN_FILE = path.join(app.getPath("userData"), "last_seen.json");

export function ensureBrainOsDir() {
    fs.mkdirSync(BRAINOS_DIR, { recursive: true });
}
