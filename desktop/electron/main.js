import "dotenv/config";
import { app, BrowserWindow, ipcMain, dialog, shell } from "electron";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";
import keytar from "keytar"
import store from "electron-store"
import { ensureDirectories, initPostgres, setupDatabase, startPostgres, stopPostgres } from "./postgres.js";
import { insertNotesBatch, searchNotes } from "../lib/services.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;
const SERVICE = "BRAIN_OS";
const Store = new store();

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

  mainWindow.loadURL("http://localhost:3000");
}

// AUTH TOKEN SAVE
ipcMain.handle("auth:save", async (_, token) => {
  try {
    await keytar.setPassword(SERVICE, "session", token);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});


// AUTH TOKEN GET
ipcMain.handle("auth:get", async () => {
  try {
    const token = await keytar.getPassword(SERVICE, "session");

    if (!token) {
      return { success: false, error: "No session found" };
    }

    return { success: true, token };
  } catch (err) {
    return { success: false, error: err.message };
  }
});


// SAVE USER PROFILE
ipcMain.handle("user:save", (_, user) => {
  try {
    Store.set("user", user);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});


// GET USER PROFILE
ipcMain.handle("user:get", () => {
  try {
    const user = Store.get("user");

    if (!user) {
      return { success: false, error: "User not found" };
    }

    return { success: true, user };
  } catch (err) {
    return { success: false, error: err.message };
  }
});


// LOGOUT / CLEAR SESSION
ipcMain.handle("auth:clear", async () => {
  try {
    await keytar.deletePassword(SERVICE, "session");
    Store.delete("user");

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});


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

ipcMain.handle("insert-notes-batch", async (event, notes) => {
  const res = await insertNotesBatch(notes);
  console.log(res);
  return res;
});

ipcMain.handle("search-notes", async (event, query, top_k = 5) => {
  const res = await searchNotes(query, top_k);
  return res;
});

ipcMain.handle('open-file', async (event, filePath) => {

  const dir = path.dirname(filePath);

  const errorMessage = await shell.openPath(dir);

  if (errorMessage) {
    return { success: false, error: errorMessage };
  }

  return { success: true };
})

// App lifecycle
app.whenReady().then(async () => {
  ensureDirectories();
  await initPostgres();
  await startPostgres();
  await setupDatabase();
  createWindow();
});

app.on("before-quit", () => {
  stopPostgres();
});