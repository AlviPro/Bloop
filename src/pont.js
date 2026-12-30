// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
'use strict'
// Seul lien entre l'interface de l'île et le programme. Les sites des IA n'y ont pas accès.
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('ondine', {
  agir: (nom, valeur) => ipcRenderer.send('action', nom, valeur),
  surEtat: f => ipcRenderer.on('etat', (_e, etat) => f(etat))
})
