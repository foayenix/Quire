const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('tokasiDesktop', {
  check: () => ipcRenderer.invoke('tokasi:check'),
  releases: () => ipcRenderer.invoke('tokasi:download'),
})
