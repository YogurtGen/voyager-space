const { _electron } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
async function check() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const app = await _electron.launch({
    executablePath: require('electron'),
    args: ['--user-data-dir=' + profile, '--mute-audio', '.'],
  })
  const p = await app.firstWindow()
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  p.setDefaultTimeout(5000)
  const l = (s) => p.locator(s)
  const btn = (s, loc = p) =>
    loc
      .getByRole(
        [
          'Add to playlist',
          'Remove from this playlist',
          'Edit details',
        ].includes(s)
          ? 'menuitem'
          : 'button',
        { name: s, exact: true },
      )
      .first()
  const click = (s, loc) => btn(s, loc).click()
  const shot = async (name) => {
    await p.waitForTimeout(460)
    await p.screenshot({
      path: 'tests/cat-' + name + '.jpg',
      quality: 94,
      scale: 'css',
    })
  }
  const resize = (w, h) =>
    app.evaluate(
      ({ BrowserWindow }, [w, h]) =>
        BrowserWindow.getAllWindows()[0].setContentSize(w, h),
      [w, h],
    )
  const open = async () => {
    await click('Music', l('.dock'))
    await l('.musicCatalog').waitFor()
    assert(await l('.openCatalogue[aria-current="page"]').isVisible())
    assert(await l('.catFilters').isVisible())
  }
  async function checkSettings(theme) {
    await click('Settings', l('.shellBar'))
    const dialog = l('.modal')
    const title = dialog.locator(':scope > .top')
    const body = dialog.locator('.modalBody')
    await body.waitFor()
    await p.waitForTimeout(400)
    const color = await dialog.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    )
    const rect = await title.boundingBox()
    assert(
      await title.evaluate((el) => {
        const style = getComputedStyle(el)
        return (
          style.backgroundImage === 'none' &&
          style.backgroundColor === 'rgba(0, 0, 0, 0)'
        )
      }),
    )
    await dialog.screenshot({
      path: 'tests/cat-settings-' + theme + '.jpg',
      quality: 94,
      scale: 'css',
    })
    await body.hover()
    await p.mouse.wheel(0, 450)
    await p.waitForFunction(
      () => document.querySelector('.modalBody').scrollTop > 0,
    )
    assert.deepEqual(await title.boundingBox(), rect)
    assert((await body.boundingBox()).y >= rect.y + rect.height - 1)
    await title.locator('button').click()
    return color
  }
  try {
    await resize(1320, 820)
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ filePaths: [file] })
    }, path.resolve('assets/cover3.jpg'))
    await l('.dock').waitFor()
    await p.evaluate(() => {
      localStorage.setItem(
        'lrc-demo0',
        '[00:00]We left our maps behind\n[00:05]Under a sky of gold\n[00:11]The horizon bends away\n[00:17]We are almost home',
      )
      localStorage.setItem(
        'lists',
        JSON.stringify([
          {
            id: 'mine',
            title: 'Midnight Drive',
            ids: ['demo0', 'demo1', 'demo2', 'demo3', 'demo4', 'demo5'],
          },
        ]),
      )
    })
    await p.reload()
    await open()
    await p.waitForTimeout(950)
    await shot('home')
    const left = l('.catSideLists')
    const center = l('.catCenter')
    const field = l('.catSearch input')
    const placeholder = () =>
      field.evaluate((el) => getComputedStyle(el, '::placeholder').opacity)
    assert.equal(await placeholder(), '1')
    await field.click()
    assert.equal(await placeholder(), '0')
    for (const panel of [left, center, l('.catRight')]) {
      assert.equal(
        await panel.evaluate((el) => getComputedStyle(el).scrollbarWidth),
        'none',
      )
    }
    await center.hover()
    await p.mouse.wheel(0, 240)
    await p.waitForFunction(
      () => document.querySelector('.catCenter').scrollTop > 0,
    )
    await center.locator('button').first().focus()
    await p.keyboard.press('Home')
    await p.waitForFunction(
      () => document.querySelector('.catCenter').scrollTop === 0,
    )
    assert.equal(await placeholder(), '1')
    const searchRect = await field.boundingBox()
    await left.getByText('Midnight Drive').click()
    await l('.catGrip').first().waitFor()
    assert.equal(await l('.catCenter').evaluate((el) => el.scrollTop), 0)
    // Wait until the incoming view can receive a click without Playwright scrolling it.
    await p.waitForFunction(() => {
      const row = document.querySelector('.catTitle')
      const { x, y } = row.getBoundingClientRect()
      return row.contains(document.elementFromPoint(x + 18, y + 16))
    })
    await l('.catTitle').first().click()
    await shot('detail')
    const settingsColor = await checkSettings('warm')
    const shuffle = p.getByRole('button', { name: 'Shuffle', exact: true })
    await click('Shuffle', l('.catTools'))
    await shot('shuffle')
    assert.equal(await shuffle.count(), 2)
    assert(
      await shuffle.evaluateAll((buttons) =>
        buttons.every(
          (button) =>
            button.getAttribute('aria-pressed') === 'true' &&
            getComputedStyle(button, '::after').width === '4px' &&
            getComputedStyle(button).color === 'rgb(69, 229, 151)',
        ),
      ),
    )
    await click('Shuffle', l('.playerBar'))
    const repeat = l('.playerBar').getByRole('button', { name: /^Repeat / })
    for (const mode of ['all', 'one', 'off']) {
      await repeat.click()
      const enabled = mode !== 'off'
      assert.equal(await repeat.getAttribute('aria-label'), 'Repeat ' + mode)
      assert.equal(await repeat.getAttribute('aria-pressed'), String(enabled))
      await p.waitForFunction((enabled) => {
        const button = document.querySelector(
          '.playerBar [aria-label^="Repeat "]',
        )
        return (
          (getComputedStyle(button).color === 'rgb(69, 229, 151)') ===
            enabled &&
          (getComputedStyle(button, '::after').content !== 'none') === enabled
        )
      }, enabled)
    }
    assert(
      await shuffle.evaluateAll((buttons) =>
        buttons.every(
          (button) =>
            button.getAttribute('aria-pressed') === 'false' &&
            getComputedStyle(button, '::after').content === 'none',
        ),
      ),
    )
    assert(await l('.stage video').evaluate((v) => !v.paused))
    assert.equal(await l('.catCenter').evaluate((el) => el.scrollTop), 0)
    await l('.catLyrics .verseLine').nth(1).click()
    assert(await l('.stage video').evaluate((v) => v.currentTime >= 4.95))
    const order = () => l('.catTitle b').allInnerTexts()
    await l('.catGrip').nth(0).dragTo(l('.catGrip').nth(2))
    assert.equal((await order())[2], 'Solar Drift')
    await l('.catGrip').nth(2).press('ArrowUp')
    assert.equal((await order())[1], 'Solar Drift')
    await click('More', l('.catTracks'))
    await shot('menu')
    await click('Add to playlist', l('.songPop'))
    await shot('to-list')
    assert(
      await l('.popLists button')
        .filter({ hasText: 'Midnight Drive' })
        .isDisabled(),
    )
    const otherList = l('.popLists button').filter({ hasText: 'Golden Hour' })
    assert(await otherList.isEnabled())
    await otherList.click()
    assert(await otherList.isDisabled())
    await p.keyboard.press('Escape')
    await click('Remove from this playlist')
    assert.equal((await order()).length, 5)
    await click('Add', l('.catTools'))
    await shot('add')
    await l('.pickSongs button').filter({ hasText: 'Blue Hour' }).click()
    await click('Done')
    assert.equal((await order())[5], 'Blue Hour')
    await click('Name & details')
    await click('Change cover', l('.modal'))
    await l('.metaCover img').waitFor()
    await l('.modal [name=title]').fill('Voyage')
    await click('Save')
    await shot('cover')
    await l('.catTitle').first().click({ button: 'right' })
    await click('Edit details')
    await l('.modal [name=artist]').fill('Luna')
    await l('.modal [name=genre]').fill('Dream pop')
    await click('Change cover', l('.modal'))
    await l('.metaCover img').waitFor()
    await shot('metadata')
    await click('Save')
    await p.keyboard.press('Control+k')
    assert.equal(await placeholder(), '0')
    await l('.catSearch input').fill('Luna')
    await shot('search')
    assert.equal(await l('.catTitle').count(), 1)
    await p.keyboard.press('Escape')
    await resize(940, 620)
    await shot('small')
    await p.reload()
    await open()
    await left.getByText('Golden Hour', { exact: true }).click()
    assert.equal((await order())[3], 'Blue Hour')
    await left.getByText('Voyage', { exact: true }).click()
    await l('.catChange img').waitFor()
    assert.equal((await order())[5], 'Blue Hour')
    assert.equal(await l('.catTitle small').first().innerText(), 'Luna')
    await resize(1320, 820)
    await p.waitForTimeout(1100)
    const palette = () =>
      p.evaluate(() =>
        [
          '.app',
          '.catLeft',
          '.catCenter',
          '.catRight',
          '.catLyrics',
          '.playerBar',
        ].map(
          (sel) => getComputedStyle(document.querySelector(sel)).background,
        ),
      )
    const warm = await palette()
    await click('Artists', l('.catLeft'))
    await left.getByText('Nora North').click()
    await p.waitForFunction(() =>
      document.getAnimations().some((a) => a.animationName === 'collectionIn'),
    )
    assert.deepEqual(await field.boundingBox(), searchRect)
    assert.equal(
      await l('main').evaluate((el) => getComputedStyle(el).viewTransitionName),
      'none',
    )
    await p.waitForFunction(() => !document.activeViewTransition)
    await l('.catTitle').filter({ hasText: 'Blue Hour' }).click()
    await p.waitForTimeout(250)
    const middle = await palette()
    await p.waitForTimeout(850)
    const cool = await palette()
    for (let i = 0; i < cool.length; i++) {
      assert.notEqual(warm[i], middle[i], 'color transition begins ' + i)
      assert.notEqual(cool[i], middle[i], 'color transition settles ' + i)
      assert.notEqual(warm[i], cool[i], 'color follows the song ' + i)
    }
    await shot('artist')
    assert.notEqual(await checkSettings('cool'), settingsColor)
    await left.getByText('Kairo').click()
    await l('.catHero h1').filter({ hasText: 'Kairo' }).waitFor()
    assert.deepEqual(await field.boundingBox(), searchRect)
    assert.deepEqual(await palette(), cool)
    await click('Playlist', l('.catLeft'))
    await left.getByText('Voyage', { exact: true }).click()
    const prompt = l('.deletePlaylist')
    await click('Delete playlist', l('.catTools'))
    await prompt.waitFor()
    await shot('delete')
    assert.equal(await l('#deleteName').innerText(), 'Voyage')
    assert.equal(
      await p.evaluate(() => document.activeElement.innerText),
      'Cancel',
    )
    await p.keyboard.press('Escape')
    await prompt.waitFor({ state: 'detached' })
    assert.equal(await order().then((rows) => rows.length), 6)
    await click('Delete playlist', l('.catTools'))
    await click('Cancel', prompt)
    await click('Delete playlist', l('.catTools'))
    await click('Delete playlist', prompt)
    await left
      .getByText('Voyage', { exact: true })
      .waitFor({ state: 'detached' })
    assert.equal(await l('.catInfo b').innerText(), 'Blue Hour')
    assert(await l('.stage video').evaluate((video) => !video.paused))
    await p.reload()
    await open()
    assert.equal(await left.getByText('Voyage', { exact: true }).count(), 0)
    await click('Songs', l('.catFilters'))
    await l('.catTitle').first().waitFor()
    assert.equal((await order()).length, 6)
    for (const tab of ['Songs', 'Album', 'Playlist']) {
      await click(tab, l('.musicNav'))
      await l('.musicNav > button[aria-current="page"]')
        .filter({ hasText: tab })
        .waitFor()
      const current = l('.musicNav button[aria-current="page"]')
      assert.equal(await current.innerText(), tab)
      await p.keyboard.press('Escape')
      await click('Music', l('.dock'))
      assert.equal(await current.innerText(), tab)
      assert.equal(await l('.musicCatalog').count(), 0)
    }
    await p.reload()
    await open()
    console.log('PASS Music retains the selected tab until restart')
    assert.deepEqual(errors, [])
    console.log(
      'PASS catalogue, lyrics, drag, keyboard, add, remove, cover, tags, query, reload',
    )
  } catch (e) {
    await shot('failure')
    console.log((await l('body').innerText()).slice(-480))
    throw e
  } finally {
    await app.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
