// Electron wrapper for Steam. Loads the built web game; Steamworks is reached only via platform/ (preload).
const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
let steam = null;
try { steam = require("steamworks.js").init(); } catch { /* not running under Steam: achievements are no-ops */ }
function create() {
  const win = new BrowserWindow({ width: 1600, height: 900, backgroundColor: "#05040c", autoHideMenuBar: true, fullscreen: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true } });
  win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
}
ipcMain.on("quit", () => app.quit());
ipcMain.on("achievement", (_e, id) => { try { steam?.achievement.activate(id); } catch { /* ignore */ } });
app.whenReady().then(create);
app.on("window-all-closed", () => app.quit());
