const { _electron } = require('playwright-core'),
  fs = require('fs'),
  path = require('path')
async function benchmark() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const app = await _electron.launch({
    executablePath: process.argv.includes('packaged')
      ? path.resolve('Voyager Space/Voyager Space.exe')
      : require('electron'),
    args: [
      '--user-data-dir=' + profile,
      '--mute-audio',
      ...(process.argv.includes('packaged') ? [] : ['.']),
    ],
  })
  try {
    const page = await app.firstWindow()
    page.on('pageerror', (e) => console.error(e.message))
    page.setDefaultTimeout(8500)
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1280, 720),
    )
    await page
      .locator('.dock')
      .getByRole('button', { name: 'Music', exact: true })
      .click()
    await page.locator('.musicNav').getByText('Songs', { exact: true }).click()
    const disc = page.locator('.dcc-slide[data-active]')
    await disc.waitFor()
    await page.mouse.move(10, 480)
    async function sample(mode) {
      console.log(
        mode,
        await page.evaluate(async (mode) => {
          const timings = [],
            start = performance.now()
          let last = start,
            step = 0
          await new Promise((done) => {
            function tick(n) {
              if (n > last) timings.push(n - last)
              last = n
              if (mode === 'slide' && n - start > step * 620) {
                document.querySelectorAll('.dcc-btn')[1]?.click()
                step++
              }
              if (n - start < 2000) requestAnimationFrame(tick)
              else done()
            }
            requestAnimationFrame(tick)
          })
          timings.sort((a, b) => a - b)
          return {
            cards: document.querySelectorAll('.dcc-slide').length,
            dom: document.querySelectorAll('.dcc-stage *').length,
            fps: Math.round((timings.length * 1000) / (last - start)),
            p95: Math.round(timings[Math.floor(timings.length * 0.95)]),
            slow: timings.filter((t) => t >= 33).length,
          }
        }, mode),
      )
    }
    await page.waitForTimeout(350)
    await sample('idle')
    await disc.click()
    await page.waitForFunction(
      () => document.querySelector('.stage video').currentTime > 0.1,
    )
    await sample('playing')
    await sample('slide')
    if (process.argv.includes('profile')) {
      console.log(await app.evaluate(({ app }) => app.getGPUFeatureStatus()))
      for (const [name, css] of [
        ['unmask', '.dcc-disc,.dcc-edge{mask:none!important}'],
        [
          'flat',
          '.dcc-tilt,.dcc-slide{transform-style:flat!important}.dcc-edge,.dcc-shade{display:none!important}',
        ],
        ['glint', '.dcc-sheen{display:none!important}'],
        [
          'roll',
          '.dcc-roll{transform:none!important}.dcc-idle{animation:none!important}',
        ],
        ['noSvg', '.dcc-disc svg{display:none!important}'],
      ]) {
        console.log(name)
        await page.addStyleTag({ content: css })
        await sample('slide')
      }
      return
    }
    const dir = path.resolve('tests/disc-fixtures')
    fs.mkdirSync(dir, { recursive: true })
    for (let i = 0; i < 100; i++)
      if (!fs.existsSync(dir + '/Track ' + i + '.ogg'))
        fs.copyFileSync('assets/0.ogg', dir + '/Track ' + i + '.ogg')
    await app.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = async () => ({ filePaths: [dir] })
    }, dir)
    await page
      .getByRole('button', { name: 'Add folder', exact: true })
      .first()
      .click()
    await page.waitForFunction(
      () =>
        document
          .querySelector('.dcc-slide')
          ?.getAttribute('aria-label')
          ?.includes('of 106'),
      null,
      { timeout: 18000 },
    )
    await page.waitForTimeout(600)
    await sample('library')
    await sample('slide')
  } finally {
    await app.close()
  }
}
benchmark().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
