const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    getAdapters: () => ipcRenderer.invoke('get-adapters'),
    getServers: () => ipcRenderer.invoke('get-servers'),
    addRoutes: (adapterIndex, gateway, customRoutes) => ipcRenderer.invoke('add-routes', { adapterIndex, gateway, customRoutes }),
    deleteRoutes: () => ipcRenderer.invoke('delete-routes'),
    setIsolation: (adapterIndex, enable) => ipcRenderer.invoke('set-isolation', { adapterIndex, enable }),
    setIPv6: (adapterIndex, enable) => ipcRenderer.invoke('set-ipv6', { adapterIndex, enable }),
    getIpLocation: (ip) => ipcRenderer.invoke('get-ip-location', ip)
});
