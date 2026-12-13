const { _electron } = require('playwright-core')
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict')
async function check() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const packaged = process.argv.includes('packaged')
  const app = await _electron.launch({
    executablePath: packaged
      ? path.resolve('Voyager Space/Voyager Space.exe')
      : require('electron'),
    args: [
      '--user-data-dir=' + profile,
      '--mute-audio',
      ...(packaged ? [] : ['.']),
    ],
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(6000)
    const err = []
    p.on('pageerror', (e) => err.push(e.message))
    const wait = (n) => p.waitForTimeout(n)
    const size = (w, h) =>
      app.evaluate(
        ({ BrowserWindow }, [w, h]) =>
          BrowserWindow.getAllWindows()[0].setContentSize(w, h),
        [w, h],
      )
    const snap = (name) =>
      p.screenshot({
        path: 'tests/fan-' + name + '.jpg',
        quality: 93,
        scale: 'css',
      })
    await size(1320, 685)
    await p
      .locator('.dock')
      .getByRole('button', { name: 'Music', exact: true })
      .click()
    await p.locator('.musicNav').getByText('Playlist', { exact: true }).click()
    await p.locator('.fanTrack').waitFor()
    await p.mouse.move(625, 160)
    await wait(1200)
    const card = p.locator('.cf-card')
    assert.equal(await card.count(), 6)
    async function sample() {
      const values = await card.evaluateAll((els) =>
        els.map((el) => +el.style.opacity),
      )
      assert.equal(values.filter((x) => x === 0).length, 1)
      assert.equal(values.filter((x) => x === 1).length, 3)
      assert(values.every((v) => v === 0 || (v > 0.7 && v <= 1)))
      assert.notEqual(
        await p
          .locator('.fanTrack')
          .evaluate((el) => getComputedStyle(el).maskImage),
        'none',
      )
      console.log('opacity', values)
    }
    await sample()
    await snap('idle')
    const monitor = () =>
      p.evaluate(async () => {
        const els = [...document.querySelectorAll('.cf-card')]
        const start = performance.now(),
          out = []
        await new Promise((resolve) => {
          function tick() {
            out.push(els.map((el) => +el.style.opacity))
            if (performance.now() - start < 830) requestAnimationFrame(tick)
            else resolve()
          }
          requestAnimationFrame(tick)
        })
        return out
      })
    for (const delta of [110, -110]) {
      const initial = await p.locator('.fanOpen').innerText()
      const frames = monitor()
      await wait(60)
      await p.mouse.wheel(0, delta)
      const samples = await frames
      const leaving = samples.at(-1).indexOf(0)
      const values = samples.map((row) => row[leaving])
      console.log(
        'exit',
        delta,
        values.filter((v, i) => !i || v !== values[i - 1]).slice(0, 36),
      )
      assert(values[0] > 0.7 && values.at(-1) === 0)
      assert(new Set(values.filter((x) => x > 0.02 && x < 0.69)).size >= 3)
      assert.notEqual(await p.locator('.fanOpen').innerText(), initial)
      await sample()
    }
    await p.mouse.move(660, 310)
    await p.mouse.down()
    await p.mouse.move(562, 310, { steps: 12 })
    await wait(160)
    await snap('moving')
    await p.mouse.move(420, 310, { steps: 12 })
    await p.mouse.up()
    await wait(1000)
    await sample()
    for (const [w, h] of [
      [910, 620],
      [1600, 900],
      [1280, 720],
    ]) {
      await size(w, h)
      await p.mouse.move(w / 2, 150)
      await wait(500)
      for (let i = 0; i < 7; i++) {
        await p.mouse.wheel(0, 120)
        await wait(200)
      }
      await wait(1150)
      await sample()
      await snap(w)
    }
    assert.deepEqual(err, [])
    console.log('PASS')
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
