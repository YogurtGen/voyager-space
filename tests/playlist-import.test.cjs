const test = require('node:test')
const assert = require('node:assert/strict')
const cp = require('node:child_process')
const { PassThrough } = require('node:stream')
const { EventEmitter } = require('node:events')
const { parseLink } = require('../src/downloads.cjs')

test('playlist context survives YouTube, Music, short and SoundCloud links', () => {
  for (const url of [
    'https://music.youtube.com/watch?v=qwertyuiopa&list=PLsongs',
    'https://youtu.be/qwertyuiopa?list=PLsongs&si=test',
    'https://m.youtube.com/watch?v=qwertyuiopa&list=PLsongs',
  ]) {
    const v = parseLink(url)
    assert.equal(v.url, 'https://www.youtube.com/playlist?list=PLsongs')
    assert.equal(v.trackUrl, 'https://www.youtube.com/watch?v=qwertyuiopa')
  }
  const set = parseLink(
    'https://soundcloud.com/artist/track?in=curator%2Fsets%2Fmusic',
  )
  assert.equal(set.url, 'https://soundcloud.com/curator/sets/music')
  assert.equal(set.trackUrl, 'https://soundcloud.com/artist/track')
  assert.equal(
    parseLink(
      'https://soundcloud.com/artist/track?in=https://invalid.test/sets/bad',
    ).kind,
    'track',
  )
  assert.throws(() => parseLink('https://api-v2.soundcloud.com/tracks/2345'))
})

test('Mix queue is bounded and selected positions reuse the exact inspected playlist', async (t) => {
  const calls = []
  t.mock.method(cp, 'spawn', (exe, args) => {
    const proc = new EventEmitter()
    proc.stdout = new PassThrough()
    proc.stderr = new PassThrough()
    const url = args.at(-1)
    calls.push({ url, args })
    const response = url.includes('list=RD')
      ? {
          title: 'Radio',
          entries: [
            {
              id: '01234567890',
              title: 'First',
              url: 'https://www.youtube.com/watch?v=01234567890&list=RDmix',
            },
            { id: '11111111111', title: '[Private video]' },
            { id: '22222222222', live_status: 'is_upcoming' },
            null,
            { id: '33333333333', title: 'Second', ie_key: 'Youtube' },
            { id: '44444444444', title: 'Last' },
          ],
        }
      : url.endsWith('/sets')
        ? {
            entries: [
              { url: 'https://soundcloud.com/fma/sets/abc', title: 'Set' },
            ],
          }
        : url.endsWith('/sets/abc')
          ? {
              title: 'Set',
              entries: [
                {
                  url: 'https://soundcloud.com/artist/a?in=fma/sets/abc',
                  title: 'One',
                },
                { url: 'https://api-v2.soundcloud.com/tracks/1234' },
                { url: 'https://api-v2.soundcloud.com/tracks/bad' },
                { url: 'https://other.example/tracks/1234' },
              ],
            }
          : null
    process.nextTick(() => {
      proc.stdout.end(JSON.stringify(response))
      proc.emit('close', response ? 0 : 1)
    })
    return proc
  })
  // The downloader binds spawn on import. Reload after installing the stub.
  delete require.cache[require.resolve('../src/downloads.cjs')]
  const { createDownloads } = require('../src/downloads.cjs')
  const service = createDownloads({
    bin: 'vendor',
    progress: () => {},
    hash: (s) => s,
  })
  const { choices, errors } = await service.perform('inspect', {
    links: [
      'https://youtube.com/playlist?list=RDEMradiolist&playnext=1&si=test',
      'https://soundcloud.com/fma',
    ],
  })
  assert.deepEqual(errors, [])
  const [mix, sc] = choices
  assert.equal(mix.count, 3)
  assert.equal(mix.skipped, 3)
  const args = calls[0].args
  assert.ok(args.includes('--yes-playlist'))
  assert.equal(args[args.indexOf('--playlist-end') + 1], '50')
  assert.equal(
    calls[0].url,
    'https://www.youtube.com/playlist?list=RDEMradiolist&playnext=1',
  )
  const rows = await service.perform('tracks', { key: sc.key })
  assert.equal(rows.tracks.length, 2)
  assert.equal(rows.skipped, 2)
  t.mock.method(global, 'fetch', async (url) => {
    assert.ok(
      url.endsWith(
        encodeURIComponent('https://api.soundcloud.com/tracks/1234'),
      ),
    )
    return Response.json({ title: 'Artist - Song by FMA', author_name: 'FMA' })
  })
  const titles = await service.perform('previewTitles', {
    key: sc.key,
    start: 0,
  })
  assert.equal(titles.tracks[1].title, 'Song')
  assert.equal(titles.tracks[1].artist, 'Artist')
  assert.equal(
    (await service.perform('tracks', { key: sc.key })).tracks[1].title,
    'Song',
  )
  const keys = choices.map((c) => c.key)
  for (const bad of [[-1], [0, 1, 1], [2, 0], [3], [], ['1'], [1.2]]) {
    assert.equal(
      (
        await service.perform('download', {
          keys,
          selections: { [mix.key]: bad },
        })
      ).error,
      'link',
    )
  }
  const result = await service.perform('download', {
    folder: 'tests',
    keys,
    selections: { [mix.key]: [0, 2], [sc.key]: [1] },
  })
  assert.equal(result.errors.length, 3)
  assert.deepEqual(
    calls.slice(3).map((x) => x.url),
    [
      'https://www.youtube.com/watch?v=01234567890',
      'https://www.youtube.com/watch?v=44444444444',
      'https://api-v2.soundcloud.com/tracks/1234',
    ],
  )
  assert.ok(calls.slice(3).every((c) => c.args.includes('--no-playlist')))
})
