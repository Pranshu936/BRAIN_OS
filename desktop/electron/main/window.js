import { BrowserWindow } from "electron";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

export const createWindow = () => {

    const preloadPath = path.join(__dirname, "../preload/preload.cjs");
    console.log("PRELOAD PATH:", preloadPath);

    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            preload: preloadPath,
            contextIsolation: true,
            nodeIntegration: false,
        },
    });

    mainWindow.loadURL("http://localhost:3000");

    // mainWindow.webContents.openDevTools();
};