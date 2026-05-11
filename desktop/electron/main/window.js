import { BrowserWindow, screen } from "electron";
import path from "path";
import { fileURLToPath } from "url";
import { app } from "electron";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;
const preloadPath = path.join(__dirname, "../preload/preload.cjs");

export const createWindow = () => {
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

let spotlightWindow;

export function createSpotlightWindow() {
    if (spotlightWindow && !spotlightWindow.isDestroyed()) {
        return spotlightWindow;
    }

    spotlightWindow = new BrowserWindow({
        width: 700,
        height: 450,

        frame: false,
        transparent: true,
        backgroundColor: "#00000000",

        resizable: false,
        movable: false,

        alwaysOnTop: true,
        skipTaskbar: true,

        focusable: true,
        show: false,

        // type: "toolbar",

        hasShadow: false,

        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            preload: preloadPath,
            spellcheck: false,
        },
    });

    // IMPORTANT FOR LINUX
    spotlightWindow.setAlwaysOnTop(true, "screen-saver");

    spotlightWindow.setVisibleOnAllWorkspaces(true);

    spotlightWindow.loadURL("http://localhost:3000/spotlight");

    spotlightWindow.on("closed", () => {
        spotlightWindow = null;
    });

    return spotlightWindow;
}

export function toggleSpotlightWindow() {
    const win = createSpotlightWindow();

    if (!win || win.isDestroyed()) return;

    if (win.isVisible()) {
        win.hide();
        return;
    }

    const { width, height } = screen
        .getPrimaryDisplay()
        .workAreaSize;

    win.setPosition(
        Math.round((width - 700) / 2),
        Math.round(height * 0.18)
    );

    // VERY IMPORTANT ON LINUX
    app.focus({ steal: true });

    win.show();

    win.setAlwaysOnTop(true, "screen-saver");

    win.moveTop();

    win.focus();

    win.on("blur", () => {
        win.hide();
    });

    win.webContents.focus();
}