import { app, BrowserWindow, ipcMain, dialog, shell } from "electron";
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

  /* New logic: filter text files and read content */
  const TEXT_EXTENSIONS = new Set([
    ".txt",
    ".md",
    ".py",
    ".js",
    ".ts",
    ".tsx",
    ".jsx",
    ".java",
    ".c",
    ".cpp",
    ".h",
    ".hpp",
    ".html",
    ".css",
    ".json",
    ".xml",
    ".yml",
    ".yaml",
    ".sh",
    ".bat",
  ]);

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
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (TEXT_EXTENSIONS.has(ext)) {
          try {
            const content = fs.readFileSync(fullPath, "utf-8");
            results.push({
              title: entry.name,
              path: fullPath,
              content: content,
            });
          } catch (err) {
            console.error(`Failed to read ${fullPath}:`, err);
          }
        }
      }
    }
  }

  return results;
});

ipcMain.handle('open-file', async (event, filePath) => {
  console.log("Trying to open:", filePath);
  console.log("Exists:", fs.existsSync(filePath));

  const errorMessage = await shell.openPath(filePath);

  console.log("shell.openPath result:", errorMessage);

  if (errorMessage) {
    return { success: false, error: errorMessage };
  }

  return { success: true };
})

app.whenReady().then(createWindow);
