const { app, BrowserWindow, Notification, ipcMain, nativeImage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { spawn } = require("node:child_process");
const http = require("node:http");

const PORT = process.env.PORT || "8787";
let serverProcess = null;
let mainWindow = null;

function waitForServer(url, attempts = 40) {
  return new Promise((resolve, reject) => {
    const tryOnce = (left) => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (left <= 0) reject(new Error("Servidor Kvant não iniciou"));
        else setTimeout(() => tryOnce(left - 1), 250);
      });
    };
    tryOnce(attempts);
  });
}

function startLocalServer() {
  const dataDir = path.join(app.getPath("userData"), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const serverEntry = path.join(__dirname, "..", "dist-server", "index.js");
  serverProcess = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      PORT,
      HOST: "127.0.0.1",
      KVANT_DATA_DIR: dataDir,
      KVANT_AUTOSTART: "1",
    },
    stdio: "inherit",
  });
}

async function createWindow() {
  const iconPath = path.join(__dirname, "..", "build", "icon.png");
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 390,
    minHeight: 700,
    backgroundColor: "#07090c",
    title: "Kvant",
    icon: fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const remote = process.env.KVANT_REMOTE_URL;
  if (!remote) {
    startLocalServer();
    await waitForServer(`http://127.0.0.1:${PORT}/api/health`);
  }
  await mainWindow.loadURL(remote || `http://127.0.0.1:${PORT}`);
}

ipcMain.on("kvant:notify", (_event, payload) => {
  if (Notification.isSupported()) {
    new Notification({ title: payload.title, body: payload.body }).show();
  }
});

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (serverProcess) serverProcess.kill();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (serverProcess) serverProcess.kill();
});
