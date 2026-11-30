'use strict';
// The only bridge between the page and the desktop app: update notices.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lifelineDesktop', {
  onUpdateReady(cb) {
    ipcRenderer.on('update-ready', (_e, version) => cb(version));
  },
  restartToUpdate() {
    ipcRenderer.send('restart-to-update');
  },
});
