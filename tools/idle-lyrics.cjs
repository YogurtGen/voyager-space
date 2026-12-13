const { _electron } = require('playwright-core'),
  assert = require('node:assert/strict'),
  path = require('node:path'),
  fs = require('node:fs')
async function test() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const app = await _electron.launch({
    executablePath: path.resolve('Voyager Space/Voyager Space.exe'),
    args: ['--user-data-dir=' + profile, '--mute-audio'],
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(6000)
    const errors = []
    const click = (w, name) =>
      w.getByRole('button', { name, exact: true }).first().click()
    await p.locator('.dock').waitFor()
    await p.evaluate(() => {
      localStorage.setItem(
        'lrc-demo0',
        '[00:00.00]Under the sky\n[00:04.00]One more line',
      )
      localStorage.setItem(
        'prefs',
        JSON.stringify({
          ...JSON.parse(localStorage.getItem('prefs')),
          seconds: 3,
          corner: 'BR',
          auto: true,
          pin: true,
        }),
      )
    })
    await p.reload()
    await click(p, 'Now playing')
    await p.locator('.verseLine').first().waitFor()
    const opened = app.waitForEvent('window')
    await click(p, 'Floating panel')
    const mini = await opened
    mini.on('pageerror', (e) => errors.push(e.message))
    const state = () =>
      app.evaluate(({ BrowserWindow, screen }) => {
        const w = BrowserWindow.getAllWindows().find((win) =>
          win.webContents.getURL().endsWith('#panel'),
        )
        const b = w.getBounds()
        return {
          visible: w.isVisible(),
          top: w.isAlwaysOnTop(),
          b,
          area: screen.getDisplayMatching(b).workArea,
        }
      })
    await mini.locator('.verseLine').first().waitFor()
    await p.mouse.move(100, 120)
    console.log('lyrics', await state())
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => !w.webContents.getURL().endsWith('#panel'))
        .minimize(),
    )
    const bubble = mini.locator('.bubbleButton')
    for (let i = 0; i < 3; i++) {
      await bubble.waitFor({ timeout: 8000 })
      await p.waitForTimeout(800)
      if (i === 1) {
        await app.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()
            .find((w) => w.webContents.getURL().endsWith('#panel'))
            .setAlwaysOnTop(false),
        )
      }
      await p.waitForTimeout(950)
      const { visible, top, b, area } = await state()
      console.log('bubble', i, visible, top, b, area)
      assert(visible && top && b.width >= 50 && b.height >= 50 && b.width <= 64)
      assert(
        b.x >= area.x &&
          b.y >= area.y &&
          b.x + b.width <= area.x + area.width &&
          b.y + b.height <= area.y + area.height,
      )
      await mini.screenshot({ path: 'tests/lyrics-bubble.png' })
      await bubble.click()
      await mini.locator('.verseLine').first().waitFor()
      await p.waitForTimeout(650)
      assert((await state()).b.width >= 345)
      await mini.mouse.move(-8, -8)
    }
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
