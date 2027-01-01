const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('deck', {
  acao: (nome, arg) => ipcRenderer.invoke('acao', nome, arg),
  aoMudar: (f) => { ipcRenderer.on('estado', (_e, s) => f(s)); ipcRenderer.send('pronto'); },
});
