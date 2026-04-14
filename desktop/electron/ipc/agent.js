import { ipcMain } from "electron";
import { readReadyFile, isPidAlive } from "../daemon/ensureAgent.js";

export function registerAgentIPC() {
    ipcMain.handle("agent:status", () => {
        const ready = readReadyFile();
        const alive = ready?.pid ? isPidAlive(ready.pid) : false;
        return { running: alive, pid: ready?.pid ?? null, startedAt: ready?.startedAt ?? null };
    });
}