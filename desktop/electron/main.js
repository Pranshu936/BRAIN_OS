import "dotenv/config";
import { app, BrowserWindow, ipcMain, dialog, shell } from "electron";
import { fileURLToPath } from "url";
import path from "path";
import keytar from "keytar";
import fs from "fs";
import store from "electron-store"
import { backendRequest } from "../lib/BackendRequest.ts";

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

// ================================
// SAVE USER PROFILE
// ================================
ipcMain.handle("user:save", (_, user) => {
  try {

    if (!user) {
      throw new Error("User data missing");
    }

    Store.set("user", user);

    return { success: true };

  } catch (err) {
    return { success: false, error: err.message };
  }
});

// ================================
// GET USER PROFILE
// ================================
ipcMain.handle("user:get", async () => {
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

// ================================
// FETCH CURRENT USER FROM BACKEND
// ================================
ipcMain.handle("auth:me", async () => {
  try {
    const response = await backendRequest("/api/v1/users/me", "GET");
    const res = await response.json();

    if (!response.ok) {
      return { success: false, error: res.message || "Not authenticated" };
    }

    const userData = {
      "id": res.id,
      "email": res.email,
      "name": res.name
    }

    Store.set("user", userData);

    return { success: true };

  } catch (error) {
    return { success: false, error: error.message };
  }
});


// ================================
// USER REGISTER
// ================================
ipcMain.handle("user:register", async (_, user) => {
  try {
    const response = await backendRequest("/api/v1/auth/register", "POST", user);
    const res = await response.json();

    if (!response.ok) {
      return { success: false, error: res.message || "Registration failed" };
    }

    return { success: true };

  } catch (error) {
    return { success: false, error: error.message };
  }
});


// ================================
// USER LOGIN
// ================================
ipcMain.handle("user:login", async (_, user) => {
  try {
    const response = await backendRequest("/api/v1/auth/login", "POST", user);
    const res = await response.json();

    if (!response.ok) {
      return { success: false, error: res.message };
    }

    const token = res.token;

    if (!token) {
      throw new Error("Token missing from response");
    }

    await keytar.setPassword(SERVICE, "auth_token", token);

    return { success: true };

  } catch (error) {
    return { success: false, error: error.message };
  }
});

// ================================
// LOGOUT
// ================================
ipcMain.handle("auth:clear", async () => {
  try {
    await backendRequest("/api/v1/auth/logout", "POST");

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

ipcMain.handle("backend:semantic-insert", async (_, notes) => {
  try {
    const data = await backendRequest("api/v1/semantic-analyzer/insert", "POST", { notes });
    const json = await data.json();
    return json;
  } catch (err) {
    return { success: false, error: err.message };
  }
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
  createWindow();
});
