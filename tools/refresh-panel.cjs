const { _electron } = require('playwright-core')
const assert = require('node:assert/strict'),
  path = require('node:path'),
  fs = require('node:fs')
async function check() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const app = await _electron.launch({
    executablePath: path.resolve('Voyager Space/Voyager Space.exe'),
    args: ['--user-data-dir=' + profile, '--mute-audio'],
  })
  try {
    const p = await app.firstWindow()
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(6500)
    const click = (name, loc = p) =>
      loc.getByRole('button', { name, exact: true }).first().click()
    const l = (s) => p.locator(s)
    const resize = (width) =>
      app.evaluate(
        ({ BrowserWindow }, width) =>
          BrowserWindow.getAllWindows()[0].setContentSize(width, 680),
        width,
      )
    await resize(920)
    await l('.dock').waitFor()
    await p.evaluate(() =>
      localStorage.setItem(
        'prefs',
        JSON.stringify({
          ...JSON.parse(localStorage.getItem('prefs')),
          auto: true,
          seconds: 1,
          corner: 'TR',
        }),
      ),
    )
    await p.reload()
    await click('Now playing', l('.dock'))
    await l('.listening').waitFor()
    const opened = app.waitForEvent('window')
    await click('Floating panel')
    const mini = await opened
    mini.on('pageerror', (e) => errors.push(e.message))
    await p.mouse.move(36, 400)
    const bubble = mini.locator('.bubbleButton')
    await bubble.waitFor({ timeout: 7000 })
    async function capture(name) {
      await p.waitForTimeout(1300)
      await mini.screenshot({ path: 'tests/bubble-' + name + '.png' })
      const data = await bubble.evaluate((el) => {
        const svg = el.querySelector('path')
        return {
          tone: getComputedStyle(el).getPropertyValue('--bubble-tone'),
          ring: getComputedStyle(el).backgroundImage,
          center: getComputedStyle(el.querySelector('.mark')).backgroundColor,
          fill: getComputedStyle(svg).fill,
          note: svg.isPointInFill(new DOMPoint(88, 178)),
        }
      })
      assert.equal(data.fill, 'rgb(255, 255, 255)')
      assert.equal(data.note, false)
      console.log(name, data.tone, data.center)
      return data
    }
    const warm = await capture('warm')
    await click('Next', l('.playerBar'))
    const cool = await capture('cool')
    assert.notEqual(warm.tone, cool.tone)
    assert.notEqual(warm.center, cool.center)
    await bubble.click()
    await mini.locator('.miniTop').waitFor()
    await click('Floating panel')
    await p.keyboard.press('Escape')
    await click('Videos', l('.dock'))
    const refresh = l('.refreshLibrary')
    await refresh.waitFor()
    await p.waitForTimeout(500)
    const dir = await p.evaluate(() => window.voyager.libraryBase())
    assert(dir.startsWith(profile + path.sep))
    const index = l('.videoIndex option')
    const before = await index.count()
    assert(before > 0)
    fs.copyFileSync(
      'assets/pulse.webm',
      path.join(dir, 'Video', 'Fresh video.webm'),
    )
    const video = l('.stage video')
    const playing = await video.evaluate((v) => [
      v.src,
      v.currentTime,
      v.paused,
    ])
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll('.videoIndex option')).some(
        (o) => o.textContent === 'Fresh video',
      ),
    )
    assert.equal(await index.count(), before + 1)
    const nested = path.join(dir, 'Video', 'Subfolder')
    fs.mkdirSync(nested)
    fs.renameSync(
      path.join(dir, 'Video', 'Fresh video.webm'),
      path.join(nested, 'Renamed video.webm'),
    )
    fs.copyFileSync('assets/0.ogg', path.join(dir, 'Music', 'Auto song.ogg'))
    fs.copyFileSync(
      'assets/cover1.jpg',
      path.join(dir, 'Photo', 'Auto photo.jpg'),
    )
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll('.videoIndex option')).some(
        (o) => o.textContent === 'Renamed video',
      ),
    )
    assert.equal(await index.count(), before + 1)
    await p.keyboard.press('Control+k')
    await l('.libraryResults').waitFor()
    assert.match(await l('.libraryResults').innerText(), /Auto photo/)
    assert.match(await l('.libraryResults').innerText(), /Auto song/)
    await p.keyboard.press('Escape')
    fs.copyFileSync('assets/pulse.webm', path.join(nested, 'Nested video.webm'))
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll('.videoIndex option')).some(
        (o) => o.textContent === 'Nested video',
      ),
    )
    assert.equal(await index.count(), before + 2)
    fs.unlinkSync(path.join(nested, 'Nested video.webm'))
    await p.waitForFunction(
      (count) =>
        document.querySelectorAll('.videoIndex option').length === count,
      before + 1,
    )
    console.log(
      'Automatic add, nested file, rename, remove, photo and music OK',
    )
    await refresh.click()
    await l('.refreshLibrary[aria-busy=false]').waitFor()
    assert.equal(await index.count(), before + 1)
    const after = await video.evaluate((v) => [v.src, v.currentTime, v.paused])
    assert.equal(playing[0], after[0])
    assert(!playing[2] && !after[2] && after[1] >= playing[1])
    await p.mouse.move(200, 300)
    await p.screenshot({
      path: 'tests/refresh-video.png',
      clip: { x: 410, y: 0, width: 510, height: 64 },
      scale: 'css',
    })
    console.log('Manual refresh still works, playback continuous')
    await l('.brand').click()
    await click('Music', l('.dock'))
    await click('Songs', l('.musicNav'))
    await l('.dcc-slide[data-active]').waitFor()
    for (const w of [890, 980, 1180, 1280]) {
      await resize(w)
      await p.waitForTimeout(300)
      const nav = await l('.musicNav').boundingBox(),
        buttons = await l('.barActions').boundingBox()
      console.log(w, 'header gap', buttons.x - nav.x - nav.width)
      assert(nav.x + nav.width <= buttons.x)
    }
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
