const { contextBridge, ipcRenderer } = require("electron");

console.log("✅ preload loaded");


contextBridge.exposeInMainWorld("electronAPI", {
  // =========================
  // FILE SYSTEM
  // =========================
  getDesktopFiles: () => ipcRenderer.invoke("get-desktop-files"),
  openFile: (filePath) => ipcRenderer.invoke("open-file", filePath),

  // =========================
  // USER STORAGE
  // =========================
  saveUser: (user) => ipcRenderer.invoke("user:save", user),
  getUser: () => ipcRenderer.invoke("user:get"),

  // =========================
  // NOTES / SEARCH
  // =========================
  semanticInsert: (files) =>
    ipcRenderer.invoke("backend:semantic-insert", files),

  searchNotes: (query, top_k = 5) =>
    ipcRenderer.invoke("search-notes", query, top_k),

  // =========================
  // AUTH
  // =========================
  login: (user) => ipcRenderer.invoke("user:login", user),
  register: (user) => ipcRenderer.invoke("user:register", user),
  me: () => ipcRenderer.invoke("auth:me"),
  logout: () => ipcRenderer.invoke("auth:clear"),
});
