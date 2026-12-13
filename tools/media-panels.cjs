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
    p.setDefaultTimeout(5500)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const l = (s) => p.locator(s)
    const click = (name) =>
      p.getByRole('button', { name, exact: true }).first().click()
    const shot = async (name) => {
      await p.waitForTimeout(350)
      await l('.modal').screenshot({
        path: 'tests/' + name + '.jpg',
        quality: 95,
        scale: 'css',
      })
    }
    const resize = (width, height) =>
      app.evaluate(
        ({ BrowserWindow }, size) =>
          BrowserWindow.getAllWindows()[0].setContentSize(...size),
        [width, height],
      )
    await resize(1280, 840)
    await l('.dock').waitFor()
    await p.evaluate(() =>
      localStorage.setItem(
        'tags',
        JSON.stringify({
          demo0: {
            title:
              'Gucci Flip Flops x Careless Whisper – Viral Version + Low Honor',
          },
        }),
      ),
    )
    await p.reload()
    await l('.dock').waitFor()
    await resize(940, 620)
    await p.keyboard.press('Control+k')
    const field = l('.modal input')
    const results = l('.libraryResults')
    await results.waitFor()
    await l('.modal').evaluate((el) =>
      Promise.all(el.getAnimations().map((animation) => animation.finished)),
    )
    const before = await field.boundingBox()
    const heading = await l('.modal h2').boundingBox()
    assert((await results.boundingBox()).y > before.y + before.height + 5)
    await results.hover()
    await p.mouse.wheel(0, 185)
    await p.waitForFunction(
      () => document.querySelector('.libraryResults').scrollTop > 0,
    )
    await shot('search-scroll')
    assert.deepEqual(await field.boundingBox(), before)
    assert.deepEqual(await l('.modal h2').boundingBox(), heading)
    assert(await field.evaluate((el) => el === document.activeElement))
    await field.fill('Careless Whisper')
    assert.equal(await results.evaluate((el) => el.scrollTop), 0)
    assert.match(await results.innerText(), /Careless Whisper/)
    await field.fill('missing-result-123456')
    assert.equal(await results.innerText(), 'No results')
    await p.keyboard.press('Escape')
    await l('.modal').waitFor({ state: 'hidden' })
    await resize(1280, 840)
    await click('Music')
    await l('.musicCatalog').waitFor()
    await p.waitForTimeout(1000)
    await click('Audio settings')
    await click('Spatial sound')
    await l('[aria-label="Add track"]').selectOption({ index: 2 })
    const sel = l('[aria-label="Active track"]')
    await sel.selectOption({ index: 0 })
    await shot('mix-fix')
    for (const size of [
      [1280, 840],
      [940, 620],
    ]) {
      await resize(...size)
      await p.waitForTimeout(130)
      const data = await sel.evaluate((el) => {
        const c = el.querySelector('selectedcontent')
        return [
          el.title,
          c.innerText,
          c.scrollWidth,
          c.clientWidth,
          c.offsetHeight,
          el.offsetHeight,
        ]
      })
      console.log(data)
      assert(
        data[1].includes('Careless Whisper') &&
          data[2] > data[3] &&
          data[4] < data[5],
      )
    }
    await p.keyboard.press('Escape')
    await resize(1100, 740)
    await click('Download music')
    await shot('download-fix')
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('online')
      ipcMain.handle('online', (_, action) =>
        action === 'inspect'
          ? {
              choices: Array.from({ length: 8 }, (_, key) => ({
                key,
                source: 'Spotify',
                kind: 'playlist',
                title: 'Playlist ' + (key + 1),
                count: 24,
              })),
              errors: [],
            }
          : {
              saved: 0,
              existing: 0,
              synced: 0,
              existingLyrics: 0,
              missing: 0,
              plain: 0,
              extras: {},
              errors: [],
              lists: [],
              sources: [],
              review: [
                {
                  title: '4Me 4Me',
                  artist: 'Malcolm Todd',
                  duration: 210,
                  candidate: {
                    title: '4Me 4Me – Malcolm Todd (Music Video)',
                    duration: 214,
                    channel: 'Malcolm Todd',
                    url: 'https://www.youtube.com/watch?v=IqzfU9T-UEM',
                  },
                },
              ],
            },
      )
    })
    await l('.online textarea').fill('https://open.spotify.com/user/test')
    await click('Check links')
    await l('.linkChoices input').first().check()
    await l('.matchNotice input').check()
    await shot('download-pick')
    assert(
      (await l('.modalBody').evaluate((e) => e.scrollHeight - e.clientHeight)) <
        3,
    )
    await click('Download MP3')
    await l('.reviewList').waitFor()
    await shot('download-review')
    assert((await l('.reviewList').innerText()).includes('3:34'))
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
