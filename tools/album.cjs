const { _electron } = require('playwright-core')
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict')
async function test() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const app = await _electron.launch({
    executablePath: path.resolve('Voyager Space/Voyager Space.exe'),
    args: ['--mute-audio', '--user-data-dir=' + profile],
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(5500)
    const err = []
    p.on('pageerror', (e) => err.push(e.message))
    const wait = (ms) => p.waitForTimeout(ms)
    const snap = async (id) =>
      p.screenshot({
        path: 'tests/new-' + id + '.jpg',
        quality: 90,
        scale: 'css',
      })
    await p
      .locator('.dock')
      .getByRole('button', { name: 'Music', exact: true })
      .click()
    const nav = p.locator('.musicNav')
    await nav.getByText('Album', { exact: true }).click()
    await p.locator('.albumHeading').waitFor()
    for (const [w, h] of [
      [900, 620],
      [1600, 1000],
      [1280, 720],
    ]) {
      await app.evaluate(
        ({ BrowserWindow }, [w, h]) =>
          BrowserWindow.getAllWindows()[0].setContentSize(w, h),
        [w, h],
      )
      const position = async (y) =>
        p.locator('main').evaluate((m, y) => (m.scrollTop = y), y)
      await position(0)
      await wait(850)
      if (w === 1280) await snap('album-intro')
      for (const y of [0, 0.24 * h, 0.44 * h, 0.55 * h, 0.7 * h, h, 1.25 * h]) {
        await position(y)
        await wait(90)
        const pos = await p.evaluate(() => {
          const box = (s) => document.querySelector(s).getBoundingClientRect()
          return {
            header: box('.shellBar').bottom,
            bg: getComputedStyle(document.querySelector('.shellBar')).backgroundColor,
            image: getComputedStyle(document.querySelector('.shellBar')).backgroundImage,
            line: getComputedStyle(document.querySelector('.shellBar')).boxShadow,
            main: box('main').top,
            title: box('.albumHeading').top,
            opacity: +getComputedStyle(document.querySelector('.albumHeading'))
              .opacity,
            navEnd: box('.musicNav').right,
            tools: box('.barActions').left,
          }
        })
        assert(pos.main >= pos.header - 0.5, JSON.stringify(pos))
        assert(pos.navEnd < pos.tools, JSON.stringify(pos))
        assert.equal(pos.bg,'rgba(0, 0, 0, 0)')
        assert.equal(pos.image,'none')
        assert.equal(pos.line,'none')
        assert(
          pos.title > pos.header || pos.opacity < 0.01,
          JSON.stringify(pos),
        )
        if (w === 1280 && y === 0.44 * h) await snap('album-mid')
      }
      await position(0)
      await p.locator('.scrollPrompt').click()
      await wait(1060)
      const top = await p.locator('.popupCard').first().boundingBox()
      console.log(w, h, top.y)
      assert(top.y > 75)
      if (w === 1280) {
        await wait(600)
        await snap('album')
        await position(h - 40)
        await wait(550)
        await snap('album-edge')
      }
    }
    await p.locator('.popupCard').first().click()
    await p.locator('.catTitle').first().waitFor()
    await nav.getByText('Songs', { exact: true }).click()
    await wait(1000)
    await snap('song')
    assert((await p.locator('.dcc-head').boundingBox()).y >= 63)
    assert.deepEqual(err, [])
    console.log('PASS')
  } finally {
    await app.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
