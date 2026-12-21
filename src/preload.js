const { contextBridge, ipcRenderer: ipc } = require('electron')
const api = {}
for (const channel of [
  'choose',
  'folders',
  'scan',
  'lrc',
  'online',
  'songTool',
  'update',
  'discord',
  'destination',
  'libraryBase',
  'openFolder',
  'save',
  'importText',
  'playlists',
  'playlistFolder',
  'pickCover',
  'pdf',
  'window',
  'fullscreen',
  'pop',
  'vault',
  'spinPanel',
  'floatingLyric',
]) {
  api[channel] = (...args) => ipc.invoke(channel, ...args)
}
api.send = (data) => ipc.send('sync', data)
api.lyricReady = () => ipc.send('lyricReady')
for (const channel of [
  'sync',
  'batch',
  'libraryDelta',
  'lock',
  'progress',
  'fullscreen',
  'transfer',
  'updateProgress',
  'discordStatus',
  'lyricFrame',
  'lyricScene',
  'lyricClosed',
]) {
  api['on' + channel] = (fn) => {
    const listener = (_, data) => fn(data)
    ipc.on(channel, listener)
    return () => ipc.removeListener(channel, listener)
  }
}
contextBridge.exposeInMainWorld('voyager', api)
