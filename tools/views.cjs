const { _electron } = require('playwright-core'),
  path = require('node:path'),
  fs = require('node:fs')
const packaged = process.argv.includes('packaged')
async function run() {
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
    timeout: 14000,
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(3200)
    p.on('pageerror', (e) => console.log(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 160))
    })
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1280, 720),
    )
    const snap = async (n, ms = 800) => {
      await p.waitForTimeout(ms)
      await p.screenshot({
        path: 'tests/new-' + n + '.jpg',
        quality: 88,
        scale: 'css',
      })
      console.log(n)
    }
    const nav = async (name) => {
      if (!(await p.locator('.dock').count())) await p.locator('.brand').click()
      await p
        .locator('.dock')
        .getByRole('button', { name, exact: true })
        .click()
    }
    const tab = (s) =>
      p
        .locator('.musicNav')
        .getByRole('button', { name: new RegExp(s, 'i') })
        .click()
    await p.waitForTimeout(400)
    await p.mouse.move(10, 250)
    await p.mouse.move(640, 360, { steps: 16 })
    await p.waitForTimeout(450)
    await p.mouse.move(641, 360)
    await p.waitForFunction(
      () =>
        document.querySelectorAll('.dock span')[4].getBoundingClientRect()
          .width >= 57,
    )
    await p.waitForTimeout(400)
    const lobby = await app.evaluate(async ({ BrowserWindow }) => {
      const img =
        await BrowserWindow.getAllWindows()[0].webContents.capturePage()
      return img.resize({ width: 1280 }).toJPEG(95).toString('base64')
    })
    fs.writeFileSync('tests/new-lobby.jpg', Buffer.from(lobby, 'base64'))
    console.log(
      'dock dimensions',
      await p.locator('.dock').boundingBox(),
      await p.locator('.dock span').nth(4).boundingBox(),
    )
    if (process.argv.includes('lobby')) return
    await nav('Space')
    await snap('space', 1200)
    await p.mouse.move(50, 350)
    await p.mouse.wheel(0, 420)
    await snap('cards', 2200)
    await p.getByRole('button', { name: 'Spin random', exact: true }).click()
    await snap('spinning', 480)
    await snap('settled', 970)
    await p.mouse.click(640, 360)
    await snap('winner', 780)
    await p.keyboard.press('Escape')
    await nav('Music')
    await tab('songs')
    await p.mouse.move(50, 550)
    await snap('song', 1250)
    await p.locator('.dcc-btn').last().click()
    await snap('moved')
    await tab('playlist')
    await snap('playlist', 1250)
    await p.mouse.move(620, 400)
    const first = await p.locator('.fanOpen').innerText()
    await p.mouse.wheel(0, 110)
    await snap('wheel', 760)
    console.log(first, await p.locator('.fanOpen').innerText())
    await tab('album')
    await p.locator('.scrollPrompt').click()
    await snap('album', 1250)
    await nav('Photos')
    await snap('gallery', 2100)
    await nav('Videos')
    await snap('casual', 1450)
    await p.getByText('Slide', { exact: true }).click()
    await snap('slide', 1900)
    await p.locator('.videoIndex button').first().click()
    await p.mouse.move(640, 300)
    await snap('player', 900)
  } finally {
    await app.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
