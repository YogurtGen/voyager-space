const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { spinPool } = require('../src/library.cjs')
const { reviewCandidates, rankedMatches } = require('../src/downloads.cjs')
const { photoDetails, indexPhoto } = require('../src/photo-index.cjs')
test('Auto Review suggests the matching recording ahead of covers, videos and wrong durations', () => {
  const song = { title: '4Me 4Me', artist: 'Malcolm Todd', duration: 210 }
  const hits = [
    ' (cover)',
    ' (live)',
    ' - slowed',
    ' (music video)',
    ' [karaoke]',
    ' (snippet)',
    ' (acoustic)',
    ' (Official Audio)',
  ].map((suffix, index) => ({
    title: song.title + suffix,
    channel: song.artist,
    duration: 210,
    id: String(index).padStart(11, '0'),
  }))
  hits.push(
    { ...hits[7], channel: 'Random', id: '00100100102' },
    { ...hits[7], duration: 214, id: '00100100103' },
    { ...hits[7], duration: null, id: '00100100104' },
  )
  const ranked = reviewCandidates(song, hits, false)
  assert.equal(ranked.length, 11)
  assert.deepEqual(
    ranked.filter((h) => h.recommended),
    [ranked[0]],
  )
  assert.match(ranked[0].title, /Official Audio/)
  assert.equal(
    reviewCandidates({ ...song, duration: null }, hits, false).some(
      (v) => v.recommended,
    ),
    false,
  )
  assert.equal(
    rankedMatches(song, [
      { ...hits[0], channel: song.artist + ' - Topic', track: song.title },
    ]).length,
    0,
  )
  assert.equal(
    reviewCandidates(
      song,
      [{ ...hits[7], webpage_url: 'https://example.org/bad' }],
      true,
    ).length,
    0,
  )
})
test('a 100,000 item spin pool reaches the last item, respects history and excludes failures', () => {
  const items = Array.from({ length: 100000 }, (_, id) => ({
    id,
    type: id % 2 ? 'video' : 'photo',
  }))
  const draw = spinPool(items)
  assert.equal(draw([], new Set(), () => 0.99999999).id, 99999)
  const failed = new Set([1, 3, 5])
  const recent = []
  for (let i = 0; i < 2000; i++) {
    const next = draw(recent, failed)
    assert(!failed.has(next.id) && !recent.slice(-5).includes(next.id))
    recent.push(next.id)
  }
  assert.equal(spinPool(items.slice(0, 2))([0], failed).id, 0)
})
test('memories use photo dates, local place tags, coarse GPS or a file date', () => {
  const d = new Date('2020-01-01')
  assert.deepEqual(
    photoDetails(
      { City: 'Bandung', Country: 'Indonesia', DateTimeOriginal: d },
      123,
    ),
    { location: 'Bandung, Indonesia', taken: +d, mtime: 123 },
  )
  assert.equal(
    photoDetails({ latitude: -6.914744, longitude: 107.60981 }).location,
    '6.91° S · 107.61° E',
  )
  assert.deepEqual(photoDetails({}, 456), {
    taken: 456,
    mtime: 456,
    location: '',
  })
})
test('JPEG capture date is read from a real EXIF header', async (t) => {
  const dir = await fs.mkdtemp(path.resolve('tests/photo-index-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'dated.jpg')
  const jpeg = await fs.readFile('assets/cover0.jpg')
  const tiff = Buffer.from(
    '49492a0008000000010069870400010000001a00000000000000010003900200140000002c00000000000000',
    'hex',
  )
  const segment = Buffer.concat([
    Buffer.from('ffe10000457869660000', 'hex'),
    tiff,
    Buffer.from('2019:05:06 17:30:00\0'),
  ])
  segment.writeUInt16BE(segment.length - 2, 2)
  await fs.writeFile(
    file,
    Buffer.concat([jpeg.subarray(0, 2), segment, jpeg.subarray(2)]),
  )
  const row = await indexPhoto(file, 'dated')
  assert.equal(new Date(row.taken).getFullYear(), 2019)
})
