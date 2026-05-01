import { ipcMain } from "electron";
import { backendRequest } from "../../lib/BackendRequest.ts";
import { answerQuery } from "../../lib/ai_pipeline/pipeline.js";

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
            return await answerQuery(query);
        } catch (err) {
            return { success: false, error: err.message };
        }
    });

}   
