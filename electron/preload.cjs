const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("bastionNative", { platform: "electron", quit: () => ipcRenderer.send("quit"), achievement: (id) => ipcRenderer.send("achievement", id) });
