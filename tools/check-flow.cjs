// Run with node_modules/.bin/electron tools/check-flow.cjs.
// Render known frame pairs through the production WebGL path without a codec.
const { app, BrowserWindow } = require('electron')
const { build } = require('esbuild')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
app.setPath('userData', fs.mkdtempSync(path.resolve('tests/profile-flow-')))

async function measure(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  let draw
  window.requestAnimationFrame = (fn) => {
    draw = fn
  }
  const c = document.createElement('canvas')
  const video = {
    videoWidth: 640,
    videoHeight: 360,
    readyState: 4,
    requestVideoFrameCallback() {},
    removeEventListener() {},
  }
  const close = renderer.renderVideo(c, video, true)
  const gl = c.getContext('webgl')
  let searches = 0
  const widths = []
  const viewport = gl.viewport.bind(gl)
  gl.viewport = (x, y, w, h) => {
    if (w === 1 && h === 1) searches++
    if (w === 384 || (w === 640 && h !== 360)) widths.push(w)
    viewport(x, y, w, h)
  }
  const pixels = new Uint8Array(640 * 4)
  function frame(x, y, barrier, bg = 'black') {
    const src = document.createElement('canvas')
    src.width = 640
    src.height = 360
    const ctx = src.getContext('2d')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 640, 360)
    ctx.fillStyle = 'white'
    ctx.fillRect(x, y, 80, 80)
    if (barrier) {
      ctx.fillStyle = 'blue'
      ctx.fillRect(195, 0, 20, 360)
    }
    return src
  }
  let now = 0
  function scan(a, b, t, y) {
    window.pair = [a, b, t]
    draw((now += 17))
    gl.readPixels(0, 359 - y, 640, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    let xsum = 0,
      count = 0,
      grey = 0,
      obscured = 0
    for (let x = 0; x < 640; x++) {
      const red = pixels[4 * x]
      if (red > 127) {
        count++
        xsum += x
      }
      if (red > 20 && red < 235) grey++
      if (x >= 195 && x < 215 && (red > 20 || pixels[4 * x + 2] < 235))
        obscured++
    }
    return { center: count ? xsum / count : null, count, grey, obscured }
  }
  const a = frame(160, 140),
    b = frame(172, 148)
  const moving = [0.25, 0.5, 0.75].map((t) => scan(a, b, t, 180))
  const firstPairSearches = searches
  const crossing = scan(frame(160, 140, true), frame(172, 148, true), 0.5, 180)
  const cut = scan(frame(-100, 0), frame(-100, 0, false, 'white'), 0.7, 180)
  // Compare a camera pan with its known middle frame, away from the edges.
  function pan(dx) {
    const src = frame(-100, 0)
    src.getContext('2d').drawImage(image, -40 + dx, -180, 720, 720)
    return src
  }
  const read = (src) => src.getContext('2d').getImageData(32, 32, 576, 296).data
  const expected = read(pan(0))
  const pans = [2, 3, 5, 7, 9, 10, 11, 12].map((dx) => {
    const left = pan(-dx),
      right = pan(dx)
    const a = read(left),
      b = read(right)
    scan(left, right, 0.5, 180)
    const out = new Uint8Array(expected.length)
    gl.readPixels(32, 32, 576, 296, gl.RGBA, gl.UNSIGNED_BYTE, out)
    let blend = 0,
      flow = 0
    for (let y = 0; y < 296; y++)
      for (let x = 0; x < 576 * 4; x++) {
        const i = y * 576 * 4 + x
        blend += Math.abs((a[i] + b[i]) * 0.5 - expected[i])
        flow += Math.abs(out[(295 - y) * 576 * 4 + x] - expected[i])
      }
    return { pixels: dx * 2, relativeError: flow / blend }
  })
  for (let i = 0; i < 12; i++) draw((now += 50))
  scan(a, b, 0.5, 180)
  const error = gl.getError()
  close()
  return {
    moving,
    crossing,
    cut,
    pans,
    error,
    firstPairSearches,
    initial: widths[0],
    reduced: widths.at(-1),
  }
}
async function check() {
  const win = new BrowserWindow({
    show: false,
    webPreferences: { backgroundThrottling: false },
  })
  await win.loadURL('about:blank')
  const result = await build({
    entryPoints: ['src/frame-renderer.js'],
    bundle: true,
    globalName: 'renderer',
    write: false,
    plugins: [
      {
        name: 'frames',
        setup(b) {
          b.onLoad({ filter: /slow-frames\.js$/ }, () => ({
            contents:
              'export function readAhead(){return {sample:()=>window.pair,close(){}}}',
          }))
        },
      },
    ],
  })
  const jpg = fs.readFileSync('assets/cover1.jpg').toString('base64')
  const stats = await win.webContents.executeJavaScript(
    result.outputFiles[0].text +
      '\n(' +
      measure.toString() +
      ')("data:image/jpeg;base64,' +
      jpg +
      '")',
  )
  console.log(stats)
  assert.equal(stats.error, 0)
  assert.equal(stats.firstPairSearches, 1)
  assert.equal(stats.initial, 640)
  assert.equal(stats.reduced, 384)
  for (const [i, row] of stats.moving.entries()) {
    assert(Math.abs(row.center - (199.5 + (i + 1) * 3)) < 1.6)
    assert(Math.abs(row.count - 80) <= 2)
    assert(row.grey <= 3)
  }
  assert(stats.crossing.obscured <= 1)
  assert.equal(stats.cut.count, 0)
  assert.equal(stats.cut.grey, 0)
  for (const pan of stats.pans) assert(pan.relativeError < 0.7)
}
app
  .whenReady()
  .then(check)
  .then(
    () => app.exit(0),
    (e) => {
      console.error(e)
      app.exit(1)
    },
  )
