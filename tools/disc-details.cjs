const { _electron } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

async function run() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const app = await _electron.launch({
    executablePath: path.resolve('Voyager Space/Voyager Space.exe'),
    args: ['--user-data-dir=' + profile, '--mute-audio'],
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(6000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1330, 795),
    )
    await p
      .locator('.dock')
      .getByRole('button', { name: 'Music', exact: true })
      .click()
    await p.locator('.musicNav').getByText('Songs', { exact: true }).click()
    const center = p.locator('.dcc-slide[data-active]')
    const first = p.locator('.catTitle b').first()
    const media = p.locator('.stage video')
    const title = () => center.getAttribute('aria-label')
    const name = await title()
    await center.click()
    await first.waitFor()
    await p.waitForTimeout(680)
    assert.equal(await p.locator('.catHero h1').innerText(), 'Nora North')
    assert(await p.locator('.openCatalogue[aria-current]').isVisible())
    assert.equal(await first.innerText(), 'Blue Hour')
    assert.equal(await p.locator('.catTitle').count(), 2)
    assert.equal(await media.evaluate((el) => el.paused), true)
    assert.equal(await p.locator('.playerBar .item b').innerText(), 'Blue Hour')
    assert(await p.locator('.musicNav').isVisible())
    await p.mouse.move(60, 400)
    await p.screenshot({
      path: 'tests/disc-details.jpg',
      quality: 94,
      scale: 'css',
    })
    await p.locator('.catTools button').first().click()
    await p.waitForFunction(
      () => document.querySelector('.stage video').currentTime > 0.1,
    )
    await p.keyboard.press('Escape')
    assert.equal(await title(), name)
    await p.waitForTimeout(530)
    const other = p.locator('.dcc-slide[aria-label^="3 of"]')
    await other.click()
    await first.waitFor()
    assert.equal(await first.innerText(), 'Phase Shift')
    assert.equal(await p.locator('.playerBar .item b').innerText(), 'Blue Hour')
    assert.equal(await media.evaluate((el) => el.paused), false)
    await p.locator('.catHero > div button').click()
    assert((await title()).includes('Phase Shift'))
    assert.deepEqual(errors, [])
    console.log('Disc, artist, list, playback continuity, Esc, Back OK')
  } finally {
    await app.close()
  }
}
run().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
