const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vektorDesktop', {
  getInfo: () => ipcRenderer.invoke('desktop:get-info'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  quitAndInstall: () => ipcRenderer.invoke('updater:install'),
  setRepo: (owner, repo) => ipcRenderer.invoke('updater:set-repo', { owner, repo }),
  openExternal: (url) => ipcRenderer.invoke('desktop:open-external', url),
  listSystemFonts: () => ipcRenderer.invoke('desktop:list-system-fonts'),
  readSystemFont: (family) => ipcRenderer.invoke('desktop:read-system-font', family),
  pickMockupFolder: () => ipcRenderer.invoke('desktop:pick-mockup-folder'),
  minimizeWindow: () => ipcRenderer.invoke('desktop:window-minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('desktop:window-toggle-maximize'),
  closeWindow: () => ipcRenderer.invoke('desktop:window-close'),
  isWindowMaximized: () => ipcRenderer.invoke('desktop:window-is-maximized'),
  onWindowStateChange: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, payload) => {
      try {
        callback(payload);
      } catch {
        // ignore listener errors
      }
    };
    ipcRenderer.on('desktop:window-state', handler);
    return () => {
      ipcRenderer.removeListener('desktop:window-state', handler);
    };
  },
  onUpdaterStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, payload) => {
      try {
        callback(payload);
      } catch {
        // ignore listener errors
      }
    };
    ipcRenderer.on('updater:status', handler);
    return () => {
      ipcRenderer.removeListener('updater:status', handler);
    };
  },
});
