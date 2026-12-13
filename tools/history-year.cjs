const { _electron } = require('playwright-core')
const assert = require('node:assert/strict'),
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
    p.setDefaultTimeout(5200)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const year = await p.evaluate(() => new Date().getFullYear())
    const field = p.locator('.historyYear select')
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1060, 685),
    )
    const open = async (type) => {
      await p
        .locator('.dock')
        .getByRole('button', { name: 'History', exact: true })
        .click()
      await field.click()
      await p.waitForTimeout(350)
      assert(await field.evaluate((e) => e.matches(':open')))
      const box = await field.boundingBox()
      await p.screenshot({
        path: 'tests/history-' + type + '.png',
        scale: 'css',
        clip: {
          x: Math.round(box.x - 83),
          y: Math.round(box.y - 35),
          width: 298,
          height: 285,
        },
      })
      await p.keyboard.press('Escape')
      await p.waitForTimeout(320)
      assert(await field.isVisible())
      assert(!(await field.evaluate((e) => e.matches(':open'))))
    }
    await open('one')
    await p.evaluate(
      (year) =>
        localStorage.setItem(
          'plays',
          JSON.stringify(
            [3, 1, 2].map((n) => ({
              when: new Date(year - n, 1, 2).getTime(),
              type: 'song',
              id: 'demo0',
              title: 'Solar Drift',
              seconds: n * 60,
              valid: true,
            })),
          ),
        ),
      year,
    )
    await p.reload()
    await open('many')
    await field.click()
    await p.keyboard.press('ArrowDown')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(300)
    assert.equal(await field.inputValue(), String(year - 1))
    assert((await p.locator('.recap').innerText()).includes(String(year - 1)))
    await field.click()
    await p.locator('.historyYear option').last().click()
    assert.equal(await field.inputValue(), String(year - 3))
    assert.deepEqual(errors, [])
    console.log('PASS History selector, Esc, keyboard, click and recap')
  } finally {
    await app.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
