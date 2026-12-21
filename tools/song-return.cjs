// Start real Electron processes in one isolated profile. Never use the user's library.
const { _electron } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const profile = fs.mkdtempSync(path.resolve('tests/profile-song-'))
const lib = path.join(profile, 'Documents', 'Voyager Space', 'Music')
fs.mkdirSync(lib, { recursive: true })
const first = path.join(lib, 'Test Alpha - First file.mp3')
const last = path.join(lib, 'Test Zulu - Last song.mp3')
execFileSync(
  path.resolve('vendor/ffmpeg.exe'),
  [
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:duration=42',
    first,
  ],
  { windowsHide: true },
)
fs.copyFileSync(first, last)
const installed = process.argv[2]
async function launch(check) {
  const app = await _electron.launch({
    executablePath: installed
      ? path.resolve(installed, 'Voyager Space.exe')
      : require('electron'),
    args: [
      '--user-data-dir=' + profile,
      '--mute-audio',
      ...(installed ? [] : ['.']),
    ],
  })
  const errors = []
  let didClose = false
  app.on('close', () => {
    didClose = true
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(12000)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.locator('.dock').waitFor()
    await check(p)
    assert.deepEqual(errors, [])
    const closed = app.waitForEvent('close', { timeout: 15000 })
    await p.locator('.win button').last().click({ noWaitAfter: true })
    await closed
  } finally {
    if (!didClose) await app.close().catch(() => {})
  }
}
const media = '.boxFace[data-face="0"] video'
async function play(p, artist) {
  await p.keyboard.press('Control+k')
  await p.locator('input[aria-label="Search library"]').fill(artist)
  await p.locator('.libraryResults .item').first().waitFor()
  await p.keyboard.press('Enter')
  await p.waitForFunction(
    ([selector, artist]) => {
      const el = document.querySelector(selector)
      return (
        !el.paused &&
        el.readyState >= 3 &&
        el.currentTime > 0 &&
        document
          .querySelector('.playerBar .now')
          .textContent.includes(artist) &&
        el.currentSrc.endsWith(
          '/' + JSON.parse(localStorage.getItem('lastPlayedSong'))?.id,
        )
      )
    },
    [media, artist],
  )
}
async function checkResume(p, artist, expected) {
  await p.waitForFunction(
    (selector) => document.querySelector(selector)?.readyState >= 1,
    media,
  )
  await p
    .locator('.dock')
    .getByRole('button', { name: 'Music', exact: true })
    .click()
  const title = await p.locator('.playerBar .now').innerText()
  const state = await p
    .locator(media)
    .evaluate((el) => [el.paused, el.currentTime])
  console.log('Reopened', title.replace(/\n/g, ' / '), state)
  assert(title.includes(artist))
  assert(state[0])
  assert(Math.abs(state[1] - expected) < 1)
}
async function run() {
  await launch(async (p) => {
    await play(p, 'Test Alpha')
    await play(p, 'Test Zulu')
    await p.locator(media).evaluate((el) => {
      el.currentTime = 13
    })
    await p.waitForFunction((s) => !document.querySelector(s).seeking, media)
  })
  await launch((p) => checkResume(p, 'Test Zulu', 13))
  await launch(async (p) => {
    await checkResume(p, 'Test Zulu', 13)
    await p.locator('.brand').click()
    await p.locator('.dock').waitFor()
    await play(p, 'Test Alpha')
  })
  await launch(async (p) => {
    await checkResume(p, 'Test Alpha', 0)
    // Simulate upgrading an older profile that has listening history only.
    const id = require('node:crypto')
      .createHash('sha256')
      .update(last.toLowerCase())
      .digest('hex')
      .slice(0, 32)
    await p.evaluate((id) => {
      localStorage.removeItem('lastPlayedSong')
      localStorage.setItem(
        'plays',
        JSON.stringify([
          {
            type: 'song',
            id,
            seconds: 27,
            when: Date.now(),
            title: 'Last song',
            artist: 'Test Zulu',
          },
        ]),
      )
    }, id)
  })
  await launch((p) => checkResume(p, 'Test Zulu', 0))
  console.log('Song restore across five launches passed')
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
