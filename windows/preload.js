// Lets the drawing app save straight to a file on the PC (Save dialog), instead of a browser download.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('primaDesktop', {
  save: (name, data) => ipcRenderer.invoke('pd-save', name, data),
  // the computer's memory, so big canvases (5000 px with many layers) get the room they need
  mem: (() => { try { return ipcRenderer.sendSync('pd-mem'); } catch (e) { return 0; } })()
});
