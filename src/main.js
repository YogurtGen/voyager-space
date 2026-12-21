const {
  app,
  BrowserWindow,
  protocol,
  net,
  ipcMain: ipc,
  dialog,
  screen,
  powerMonitor,
  shell,
  session,
} = require('electron')
const fs = require('node:fs/promises'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const { parseFile } = require('music-metadata')
const { indexPhoto } = require('./photo-index.cjs')
const { Vault } = require('./vault.cjs')
const { transferVideos } = require('./vault-transfer.cjs')
const { createDownloads } = require('./downloads.cjs')
const { imageType } = require('./recording.cjs')
const { libraryWatch } = require('./library-watch.cjs')
const data = app.getPath('userData'),
  conf = path.join(data, 'folders.json')
const playlists = require('./playlist-store.cjs').playlistStore(data)
const vault = new Vault(path.join(data, 'Private'))
const media = new Map(),
  covers = new Map()
let main,
  lyricsOverlay,
  panel,
  roots = [],
  revision = 0,
  windowMove = 0,
  privateBusy = false
const channel = 'voyager',
  origin = 'voyager://app'
protocol.registerSchemesAsPrivileged([
  {
    scheme: channel,
    privileges: {
      secure: true,
      standard: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
])
app.commandLine.appendSwitch('disable-background-networking')
const category = (e) =>
  /^(mp3|flac|aac|wav|m4a|ogg|oga|opus|weba)$/.test(e)
    ? 'song'
    : /^(mp4|m4v|mov|webm|mkv|ogv)$/.test(e)
      ? 'video'
      : /^(png|jpg|jpeg|gif|webp|avif|bmp)$/.test(e)
        ? 'photo'
        : null
const mime = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  oga: 'audio/ogg',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  flac: 'audio/flac',
  weba: 'audio/webm',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  ogv: 'video/ogg',
}
async function localRequest(req) {
  const { hostname, pathname } = new URL(req.url)
  const missing = () => new Response(null, { status: 404 })
  if (hostname !== 'app') return missing()
  const [, section, id] = pathname.split('/')
  if (section === 'private') return vault.response(id, req.headers.get('range'))
  let target
  if (section === 'media') target = media.get(id)
  else if (section === 'cover') {
    target = covers.get(id)
    if (!target && /^[a-f0-9]{64}\.(jpg|png|webp)$/.test(id))
      target = path.join(data, 'art', id)
  } else if (
    /^\/(assets\/)?[\w.-]+\.(css|html|js|mjs|woff2|jpg|png|ogg|webm|ico|svg)$/.test(
      pathname,
    )
  )
    target = path.join(__dirname, pathname)
  if (!target) return missing()
  if (target.endsWith('.mjs') && section !== 'media')
    return new Response(await fs.readFile(target), {
      headers: { 'Content-Type': 'text/javascript' },
    })
  const type = mime[path.extname(target).slice(1).toLowerCase()]
  if (type) {
    const { size } = await fs.stat(target).catch(() => ({ size: 0 }))
    if (!size) return missing()
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '')
    const start = Number(range?.[1] || 0),
      end = Math.min(size - 1, Number(range?.[2] || size - 1))
    if (start > end)
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': 'bytes */' + size },
      })
    const headers = {
      'Content-Type': type,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
    }
    if (range)
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
    const stream = require('node:fs').createReadStream(target, { start, end })
    const body = require('node:stream').Readable.toWeb(stream, {
      strategy: { highWaterMark: 4 },
    })
    return new Response(body, { headers, status: range ? 206 : 200 })
  }
  return net.fetch(pathToFileURL(target).href).catch(missing)
}
const hash = (s) =>
  createHash('sha256').update(s.toLowerCase()).digest('hex').slice(0, 32)
