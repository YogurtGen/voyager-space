const { contextBridge, ipcRenderer: ipc } = require('electron')
const api = {}
for (const channel of [
  'choose',
  'folders',
  'scan',
  'lrc',
  'online',
  'update',
  'destination',
  'libraryBase',
  'openFolder',
  'save',
  'importText',
  'pickCover',
  'pdf',
  'window',
  'fullscreen',
  'pop',
  'vault',
  'spinPanel',
]) {
  api[channel] = (...args) => ipc.invoke(channel, ...args)
}
api.send = (data) => ipc.send('sync', data)
for (const channel of [
  'sync',
  'batch',
  'libraryDelta',
  'lock',
  'progress',
  'fullscreen',
  'transfer',
  'updateProgress',
]) {
  api['on' + channel] = (fn) => {
    const listener = (_, data) => fn(data)
    ipc.on(channel, listener)
    return () => ipc.removeListener(channel, listener)
  }
}
contextBridge.exposeInMainWorld('voyager', api)
