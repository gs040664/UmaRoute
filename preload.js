const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    getAdapters: () => ipcRenderer.invoke('get-adapters'),
    getServers: () => ipcRenderer.invoke('get-servers'),
    addRoutes: (adapterIndex, gateway) => ipcRenderer.invoke('add-routes', { adapterIndex, gateway }),
    deleteRoutes: () => ipcRenderer.invoke('delete-routes'),
    setIsolation: (adapterName, enable) => ipcRenderer.invoke('set-isolation', { adapterName, enable })
});
