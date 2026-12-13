const { _electron } = require('playwright-core')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
async function check() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const base = path.join(profile, 'Documents', 'Voyager Space')
  const video = path.join(base, 'Video', 'Orbit.webm'),
    restored = path.join(base, 'Video', 'Restored.webm')
  fs.mkdirSync(path.dirname(video), { recursive: true })
  fs.copyFileSync('assets/pulse.webm', video)
  const app = await _electron.launch({
    executablePath: path.resolve('Voyager Space/Voyager Space.exe'),
    args: ['--user-data-dir=' + profile, '--mute-audio'],
  })
  const p = await app.firstWindow()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(6500)
  const wait = (ms) => p.waitForTimeout(ms)
  const click = (name, loc = p) =>
    loc.getByRole('button', { name, exact: true }).first().click()
  const shot = async (name) => {
    await wait(370)
    await p.screenshot({
      path: 'tests/studio-' + name + '.jpg',
      quality: 92,
      scale: 'css',
    })
  }
  const esc = () => p.keyboard.press('Escape')
  const lock = () => p.locator('.vaultKey').click()
  try {
    assert.equal(
      await app.evaluate(({ app }) => app.getPath('userData')),
      profile,
    )
    await app.evaluate(
      ({ BrowserWindow, dialog, shell }, [video, restored]) => {
        BrowserWindow.getAllWindows()[0].setContentSize(1150, 750)
        dialog.showSaveDialog = async () => ({ filePath: restored })
        dialog.showOpenDialog = async () => ({ filePaths: [restored] })
        dialog.showMessageBox = async () => ({ response: 1 })
        shell.trashItem = async (f) => {
          if (f !== video) throw Error('test fixture only')
          await process
            .getBuiltinModule('fs')
            .promises.rename(video, video + '.recycled')
        }
      },
      [video, restored],
    )
    await p.locator('.dock').waitFor()
    for (const dir of ['Music', 'Video', 'Photo'])
      assert(fs.existsSync(path.join(base, dir)))
    await shot('lobby')
    await click('Settings', p.locator('.dock'))
    const outputs = p.locator('select[aria-label="Audio output"]')
    await outputs.locator('option').nth(1).waitFor({ state: 'attached' })
    console.log(
      'Outputs including default',
      await outputs.locator('option').count(),
    )
    await outputs.selectOption({ index: 1 })
    await wait(520)
    assert(await p.evaluate(() => JSON.parse(localStorage.prefs).output))
    await p.getByRole('switch', { name: 'Show indexing progress' }).click()
    await shot('settings')
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.prefs).showIndex),
      false,
    )
    await esc()
    await click('Now playing')
    await click('Audio settings')
    await p.locator('[aria-label=Preset]').selectOption({ index: 2 })
    assert.equal(await p.locator('.eqPlot input[type=range]').count(), 12)
    await shot('eq')
    await click('Spatial sound')
    await click('3D')
    for (const value of ['orbit', 'swing']) {
      await p.locator('[aria-label=Motion]').selectOption(value)
      const point = () => p.locator('.room i').getAttribute('style')
      await wait(170)
      const a = await point()
      await wait(420)
      assert.notEqual(a, await point())
    }
    await shot('spatial')
    await esc()
    await esc()
    console.log('Settings, EQ and Orbit/Swing OK')
    await click('Videos', p.locator('.dock'))
    await lock()
    await p.locator('[name=pass]').fill('test fixture password')
    await p.locator('[name=confirm]').fill('test fixture password')
    await shot('locked')
    await click('Create vault')
    await click('I saved my key')
    await click('From library')
    await click(
      'Move to Vault',
      p.locator('.vaultSelect .row').filter({ hasText: 'Orbit' }),
    )
    await p.locator('.vaultFilm').waitFor()
    await shot('vault')
    assert(fs.existsSync(video + '.recycled'))
    await click('Move out of Vault')
    await p.locator('.vaultEmpty').waitFor()
    assert.deepEqual(
      fs.readFileSync(restored),
      fs.readFileSync('assets/pulse.webm'),
    )
    await click('Encrypt a copy')
    await p.locator('.vaultFilm').waitFor()
    await lock()
    await p.locator('.vaultPage').waitFor({ state: 'hidden' })
    await lock()
    await click('Lost both? Reset Vault')
    await p.locator('[name=word]').fill('RESET')
    await click('Erase Vault')
    await p.locator('[name=confirm]').waitFor()
    assert(!fs.existsSync(path.join(profile, 'Private', 'vault.json')))
    assert.deepEqual(
      fs.readFileSync(restored),
      fs.readFileSync('assets/pulse.webm'),
    )
    assert.deepEqual(errors, [])
    console.log('Vault move (mock bin), restore, copy, lock and reset OK')
  } catch (e) {
    console.error(
      errors,
      await p
        .locator('body')
        .innerText()
        .then((t) => t.slice(-410)),
    )
    await shot('failure')
    throw e
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
