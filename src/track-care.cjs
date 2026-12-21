const fs = require('node:fs/promises')
const path = require('node:path')
const { enrich, fetchImage } = require('./recording.cjs')
const { lyrics } = require('./downloads.cjs')
const { publicImage } = require('./discord.cjs')

function fileHints(stem) {
  const parts = stem
    .replace(/\s*\[[a-f\d]{12}\]$/i, '')
    .replace(/^(?:\d{1,3}\s*[.)_\-–—]\s+|0\d{1,2}\s+(?=.+\s[-–—]\s))/, '')
    .split(/\s+[-–—]\s+/)
  const artist = parts.length > 1 ? parts.shift().trim() : ''
  const title = parts
    .join(' - ')
    .replace(
      /\s*[(\[](?:official\s+)?(?:music video|audio|video|lyrics?|lyric video|official video)[)\]]$/i,
      '',
    )
    .trim()
  return { artist, title: title || stem }
}

// Store data under the Voyager profile. No retagging, transcoding or edits
// to the original media or its sidecar. Invalidate on source replacement.
function trackCare(dir, cacheCover, services = { enrich, fetchImage, lyrics }) {
  const known = fs.readdir(dir).then(
    (names) => new Set(names),
    () => new Set(),
  )
  const file = (id) => path.join(dir, id + '.json')
  const stamp = async (source) => {
    const info = await fs.lstat(source)
    if (!info.isFile()) throw Error('file')
    return [info.size, info.mtimeMs, info.birthtimeMs, info.ino].join(':')
  }
  async function read(id, source) {
    if (!(await known).has(id + '.json')) return
    try {
      const cached = JSON.parse(await fs.readFile(file(id), 'utf8'))
      if (cached?.fields && cached.stamp === (await stamp(source)))
        return cached
    } catch {}
  }
  async function restore(track, source) {
    const cached = await read(track.id, source)
    if (!cached) return
    for (const field of [
      'artist',
      'album',
      'albumArtist',
      'genre',
      'cover',
      'publicCover',
    ])
      if (!track[field] && cached.fields[field])
        track[field] = cached.fields[field]
    track.foundDetails = true
    track.autoLyrics = !!cached.lyrics
  }
  async function find(track, source, signal) {
    signal.throwIfAborted()
    const { id } = track
    const version = await stamp(source)
    const old = await read(id, source)
    const fields = { ...old?.fields }
    const song = {
      title: track.title,
      artist: track.artist || fields.artist,
      album: track.album || fields.album,
      duration: track.duration,
    }
    let text = old?.lyrics
    const needsWords =
      !text &&
      !track.hasWords &&
      !(await fs
        .stat(path.join(path.dirname(source), path.parse(source).name + '.lrc'))
        .then(
          (s) => s.size > 0,
          () => false,
        ))
    const needsTags = ['artist', 'album', 'genre', 'cover'].some(
      (key) => !track[key] && !fields[key],
    )
    const meta = needsTags ? await services.enrich(song, signal, true) : song
    signal.throwIfAborted()
    const added = []
    for (const key of ['artist', 'album', 'albumArtist', 'genre'])
      if (!track[key] && !fields[key] && meta[key]) {
        fields[key] = meta[key]
        added.push(key)
      }
    if (!track.cover && !fields.cover && meta.albumImage) {
      const bytes = await services.fetchImage(meta.albumImage, signal)
      if (bytes) {
        fields.cover = await cacheCover(bytes)
        fields.publicCover = publicImage(meta.albumImage)
        if (fields.cover) added.push('cover')
      }
    }
    if (needsWords && meta.artist) {
      const result = await services.lyrics(meta, signal).catch(() => null)
      if (result?.text) {
        text = result.text
        added.push('lyrics')
      }
    }
    signal.throwIfAborted()
    if (!added.length) return { added }
    if (version !== (await stamp(source))) throw Error('changed')
    await fs.mkdir(dir, { recursive: true })
    const temp = file(id) + '.tmp'
    await fs.writeFile(
      temp,
      JSON.stringify({ stamp: version, fields, lyrics: text }),
    )
    await fs.rename(temp, file(id))
    ;(await known).add(id + '.json')
    return { added, fields, autoLyrics: !!text }
  }
  return { find, restore, read, stamp }
}

module.exports = { trackCare, fileHints }
