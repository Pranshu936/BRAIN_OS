const { contextBridge, ipcRenderer } = require("electron");

console.log("✅ preload loaded");

contextBridge.exposeInMainWorld("electronAPI", {
  getDesktopFiles: () => ipcRenderer.invoke("get-desktop-files"),
  openFile: (filePath) => ipcRenderer.invoke("open-file", filePath),
  saveCred: (token) => ipcRenderer.invoke("auth:save", token),
  getCred: () => ipcRenderer.invoke("auth:get"),
  clearCred: () => ipcRenderer.invoke("auth:clear"),
  saveUser: (user) => ipcRenderer.invoke("user:save", user),
  getUser: () => ipcRenderer.invoke("user:get"),
  semanticInsert: (files) => ipcRenderer.invoke("backend:semantic-insert", files),
  searchNotes: (query, top_k = 5) => ipcRenderer.invoke("search-notes", query, top_k)
});
