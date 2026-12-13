const demo =
  process.env.VOYAGER_SAMPLES === 'off' ? [] : require('./samples.cjs')
function parseLyrics(text) {
  const out = []
  const offset = Number(/\[offset:([+-]?\d+)\]/i.exec(text)?.[1] || 0)
  for (const line of text.split(/\r?\n/)) {
    for (const m of line.matchAll(/\[(\d+):(\d+(?:[.,]\d+)?)\]/g)) {
      out.push({
        at: 60 * Number(m[1]) + Number(m[2].replace(',', '.')) - offset / 1000,
        text: line.replace(/\[[^\]]+\]/g, '').trim(),
      })
    }
  }
  return out.sort((a, b) => a.at - b.at)
}
function candidate(items, recent, rand = Math.random) {
  const banned = recent.slice(-5)
  let pool = items
  for (;;) {
    pool = items.filter((x) => !banned.includes(x.id))
    if (pool.length || !banned.length) break
    banned.shift()
  }
  const pick = (a) => a[Math.floor(a.length * rand())]
  const type = pick([...new Set(pool.map((x) => x.type))])
  return pick(pool.filter((x) => x.type === type))
}
function groups(items, field) {
  const g = new Map()
  for (const item of items) {
    const title = item[field]
    if (!title) continue
    const id =
      field +
      '|' +
      title +
      (field === 'album' ? '|' + (item.albumArtist || item.artist) : '')
    if (!g.has(id)) g.set(id, { ...item, title, id, type: field, items: [] })
    if (field === 'album' && item.albumCover) g.get(id).cover = item.albumCover
    g.get(id).items.push(item)
  }
  return [...g.values()].map((g) => ({
    ...g,
    items: g.items.sort((a, b) => (a.number || 0) - (b.number || 0)),
  }))
}
// A song opened outside Catalogue leads its artist's list, even without tags.
function songCollection(song, songs) {
  const artist = song.artist?.trim()
  const items = [song]
  if (artist) {
    const name = artist.toLowerCase()
    for (const other of songs) {
      if (other.id !== song.id && other.artist?.trim().toLowerCase() === name)
        items.push(other)
    }
  }
  return {
    ...song,
    type: 'artist',
    id: artist ? 'artist|' + song.artist : 'song|' + song.id,
    title: artist || song.title,
    items,
  }
}
function playlistFile(file, songs) {
  const byName = new Map()
  function insert(name, x) {
    if (!name) return
    const k = name.trim().toLowerCase()
    byName.set(k, byName.has(k) && byName.get(k) !== x ? null : x)
  }
  for (const x of songs) {
    insert(x.name, x)
    insert(x.title, x)
    insert(x.artist + '|' + x.title, x)
  }
  const list = file.text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith('#'))
  const csv = (l) =>
    (l.match(/(?:"(?:[^"]|"")*"|[^,])+/g) || []).map((v) =>
      v.trim().replace(/^"|"$/g, '').replace(/""/g, '"'),
    )
  const cols = csv(list[0] || '').map((c) => c.toLowerCase())
  const ti = cols.findIndex((s) => /^(track name|song|title|judul)$/.test(s)),
    ar = cols.findIndex((s) => s.startsWith('arti'))
  if (ti >= 0) list.shift()
  const ids = []
  for (const line of list) {
    const row = csv(line)
    const key = (
      ti >= 0
        ? (ar >= 0 ? row[ar] + '|' : '') + row[ti]
        : line.split(/[\\/]/).pop()
    )
      .trim()
      .toLowerCase()
    const x = byName.get(key)
    if (x) ids.push(x.id)
  }
  return { ids, title: file.name, missing: list.length - ids.length }
}
module.exports = {
  demo,
  parseLyrics,
  candidate,
  groups,
  songCollection,
  playlistFile,
}
