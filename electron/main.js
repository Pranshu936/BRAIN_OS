import { app, BrowserWindow, ipcMain, dialog } from "electron";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

function createWindow() {
  console.log("PRELOAD PATH:", path.join(__dirname, "preload.cjs"));
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // mainWindow.webContents.openDevTools();

  mainWindow.loadURL("http://localhost:3000");
}

ipcMain.handle("get-desktop-files", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ["openDirectory"],
  });

  if (canceled) return null;

  const results = [];
  const stack = [filePaths[0]];
  const visited = new Set();

  while (stack.length) {
    const currentDir = stack.pop();
    if (visited.has(currentDir)) continue;
    visited.add(currentDir);

    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        stack.push(fullPath);
      }

      if (entry.isFile()) {
        results.push(fullPath);
      }
    }
  }

  return results;
});

app.whenReady().then(createWindow);
