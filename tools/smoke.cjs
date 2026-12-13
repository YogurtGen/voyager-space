const { _electron } = require('playwright-core'),
  path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict')
async function check() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const packaged = process.argv.includes('packaged')
  const dir = path.resolve('tests/fixture')
  fs.mkdirSync(dir, { recursive: true })
  for (const [a, b] of [
    ['0.ogg', 'Echo - Sun.ogg'],
    ['pulse.webm', 'Test Video.webm'],
    ['cover0.jpg', 'Voyager.jpg'],
  ])
    fs.copyFileSync('assets/' + a, dir + '/' + b)
  fs.writeFileSync(
    dir + '/Echo - Sun.lrc',
    '[00:00.00]Hello Voyager\n[00:12.00]Into the dark',
  )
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
    const page = await app.firstWindow({ timeout: 9000 })
    page.setDefaultTimeout(4200)
    const errs = []
    page.on('pageerror', (e) => {
      errs.push(e.message)
      console.error(e)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 180))
    })
    const btn = (name) =>
      page.getByRole('button', { name, exact: true }).first()
    const click = async (name) => {
      if (['Videos', 'Space', 'Music', 'Photos'].includes(name)) {
        if (!(await page.locator('.dock').count()))
          await page.locator('.brand').click()
        return page
          .locator('.dock')
          .getByRole('button', { name, exact: true })
          .click()
      }
      if (
        ['Audio settings', 'Floating panel', 'Lyrics'].includes(name) &&
        (await page.locator('.access').count())
      ) {
        await page.bringToFront()
        const handle = page.locator('.access .menuHandle').last()
        await handle.hover()
        if (!(await btn(name).isVisible()))
          (await handle.focus(), await page.keyboard.press('Enter'))
      }
      return btn(name).click()
    }
    const wait = (ms) => page.waitForTimeout(ms)
    await wait(1100)
    console.log(
      page.url(),
      (await page.locator('body').innerText()).slice(0, 240),
    )
    for (const [width, height] of [
      [1360, 830],
      [1050, 700],
      [910, 620],
    ]) {
      await app.evaluate(
        ({ BrowserWindow }, [width, height]) =>
          BrowserWindow.getAllWindows()[0].setContentSize(width, height),
        [width, height],
      )
      await wait(240)
      await page.screenshot({
        path: 'tests/space' + width + '.jpg',
        quality: 86,
      })
      console.log(
        width,
        await page.evaluate(() => [
          innerWidth,
          innerHeight,
          document.querySelector('main').scrollHeight,
          document.querySelector('main').clientHeight,
        ]),
      )
    }
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1280, 800),
    )
    await click('Music')
    await page.locator('.musicNav').getByText('Songs', { exact: true }).click()
    await page.locator('.dcc-slide[data-active]').click()
    await page.locator('.catTools button').first().click()
    await page.waitForFunction(
      () => document.querySelector('.stage video').currentTime > 0.16,
      null,
      { timeout: 3800 },
    )
    console.log('audio playing')
    await click('Space')
    await page.locator('select[aria-label="Media type"]').selectOption('video')
    await click('Spin random')
    await page.locator('.csph[data-result="true"]').waitFor()
    assert.equal(await page.locator('.winner').count(), 0)
    await page.mouse.click(640, 400)
    await page.getByText('Your spin', { exact: true }).waitFor()
    await page.keyboard.press('Escape')
    await click('Music')
    await page.locator('.musicNav').getByText('Songs', { exact: true }).click()
    await wait(400)
    await page.screenshot({ path: 'tests/music.jpg' })
    await click('Audio settings')
    await click('Spatial sound')
    await click('3D')
    await page.locator('.room').click()
    await page.keyboard.press('Escape')
    await click('Floating panel')
    await wait(700)
    assert.equal(app.windows().length, 2)
    await click('Floating panel')
    await app.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = async () => ({ filePaths: [dir] })
    }, dir)
    await click('Add folder')
    await click('Change view')
    await page.getByText('Sun', { exact: true }).first().waitFor()
    await page
      .locator('.track')
      .filter({ hasText: 'Sun' })
      .locator('.item')
      .first()
      .click()
    await click('Lyrics')
    await page.getByText('Hello Voyager').first().waitFor()
    await page.keyboard.press('Escape')
    await click('Videos')
    await page
      .locator('[data-card]')
      .filter({ hasText: 'Test Video' })
      .first()
      .click()
    await page.waitForFunction(
      () => document.querySelector('.stage video').currentTime > 0.25,
      null,
      { timeout: 4500 },
    )
    console.log(
      'time ranges',
      await page
        .locator('.stage video')
        .evaluate((v) => [
          v.duration,
          v.seekable.length,
          v.seekable.length ? v.seekable.end(0) : 0,
        ]),
    )
    await click('A–B')
    await page.locator('input[name=a]').fill('30')
    await page.locator('input[name=b]').fill('32')
    await click('Apply')
    await wait(2650)
    const time = await page
      .locator('.stage video')
      .evaluate((v) => v.currentTime)
    console.log('loop', time)
    assert(time >= 30 && time < 32)
    await click('360°')
    await wait(350)
    await click('360°')
    await click('Videos')
    if (fs.existsSync(dir + '/test-h264.mp4')) {
      await page
        .locator('[data-card]')
        .filter({ hasText: 'test-h264' })
        .first()
        .click()
      await wait(550)
      console.log(
        'H.264/AAC',
        await page
          .locator('.stage video')
          .evaluate((v) => [v.duration, v.currentTime, v.error?.message]),
      )
      await click('Videos')
    }
    await app.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = async () => ({
        filePaths: [dir + '/Test Video.webm'],
      })
    }, dir)
    await click('Vault')
    await page.locator('input[name=pass]').fill('test private file')
    await page.locator('input[name=confirm]').fill('test private file')
    await click('Create vault')
    await click('I saved my key')
    await click('Encrypt a copy')
    await page.locator('.vaultFilm').first().click()
    await page.waitForFunction(
      () => document.querySelector('.vaultPlayer video')?.currentTime > 0.15,
    )
    await page.keyboard.press('Escape')
    console.log('private playback OK')
    await click('Photos')
    await click('Change view')
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ filePaths: [file] })
    }, path.resolve('assets/cover2.jpg'))
    await click('Edit details')
    await page.locator('.modal [name=artist]').fill('Sky')
    await page.locator('.modal [name=genre]').fill('Portrait')
    await click('Change cover')
    await page.locator('.metaCover img').waitFor()
    await click('Save')
    await click('Edit details')
    assert.equal(await page.locator('.modal [name=artist]').inputValue(), 'Sky')
    assert.equal(
      await page.locator('.modal [name=genre]').inputValue(),
      'Portrait',
    )
    await page.locator('.resetCover').waitFor()
    await page.keyboard.press('Escape')
    console.log('photo details and cover OK')
    await page.locator('.card').first().locator('.poster').click()
    await click('Edit')
    await page.locator('.crop canvas').waitFor()
    await click('Paper')
    await page.keyboard.press('Escape')
    await page.locator('.crop canvas').waitFor({ state: 'hidden' })
    await page.keyboard.press('Escape')
    await page.locator('.photoArea').waitFor({ state: 'hidden' })
    await app.evaluate(({ dialog }, dir) => {
      dialog.showSaveDialog = async () => ({ filePath: dir + '/export.pdf' })
      dialog.showOpenDialog = async () => ({ filePaths: [dir + '/export.pdf'] })
    }, profile)
    await page
      .locator('.cardInfo [aria-label="Select for PDF"]')
      .first()
      .click()
    await click('PDF (1)')
    await click('Save as A4 PDF')
    await page.locator('.modal').waitFor({ state: 'hidden' })
    await click('PDF → PNG')
    await page.getByText('Page 1', { exact: true }).waitFor()
    await page.keyboard.press('Escape')
    console.log('PDF round trip OK')
    await click('Settings')
    await page.locator('.modal input[type=range]').fill('3')
    await page.keyboard.press('Escape')
    await click('Floating panel')
    await wait(4300)
    const panel = app.windows()[1]
    await panel.locator('.bubbleButton').click()
    await wait(700)
    assert(await panel.locator('.miniTop').isVisible())
    await click('Floating panel')
    console.log('panel restored')
    await click('Settings')
    await page.locator('.modal select').first().selectOption('id')
    await page.getByText('Pengaturan', { exact: true }).first().waitFor()
    assert.equal(errs.length, 0)
    console.log('PASS')
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
