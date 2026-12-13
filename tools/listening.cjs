const { _electron } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
async function check() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const app = await _electron.launch({
    executablePath: path.resolve('Voyager Space/Voyager Space.exe'),
    args: ['--user-data-dir=' + profile, '--mute-audio'],
  })
  const errors = []
  try {
    const p = await app.firstWindow()
    const listen = (w) => {
      w.setDefaultTimeout(5500)
      w.on('pageerror', (e) => errors.push(e.message))
    }
    listen(p)
    const button = (w, name) =>
      w.getByRole('button', { name, exact: true }).first()
    const wait = (ms) => p.waitForTimeout(ms)
    async function checkMark(name) {
      const brand = p.locator('.shellBar .brand')
      const mark = await brand.locator('.mark path').evaluate((path) => ({
        fill: getComputedStyle(path).fill,
        disc: path.isPointInFill(new DOMPoint(128, 40)),
        note: path.isPointInFill(new DOMPoint(88, 178)),
      }))
      assert.deepEqual(mark, {
        fill: 'rgb(255, 255, 255)',
        disc: true,
        note: false,
      })
      await p.screenshot({
        path: 'tests/mark-' + name + '.png',
        clip: { x: 0, y: 0, width: 195, height: 65 },
      })
    }
    const shot = async (w, key) =>
      w.screenshot({
        path: 'tests/listening-' + key + '.jpg',
        quality: 94,
        scale: 'css',
      })
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1250, 760),
    )
    await p.locator('.dock').waitFor()
    const lines = [
      'We left our maps behind',
      'Past the quiet of the moon',
      'A little light between us',
      'And the sun comes into view',
      'I can see the morning now',
      'We are almost home',
      'Under a sky of gold',
    ]
    await p.evaluate(
      (text) => localStorage.setItem('lrc-demo0', text),
      lines
        .map((v, i) => '[00:' + String(i * 7).padStart(2, '0') + '.00]' + v)
        .join('\n'),
    )
    await p.reload()
    await button(p, 'Now playing').click()
    await p.locator('.verseLine').first().waitFor()
    const opening = app.waitForEvent('window', { timeout: 6500 })
    await button(p, 'Floating panel').click()
    const mini = await opening
    listen(mini)
    await mini.locator('.verseLine').first().waitFor()
    await button(mini, 'Stay open').click()
    await button(p, 'Pause song').click()
    await p.locator('.verseLine').nth(3).click()
    const current = (w) => w.locator('.verseLine[aria-current]')
    const tone = (w) =>
      w
        .locator('.mini,.app')
        .first()
        .evaluate((v) => v.style.getPropertyValue('--cover-tone'))
    await wait(1350)
    assert.equal(await p.locator('.toast').count(), 0)
    console.log(
      await mini.evaluate(() =>
        ['.miniTop', '.listeningLayout', '.albumSleeve', '.buttons'].map(
          (name) => {
            const el = document.querySelector(name),
              box = el.getBoundingClientRect()
            return [name, box.y, box.height]
          },
        ),
      ),
    )
    for (const w of [p, mini]) {
      const line = await current(w).boundingBox(),
        box = await w.locator('.verseWindow').boundingBox()
      assert.equal(await current(w).innerText(), lines[3])
      assert(Math.abs(line.y + line.height / 2 - box.y - box.height / 2) < 4)
    }
    const color = await tone(p)
    assert.equal(color, await tone(mini))
    console.log('Synced', color)
    await p.mouse.move(20, 80)
    await checkMark('warm')
    await shot(p, 'main')
    await shot(mini, 'mini')
    await mini.locator('.verseLine').nth(4).click()
    await wait(750)
    assert.equal(await current(p).innerText(), lines[4])
    await button(mini, 'Next').click()
    await wait(1450)
    for (const w of [p, mini]) {
      const area = await w.locator('.coverOnly').boundingBox(),
        art = await w.locator('.albumSleeve').boundingBox()
      assert.equal(await w.locator('.verseWindow').count(), 0)
      assert(Math.abs(area.x + area.width / 2 - art.x - art.width / 2) < 2)
      assert(Math.abs(area.y + area.height / 2 - art.y - art.height / 2) < 2)
    }
    assert.notEqual(color, await tone(p))
    assert.equal(await tone(p), await tone(mini))
    console.log('Cover only', await tone(p))
    await checkMark('cool')
    await shot(p, 'cover')
    await shot(mini, 'mini-cover')
    const coverTone = await tone(p)
    for (const mode of ['Spectrum', 'Stars']) {
      await button(p, mode).click()
      await p.locator('.spectrum').waitFor()
      await wait(680)
      assert.equal(coverTone, await tone(p))
      await shot(p, mode)
    }
    await button(p, 'Cover').click()
    await button(p, 'Previous').click()
    await p.locator('.verseLine').first().waitFor()
    await p.keyboard.press('F11')
    await wait(850)
    assert.equal(await p.locator('.playerBar').isVisible(), false)
    await p.keyboard.press('Escape')
    assert.deepEqual(errors, [])
    console.log('Panel seek, next, spectrum, fullscreen OK')
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
