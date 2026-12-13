const { _electron } = require('playwright-core')
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict')
async function check() {
  const packaged = process.argv.includes('packaged')
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const folder = path.join(profile, 'sample')
  fs.mkdirSync(folder)
  fs.copyFileSync('assets/pulse.webm', path.join(folder, 'Orbit.webm'))
  fs.writeFileSync(
    path.join(folder, 'Orbit.lrc'),
    '[00:00.00]Signal found\n[00:07.00]Second line',
  )
  const app = await _electron.launch({
    executablePath: packaged
      ? path.resolve('Voyager Space/Voyager Space.exe')
      : require('electron'),
    args: [
      '--user-data-dir=' + profile,
      '--mute-audio',
      ...(packaged ? [] : ['.']),
    ],
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(5200)
    const errs = []
    p.on('pageerror', (e) => {
      errs.push(e.message)
      console.error(e.message)
    })
    const wait = (ms) => p.waitForTimeout(ms)
    const button = (loc, name) =>
      loc.getByRole('button', { name, exact: true }).first()
    const modal = p.locator('.modal'),
      tools = p.locator('.stageTools'),
      movie = p.locator('.movie')
    const video = p.locator('.stage video')
    const click = (name) => button(tools, name).click()
    const close = async () => {
      await p.keyboard.press('Escape')
      await modal.waitFor({ state: 'hidden' })
    }
    const read = () => video.evaluate((v) => v.currentTime)
    const snap = (name) =>
      p.screenshot({
        path: 'tests/video-' + name + '.jpg',
        quality: 90,
        scale: 'css',
      })
    const state = async (enabled) => {
      await p.waitForFunction(
        (on) =>
          document.querySelector('.app').classList.contains('playbackFull') ===
          on,
        enabled,
      )
      await wait(390)
      const win = await app.evaluate(({ BrowserWindow, screen }) => {
        const w = BrowserWindow.getAllWindows()[0]
        return {
          full: w.isFullScreen(),
          size: w.getBounds(),
          display: screen.getDisplayMatching(w.getBounds()).bounds,
        }
      })
      assert.equal(win.full, enabled)
      if (enabled) {
        for (const prop of ['width', 'height'])
          assert(
            Math.abs(win.size[prop] - win.display[prop]) <= 2,
            JSON.stringify(win),
          )
        const videoBox = await movie.boundingBox()
        const viewport = await p.evaluate(() => [innerWidth, innerHeight])
        assert(
          Math.abs(videoBox.width - viewport[0]) <= 1 &&
            Math.abs(videoBox.height - viewport[1]) <= 1,
        )
        console.log('fullscreen', viewport)
      }
    }
    await app.evaluate(({ BrowserWindow, dialog }, folder) => {
      BrowserWindow.getAllWindows()[0].setContentSize(1050, 685)
      dialog.showOpenDialog = async () => ({ filePaths: [folder] })
    }, folder)
    const dock = p.locator('.dock')
    await dock.waitFor()
    for (const enabled of [true, false]) {
      await p.keyboard.press('F11')
      await wait(420)
      assert.equal(
        await app.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()[0].isFullScreen(),
        ),
        enabled,
      )
    }
    console.log('Lobby F11 OK')
    await button(dock, 'Add folder').click()
    await wait(650)
    await button(dock, 'Videos').click()
    const open = () =>
      p.locator('[data-card]').filter({ hasText: 'Orbit' }).first().click()
    await open()
    await p.waitForFunction(
      () => document.querySelector('.movie video')?.currentTime > 0.1,
    )
    await click('Fullscreen')
    await state(true)
    const hiddenMenu = async () => {
      await wait(300)
      assert.equal(await p.locator('.shellBar').isVisible(), false)
      assert.equal(await tools.isVisible(), false)
      assert.equal(await p.locator('.panoTools').isVisible(), false)
      await p
        .locator('.filmControls')
        .waitFor({ state: 'hidden', timeout: 3400 })
    }
    await hiddenMenu()
    await p.mouse.move(640, 320, { steps: 10 })
    await hiddenMenu()
    await snap('full')
    const edge = async () => {
      const [x, y] = await p.evaluate(() => [innerWidth / 2, innerHeight - 10])
      await p.mouse.move(x, y, { steps: 8 })
      await button(movie, 'Exit fullscreen').waitFor()
      assert.equal(await tools.isVisible(), false)
    }
    await edge()
    await wait(350)
    await snap('edge')
    await p.mouse.move(200, 230)
    await hiddenMenu()
    await p.keyboard.press('Escape')
    await state(false)
    await click('Audio settings')
    await modal
      .locator('select[aria-label="Preset"]')
      .selectOption({ index: 2 })
    await button(modal, 'Spatial sound').click()
    await button(modal, '3D').click()
    await modal.locator('.room').click()
    await close()
    await movie.dblclick({ position: { x: 150, y: 105 } })
    await state(true)
    assert(await video.evaluate((v) => !v.paused))
    await edge()
    await button(movie, 'Exit fullscreen').click()
    await state(false)
    await p.keyboard.press('f')
    await state(true)
    await p.keyboard.press('f')
    await state(false)
    console.log('audio studio, Esc, double-click, F and exit verified')
    await movie.hover()
    await button(movie, 'Pause').click()
    const now = await read()
    await click('+5s')
    assert(Math.abs((await read()) - now - 5) < 0.12)
    await click('−5s')
    assert(Math.abs((await read()) - now) < 0.12)
    await tools.locator('select').selectOption('1.75')
    assert.equal(await video.evaluate((v) => v.playbackRate), 1.75)
    await click('Lyrics')
    await modal.getByText('Second line').click()
    assert(Math.abs((await read()) - 7) < 0.12)
    await close()
    await click('Edit tags')
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ filePaths: [file] })
    }, path.resolve('assets/cover1.jpg'))
    await button(modal, 'Change cover').click()
    await modal.locator('.resetCover').waitFor()
    await modal.locator('input[name=genre]').fill('Demo')
    await modal.locator('input[name=artist]').fill('Voyager')
    await modal.locator('input[name=tags]').fill('Blue, ice, blue')
    await button(modal, 'Save').click()
    await click('Edit tags')
    assert.equal(await modal.locator('input[name=genre]').inputValue(), 'Demo')
    await modal.locator('.resetCover').waitFor()
    assert.equal(
      await modal.locator('input[name=artist]').inputValue(),
      'Voyager',
    )
    assert.equal(
      await modal.locator('input[name=tags]').inputValue(),
      'Blue, ice',
    )
    await button(modal, 'Add to queue').click()
    if (await modal.isVisible()) await close()
    await click('Queue')
    assert((await modal.locator('.track').count()) >= 2)
    await close()
    console.log('seek, speed, lyrics, tags and queue OK')
    await click('Fit to window')
    const enlarged = await movie.boundingBox()
    await click('Restore video size')
    assert(enlarged.width > (await movie.boundingBox()).width)
    await click('A–B')
    await modal.locator('input[name=a]').fill('30')
    await modal.locator('input[name=b]').fill('32')
    await button(modal, 'Apply').click()
    await click('360°')
    await p.locator('.pano').waitFor()
    await p.locator('.panoTools input').first().fill('92')
    await button(movie, 'Play').click()
    await click('Fullscreen')
    await state(true)
    await hiddenMenu()
    await snap('360')
    await wait(1100)
    const t = await read()
    assert(t >= 30 && t < 32.1, 'loop time ' + t)
    await p.keyboard.press('Escape')
    await state(false)
    await click('360°')
    await tools.locator('button.pill').first().click()
    await button(modal, 'Clear').click()
    await click('Floating panel')
    await wait(900)
    assert.equal(app.windows().length, 2)
    await app
      .windows()[1]
      .waitForFunction(
        () =>
          Array.from(document.images).some((img) => img.naturalWidth === 480),
        null,
        { timeout: 4800 },
      )
    await p.bringToFront()
    await click('Floating panel')
    await wait(400)
    assert.equal(app.windows().length, 1)
    await p.keyboard.press('F11')
    await state(true)
    await hiddenMenu()
    await p.keyboard.press('F11')
    await state(false)
    await click('Back')
    await state(false)
    await p.locator('.videoIndex').waitFor()
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(900, 620),
    )
    await open()
    await wait(470)
    await snap('window')
    const bounds = await tools.boundingBox()
    assert(bounds.y + bounds.height <= 622)
    await click('Fullscreen')
    await state(true)
    await p.keyboard.press('Escape')
    await state(false)
    await tools.waitFor()
    await p.keyboard.press('Escape')
    await p.locator('.videoIndex').waitFor()
    await p.keyboard.press('Escape')
    await dock.waitFor()
    console.log('Esc from fullscreen to player, video library and lobby OK')
    assert.deepEqual(errs, [])
    console.log('window fit, A–B, panorama, panel and Back OK')
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
