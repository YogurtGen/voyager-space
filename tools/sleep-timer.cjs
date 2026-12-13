const { _electron } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

async function check() {
  const packaged = process.argv.includes('packaged')
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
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
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(6000)
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    const upper = p.locator('.barActions .sleepButton')
    const lower = p.locator('.transport .sleepButton')
    const timer = () => upper.click()
    const screen = p.locator('.modal')
    const media = p.locator('.stage video')
    const active = async () => {
      const state = await upper.getAttribute('aria-pressed')
      assert.equal(await lower.getAttribute('aria-pressed'), state)
      return state
    }
    const pause = () => media.evaluate((el) => el.paused)
    const playing = () =>
      p.waitForFunction(() => {
        const el = document.querySelector('.stage video')
        return !el.paused && el.currentTime > 0
      })
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(890, 620),
    )
    await click('Now playing')
    await playing()
    await click('Repeat')
    await click('Repeat')
    await click('Shuffle')
    await lower.click()
    const minutes = screen.locator('input')
    for (const v of ['0', '1.5', '1441', '']) {
      await minutes.fill(v)
      assert.equal(await minutes.evaluate((el) => el.checkValidity()), false)
    }
    await click('End of song')
    assert.equal(await active(), 'true')
    const footer = p.locator('.playerBar')
    const layout = async (width) => {
      const moon = await lower.boundingBox()
      const play = await footer.locator('.play').boundingBox()
      const volume = await footer.locator('.volume').boundingBox()
      const repeat = await footer
        .getByRole('button', { name: 'Repeat' })
        .boundingBox()
      assert(Math.abs(play.x + play.width / 2 - width / 2) < 1)
      assert(Math.abs(moon.y - repeat.y) < 1)
      assert(moon.x > repeat.x + repeat.width && moon.x + moon.width < volume.x)
    }
    await layout(890)
    await timer()
    await p.waitForTimeout(380)
    await screen.screenshot({ path: 'tests/sleep-end.png' })
    await p.keyboard.press('Escape')
    const src = await media.evaluate((el) => {
      el.currentTime = el.duration - 0.45
      return el.currentSrc
    })
    await p.waitForTimeout(1400)
    assert.equal(await pause(), true)
    assert.equal(await media.evaluate((el) => el.currentSrc), src)
    assert.equal(await active(), 'false')
    console.log('End of song overrides repeat one and shuffle')
    await click('Play')
    await playing()
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1200, 700),
    )
    await p.waitForFunction(() => innerWidth === 1200)
    await layout(1200)
    await timer()
    await click('30 minutes')
    await p.locator('.toast').waitFor({ state: 'hidden' })
    await footer.screenshot({ path: 'tests/sleep-bar.png', scale: 'css' })
    await lower.click()
    await p.waitForTimeout(1200)
    assert.match(await p.getByRole('timer').innerText(), /^29:[45]\d$/)
    await click('Cancel timer')
    assert.equal(await active(), 'false')
    assert.equal(await pause(), false)
    await timer()
    await click('30 minutes')
    await timer()
    await minutes.fill('1')
    const start = Date.now()
    await click('Update timer')
    await click('Next')
    await playing()
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(890, 620),
    )
    await p.keyboard.press('Escape')
    await p.locator('.dock').waitFor()
    await timer()
    await p.waitForTimeout(1300)
    assert.match(await p.getByRole('timer').innerText(), /^0:5\d$/)
    await p.keyboard.press('Escape')
    await click('Music')
    await p.locator('.musicNav').waitFor()
    await click('Settings')
    await screen.locator('select').first().selectOption('id')
    await p.keyboard.press('Escape')
    await click('Timer tidur')
    await p.waitForTimeout(450)
    await p.screenshot({ path: 'tests/sleep-id.png' })
    await p.keyboard.press('Escape')
    const nav = await p.locator('.musicNav').boundingBox()
    const bar = await p.locator('.barActions').boundingBox()
    assert(nav.x + nav.width < bar.x)
    console.log('30 min, cancel, custom, next, lobby and Indonesian UI OK')
    if (process.argv.includes('realtime')) {
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0].minimize(),
      )
      await p.waitForTimeout(Math.max(0, start + 55500 - Date.now()))
      assert.equal(await pause(), false)
      await p.waitForTimeout(6500)
      assert.equal(await pause(), true)
      assert.equal(await active(), 'false')
      console.log('1 minute elapsed with window minimized, paused OK')
    }
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
}
check().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
