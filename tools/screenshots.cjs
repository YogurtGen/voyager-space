const { _electron } = require('playwright-core')
const path = require('node:path'),
  fs = require('node:fs')
async function run() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  fs.mkdirSync('docs/images', { recursive: true })
  const app = await _electron.launch({
    executablePath: require('electron'),
    args: ['--user-data-dir=' + profile, '--mute-audio', '.'],
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(8000)
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1320, 805),
    )
    const loc = (s) => p.locator(s)
    const click = (name, el = p) =>
      el.getByRole('button', { name, exact: true }).first().click()
    const nav = async (name) => {
      if (!(await loc('.dock').count())) await loc('.brand').click()
      await click(name, loc('.dock'))
    }
    await loc('.dock').waitFor()
    await p.evaluate(() => {
      localStorage.setItem(
        'lrc-demo0',
        '[00:00.00]We left our maps behind\n[00:01.50]Under a sky of gold\n[00:08.00]The horizon bends away\n[00:18.00]We are almost home',
      )
      localStorage.setItem(
        'lists',
        JSON.stringify([
          {
            id: 'night',
            title: 'Midnight Drive',
            ids: ['demo0', 'demo1', 'demo2', 'demo3', 'demo4', 'demo5'],
          },
        ]),
      )
    })
    await p.reload()
    await loc('.dock').waitFor()
    const shot = async (name, ms = 1300) => {
      await p.mouse.move(4, 420)
      await p.waitForTimeout(ms)
      await p.screenshot({
        path: 'docs/images/' + name + '.jpg',
        quality: 92,
        scale: 'css',
      })
      console.log(name)
    }
    await nav('Music')
    await loc('.catFilters').waitFor()
    await shot('catalogue')
    await loc('.catSideLists')
      .getByText('Midnight Drive', { exact: true })
      .click()
    await shot('playlist')
    await click('Songs', loc('.musicNav'))
    await shot('discs')
    await nav('Space')
    await shot('space', 1900)
    await nav('Photos')
    await shot('photos', 2250)
    await nav('Videos')
    await shot('videos', 1750)
    await nav('Now playing')
    await loc('.verseLine').first().waitFor()
    await shot('lyrics', 2100)
    await click('Stars')
    await shot('stars', 1200)
    await click('Audio settings')
    await shot('studio', 550)
  } finally {
    await app.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
