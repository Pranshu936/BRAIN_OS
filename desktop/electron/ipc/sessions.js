import { ipcMain } from "electron";
import { getAllSessions } from "../../lib/memory/sessionStore.js";

export function registerSessionIPC() {

    ipcMain.handle('session:get-all', () => {
        try {
            const sessions = getAllSessions();
            return { success: true, data: sessions }
        } catch (err) {
            console.log(err);
            return { success: false, data: null, error: err.message }
        }
    })
}