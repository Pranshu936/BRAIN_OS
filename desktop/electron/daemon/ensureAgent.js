import fs from "fs";
import { READY_FILE } from "../../lib/paths.js";

export function readReadyFile() {
  try {
    return JSON.parse(fs.readFileSync(READY_FILE, "utf8"));
  } catch {
    return null;
  }
}

export function isPidAlive(pid) {
  if (!pid || Number.isNaN(Number(pid))) return false;

  try {
    process.kill(Number(pid), 0);
    return true;
  } catch {
    return false;
  }
}
