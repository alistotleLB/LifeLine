'use strict';
// The only bridge between the page and the desktop app: updates.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lifelineDesktop', {
  // { status: 'checking' | 'latest' | 'downloading' | 'ready' | 'error' | 'portable' | 'dev', version, percent }
  getUpdateState: () => ipcRenderer.invoke('update-get'),
  checkForUpdates: () => ipcRenderer.invoke('update-check'),
  onUpdateState(cb) {
    ipcRenderer.on('update-state', (_e, state) => cb(state));
  },
  restartToUpdate() {
    ipcRenderer.send('restart-to-update');
  },
});
