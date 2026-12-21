const test = require('node:test')
const assert = require('node:assert/strict')
const { reviewPlan, decide } = require('../src/review-plan.cjs')
const { reviewCandidates } = require('../src/downloads.cjs')
const song = {
  title: 'Northern Light',
  artist: 'Kite',
  duration: 180,
  isrc: 'GBABC2600123',
}
const yt = (...entries) =>
  reviewCandidates(
    song,
    entries.map((v, i) => ({
      title: song.title,
      channel: song.artist,
      duration: 180,
      id: String(i).padStart(11, '0'),
      ...v,
    })),
    false,
  )

test('Auto Review picks the best recording across providers and flags conflicting evidence', () => {
  const others = yt(
    { title: 'Northern Light (cover)' },
    { title: 'Northern Light (Official Video)' },
    { duration: 184 },
  )
  const sound = reviewCandidates(
    song,
    [
      {
        title: 'Kite - Northern Light [Free Download]',
        channel: 'Kite Official',
        duration: 180,
        url: 'https://soundcloud.com/kite/northern-light',
      },
    ],
    true,
  )
  const audius = reviewCandidates(
    song,
    [{ ...song, url: 'https://audius.co/kite/light' }],
    false,
    'Audius',
  )
  const band = reviewCandidates(
    song,
    [
      {
        ...song,
        isrc: '',
        duration: 0,
        url: 'https://kite.bandcamp.com/track/light',
      },
    ],
    false,
    'Bandcamp',
  )
  assert.deepEqual(decide([...others, ...sound, ...audius, ...band]), {
    index: 4,
  })
  assert.equal(decide(others).reason, 'duration')
  assert.equal(decide(sound).reason, undefined)
  assert.equal(decide(band).reason, 'timing')
  assert.equal(
    decide(yt({ duration: 178 }, { duration: 182 })).reason,
    'ambiguous',
  )
  assert.equal(
    decide(yt({ album: 'Blue' }, { album: 'Red' })).reason,
    'ambiguous',
  )
  assert.equal(
    decide(yt({}, { title: 'Kite - Northern Light' })).reason,
    undefined,
  )
  assert.equal(yt({ title: 'Northerm Light' })[0].recommended, true)
  assert.equal(
    yt({ title: 'Northern Light', channel: 'Label', artist: 'Kite' })[0]
      .recommended,
    true,
  )
  assert.equal(yt({ title: 'Northern Light (slowed)' })[0].recommended, false)
  assert.equal(
    yt({ title: 'Northern Light (lyric video)' })[0].recommended,
    false,
  )
  assert.equal(yt({ title: 'Northern Light', isrc: 'GBABC2600124' }).length, 0)
})

test('100 rows: uncertain picks stay checked, missing results cannot be picked and user corrections stick', () => {
  const rows = Array.from({ length: 100 }, (_, key) => ({
    key,
    candidates:
      key < 50
        ? yt({})
        : key < 99
          ? yt({ title: 'Northern Light (Live)' }, { duration: 184 })
          : [],
  }))
  const start = reviewPlan(rows, {})
  assert.equal(Object.keys(start.additions).length, 99)
  const picks = start.additions
  const auto = reviewPlan(rows, picks)
  assert.equal(auto.selected.length, 99)
  assert.equal(auto.left.length, 1)
  assert.equal(auto.recheck.length, 50)
  assert.equal(
    auto.recheck.filter(({ row }) => picks[row.key] != null).length,
    49,
  )
  assert.equal(auto.recheck.at(-1).reason, 'empty')
  assert.equal(picks[50], 0)
  const corrected = { ...picks, 50: 1 }
  delete corrected[51]
  const next = reviewPlan(rows, corrected, { 50: 1, 51: null })
  assert.equal(next.selected.length, 98)
  assert.equal(next.recheck.length, 49)
  assert.equal(next.all[50].confirmed, true)
  assert.deepEqual(next.additions, {})
  const more = reviewPlan(
    [{ key: 99, candidates: [...yt({ duration: 186 }), ...yt({})] }],
    {},
  )
  assert.equal(more.additions[99], 1)
})
