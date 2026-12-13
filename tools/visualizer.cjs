const { _electron } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

async function check() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const app = await _electron.launch({
    executablePath: path.resolve('Voyager Space/Voyager Space.exe'),
    args: ['--user-data-dir=' + profile, '--mute-audio'],
  })
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(5500)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1200, 750),
    )
    const click = (name) =>
      page.getByRole('button', { name, exact: true }).first().click()
    await page.locator('.dock').waitFor()
    await click('Now playing')
    await click('Stars')
    await page.waitForFunction(
      () => document.querySelector('.record')?.style.scale,
    )
    await page.evaluate(async () => {
      const media = document.querySelector('.stage video')
      media.currentTime = 0.2
      await media.play()
    })
    // Measure a short strip just above the scaled sleeve. The median
    // ignores isolated stars crossing the sample.
    const glow = () =>
      page.evaluate(() => {
        const canvas = document.querySelector('.spectrum')
        const radius =
          document.querySelector('.record .art').getBoundingClientRect().width /
          2
        const y = Math.round(
          canvas.height * (0.5 - (1.08 * radius) / canvas.clientHeight),
        )
        const strip = canvas
          .getContext('2d')
          .getImageData(Math.floor(canvas.width / 2) - 12, y, 25, 1)
        return strip.data.filter((v, i) => i % 4 === 3).sort()[12]
      })
    async function sample(seconds) {
      return page.evaluate(
        (duration) =>
          new Promise((resolve) => {
            const start = performance.now()
            const disc = document.querySelector('.record')
            const media = document.querySelector('.stage video')
            const frames = []
            function read(t) {
              frames.push([
                Math.round(media.currentTime * 100) / 100,
                Number(disc.style.scale),
              ])
              if (t - start < duration * 1000) requestAnimationFrame(read)
              else resolve(frames)
            }
            requestAnimationFrame(read)
          }),
        seconds,
      )
    }
    const summary = (frames) => {
      const scales = frames.map((f) => f[1])
      return {
        frames: frames.length,
        min: Math.min(...scales),
        max: Math.max(...scales),
        peaks: frames
          .filter((f, i) => f[1] > 1.078 && frames[i - 1]?.[1] <= 1.078)
          .map((f) => f[0]),
      }
    }
    console.log('Intro', summary(await sample(3.5)))
    for (const mode of ['Stars', 'Spectrum']) {
      if (mode === 'Spectrum') await click(mode)
      await page.evaluate(() => {
        document.querySelector('.stage video').currentTime = 10.8
      })
      const stats = summary(await sample(4.65))
      console.log(mode, stats)
      assert(stats.max - stats.min > 0.075 && stats.peaks.length >= 2)
      await page.waitForFunction(
        () => Number(document.querySelector('.record').style.scale) > 1.078,
      )
      const beatGlow = await glow()
      const edgeClear = await page.evaluate(() => {
        const canvas = document.querySelector('.spectrum')
        const ctx = canvas.getContext('2d')
        return [0, canvas.height - 1].every(
          (y) =>
            !ctx
              .getImageData(0, y, canvas.width, 1)
              .data.some((v, i) => i % 4 === 3 && v),
        )
      })
      assert(edgeClear, mode + ' edge clipped')
      await page.screenshot({
        path: 'tests/reactive-' + mode + '.jpg',
        quality: 93,
        scale: 'css',
      })
      await page.waitForFunction(
        () => Number(document.querySelector('.record').style.scale) < 1.025,
      )
      const quietGlow = await glow()
      await click('Pause song')
      await page.waitForTimeout(1250)
      const rest = await page
        .locator('.record')
        .evaluate((b) => Number(b.style.scale))
      assert(Math.abs(rest - 1) < 0.001)
      const pausedGlow = await glow()
      console.log(mode, { beatGlow, quietGlow, pausedGlow })
      // Keep the peak soft while maintaining distinct changes with the music.
      assert(beatGlow >= 45 && beatGlow <= 100)
      assert(beatGlow > quietGlow * 1.5 && beatGlow - quietGlow > 22)
      assert(pausedGlow < 6)
      await page.screenshot({
        path: 'tests/glow-' + mode + '.jpg',
        quality: 94,
        scale: 'css',
      })
      if (mode === 'Stars') {
        await app.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()[0].setContentSize(940, 620),
        )
        await click('Play song')
      }
    }
    assert.deepEqual(errors, [])
    console.log('Reactive cover and pause OK')
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
