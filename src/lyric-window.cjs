const { BrowserWindow, screen } = require('electron')
const { execFile, spawn } = require('node:child_process')
const { promisify } = require('node:util')
const { createInterface } = require('node:readline')
const path = require('node:path')
const tracker = path.join(__dirname, 'bin', 'WindowTracker.exe')

function lyricWindow(main, origin) {
  let choices = [],
    current = null
  function stopScene(state) {
    const sampler = state.sampler
    state.sampler = null
    sampler?.kill()
  }
  function startScene(state) {
    if (state.sampler) return
    const sampler = spawn(tracker, [state.id, String(process.pid), 'invert'], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    state.sampler = sampler
    const active = () => state === current && state.sampler === sampler
    // PrintWindow is synchronous and can stall on an unresponsive target.
    const timeout = setTimeout(() => sampler.kill(), 2200)
    const end = () => {
      clearTimeout(timeout)
      if (active()) state.win.webContents.send('lyricScene', null)
      // Keep the stopped handle until hide so we never respawn per word.
    }
    sampler.once('error', end)
    sampler.once('close', end)
    let previous
    createInterface({ input: sampler.stdout }).on('line', (line) => {
      if (!active()) return
      timeout.refresh()
      if (line === previous) return
      previous = line
      state.win.webContents.send(
        'lyricScene',
        line ? 'data:image/jpeg;base64,' + line : null,
      )
    })
  }
  function stop(reason) {
    if (!current) return
    const { child, win } = current
    stopScene(current)
    current = null
    child.kill()
    if (!win.isDestroyed()) win.destroy()
    if (reason && !main.isDestroyed())
      main.webContents.send('lyricClosed', reason)
  }
  async function windows() {
    const { stdout } = await promisify(execFile)(tracker, [], {
      windowsHide: true,
      timeout: 5000,
    })
    choices = stdout
      .trim()
      .split(/\r?\n/)
      .flatMap((line) => {
        const [id, w, h, encoded] = line.split(' ')
        if (!encoded || !/^\d+:\d+:\d+$/.test(id) || +w < 160 || +h < 100)
          return []
        if (
          current &&
          id.split(':')[0] ===
            String(current.win.getNativeWindowHandle().readBigUInt64LE())
        )
          return []
        const name = Buffer.from(encoded, 'base64').toString('utf8').trim()
        return name && name !== 'Program Manager'
          ? [{ id, name, width: +w, height: +h }]
          : []
      })
    return choices
  }
  async function preview(id) {
    if (
      !choices.some((v) => v.id === id) ||
      id.split(':')[0] ===
        String(main.getNativeWindowHandle().readBigUInt64LE())
    )
      return null
    const { stdout } = await promisify(execFile)(tracker, [id, 'preview'], {
      windowsHide: true,
      timeout: 2200,
      encoding: 'buffer',
      maxBuffer: 2 * 1024 * 1024,
    })
    return stdout.length
      ? 'data:image/jpeg;base64,' + stdout.toString('base64')
      : null
  }
  function start(id) {
    if (!choices.some((v) => v.id === id)) return false
    stop()
    const win = new BrowserWindow({
      show: false,
      frame: false,
      focusable: false,
      hasShadow: false,
      skipTaskbar: true,
      transparent: true,
      backgroundColor: '#00000000',
      roundedCorners: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    })
    win.setIgnoreMouseEvents(true)
    win.setAlwaysOnTop(true, 'pop-up-menu')
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    const child = spawn(tracker, [id, String(process.pid)], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const state = (current = {
      id,
      child,
      win,
      ready: false,
      rect: null,
      frame: null,
    })
    const ended = (why) => {
      if (current === state) stop(why)
    }
    child.once('error', () => ended('error'))
    child.once('exit', (code) => ended(code === 0 ? 'closed' : 'error'))
    win.once('closed', () => ended('closed'))
    win.webContents.once('render-process-gone', () => ended('error'))
    win.webContents.ipc.once('lyricReady', () => {
      if (current !== state) return
      state.ready = true
      draw()
    })
    win
      .loadURL(origin + '/index.html#floating-lyric')
      .catch(() => ended('error'))
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (current !== state) return
      const [x, y, width, height] = line.split(' ').map(Number)
      state.rect =
        width >= 160 && height >= 100
          ? screen.screenToDipRect(null, { x, y, width, height })
          : null
      if (state.rect) win.setBounds(state.rect)
      draw()
    })
    return true
  }
  function draw() {
    if (!current?.ready) return
    const { win, frame, rect } = current
    if (
      rect &&
      frame?.text &&
      frame.options?.style === 'prism' &&
      frame.options.transparency < 100
    )
      startScene(current)
    else stopScene(current)
    if (!rect || !frame?.text) {
      win.webContents.send('lyricFrame', null)
      if (win.isVisible()) win.hide()
      return
    }
    win.webContents.send('lyricFrame', frame)
    if (!win.isVisible()) win.showInactive()
  }
  function update(frame) {
    if (!current) return
    current.frame = frame
    draw()
  }
  main.webContents.on('did-start-loading', () => stop())
  main.webContents.on('render-process-gone', () => stop())
  main.on('closed', () => stop())
  return { start, stop, windows, preview, update }
}
module.exports = { lyricWindow }
