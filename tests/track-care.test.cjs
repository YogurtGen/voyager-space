const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs/promises')
const { fileHints, trackCare } = require('../src/track-care.cjs')
const { enrich } = require('../src/recording.cjs')
const signal = new AbortController().signal
const song = { id: '123', title: 'Moon', artist: 'Test', duration: 123 }
async function sandbox(t, services) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'voyager-detail-'))
  t.after(() => fs.rm(dir, { force: true, recursive: true }))
  const source = path.join(dir, 'test.mp3')
  await fs.writeFile(source, 'original')
  const open = () =>
    trackCare(path.join(dir, 'cache'), async () => '/cover/local', services)
  return { source, open }
}
test('filename hints strip track numbers and Voyager IDs without losing artist or version', () => {
  assert.deepEqual(fileHints('01 - Test – Moon - Live [abcdef123456]'), {
    artist: 'Test',
    title: 'Moon - Live',
  })
  assert.deepEqual(fileHints('2hollis - poster boy (Official Audio)'), {
    artist: '2hollis',
    title: 'poster boy',
  })
  assert.deepEqual(fileHints('04 - Song'), { artist: '', title: 'Song' })
  assert.deepEqual(fileHints('1975'), { artist: '', title: '1975' })
  assert.deepEqual(fileHints('50 Cent - Song'), {
    artist: '50 Cent',
    title: 'Song',
  })
})
test('auto-find persists missing data only, restores offline and invalidates on replacement', async (t) => {
  const { source, open } = await sandbox(t, {
    enrich: async (s) => ({
      ...s,
      artist: 'Wrong',
      album: 'Album',
      genre: 'Pop',
      albumImage: 'https://is1-ssl.mzstatic.com/a.jpg',
    }),
    fetchImage: async () => Buffer.from('art'),
    lyrics: async () => ({ text: '[00:01]One' }),
  })
  const result = await open().find(
    { ...song, genre: 'My genre' },
    source,
    signal,
  )
  assert.deepEqual(result.added.sort(), ['album', 'cover', 'lyrics'])
  assert.equal(await fs.readFile(source, 'utf8'), 'original')
  const restored = { ...song, genre: 'My genre' }
  const next = open()
  await next.restore(restored, source)
  assert.equal(restored.cover, '/cover/local')
  assert.equal(restored.album, 'Album')
  assert.equal(restored.artist, 'Test')
  assert.equal(restored.genre, 'My genre')
  assert.equal((await next.read(song.id, source)).lyrics, '[00:01]One')
  await fs.writeFile(source, 'new')
  assert.equal(await next.read(song.id, source), undefined)
})
test('local LRC and embedded words take priority, complete tracks make no network calls', async (t) => {
  const { source, open } = await sandbox(t, {
    enrich: async () => assert.fail('lookup'),
    lyrics: async () => assert.fail('lyrics'),
  })
  const track = {
    ...song,
    album: 'Original',
    genre: 'Test',
    cover: '/cover/art',
  }
  const care = open()
  assert.deepEqual(
    (await care.find({ ...track, hasWords: true }, source, signal)).added,
    [],
  )
  await fs.writeFile(source.replace(/mp3$/, 'lrc'), '[00:01]Original')
  assert.deepEqual((await care.find(track, source, signal)).added, [])
})
test('changed content and canceled scans never receive stale details', async (t) => {
  const { source, open } = await sandbox(t, {
    enrich: async (s) => {
      await fs.appendFile(source, 'changed')
      return { ...s, album: 'old' }
    },
  })
  const care = open()
  await assert.rejects(
    care.find({ ...song, hasWords: true }, source, signal),
    /changed/,
  )
  await assert.rejects(care.find(song, source, AbortSignal.abort()), {
    name: 'AbortError',
  })
  assert.equal(await care.read(song.id, source), undefined)
})
test('a title alone cannot attribute a recording to either of two plausible artists', async (t) => {
  const entry = {
    kind: 'song',
    trackName: 'Moon',
    trackTimeMillis: 123000,
    collectionName: 'Album',
  }
  t.mock.method(global, 'fetch', async () =>
    Response.json({
      results: ['One', 'Two'].map((artistName) => ({ ...entry, artistName })),
    }),
  )
  const track = { title: 'Moon', duration: 123 }
  assert.deepEqual(await enrich(track, signal, true), track)
})
test('Refind checks a direct link and rejects stale, identical and unsupported sources', async (t) => {
  const { PassThrough } = require('node:stream')
  const { EventEmitter } = require('node:events')
  const cp = require('node:child_process')
  t.mock.method(cp, 'spawn', (_exe, args) => {
    const proc = new EventEmitter()
    proc.stdout = new PassThrough()
    proc.stderr = new PassThrough()
    queueMicrotask(() => {
      const item = {
        title: 'Test - Moon',
        artist: 'Test',
        duration: 123,
        id: 'qwertyuiopa',
        channel: 'Test - Topic',
      }
      proc.stdout.end(
        JSON.stringify(
          args.at(-1).includes('search') ? { entries: [item] } : item,
        ),
      )
      proc.emit('close', 0)
    })
    return proc
  })
  delete require.cache[require.resolve('../src/downloads.cjs')]
  const { createDownloads } = require('../src/downloads.cjs')
  const d = createDownloads({ bin: '.', hash: () => 'abcde1234567' })
  const args = { ...song, url: 'https://youtu.be/qwertyuiopa' }
  const r = await d.perform('refind', args)
  assert.equal(
    r.candidates[r.index].url,
    'https://www.youtube.com/watch?v=qwertyuiopa',
  )
  const pick = {
    key: r.key,
    index: r.index,
    id: args.id,
    originalName: 'Test - Moon [abcde1234567].mp3',
  }
  assert.equal((await d.perform('refindSave', pick)).error, 'same')
  assert.equal(
    (await d.perform('refindSave', { ...pick, id: 'another' })).error,
    'link',
  )
  assert.equal(
    (await d.perform('refind', { ...args, url: 'https://example.invalid/' }))
      .error,
    'link',
  )
  assert.equal((await d.perform('refindSave', pick)).error, 'link')
  t.mock.method(global, 'fetch', async (url) => {
    if (!String(url).startsWith('https://open.spotify.com/embed/'))
      return new Response('', { status: 404 })
    const entity = {
      title: 'Moon',
      artists: [{ name: 'Test' }],
      duration: 123000,
    }
    const payload = { props: { pageProps: { state: { data: { entity } } } } }
    return new Response(
      '<script id="__NEXT_DATA__">' + JSON.stringify(payload) + '</script>',
    )
  })
  const fromCatalogue = await d.perform('refind', {
    ...args,
    title: 'Wrong song',
    url: 'https://open.spotify.com/track/0123456789012345678901',
  })
  assert.equal(fromCatalogue.title, 'Moon')
  assert.equal(fromCatalogue.candidates[0].source, 'YouTube')
})
