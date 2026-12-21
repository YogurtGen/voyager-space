// A single bookmark, separate from listening statistics. A play count is
// delayed and elapsed listening time is not a media position after seeking.
const key = 'lastPlayedSong'

function readSong(storage, plays) {
  try {
    const saved = JSON.parse(storage.getItem(key))
    if (typeof saved?.id === 'string' && saved.id) return saved
  } catch {}
  // Profiles through v0.1.5 only have listening history, not a playhead.
  const song = plays.find((item) => item?.type === 'song' && item.id)
  return song ? { id: song.id, at: 0 } : null
}

function restoreSong(saved, songs, collections) {
  const index = songs.findIndex((s) => s.id === saved.id)
  if (index < 0) return
  const item = songs[index]
  const source =
    saved.source &&
    collections.find(
      (c) => c.id === saved.source && c.items.some((v) => v.id === item.id),
    )
  const queue = source
    ? source.items.filter((v) => v.type === 'song' || v.type === 'video')
    : songs
  const at =
    Number.isFinite(saved.at) &&
    saved.at > 0 &&
    (!item.duration || saved.at < item.duration)
      ? saved.at
      : 0
  return {
    item,
    at,
    queue,
    index: source ? queue.findIndex((v) => v.id === item.id) : index,
    source: source?.id,
  }
}

function songSession(storage, plays, enabled) {
  let last = enabled ? readSong(storage, plays) : null
  let active = null
  function write(value) {
    last = value
    try {
      if (value) storage.setItem(key, JSON.stringify(value))
      else storage.removeItem(key)
    } catch {}
  }
  return {
    pending: last,
    // Only 'playing' confirms a recording. Browsing discs and loading a
    // paused source must not overwrite the last song the user heard.
    playing(item, media, source) {
      if (
        !item ||
        item.type !== 'song' ||
        !item.src.startsWith('/media/') ||
        media.paused ||
        media.currentSrc !== media.src
      )
        return
      active = item
      this.save(item, media, source)
    },
    save(item, media, source, periodic = false) {
      if (
        !active ||
        active !== item ||
        !media.readyState ||
        media.error ||
        media.currentSrc !== media.src ||
        !Number.isFinite(media.currentTime)
      )
        return
      const at = media.ended ? 0 : media.currentTime
      if (
        last?.id === item.id &&
        last.source === source &&
        (last.at === at || (periodic && Math.abs(last.at - at) < 3))
      )
        return
      write({ id: item.id, at, source })
    },
    detach() {
      this.pending = null
      active = null
    },
    replace(id, replacement) {
      if (last?.id !== id) return
      this.detach()
      write(replacement ? { ...last, id: replacement.id, at: 0 } : null)
    },
    clear() {
      this.detach()
      write(null)
    },
  }
}

module.exports = { songSession, restoreSong }
