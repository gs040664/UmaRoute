const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

process.on('uncaughtException', (error) => {
    console.error('CRITICAL ERROR: ', error);
    dialog.showErrorBox('Error', error.stack);
    app.quit();
});

let NetworkHelper, RouteService, GameServers;
try {
    NetworkHelper = require('./src/services/NetworkHelper');
    RouteService = require('./src/services/RouteService');
    GameServers = require('./src/config/GameServers');
} catch (e) {
    console.error('Failed to load modules: ', e);
    dialog.showErrorBox('Module Load Error', e.stack);
}

function createWindow() {
    const win = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    win.loadFile('src/ui/index.html');
    // win.webContents.openDevTools(); // For debugging
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// IPC Handlers
ipcMain.handle('get-adapters', async () => {
    try {
        const adapters = await NetworkHelper.getAdapters();
        // Enrich with current metric
        for (let a of adapters) {
            a.metric = await NetworkHelper.getMetric(a.index);
        }
        return adapters;
    } catch (e) {
        console.error(e);
        throw e;
    }
});

ipcMain.handle('get-servers', () => {
    return GameServers;
});

ipcMain.handle('add-routes', async (event, { adapterIndex, gateway, customRoutes }) => {
    const routes = customRoutes || GameServers.umamusume;
    return await RouteService.addRoutes(routes, gateway, adapterIndex);
});

ipcMain.handle('delete-routes', async () => {
    return await RouteService.deleteRoutes(GameServers.umamusume);
});

ipcMain.handle('set-isolation', async (event, { adapterIndex, enable }) => {
    return await RouteService.setIsolationMode(adapterIndex, enable);
});

ipcMain.handle('set-ipv6', async (event, { adapterIndex, enable }) => {
    return await RouteService.setIPv6Status(adapterIndex, enable);
});

ipcMain.handle('get-ip-location', async (event, ip) => {
    return await NetworkHelper.getIpLocation(ip);
});
