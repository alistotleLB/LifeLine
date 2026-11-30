'use strict';
// The only bridge between the page and the desktop app: updates and the memories folder.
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
  // Where memories are saved: { dataDir, custom, defaultDir, missing }
  storage: {
    get: () => ipcRenderer.invoke('storage-get'),
    open: () => ipcRenderer.invoke('storage-open'),
    pick: () => ipcRenderer.invoke('storage-pick'),
    describeDefault: () => ipcRenderer.invoke('storage-describe-default'),
    apply: (target, mode) => ipcRenderer.invoke('storage-apply', { target, mode }),
    retry: () => ipcRenderer.invoke('storage-retry'),
    onProgress(cb) {
      ipcRenderer.on('storage-progress', (_e, pct) => cb(pct));
    },
  },
});
