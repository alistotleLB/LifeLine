'use strict';
// The only bridge between the page and the desktop app: updates, backups and the memories folder.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lifelineDesktop', {
  // { status: 'checking' | 'latest' | 'available' | 'downloading' | 'ready' | 'error' | 'portable' | 'dev',
  //   version, percent, changes: [{ version, items }], current, autoDownload, installWhenReady, checkedAt }
  getUpdateState: () => ipcRenderer.invoke('update-get'),
  checkForUpdates: () => ipcRenderer.invoke('update-check'),
  onUpdateState(cb) {
    ipcRenderer.on('update-state', (_e, state) => cb(state));
  },
  restartToUpdate() {
    ipcRenderer.send('restart-to-update');
  },
  // Restart now if downloaded; otherwise download, then restart.
  updateNow() {
    ipcRenderer.send('update-now');
  },
  updateLater() {
    ipcRenderer.send('update-later');
  },
  setAutoDownload: (on) => ipcRenderer.invoke('update-set-auto', !!on),
  // The last backup file: { last: { at, path, folder, sameDrive } | null, failed: { at, folder } | null }
  backup: {
    get: () => ipcRenderer.invoke('backup-get'),
    show: () => ipcRenderer.invoke('backup-show'),
    // The Open window for Restore from backup…: { token, name, modified } | { canceled } | { error }
    pickRestore: () => ipcRenderer.invoke('backup-pick-restore'),
    onState(cb) {
      ipcRenderer.on('backup-state', (_e, state) => cb(state));
    },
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
