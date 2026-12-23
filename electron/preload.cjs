const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kvantDesktop", {
  platform: "win32",
  notify: (title, body) => ipcRenderer.send("kvant:notify", { title, body }),
});
