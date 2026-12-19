const demo =
  process.env.VOYAGER_SAMPLES === 'off' ? [] : require('./samples.cjs')
function parseLyrics(text) {
  const out = []
  const offset = Number(/\[offset:([+-]?\d+)\]/i.exec(text)?.[1] || 0)
  const seconds = (m) =>
    60 * Number(m[1]) + Number(m[2].replace(',', '.')) - offset / 1000
  for (const line of text.split(/\r?\n/)) {
    const raw = line.replace(/\[[^\]]+\]/g, '').trim()
    const tags = /<(\d+):(\d+(?:[.,]\d+)?)>/g
    const clean = raw.replace(tags, '').trim()
    let first
    for (const m of line.matchAll(/\[(\d+):(\d+(?:[.,]\d+)?)\]/g)) {
      const cue = { at: seconds(m), text: clean }
      first ??= cue.at
      // Enhanced LRC can also mark syllables. Reveal a paper cutout on
      // its first syllable, shifting repeated lines by their own timestamp.
      if (raw !== clean && clean) {
        let at = cue.at,
          inWord = false
        const times = []
        for (const token of raw.matchAll(
          /<(\d+):(\d+(?:[.,]\d+)?)>|\s+|[^\s<]+|</g,
        )) {
          if (token[1]) at = seconds(token) + (cue.at - first)
          else if (token[0].trim() && !inWord) times.push(at)
          if (!token[1]) inWord = !!token[0].trim()
        }
        if (
          times.length === clean.split(/\s+/).length &&
          times.every((v, i) => !i || v >= times[i - 1])
        )
          cue.wordTimes = times
      }
      out.push(cue)
    }
  }
  return out.sort((a, b) => a.at - b.at)
}
// Regular LRC only marks the start of a line. Keep the first word on that
// boundary and leave time to read the completed line before the next one.
function paperWordTimes(cue, end = Infinity) {
  if (!cue?.text) return []
  if (cue.wordTimes) return cue.wordTimes
  const words = cue.text.trim().split(/\s+/)
  const interval = Math.min(
    0.22,
    (Math.max(0, end - cue.at) * 0.8) / words.length,
  )
  return words.map((_, i) => cue.at + i * interval)
}
function spinPool(items) {
  const byType = new Map()
  for (const item of items) {
    if (!byType.has(item.type)) byType.set(item.type, [])
    byType.get(item.type).push(item)
  }
  // The number of categories and the recent history are small even in a large library.
  return (recent, failed = new Set(), rand = Math.random) => {
    const banned = recent.slice(-5)
    const eligible = (x) => !banned.includes(x.id) && !failed.has(x.id)
    const pick = (a) => a[Math.floor(rand() * a.length)]
    while (true) {
      const categories = [...byType.values()].filter((list) =>
        list.some(eligible),
      )
      if (categories.length) {
        const group = pick(categories)
        for (let i = 0; i < 8; i++) {
          const item = pick(group)
          if (eligible(item)) return item
        }
        return pick(group.filter(eligible))
      }
      if (!banned.length) return
      banned.shift()
    }
  }
}
function candidate(items, recent, rand = Math.random) {
  return spinPool(items)(recent, new Set(), rand)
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
  paperWordTimes,
  candidate,
  spinPool,
  groups,
  songCollection,
  playlistFile,
}
