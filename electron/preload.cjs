const { contextBridge, ipcRenderer } = require("electron");

console.log("✅ preload loaded");

contextBridge.exposeInMainWorld("electronAPI", {
  getDesktopFiles: () => ipcRenderer.invoke("get-desktop-files"),
  openFile: (filePath) => ipcRenderer.invoke("open-file", filePath),
});
