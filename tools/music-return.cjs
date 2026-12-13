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
    p.setDefaultTimeout(6000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const l = (s) => p.locator(s)
    const click = (name, parent = p) =>
      parent.getByRole('button', { name, exact: true }).first().click()
    const enter = () => click('Music', l('.dock'))
    const goBack = async () => {
      await l('.brand').click()
      await enter()
    }
    await app.evaluate(({ BrowserWindow, shell }) => {
      BrowserWindow.getAllWindows()[0].setContentSize(1220, 780)
      globalThis.testPaths = []
      shell.openPath = async (dir) => {
        globalThis.testPaths.push(dir)
        return ''
      }
    })
    await l('.dock').waitFor()
    await p.evaluate(() =>
      localStorage.setItem(
        'lists',
        JSON.stringify(
          Array.from({ length: 28 }, (_, i) => ({
            id: 'pl' + i,
            title: 'Collection ' + i,
            ids: Array.from(
              { length: i === 20 ? 132 : 3 },
              (_, n) => 'demo' + (n % 6),
            ),
          })),
        ),
      ),
    )
    await p.reload()
    await enter()
    const center = l('.catCenter'),
      left = l('.catSideLists')
    await left.getByText('Collection 20', { exact: true }).click()
    await click('Show more', center)
    await p.waitForFunction(
      () => document.querySelectorAll('.catTitle').length === 132,
    )
    await center.evaluate(
      (el) => (el.scrollTop = el.scrollHeight - el.clientHeight - 270),
    )
    const pos = async () =>
      Promise.all([center, left].map((el) => el.evaluate((e) => e.scrollTop)))
    const old = await pos()
    assert(old[0] > 4500 && old[1] > 0)
    await goBack()
    await l('.catHero h1').waitFor()
    await p.waitForTimeout(350)
    assert.equal(await l('.catHero h1').innerText(), 'Collection 20')
    assert.equal(await l('.catTitle').count(), 132)
    assert.deepEqual(await pos(), old)
    console.log('Restored playlist, center and sidebar', old)
    await left.getByText('Collection 21', { exact: true }).click()
    await p.waitForFunction(
      () =>
        document.querySelector('.catHero h1')?.innerText === 'Collection 21',
    )
    assert.equal((await pos())[0], 0)
    await click('Album', l('.musicNav'))
    await l('.albumHeading').waitFor()
    await l('main').evaluate((el) => (el.scrollTop = 450))
    const top = await l('main').evaluate((el) => el.scrollTop)
    assert(top > 0)
    await goBack()
    await l('.albumHeading').waitFor()
    assert.equal(await l('main').evaluate((el) => el.scrollTop), top)
    console.log('Restored album scroll', top)
    await click('Settings', l('.shellBar'))
    const dialog = l('.modal')
    await dialog.locator('.baseFolder').waitFor()
    await p.waitForTimeout(360)
    await dialog.screenshot({
      path: 'tests/settings-folder.jpg',
      quality: 95,
      scale: 'css',
    })
    const base = await dialog.locator('.baseFolder b').innerText()
    const folders = await dialog
      .locator('.folder:not(.baseFolder) .row small')
      .allInnerTexts()
    assert(folders.length >= 3)
    await click('Go to folder', dialog.locator('.baseFolder'))
    for (const btn of await dialog
      .locator('.folder:not(.baseFolder) [aria-label="Go to folder"]')
      .all())
      await btn.click()
    assert.equal(
      await p.evaluate((dir) => window.voyager.openFolder(dir), profile),
      false,
    )
    assert.deepEqual(await app.evaluate(() => globalThis.testPaths), [
      base,
      ...folders,
    ])
    assert.equal(await p.evaluate(() => window.voyager.libraryBase()), base)
    console.log('Folder dispatch checked for base and', folders.length, 'roots')
    await p.reload()
    await enter()
    await l('.catFilters').waitFor()
    assert.equal((await pos())[0], 0)
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
