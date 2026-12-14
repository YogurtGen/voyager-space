// Optional live smoke test. Downloads only the FMA CC0 contest entry to an isolated test directory.
const { _electron } = require('playwright-core')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const { parseFile } = require('music-metadata')
async function run() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const folder = path.join(profile, 'Music')
  fs.mkdirSync(folder)
  const app = await _electron.launch({
    executablePath: path.resolve('Voyager Space/Voyager Space.exe'),
    args: ['--user-data-dir=' + profile, '--mute-audio'],
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(8000)
    p.on('pageerror', (e) => console.error(e.message))
    await app.evaluate(({ dialog, BrowserWindow }, folder) => {
      dialog.showOpenDialog = async () => ({ filePaths: [folder] })
      BrowserWindow.getAllWindows()[0].setContentSize(1100, 740)
    }, folder)
    const click = (name) =>
      p.getByRole('button', { name, exact: true }).first().click()
    const input = p.locator('.online textarea')
    const wait = async () => {
      await p
        .locator('.online .progressWheel')
        .waitFor({ state: 'hidden', timeout: 190000 })
      console.log((await p.locator('.online').innerText()).slice(-540))
    }
    await click('Music')
    await click('Download music')
    await input.fill('https://open.spotify.com/user/spotify')
    await click('Check links')
    await wait()
    const pick = p.locator('.linkChoices input')
    assert((await pick.count()) >= 2)
    await pick.nth(0).check()
    await pick.nth(1).check()
    assert(await p.getByRole('button', { name: 'Download MP3' }).isDisabled())
    await p.locator('.matchSources .downloadOption:first-child input').check()
    assert(await p.getByRole('button', { name: 'Download MP3' }).isEnabled())
    await p
      .locator('.modal')
      .screenshot({ path: 'tests/online.png', scale: 'css' })
    const modal = p.locator('.modalBody')
    const inside = await modal.evaluate(
      (el) => el.scrollHeight - el.clientHeight,
    )
    assert(inside < 3, 'Download button clipped by ' + inside + ' pixels')
    await p.locator('.savePath').click()
    await input.fill(
      'https://soundcloud.com/freemusicarchive/crown-the-invisible-the',
    )
    await click('Check links')
    await wait()
    await click('Download MP3')
    await wait()
    await p.locator('.transferSummary').waitFor()
    const mp3 = fs.readdirSync(folder).find((x) => x.endsWith('.mp3'))
    assert(mp3)
    const { common, format } = await parseFile(path.join(folder, mp3))
    console.log(
      'audio',
      common.title,
      common.artist,
      format.duration,
      common.picture?.length,
    )
    assert(format.duration > 45)
    await p.keyboard.press('Escape')
    await p.keyboard.press('Control+k')
    await p.locator('.modal input').first().fill('Spaniard')
    await p.locator('.modal .track .item').first().click()
    await p.waitForFunction(
      () => document.querySelector('.stage video').currentTime > 1,
    )
    console.log('Imported file playable')
    const l = await p.evaluate(() =>
      window.voyager.online('lyrics', {
        song: {
          title: 'Never Gonna Give You Up',
          artist: 'Rick Astley',
          duration: 213,
        },
      }),
    )
    console.log('synced lyrics', l.synced, l.text?.length, l.error)
    assert(l.synced)
  } finally {
    await app.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
