const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cruzeVPN', {
  // VPN controls
  connect: () => ipcRenderer.invoke('vpn:connect'),
  disconnect: () => ipcRenderer.invoke('vpn:disconnect'),
  getStatus: () => ipcRenderer.invoke('vpn:status'),

  // Settings controls
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (settings) => ipcRenderer.invoke('settings:set', settings),

  // Server controls
  getServers: () => ipcRenderer.invoke('vpn:get-servers'),
  switchServer: (fileName) => ipcRenderer.invoke('vpn:switch-server', fileName),
  addServer: () => ipcRenderer.invoke('vpn:add-server'),
  removeServer: (fileName) => ipcRenderer.invoke('vpn:remove-server', fileName),

  // Window controls
  minimize: () => ipcRenderer.invoke('window:minimize'),
  close: () => ipcRenderer.invoke('window:close'),
  quit: () => ipcRenderer.invoke('app:quit'),

  // Events from main process
  onStatusChanged: (callback) => {
    ipcRenderer.on('vpn:status-changed', (_, data) => callback(data));
  },
  onQuickConnect: (callback) => {
    ipcRenderer.on('vpn:quick-connect', () => callback());
  },
  onQuickDisconnect: (callback) => {
    ipcRenderer.on('vpn:quick-disconnect', () => callback());
  }
});