async function* walk(dir, stats) {
  let items
  try {
    items = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    stats.errors++
    return
  }
  for (const d of items) {
    if (d.isSymbolicLink()) continue
    const file = path.join(dir, d.name)
    if (d.isDirectory()) {
      if (
        d.name.startsWith('.') ||
        file.toLowerCase() === data.toLowerCase() ||
        ['$RECYCLE.BIN', 'System Volume Information', 'node_modules'].includes(
          d.name,
        )
      )
        continue
      yield* walk(file, stats)
    } else if (d.isFile()) yield file
  }
}
const indexedSongs = new Map()
const { fileHints, trackCare } = require('./track-care.cjs')
const care = trackCare(path.join(data, 'SongDetails'), cacheCover)
const rememberSong = ({
  id,
  title,
  artist,
  duration,
  isrc,
  album,
  albumArtist,
  genre,
  cover,
  words,
}) =>
  indexedSongs.set(id, {
    id,
    title,
    artist,
    duration,
    isrc,
    album,
    albumArtist,
    genre,
    cover,
    hasWords: !!words,
  })
const discord = require('./discord.cjs').discordPresence((status) => {
  if (main && !main.isDestroyed() && !main.webContents.isDestroyed())
    main.webContents.send('discordStatus', status)
})
handle('discord', (song) => {
  if (song === 'transition') return discord.transition()
  if (!song || !indexedSongs.has(song.id)) return discord.close()
  discord.update(song)
})
async function indexOne(file, type, root, id) {
  const stem = path.parse(file).name,
    track = {
      title: stem,
      name: path.basename(file),
      folder: path.basename(path.dirname(file)),
      root,
      id,
      type,
      src: '/media/' + id,
    }
  if (type === 'photo') return { ...track, ...(await indexPhoto(file, id)) }
  if (type === 'video')
    track.mtime = await fs
      .stat(file)
      .then((s) => s.mtimeMs)
      .catch(() => 0)
  try {
    const { common: c, format } = await parseFile(file, {
      duration: false,
      skipCovers: false,
    })
    track.duration = format.duration
    if (type === 'song') {
      const hints = fileHints(stem)
      track.artist = c.artist || hints.artist
      track.title = c.title || hints.title
      track.album = c.album || ''
      track.isrc = c.isrcs?.[0]
      track.albumArtist = c.albumArtist || track.artist
      track.genre = c.genres?.join(', ') || ''
      track.number = (c.discNumber || 1) * 10000 + (c.trackNumber || 0)
      track.words = c.lyrics?.[0]?.text?.slice(0, 150000)
    }
    const art = c.picture?.[0]
    if (
      art?.data.length < 12e6 &&
      ['image/png', 'image/jpeg', 'image/webp'].includes(art.format)
    ) {
      const key = createHash('sha256').update(art.data).digest('hex')
      const target = path.join(data, 'art', key + '.' + art.format.slice(6))
      if (!covers.has(key))
        await fs.writeFile(target, art.data, { flag: 'wx' }).catch(() => {})
      covers.set(key, target)
      track.cover = '/cover/' + key
    }
  } catch {}
  if (type === 'song') await care.restore(track, file)
  return track
}
let activeScan = null
const monitor = libraryWatch({
  category,
  data,
  async reconcile(changed) {
    if (!main || main.isDestroyed()) return true
    if (activeScan) return false
    await scan(null, changed)
    return true
  },
})
async function scan(request, changed) {
  const ticket = changed ? revision : ++revision,
    stats = { errors: 0, total: 0 },
    seen = new Set(),
    updates = [],
    paths = new Map(),
    group = []
  const flush = async () => {
    const items = await Promise.all(
      group.splice(0).map((args) => indexOne(...args)),
    )
    if (ticket !== revision) return
    for (const item of items) if (item.type === 'song') rememberSong(item)
    if (changed) updates.push(...items)
    else main.webContents.send('batch', { items, ticket: request })
  }
  for (const { dir, kinds } of roots) {
    for await (const file of walk(dir, stats)) {
      if (ticket !== revision) return
      const type = category(path.extname(file).slice(1).toLowerCase())
      if (!type || !kinds.includes(type)) continue
      const id = hash(file)
      if (seen.has(id)) continue
      seen.add(id)
      if (changed) {
        if (media.get(id) === file && !changed.has(file)) continue
        paths.set(id, file)
      } else media.set(id, file)
      stats.total++
      group.push([file, type, dir, id])
      if (group.length >= 12 || stats.total === 1) await flush()
    }
  }
  if (group.length) await flush()
  if (ticket === revision) {
    const removed = []
    if (!changed || !stats.errors) {
      for (const key of media.keys())
        if (!seen.has(key)) {
          removed.push(key)
          media.delete(key)
          indexedSongs.delete(key)
        }
    }
    if (changed) {
      for (const [id, file] of paths) media.set(id, file)
      if (updates.length || removed.length)
        main.webContents.send('libraryDelta', { updates, removed })
      return
    }
    main.webContents.send('batch', { done: true, ticket: request, ...stats })
  }
}
async function pick(extensions, multi = false) {
  const r = await dialog.showOpenDialog(main, {
    properties: ['openFile', ...(multi ? ['multiSelections'] : [])],
    filters: [{ name: 'Voyager', extensions }],
  })
  return multi ? r.filePaths : r.filePaths[0]
}
async function readSmall(file, limit = 1500000) {
  if (!file || (await fs.stat(file)).size > limit) return ''
  return fs.readFile(file, 'utf8')
}
async function saveRoots() {
  await fs.writeFile(conf, JSON.stringify(roots))
  monitor.sync(roots)
  return roots
}
function lock() {
  vault.lock()
  if (main && !main.isDestroyed()) main.webContents.send('lock')
}
function makeWindow(small = false) {
  const w = new BrowserWindow({
    frame: false,
    show: false,
    width: small ? 350 : 1390,
    height: small ? 224 : 880,
    minWidth: small ? 50 : 890,
    minHeight: small ? 50 : 615,
    transparent: small,
    backgroundColor: small ? '#00000000' : '#070809',
    resizable: !small,
    alwaysOnTop: small,
    skipTaskbar: small,
    hasShadow: !small,
    icon: path.join(__dirname, 'assets/voyager.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  })
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  w.on('ready-to-show', () => (small ? w.showInactive() : w.show()))
  w.loadURL(origin + '/index.html' + (small ? '#panel' : ''))
  return w
}
let expanded
let panelState = { small: false, corner: 'BR', pinned: true }
function applyPanelLayer() {
  if (!panel || panel.isDestroyed()) return
  if (panelState.pinned) panel.setAlwaysOnTop(true, 'pop-up-menu')
  else panel.setAlwaysOnTop(false)
}
function position(small, corner, reduced, pinned) {
  if (!panel) return
  panelState = { small, corner: corner || 'BR', pinned: pinned !== false }
  corner = panelState.corner
  applyPanelLayer()
  const from = panel.getBounds(),
    area = screen.getDisplayMatching(from).workArea
  if (small && from.width >= 330) expanded = from
  const width = small ? 56 : 350,
    height = small ? 56 : 224
  const maxX = area.x + area.width - width - 12,
    maxY = area.y + area.height - height - 12
  const to = {
    x: corner.includes('L') ? area.x + 12 : maxX,
    y: corner.includes('T') ? area.y + 12 : maxY,
    width,
    height,
  }
  if (!small && expanded) {
    to.x = Math.max(area.x, Math.min(maxX, expanded.x))
    to.y = Math.max(area.y, Math.min(maxY, expanded.y))
  }
  const start = Date.now(),
    token = ++windowMove
  function frame() {
    if (!panel || token !== windowMove) return
    const t = reduced ? 1 : Math.min(1, (Date.now() - start) / 360),
      p = t * t * (3 - 2 * t),
      bounds = {}
    for (const key in to)
      bounds[key] = Math.round(from[key] + (to[key] - from[key]) * p)
    panel.setBounds(bounds)
    if (t < 1) setTimeout(frame, 12)
    // Windows can drop the topmost flag while resizing a transparent window.
    else {
      applyPanelLayer()
      setTimeout(() => {
        if (token === windowMove) applyPanelLayer()
      }, 120)
    }
  }
  frame()
}
function handle(name, fn) {
  ipc.handle(name, async (e, ...args) => {
    if (e.sender !== main?.webContents) throw Error('Denied')
    return fn(...args)
  })
}
async function cacheCover(bytes) {
  const type = imageType(bytes)
  if (!type) return
  const id = createHash('sha256').update(bytes).digest('hex') + '.' + type
  await fs
    .writeFile(path.join(data, 'art', id), bytes, { flag: 'wx' })
    .catch((e) => {
      if (e.code !== 'EEXIST') throw e
    })
  return '/cover/' + id
}
handle('pickCover', async () => {
  const file = await pick(['jpg', 'jpeg', 'webp', 'png'])
  if (!file) return null
  if ((await fs.stat(file)).size > 12e6) throw Error('size')
  const bytes = await fs.readFile(file)
  if (!bytes || !imageType(bytes)) throw Error('cover')
  return cacheCover(bytes)
})
const downloadOptions = {
  library: () => indexedSongs.values(),
  isLocal: async (id) =>
    media.has(id) && (await fs.stat(media.get(id)).catch(() => null))?.isFile(),
  chooseAudio: () =>
    pick(['mp3', 'flac', 'aac', 'wav', 'm4a', 'ogg', 'opus', 'weba']),
  openExternal: (url) => shell.openExternal(url),
  bin: path.join(__dirname, 'bin'),
  hash,
  cacheCover,
  progress: (status) => main?.webContents.send('transfer', status),
}
const downloads = createDownloads(downloadOptions)
const replacements = createDownloads({ ...downloadOptions, progress: () => {} })
const { latest, downloadInstaller } = require('./updates.cjs')
const currentVersion = require('../package.json').version
let offer,
  updating = false
handle('update', async (action, version) => {
  if (updating) return { error: 'busy' }
  if (action === 'check') {
    if (
      version === 'startup' &&
      (!app.isPackaged || app.commandLine.hasSwitch('user-data-dir'))
    )
      return { current: currentVersion }
    try {
      offer = await latest(currentVersion)
      return {
        current: currentVersion,
        version: offer?.version,
        size: offer?.size,
      }
    } catch {
      return { current: currentVersion, error: 'check' }
    }
  }
  if (
    action !== 'install' ||
    !offer ||
    version !== offer.version ||
    !app.isPackaged
  )
    return { error: 'check' }
  if (downloads.busy() || privateBusy) return { error: 'busy' }
  updating = true
  try {
    const setup = await downloadInstaller(offer, app.getPath('temp'), (n) =>
      main?.webContents.send('updateProgress', n),
    )
    if (downloads.busy() || privateBusy) return { error: 'busy' }
    await playlists.flush()
    if (await shell.openPath(setup)) throw Error('launch')
    app.quit()
    return { ok: true }
  } catch {
    return { error: 'install' }
  } finally {
    updating = false
  }
})
const libraryPrefs = path.join(data, 'library-location.json')
const documents = app.commandLine.hasSwitch('user-data-dir')
  ? path.join(data, 'Documents')
  : app.getPath('documents')
let libraryBase = path.join(documents, 'Voyager Space')
let destination = path.join(libraryBase, 'Music')
const kindsByFolder = { Music: 'song', Video: 'video', Photo: 'photo' }
async function prepareLibrary(base) {
  for (const name of Object.keys(kindsByFolder))
    await fs.mkdir(path.join(base, name), { recursive: true })
  for (const [name, kind] of Object.entries(kindsByFolder)) {
    const dir = path.join(base, name)
    if (!roots.some((f) => f.dir.toLowerCase() === dir.toLowerCase()))
      roots.push({ dir, kinds: [kind] })
  }
  libraryBase = base
  destination = path.join(base, 'Music')
  await saveRoots()
  await fs.writeFile(libraryPrefs, JSON.stringify(base))
}
handle('openFolder', async (dir) => {
  if (typeof dir !== 'string' || !path.isAbsolute(dir)) return false
  if (dir !== libraryBase && !roots.some((root) => root.dir === dir))
    return false
  try {
    if (!(await fs.stat(dir)).isDirectory()) return false
    return (await shell.openPath(dir)) === ''
  } catch {
    return false
  }
})
handle('libraryBase', async (change) => {
  if (change) {
    const choice = await dialog.showOpenDialog(main, {
      properties: ['openDirectory', 'createDirectory'],
    })
    const parent = choice.filePaths[0]
    if (parent) {
      await prepareLibrary(
        path.basename(parent).toLowerCase() === 'voyager space'
          ? parent
          : path.join(parent, 'Voyager Space'),
      )
      await fs.writeFile(downloadPrefs, JSON.stringify(destination))
    }
  }
  return libraryBase
})
const downloadPrefs = path.join(data, 'download-folder.json')
handle('destination', async (pickFolder) => {
  if (pickFolder) {
    const choice = await dialog.showOpenDialog(main, {
      properties: ['openDirectory', 'createDirectory'],
    })
    if (choice.filePaths[0]) {
      destination = choice.filePaths[0]
      await fs.writeFile(downloadPrefs, JSON.stringify(destination))
    }
  }
  return destination
})
async function registerMusic(folder) {
  let root = roots.find((v) => v.dir.toLowerCase() === folder.toLowerCase())
  if (!root) roots.push({ dir: folder, kinds: ['song'] })
  else if (!root.kinds.includes('song')) root.kinds.push('song')
  await saveRoots()
}
handle('online', async (action, args) => {
  if (action === 'cancel') return downloads.cancel()
  if (action === 'refind' || action === 'refindSave') return { error: 'link' }
  const folder = destination
  const result = await downloads.perform(action, { ...args, folder })
  if (result.saved || result.existing) {
    await registerMusic(folder)
  }
  return result
})
let finding
handle('songTool', async (action, args = {}) => {
  try {
    if (action === 'cancel') return replacements.cancel()
    if (action === 'stopScan') return finding?.abort()
    const { id } = args
    const source = media.get(id)
    const indexed = indexedSongs.get(id)
    if (!source || !indexed || hash(source) !== id) return { error: 'missing' }
    if (action === 'find') {
      if (finding) return { error: 'busy' }
      finding = new AbortController()
      try {
        const query = {
          ...indexed,
          hasWords: indexed.hasWords || args.hasWords,
          cover: indexed.cover || args.hasCover,
        }
        for (const field of [
          'artist',
          'title',
          'album',
          'albumArtist',
          'genre',
        ]) {
          if (typeof args[field] === 'string' && args[field].trim())
            query[field] = args[field].trim().slice(0, 240)
        }
        const result = await care.find(query, source, finding.signal)
        if (indexedSongs.get(id) === indexed)
          Object.assign(indexed, result.fields)
        return result
      } finally {
        finding = null
      }
    }
    if (action === 'checkFile')
      return { version: await care.stamp(source), path: source }
    if (action === 'trash') {
      if (args.version !== (await care.stamp(source)))
        return { error: 'changed' }
      if (args.replacement) {
        const other = media.get(args.replacement)
        if (
          !other ||
          id === args.replacement ||
          !indexedSongs.has(args.replacement) ||
          (await care.stamp(other)) !== args.replacementVersion
        )
          return { error: 'changed' }
      }
      await shell.trashItem(source)
      media.delete(id)
      indexedSongs.delete(id)
      return { ok: true }
    }
    if (!['refind', 'openReview', 'refindSave'].includes(action))
      return { error: 'link' }
    const folder = destination
    const result = await replacements.perform(action, {
      ...args,
      folder,
      originalName: path.basename(source),
    })
    if (action !== 'refindSave' || result.error) return result
    const { file, extra } = result
    if (!file || result.id === id || path.dirname(file) !== folder)
      return { error: 'same' }
    const next = await indexOne(file, 'song', folder, result.id)
    if (!next.duration) return { error: 'format' }
    const version = await care.stamp(file)
    await registerMusic(folder)
    media.set(next.id, file)
    rememberSong(next)
    return { next, extra, version }
  } catch {
    return { error: 'file' }
  }
})
app.on('before-quit', () => {
  downloads.cancel()
  replacements.cancel()
  finding?.abort()
})
handle('choose', async () => {
  const r = await dialog.showOpenDialog(main, {
    properties: ['openDirectory', 'multiSelections'],
  })
  for (const dir of r.filePaths)
    if (!roots.some((f) => f.dir === dir))
      roots.push({ dir, kinds: ['song', 'video', 'photo'] })
  return saveRoots()
})
handle('folders', async (dir, kinds) => {
  if (dir) {
    roots = roots.flatMap((f) =>
      f.dir !== dir ? [f] : kinds?.length ? [{ dir, kinds }] : [],
    )
    return saveRoots()
  }
  return roots
})
handle('scan', (run) => {
  if (run === false) {
    revision++
    activeScan = null
    return
  }
  monitor.sync(roots)
  activeScan = run
  scan(run)
    .catch(() => {
      main?.webContents.send('batch', { done: true, ticket: run, errors: 1 })
    })
    .finally(() => {
      if (activeScan === run) activeScan = null
    })
  return revision
})
handle('lrc', async (id, manual) => {
  const f = media.get(id)
  if (!manual && !f) return ''
  const src = manual
    ? await pick(['lrc', 'txt'])
    : path.join(path.dirname(f), path.parse(f).name + '.lrc')
  const text = await readSmall(src).catch(() => '')
  if (text || manual || !indexedSongs.has(id)) return text
  return (await care.read(id, f))?.lyrics || ''
})
handle('playlists', (action, lists) => playlists.run(action, lists))
handle('playlistFolder', () => shell.openPath(path.join(data, 'Playlists')))
handle('importText', async () => {
  const files = await pick(['m3u', 'm3u8', 'csv'], true)
  return Promise.all(
    files.map(async (file) => ({
      name: path.parse(file).name,
      text: await readSmall(file, 5000000),
    })),
  )
})
handle('pdf', async () => {
  const f = await pick(['pdf'])
  if (f && (await fs.stat(f)).size < 180000000) return fs.readFile(f)
  if (f) throw Error('PDF > 180 MB')
})
handle('save', async (name, ext, bytes) => {
  if (!['png', 'jpg', 'pdf', 'lrc'].includes(ext)) return
  const r = await dialog.showSaveDialog(main, {
    defaultPath: path.join(
      ext === 'lrc' ? destination : path.join(libraryBase, 'Photo'),
      path.basename(name).replace(/[<>:"/\\|?*]/g, '_') + '.' + ext,
    ),
    filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
  })
  if (!r.filePath) return false
  if (path.extname(r.filePath).toLowerCase() !== '.' + ext)
    throw Error('file type')
  await fs.writeFile(r.filePath, bytes, { flag: 'wx' })
  return true
})

handle('vault', async (mode, pass, code) => {
  if (mode === 'exists') lyricsOverlay?.stop('vault')
  if (mode === 'lock') {
    lock()
    return
  }
  if (mode === 'exists') return vault.exists()
  if (privateBusy) return { error: 'busy' }
  privateBusy = true
  try {
    panel?.close()
    const notify = (n) => main?.webContents.send('progress', n)
    const sessionId = vault.session
    if (
      mode === 'reset' &&
      pass === 'RESET' &&
      !vault.key &&
      (await vault.exists())
    ) {
      const id = code === 'id'
      const result = await dialog.showMessageBox(main, {
        type: 'warning',
        defaultId: 0,
        cancelId: 0,
        noLink: true,
        message: id
          ? 'Hapus semua video di Voyager Vault?'
          : 'Erase every video in Voyager Vault?',
        detail: id
          ? 'Tindakan ini tidak dapat dibatalkan. Berkas di luar Vault tidak terpengaruh.'
          : 'This cannot be undone. Files outside Vault are unaffected.',
        buttons: id
          ? ['Batal', 'Hapus semua video']
          : ['Cancel', 'Erase all videos'],
      })
      if (result.response !== 1 || vault.session !== sessionId)
        return { canceled: true }
      await vault.reset()
      return { reset: true }
    }
    if (['add', 'move', 'restore'].includes(mode)) {
      if (!vault.key) throw Error('locked')
      const indonesian = code === 'id'
      const ids = Array.isArray(pass) ? [...new Set(pass)] : pass ? [pass] : []
      let jobs
      if (mode === 'restore') {
        const records = new Map(vault.files.map((v) => [v.id, v]))
        const selected = ids.map((id) => records.get(id))
        if (!ids.length || selected.some((v) => !v)) throw Error('file')
        const defaultPath = path.join(libraryBase, 'Video')
        if (ids.length === 1) {
          const v = selected[0],
            ext = path.extname(v.title)
          const result = await dialog.showSaveDialog(main, {
            defaultPath: path.join(defaultPath, path.basename(v.title)),
            filters: [{ name: 'Video', extensions: [ext.slice(1)] }],
          })
          if (!result.filePath) return { canceled: true }
          if (path.extname(result.filePath).toLowerCase() !== ext.toLowerCase())
            throw Error('file')
          jobs = [{ id: v.id, name: v.title, destination: result.filePath }]
        } else {
          const result = await dialog.showOpenDialog(main, {
            title: indonesian
              ? 'Keluarkan video dari Vault'
              : 'Move videos out of Vault',
            buttonLabel: indonesian ? 'Keluarkan ke sini' : 'Move here',
            properties: ['openDirectory', 'createDirectory'],
            defaultPath,
          })
          if (!result.filePaths.length) return { canceled: true }
          jobs = selected.map((v) => ({
            id: v.id,
            name: v.title,
            destination: path.join(result.filePaths[0], path.basename(v.title)),
          }))
        }
      } else {
        const paths =
          pass == null
            ? await pick(['mp4', 'm4v', 'webm', 'mov', 'mkv', 'ogv'], true)
            : ids.map((id) => media.get(id))
        if (!paths.length || vault.session !== sessionId)
          return { canceled: true }
        jobs = paths.map((file, i) => {
          const ext = file && path.extname(file).slice(1).toLowerCase()
          return {
            file,
            id: ids[i] || hash(file),
            name: file && path.basename(file),
            mime: category(ext) === 'video' ? mime[ext] || 'video/mp4' : null,
          }
        })
        if (mode === 'move') {
          const count = jobs.length
          const choice = await dialog.showMessageBox(main, {
            type: 'question',
            defaultId: 0,
            cancelId: 0,
            noLink: true,
            message: indonesian
              ? 'Pindahkan ' + count + ' video ke Voyager Vault?'
              : 'Move ' +
                count +
                (count === 1 ? ' video' : ' videos') +
                ' to Voyager Vault?',
            detail:
              paths.slice(0, 4).join('\n') +
              (count > 4 ? '\n…' : '') +
              '\n\n' +
              (indonesian
                ? 'Setiap berkas asli masuk ke Recycle Bin setelah salinan terenkripsinya terverifikasi. Berkas yang gagal tetap di tempatnya.'
                : 'Each original goes to the Recycle Bin after its encrypted copy is verified. Failed files stay in place.'),
            buttons: indonesian
              ? ['Batal', 'Pindahkan ke Vault']
              : ['Cancel', 'Move to Vault'],
          })
          if (choice.response !== 1) return { canceled: true }
        }
      }
      if (vault.session !== sessionId) return { canceled: true }
      return await transferVideos({
        vault,
        jobs,
        mode,
        progress: notify,
        recycle: async (file) => {
          await shell.trashItem(file)
          media.delete(hash(file))
        },
      })
    }
    if (['create', 'login', 'recover'].includes(mode))
      return await vault.login(mode, pass, code)
  } catch (e) {
    return { error: e.code || e.message }
  } finally {
    privateBusy = false
  }
})
handle('floatingLyric', (action, data) => {
  if (action === 'stop') return lyricsOverlay.stop()
  if (vault.key) return false
  if (action === 'windows') return lyricsOverlay.windows()
  if (action === 'preview') return lyricsOverlay.preview(data)
  if (action === 'start') return lyricsOverlay.start(data)
  if (action === 'update') lyricsOverlay.update(data)
})
// Only the main Voyager window can change its native fullscreen state.
handle('fullscreen', (enabled) => {
  if (typeof enabled === 'boolean' && main.isFullScreen() !== enabled) {
    main.setFullScreen(enabled)
  }
  return main.isFullScreen()
})
ipc.handle('window', ({ sender }, action) => {
  const w = BrowserWindow.fromWebContents(sender)
  if (action === 'min') w.minimize()
  if (action === 'max' && w === main)
    w.isMaximized() ? w.unmaximize() : w.maximize()
  if (action === 'close') w.close()
  if (action === 'show') {
    main.show()
    main.focus()
  }
})
handle('pop', (corner, pinned) => {
  if (panel) {
    panel.close()
    return false
  }
  if (vault.key) return false
  panel = makeWindow(true)
  panel.once('ready-to-show', applyPanelLayer)
  // Some Windows z-order changes aren't accompanied by an Electron event.
  // Check only while this panel is open, without focusing or raising it if unpinned.
  const layerCheck = setInterval(() => {
    if (panelState.pinned && panel?.isVisible() && !panel.isAlwaysOnTop())
      applyPanelLayer()
  }, 500)
  expanded = null
  const area = screen.getDisplayMatching(main.getBounds()).workArea
  panel.setPosition(area.x + area.width - 370, area.y + area.height - 245)
  position(false, corner, true, pinned)
  panel.on('closed', () => {
    clearInterval(layerCheck)
    panel = null
    windowMove++
    if (main && !main.isDestroyed()) main.webContents.send('sync', 'closed')
  })
  return true
})
ipc.handle('spinPanel', ({ sender }, ...args) => {
  if (sender === panel?.webContents) position(...args)
})
ipc.on('sync', ({ sender }, data) => {
  const dst = sender === main?.webContents ? panel : main
  if (dst && !dst.isDestroyed()) dst.webContents.send('sync', data)
})
// Portable and installed builds normally share a single Chromium profile.
const primary = app.requestSingleInstanceLock()
if (!primary) app.quit()
app.on('second-instance', () => {
  if (!main || main.isDestroyed()) return
  if (main.isMinimized()) main.restore()
  main.show()
  main.focus()
})
app.whenReady().then(async () => {
  if (!primary) return
  protocol.handle(channel, localRequest)
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) =>
    cb(false),
  )
  // Chromium gates output enumeration on its audio media check. Capture
  // requests still go through the deny-all request handler above.
  session.defaultSession.setPermissionCheckHandler(
    (wc, permission, site, details) =>
      wc === main?.webContents &&
      site === origin + '/' &&
      permission === 'media' &&
      details.mediaType === 'audio',
  )
  await fs.mkdir(path.join(data, 'art'), { recursive: true })
  try {
    roots = JSON.parse(await fs.readFile(conf, 'utf8'))
  } catch {}
  try {
    const base = JSON.parse(await fs.readFile(libraryPrefs, 'utf8'))
    if (!path.isAbsolute(base)) throw Error('location')
    libraryBase = base
    destination = path.join(base, 'Music')
  } catch {
    await prepareLibrary(libraryBase).catch(() => {})
  }
  try {
    const saved = JSON.parse(await fs.readFile(downloadPrefs, 'utf8'))
    if (typeof saved === 'string' && path.isAbsolute(saved)) destination = saved
  } catch {}
  main = makeWindow()
  lyricsOverlay = require('./lyric-window.cjs').lyricWindow(main, origin)
  powerMonitor.on('lock-screen', () => lyricsOverlay.stop('locked'))
  const syncScreen = () => {
    if (main && !main.isDestroyed())
      main.webContents.send('fullscreen', main.isFullScreen())
  }
  main.on('enter-full-screen', syncScreen)
  main.on('leave-full-screen', syncScreen)
  main.on('closed', () => {
    discord.close()
    revision++
    monitor.close()
    main = null
    panel?.close()
    playlists.flush().then(() => app.quit())
  })
  main.on('minimize', lock)
  main.webContents.on('render-process-gone', () => vault.lock())
  main.webContents.on('render-process-gone', () => discord.close())
  main.webContents.on('did-start-loading', () => discord.close())
  powerMonitor.on('lock-screen', lock)
  powerMonitor.on('suspend', lock)
  const fitPanel = () => {
    if (!panel) return
    const { small, corner, pinned } = panelState
    position(small, corner, true, pinned)
  }
  screen.on('display-removed', fitPanel)
  screen.on('display-metrics-changed', fitPanel)
  powerMonitor.on('resume', fitPanel)
  powerMonitor.on('resume', monitor.refresh)
})
app.on('window-all-closed', () => playlists.flush().then(() => app.quit()))
