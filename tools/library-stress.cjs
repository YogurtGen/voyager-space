// Run after npm run build. All test media and settings stay in a disposable profile.
const { _electron } = require('playwright-core')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { reviewCandidates } = require('../src/downloads.cjs')
async function test() {
  const profile = fs.mkdtempSync(path.resolve('tests/profile-stress-'))
  const root = path.join(profile, 'media')
  fs.mkdirSync(root)
  const pictures = 2000,
    videos = 400
  const sources = []
  for (let i = 0; i < 6; i++) {
    const file = path.join(profile, 'base' + i + '.jpg')
    execFileSync(
      path.resolve('vendor/ffmpeg.exe'),
      [
        '-loglevel',
        'error',
        '-i',
        'assets/cover' + i + '.jpg',
        '-vf',
        'scale=3000:2000',
        '-frames:v',
        '1',
        file,
      ],
      { windowsHide: true },
    )
    const date = new Date(2020 + i, i, 15)
    fs.utimesSync(file, date, date)
    sources.push(file)
  }
  for (let i = 0; i < pictures; i++)
    fs.linkSync(
      sources[i % sources.length],
      path.join(root, 'Picture ' + String(i).padStart(5, '0') + '.jpg'),
    )
  for (let i = 0; i < videos; i++)
    fs.linkSync(
      'assets/pulse.webm',
      path.join(root, 'Video ' + String(i).padStart(5, '0') + '.webm'),
    )
  fs.copyFileSync('assets/1.ogg', path.join(root, 'Test music.ogg'))
  fs.writeFileSync(
    path.join(profile, 'folders.json'),
    JSON.stringify([{ dir: root, kinds: ['photo', 'video', 'song'] }]),
  )
  const installed = process.argv[2]
  let app
  const start = Date.now()
  try {
    app = await _electron.launch({
      executablePath: installed
        ? path.resolve(installed, 'Voyager Space.exe')
        : require('electron'),
      args: [
        '--user-data-dir=' + profile,
        '--mute-audio',
        ...(installed ? [] : ['.']),
      ],
    })
    const p = await app.firstWindow()
    const errors = []
    p.on('pageerror', (e) => {
      console.log(e.stack?.slice(0, 410))
      errors.push(e.message)
    })
    p.setDefaultTimeout(14000)
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1180, 760),
    )
    const nav = async (name) =>
      p.locator('.dock').getByRole('button', { name, exact: true }).click()
    const back = async () => {
      await p.locator('.brand').click()
      await p.locator('.dock').waitFor()
    }
    const wait = (ms) => p.waitForTimeout(ms)
    const shot = async (name) => {
      await wait(400)
      await p.screenshot({
        path: 'output/stress-' + name + '.png',
        scale: 'css',
      })
    }
    async function scroll(kind, maxCards) {
      const selector = '.' + kind + 'Rows'
      const image = p.locator(selector + ' .localPreview').first()
      await image.waitFor()
      const cards = await p.locator(selector + ' [data-media]').count()
      assert(cards > 0 && cards <= maxCards, 'Mounted ' + cards)
      const result = await p.evaluate(async () => {
        const main = document.querySelector('main')
        let last = performance.now(),
          times = []
        for (let i = 1; i <= 55; i++) {
          main.scrollTop = ((main.scrollHeight - main.clientHeight) * i) / 55
          await new Promise(requestAnimationFrame)
          const now = performance.now()
          times.push(now - last)
          last = now
        }
        times.sort((a, b) => a - b)
        return {
          end: main.scrollTop,
          range: main.scrollHeight - main.clientHeight,
          p95: Math.round(times[52]),
          max: Math.round(times[54]),
        }
      })
      await p.waitForFunction((selector) => {
        const visible = [
          ...document.querySelectorAll(selector + ' [data-media]'),
        ].filter((el) => {
          const r = el.getBoundingClientRect()
          return r.bottom > 65 && r.top < innerHeight
        })
        return (
          visible.length &&
          visible.every(
            (el) =>
              el.querySelector('img')?.naturalWidth > 0 &&
              !el.querySelector('img').src.includes('image/svg'),
          )
        )
      }, selector)
      console.log(kind, 'all visible previews decoded')
      assert(
        Math.abs(result.end - result.range) < 3 && result.end > 10000,
        JSON.stringify(result),
      )
      const current = await p.locator(selector + ' [data-media]').count()
      assert(current > 0 && current <= maxCards)
      console.log(kind, { cards, current, ...result })
      assert(result.max < 750 && result.p95 < 130, 'scroll stalled')
      await shot(kind + '-bottom')
    }
    await p.evaluate(() =>
      localStorage.setItem(
        'prefs',
        JSON.stringify({
          ...JSON.parse(localStorage.prefs || '{}'),
          demo: false,
        }),
      ),
    )
    await p.reload()
    await nav('Photos')
    await p.locator('.vektor-stage').waitFor()
    await p.waitForFunction(
      () => !document.querySelector('.refreshLibrary[aria-busy=true]'),
      undefined,
      { timeout: 65000 },
    )
    console.log(
      'Library ready, including app launch and reload',
      Date.now() - start,
    )
    await wait(1300)
    await shot('carousel')
    const carousel = p.locator('.stage-title')
    await p.mouse.move(520, 390)
    for (let i = 0; i < 8; i++) await p.mouse.wheel(0, 2300)
    await p.waitForFunction(() =>
      /^PICTURE /.test(document.querySelector('.stage-title').innerText),
    )
    console.log('photo', await carousel.innerText())
    assert.equal(await p.locator('.card-label').count(), 13)
    await p.locator('.nav-list-grid button').click()
    await p.locator('.memoryStack > span:last-child img').waitFor()
    await shot('photos')
    await p.locator('.memoryNext').click()
    await p.getByText('2022', { exact: true }).first().click()
    await p.getByText('All photos', { exact: true }).click()
    await p.mouse.wheel(0, 900)
    await p.waitForFunction(
      () => document.querySelector('main').scrollTop > 100,
    )
    await scroll('picture', 60)
    await p.locator('.galleryReturn').click()
    await p.locator('.vektor-stage').waitFor()
    await back()
    await nav('Videos')
    await scroll('clip', 14)
    await p.getByText('Slide', { exact: true }).first().click()
    await p.locator('.arcView').waitFor()
    await p.getByLabel('Next videos').click()
    await wait(800)
    await shot('slide')
    await back()
    for (const kind of ['all', 'photo', 'video']) {
      await nav('Space')
      const mode = p.locator('select[aria-label="Media type"]')
      await mode.selectOption(kind)
      const btn = p.getByText('Spin random', { exact: true }).first()
      for (let i = 0; i < 5; i++) {
        await btn.click()
        await wait(60)
      }
      await p.locator('.csph[data-result=true]').waitFor()
      console.log('spin', kind, await p.locator('.csph-c').count(), 'cards')
      assert((await p.locator('.csph-c').count()) <= 72)
      if (kind === 'all') {
        await back()
        continue
      }
      await p.waitForFunction(() => {
        const sphere = document.querySelector('.csph')
        const card = [...sphere.children].find(
          (el) => el._o?.item?.id === sphere.dataset.current,
        )
        return card?.querySelector('img')?.naturalWidth > 0
      })
      const id = await p.locator('.csph').getAttribute('data-current')
      await shot('spin-' + kind)
      await p.locator('.csph').click()
      const focus = p.locator('.libraryFocus[data-media="' + id + '"]')
      await focus.waitFor()
      await focus.locator('img').waitFor()
      const rect = await focus.boundingBox()
      assert(rect.y >= 0 && rect.y < 760, JSON.stringify(rect))
      console.log(kind, 'spin to library OK', Math.round(rect.y))
      await shot('focus-' + kind)
      await back()
    }
    const rows = Array.from({ length: 100 }, (_, i) => {
      const song = { title: 'Song ' + i, artist: 'Artist', duration: 200 }
      const candidates = reviewCandidates(
        song,
        Array.from({ length: 8 }, (_, j) => ({
          id: String(j).padStart(11, '0'),
          title: song.title + (j === 7 && i < 80 ? '' : ' (Cover)'),
          duration: 200,
          channel: 'Artist',
        })),
        false,
      )
      return { ...song, key: i + 1, candidates }
    })
    await app.evaluate(({ ipcMain }, review) => {
      ipcMain.removeHandler('online')
      ipcMain.handle('online', (_, action, data) => {
        if (action === 'inspect')
          return {
            choices: [
              {
                key: 1,
                title: 'Playlist 100',
                kind: 'playlist',
                source: 'Spotify',
                count: 100,
              },
            ],
            errors: [],
          }
        const summary = {
          saved: 0,
          existing: 0,
          synced: 0,
          plain: 0,
          missing: 0,
          existingLyrics: 0,
          errors: [],
          lists: [],
          extras: {},
          sources: [],
          review,
        }
        if (action === 'approve') {
          if (
            data.picks.length !== 79 ||
            data.picks.some(
              (x) => !review[x.key - 1].candidates[x.index].recommended,
            )
          )
            throw Error('Incorrect approval')
          summary.saved = data.picks.length
          summary.review = review.filter(
            (v) => !data.picks.some((x) => x.key === v.key),
          )
        }
        return summary
      })
    }, rows)
    await nav('Music')
    await p.locator('.downloadButton').click()
    await p
      .locator('.online textarea')
      .fill('https://open.spotify.com/playlist/example')
    await p.getByText('Check links').click()
    await p.locator('.matchSources label').first().click()
    await p.getByText('Download MP3').click()
    await p.getByText(/Auto Review · 80/).click()
    assert.equal(await p.locator('.reviewChoice input:checked').count(), 80)
    await p.locator('.reviewChoice input').first().uncheck()
    await shot('auto')
    await p.getByText('Download selected · 79').click()
    await p.getByText(/79 saved/).waitFor()
    assert.equal(await p.locator('.reviewRows article').count(), 21)
    console.log('review 100 ok')
    assert.deepEqual(errors, [])
  } finally {
    if (app) await app.close()
    if (
      path.dirname(profile) === path.resolve('tests') &&
      path.basename(profile).startsWith('profile-stress-')
    )
      fs.rmSync(profile, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 300,
      })
  }
}
test().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
