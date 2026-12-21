const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const {
  extraLink,
  isrc,
  audiusTrack,
  bandcampResults,
  audius,
} = require('../src/extra-sources.cjs')
const {
  createDownloads,
  libraryIndex,
  localMatches,
  queryVariants,
  reviewCandidates,
} = require('../src/downloads.cjs')
const track = {
  artist: '金子',
  title: '夜 (feat. Alex)',
  duration: 121,
  isrc: 'JP-ABC-26-00001',
}
const publicTrack = {
  id: 'ABcd',
  title: '夜',
  user: { name: '金子' },
  permalink: '/kane/yoru',
  is_downloadable: true,
  access: { download: true },
  download: {
    url: 'https://music.example/tracks/cidstream/test?signature=public',
  },
}
test('source URLs, gated downloads and search result links are constrained', async (t) => {
  assert.equal(
    extraLink('https://group.bandcamp.com/track/lake?from=search').url,
    'https://group.bandcamp.com/track/lake',
  )
  for (const invalid of [
    'file:///music.mp3',
    'https://audius.co@evil.example/test/test',
    'https://group.bandcamp.com.evil.org/track/a',
    'https://group.bandcamp.com/album/a',
    'https://audius.co:8080/group/title',
  ])
    assert.equal(extraLink(invalid), undefined)
  for (const flags of [
    { is_downloadable: false },
    { is_download_gated: true },
    { download_conditions: { tip: 5 } },
    { access: { download: false } },
    { is_unlisted: true },
  ]) {
    assert.equal(audiusTrack({ ...publicTrack, ...flags }), undefined)
  }
  const html =
    '<li class="searchresult data-search"><div class="heading"><a href="https://group.bandcamp.com/track/lake?abc=1">Lake</a></div><div class="subhead">from Blue by Group</div></li>'
  assert.equal(bandcampResults(html)[0].artist, 'Group')
  assert.equal(
    bandcampResults(html.replace('group.bandcamp.com', 'bad.example')).length,
    0,
  )
  t.mock.method(global, 'fetch', async () =>
    Response.json({ data: { ...publicTrack, is_download_gated: true } }),
  )
  await assert.rejects(
    audius(
      'https://audius.co/kane/yoru',
      new AbortController().signal,
      'tests',
    ),
    /source/,
  )
})
test('smart matching preserves writing systems, rejects version and ISRC conflicts', () => {
  assert.equal(isrc(track.isrc), 'JPABC2600001')
  assert.ok(queryVariants(track).includes('金子 夜'))
  const lib = libraryIndex([
    { ...track, id: 1 },
    { ...track, id: 2, title: '夜 (Remix)' },
    { ...track, id: 3, isrc: 'JPABC2600002' },
    { ...track, id: 4, duration: 125 },
  ])
  assert.deepEqual(
    localMatches(track, lib).map((x) => x.id),
    [1],
  )
  for (const title of ['별빛', 'Луна', '星の歌']) {
    const song = { ...track, title }
    const hit = { ...song, channel: '金子', url: 'https://audius.co/kane/yoru' }
    const hits = reviewCandidates(
      song,
      [
        hit,
        { ...hit, title: title + ' (Slowed)' },
        { ...hit, isrc: 'JPABC2600003' },
      ],
      false,
      'Audius',
    )
    assert.equal(hits.length, 2)
    assert.equal(hits[0].isrcMatch, true)
    assert.equal(hits[1].recommended, false)
  }
})
test(
  'retry only missing rows, then insert an approved source at original positions with Spotify tags',
  { skip: process.platform !== 'win32' },
  async (t) => {
    const folder = fs.mkdtempSync(path.resolve('tests/transfer-'))
    t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
    const hash = (s) => createHash('sha256').update(s).digest('hex')
    const wav = execFileSync(
      path.resolve('vendor/ffmpeg.exe'),
      [
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'anullsrc=r=44100:cl=mono',
        '-t',
        '2',
        '-f',
        'wav',
        'pipe:1',
      ],
      { windowsHide: true },
    )
    const trackList = ['A', 'B', 'C', 'B'].map((title) => ({
      title,
      subtitle: 'Artist',
      duration: 2000,
    }))
    const entity = { name: 'Ordered', trackList }
    const calls = []
    t.mock.method(global, 'fetch', async (url) => {
      url = String(url)
      if (url.includes('open.spotify.com'))
        return new Response(
          '<script id="__NEXT_DATA__">' +
            JSON.stringify({
              props: { pageProps: { state: { data: { entity } } } },
            }) +
            '</script>',
        )
      if (url.includes('tracks/search')) {
        calls.push(new URL(url).searchParams.get('query'))
        return Response.json({ data: [] })
      }
      if (url.includes('v1/resolve'))
        return Response.json({ data: { ...publicTrack, duration: 2 } })
      if (url === publicTrack.download.url) return new Response(wav)
      throw Error('unexpected URL')
    })
    const files = [{ id: 'localA', artist: 'Artist', title: 'A', duration: 2 }]
    const svc = createDownloads({
      hash,
      bin: path.resolve('vendor'),
      progress: () => {},
      library: () => files,
      isLocal: () => true,
    })
    const { choices } = await svc.perform('inspect', {
      links: ['https://open.spotify.com/playlist/example'],
    })
    const options = {
      keys: [choices[0].key],
      folder,
      audius: true,
      local: true,
    }
    const first = await svc.perform('download', options)
    assert.deepEqual(first.lists[0].ids, ['localA'])
    assert.equal(first.review.length, 2)
    const key = first.review[0].key
    assert.equal(
      (await svc.perform('manualSource', { key, url: 'http://localhost/fake' }))
        .error,
      'link',
    )
    const attached = await svc.perform('manualSource', {
      key,
      url: 'https://audius.co/kane/yoru',
    })
    assert.equal(attached.index, 0)
    const picks = [{ key, index: 0 }]
    files.push({ id: 'localC', artist: 'Artist', title: 'C', duration: 2 })
    const retry = await svc.perform('retry', { ...options, picks })
    assert.deepEqual(calls, ['Artist B', 'Artist C'])
    assert.deepEqual(retry.lists[0].ids, ['localA', 'localC'])
    assert.equal(retry.review.length, 1)
    const final = await svc.perform('approve', { ...options, picks })
    assert.equal(final.saved, 1, JSON.stringify(final.errors))
    const mp3 = path.join(
      folder,
      fs.readdirSync(folder).find((f) => f.endsWith('.mp3')),
    )
    const { common } = await require('music-metadata').parseFile(mp3)
    assert.equal(common.title, 'B')
    assert.equal(common.artist, 'Artist')
    assert.equal(final.lists[0].id, first.lists[0].id)
    assert.deepEqual(final.lists[0].ids, [
      'localA',
      hash(mp3),
      'localC',
      hash(mp3),
    ])
    assert.equal(final.review.length, 0)
  },
)
