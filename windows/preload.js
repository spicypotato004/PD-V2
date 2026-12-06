// Lets the drawing app save straight to a file on the PC (Save dialog), instead of a browser download.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('primaDesktop', {
  save: (name, data) => ipcRenderer.invoke('pd-save', name, data)
});
