const test = require('node:test')
const assert = require('node:assert/strict')
const { songSession, restoreSong } = require('../src/song-session.cjs')

const song = (id) => ({ type: 'song', id, src: '/media/' + id, duration: 100 })
const first = song('song-a'),
  last = song('song-z')
function player(item, currentTime = 0) {
  return {
    currentTime,
    readyState: 4,
    paused: false,
    src: item.src,
    currentSrc: item.src,
  }
}
function storage() {
  const data = new Map()
  return {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  }
}

test('a short play beats an older history entry, unrelated previews and videos', () => {
  const store = storage()
  const session = songSession(store, [], true)
  session.playing(first, player(first, 50))
  session.detach()
  session.playing(last, player(last, 0.2))
  session.detach()
  session.playing(first, { ...player(first), paused: true })
  session.playing({ ...first, type: 'video' }, player(first))
  session.save(first, player(first, 40))
  const startup = songSession(store, [first], true)
  assert.deepEqual(startup.pending, { id: last.id, at: 0.2 })
  assert.equal(restoreSong(startup.pending, [first], []), undefined)
  const result = restoreSong(startup.pending, [first, last], [])
  assert.equal(result.index, 1)
  assert.equal(result.item, last)
  assert.equal(result.at, 0.2)
})

test('restore the containing playlist when available and fall back to the library when edited', () => {
  const saved = { id: last.id, source: 'mix', at: 27 }
  const mix = { id: 'mix', items: [last, first] }
  const fromList = restoreSong(saved, [first, last], [mix])
  assert.equal(fromList.index, 0)
  assert.equal(fromList.source, 'mix')
  assert.deepEqual(fromList.queue, mix.items)
  const fromLibrary = restoreSong(
    saved,
    [first, last],
    [{ id: 'mix', items: [first] }],
  )
  assert.equal(fromLibrary.index, 1)
  assert.equal(fromLibrary.source, undefined)
  assert.equal(restoreSong({ ...saved, at: 123 }, [last], []).at, 0)
})

test('save the playhead after seeking, reset at end and honor history clearing', () => {
  const store = storage()
  const session = songSession(store, [], true)
  const media = player(last, 15)
  session.playing(last, media)
  media.currentTime = 47
  media.paused = true
  session.save(last, media)
  assert.equal(songSession(store, [], true).pending.at, 47)
  assert.equal(songSession(store, [], false).pending, null)
  media.ended = true
  session.save(last, media)
  assert.equal(songSession(store, [], true).pending.at, 0)
  session.clear()
  session.save(last, media)
  assert.equal(songSession(store, [], true).pending, null)
})

test('legacy history restores by song ID without treating listening seconds as position', () => {
  const store = storage()
  store.setItem('lastPlayedSong', 'invalid JSON')
  const history = [
    { id: 'movie', type: 'video' },
    { ...last, seconds: 65 },
    first,
  ]
  const session = songSession(store, history, true)
  assert.deepEqual(session.pending, { id: last.id, at: 0 })
  session.detach()
  assert.equal(session.pending, null)
})

test('replacing or deleting the bookmarked recording updates the next launch', () => {
  const store = storage()
  const session = songSession(store, [], true)
  session.playing(last, player(last, 14), 'mix')
  session.replace(last.id, first)
  assert.deepEqual(songSession(store, [], true).pending, {
    id: first.id,
    at: 0,
    source: 'mix',
  })
  session.replace(first.id, null)
  assert.equal(songSession(store, [], true).pending, null)
})
