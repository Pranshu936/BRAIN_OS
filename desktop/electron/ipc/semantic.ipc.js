import { ipcMain } from "electron";
import { backendRequest } from "../../lib/BackendRequest.ts";

export function registerSemanticIPC() {
    ipcMain.handle("backend:semantic-insert", async (_, notes) => {
        try {
            const data = await backendRequest("/api/v1/semantic-analyzer/insert", "POST", { notes });
            const json = await data.json();
            return json;
        } catch (err) {
            return { success: false, error: err.message };
        }
    });

    ipcMain.handle("backend:semantic-search", async (_, query) => {
        try {
            const data = await backendRequest("/api/v1/semantic-analyzer/search", "POST", { query, top_k: 5 });
            const json = await data.json();
            return json;
        } catch (err) {
            return { success: false, error: err.message };
        }
    });

}   
