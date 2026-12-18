'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clipsync', {
  getState: () => ipcRenderer.invoke('get-state'),
  signIn: () => ipcRenderer.invoke('sign-in'),
  signOut: () => ipcRenderer.invoke('sign-out'),
  setSetting: (key, value) => ipcRenderer.invoke('set-setting', key, value),
  copyClip: (id) => ipcRenderer.invoke('copy-clip', id),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
});
