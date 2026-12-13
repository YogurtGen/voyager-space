const { _electron } = require('playwright-core')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
async function check() {
  const packaged = process.argv.includes('packaged')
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
  })
  try {
    const page = await app.firstWindow()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 80))
    })
    page.setDefaultTimeout(5500)
    const wait = (n) => page.waitForTimeout(n)
    const button = (parent, name) =>
      parent.getByRole('button', { name, exact: true }).first()
    const nav = page.locator('.musicNav')
    const dock = page.locator('.dock')
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1040, 680),
    )
    await button(dock, 'Space').click()
    const sphere = page.locator('.csph')
    await sphere.waitFor()
    await page.waitForFunction(() => !document.activeViewTransition)
    await sphere.hover()
    const center = page.locator('.csph-c').first()
    const position = () => center.evaluate((el) => el.style.transform)
    await page.mouse.move(435, 420)
    for (let i = 0; i < 14; i++) {
      const old = await position()
      await page.mouse.wheel(0, i < 10 ? 76 : -100)
      await page.waitForFunction(
        (before) =>
          document.querySelector('.csph-c')?.style.transform !== before,
        old,
        { timeout: 1200 },
      )
      await wait(100)
      assert.notEqual(await position(), old, 'wheel ' + i)
    }
    await wait(2100)
    const old = await position()
    await page.mouse.wheel(120, 0)
    await wait(300)
    assert.notEqual(await position(), old)
    console.log('wheel 15/15')
    await wait(1800)
    await page.keyboard.press('t')
    await wait(140)
    assert.equal(await page.locator('.csph.dark').count(), 0)
    await page.keyboard.press('t')
    await page.locator('select[aria-label="Media type"]').selectOption('song')
    await wait(240)
    await sphere.press('ArrowRight')
    await page.locator('.csph:not([data-current="spin"])').waitFor()
    const selected = await sphere.getAttribute('data-current')
    const expected = require('../src/library.cjs').demo.find(
      (s) => s.id === selected,
    )
    await sphere.press('Enter')
    await page.locator('.catTitle').first().waitFor()
    assert.equal(
      await page.locator('.catTitle b').first().innerText(),
      expected.title,
    )
    await page.keyboard.press('Escape')
    await sphere.waitFor()
    await wait(480)
    await center.click()
    const again = button(page.locator('.shellBar'), 'Spin random')
    for (let i = 0; i < 3; i++) {
      if (i) await again.click()
      await wait(160)
      const spin = await position()
      if (i === 1)
        for (let k = 0; k < 8; k++) {
          await again.click()
          await wait(80)
        }
      await wait(300)
      assert.notEqual(await position(), spin)
      await page.locator('.csph[data-result="true"]').waitFor()
      await wait(340)
      assert.equal(await page.locator('.winner').count(), 0)
      const face = await sphere.evaluate(
        (el) =>
          [...el.querySelectorAll('.cueFace')]
            .find((v) => v.parentElement.style.zIndex === '2000')
            ?.querySelector('strong')?.textContent,
      )
      await page.mouse.click(520, 340)
      await page.locator('.catTitle').first().waitFor()
      const title = await page.locator('.catTitle b').first().innerText()
      assert.equal(title, face)
      assert.equal(await page.locator('.catInfo b').innerText(), face)
      await page.waitForFunction(
        () => !document.querySelector('.stage video').paused,
      )
      console.log('spin to Catalogue', title)
      await page.keyboard.press('Escape')
      await sphere.waitFor()
      await wait(460)
    }
    const back = () => page.keyboard.press('Escape')
    for (const type of ['playlist', 'album']) {
      await page.locator('select[aria-label="Media type"]').selectOption(type)
      await again.click()
      await page.locator('.csph[data-result="true"]').waitFor()
      const title = await sphere.evaluate(
        (el) =>
          [...el.querySelectorAll('.cueFace')]
            .find((v) => v.parentElement.style.zIndex === '2000')
            .querySelector('strong').textContent,
      )
      assert.equal(await sphere.getAttribute('title'), 'Open in Catalogue')
      assert.equal(await page.locator('.winner').count(), 0)
      await page.mouse.click(520, 340)
      await page.locator('.catHero h1').waitFor()
      assert.equal(await page.locator('.catHero h1').innerText(), title)
      assert.equal(await page.locator('.winner').count(), 0)
      assert((await page.locator('.catTitle').count()) > 0)
      assert(await page.locator('.openCatalogue[aria-current]').isVisible())
      await wait(1000)
      await page.screenshot({
        path: 'tests/spin-' + type + '.jpg',
        quality: 94,
        scale: 'css',
      })
      await back()
      await sphere.waitFor()
      await page.waitForFunction(() => !document.activeViewTransition)
      assert.equal(
        await page.locator('select[aria-label="Media type"]').inputValue(),
        type,
      )
      console.log('Spin to Catalogue and back', type, title)
    }
    await back()
    await dock.waitFor()
    await button(dock, 'Music').click()
    await page.locator('.musicCatalog').waitFor()
    await button(nav, 'Songs').click()
    await page.locator('.dcc-slide[data-active]').waitFor()
    await wait(800)
    assert(
      (await page.locator('.dcc-slide[data-active] canvas:visible').count()) ===
        2,
    )
    await button(nav, 'Album').click()
    await page.locator('.scrollPrompt').click()
    await wait(900)
    const album = page.locator('.popupCard').first()
    const albumName = await album.getAttribute('aria-label')
    const albumOffset = await page
      .locator('main')
      .evaluate((el) => el.scrollTop)
    await album.click()
    await page.locator('.catTitle').first().waitFor()
    assert.equal(await page.locator('.catHero h1').innerText(), albumName)
    assert(await page.locator('.openCatalogue[aria-current]').isVisible())
    await wait(560)
    await page.screenshot({
      path: 'tests/cat-album.jpg',
      quality: 94,
      scale: 'css',
    })
    await page.keyboard.down('Escape')
    await page.locator('.scrollPrompt').waitFor()
    await page.keyboard.down('Escape')
    await page.keyboard.up('Escape')
    await wait(450)
    assert(
      Math.abs(
        (await page.locator('main').evaluate((el) => el.scrollTop)) -
          albumOffset,
      ) < 3,
    )
    assert.equal(await nav.isVisible(), true)
    await button(nav, 'Playlist').click()
    const fan = page.locator('.fanOpen')
    await fan.waitFor()
    await page.mouse.move(520, 380)
    await wait(550)
    for (const d of [100, 100, 100, -100, -100]) {
      const first = await fan.innerText()
      await page.mouse.wheel(0, d)
      await wait(500)
      assert.notEqual(await fan.innerText(), first)
    }
    console.log('playlist, album details OK')
    await button(nav, 'Quick navigation').click()
    await page.locator('.catList>button').first().click()
    await wait(650)
    await button(nav, 'Songs').click()
    await page.locator('.dcc-slide[data-active]').waitFor()
    await button(nav, 'Quick navigation').click()
    await page.locator('.catList>button').last().click()
    await wait(800)
    assert(
      (
        await page.locator('.dcc-slide[data-active]').getAttribute('aria-label')
      ).startsWith('6 of'),
    )
    console.log('catalogue OK')
    await button(nav, 'Quick navigation').click()
    await page.locator('.catList').waitFor()
    await back()
    await page.locator('.catList').waitFor({ state: 'hidden' })
    await wait(420)
    assert.equal(await nav.isVisible(), true)
    await page.keyboard.press('Control+k')
    await page.locator('.modal').waitFor()
    await back()
    await page.locator('.modal').waitFor({ state: 'hidden' })
    await nav.waitFor()
    await back()
    await dock.waitFor()
    for (const section of ['Photos', 'History', 'Videos']) {
      await button(dock, section).click()
      await dock.waitFor({ state: 'detached' })
      await wait(450)
      await back()
      await dock.waitFor()
    }
    await back()
    assert.equal(await dock.isVisible(), true)
    console.log('Esc on all sections, album, catalogue, search and lobby OK')
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
