const { contextBridge, ipcRenderer } = require("electron");

console.log("✅ preload loaded");

contextBridge.exposeInMainWorld("electronAPI", {
  getDesktopFiles: () => ipcRenderer.invoke("get-desktop-files"),
  openFile: (filePath) => ipcRenderer.invoke("open-file", filePath),
  saveCred: (token) => ipcRenderer.invoke("auth:save", token),
  getCred: () => ipcRenderer.invoke("auth:get"),
  clearCred: () => ipcRenderer.invoke("auth:clear"),
  saveUser: (user) => ipcRenderer.invoke("user:save", user),
  getUser: () => ipcRenderer.invoke("user:get")
});
