const { setTimeout: delay } = require('node:timers/promises')

const key = (s) =>
  (s || '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
const primary = (s) => key(s?.split(/,| feat\.? | & | ft\.? /i)[0])
const title = (s) => key(s?.split(/[(\[]feat\.? /i)[0])

function matchRecording(song, entries) {
  const artist = primary(song.artist),
    name = title(song.title)
  if (!artist || !name) return
  const matches = entries.filter(
    (v) =>
      v.kind === 'song' &&
      primary(v.artistName) === artist &&
      title(v.trackName) === name &&
      (!song.appleId || String(v.trackId) === String(song.appleId)) &&
      (!song.duration ||
        Math.abs(v.trackTimeMillis / 1000 - song.duration) <= 5),
  )
  const sameAlbum = matches.find(
    (v) => song.album && key(v.collectionName) === key(song.album),
  )
  if (song.album && !sameAlbum && !song.appleId) return
  return sameAlbum || matches[0]
}

let nextRequest = 0
async function enrich(song, signal, inferArtist = false) {
  if ((!song.artist && !(inferArtist && song.duration)) || !song.title)
    return song
  const country = song.country || 'US'
  const url = song.appleId
    ? 'lookup?' + new URLSearchParams({ id: song.appleId, country })
    : 'search?' +
      new URLSearchParams({
        entity: 'song',
        country,
        limit: '12',
        term: [song.artist?.split(/,| feat\.? /i)[0], song.title]
          .filter(Boolean)
          .join(' '),
      })
  try {
    // Other downloads may take the next slot while this one is asleep.
    while (nextRequest > Date.now())
      await delay(nextRequest - Date.now(), undefined, { signal })
    nextRequest = Date.now() + 3100
    const res = await fetch('https://itunes.apple.com/' + url, {
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
    })
    if (!res.ok) return song
    const entries = (await res.json()).results
    let query = song
    if (!song.artist && inferArtist) {
      const artists = new Set(
        entries
          .filter(
            (v) =>
              v.kind === 'song' &&
              v.artistName &&
              title(v.trackName) === title(song.title) &&
              Math.abs(v.trackTimeMillis / 1000 - song.duration) < 2,
          )
          .map((v) => v.artistName),
      )
      if (artists.size !== 1) return song
      query = { ...song, artist: [...artists][0] }
    }
    const hit = matchRecording(query, entries)
    if (!hit) return song
    return {
      ...query,
      album: song.album || hit.collectionName || '',
      albumArtist:
        song.albumArtist || hit.collectionArtistName || hit.artistName,
      genre: song.genre || hit.primaryGenreName || '',
      albumImage:
        song.albumImage ||
        hit.artworkUrl100?.replace('/100x100bb.', '/600x600bb.'),
    }
  } catch {
    signal.throwIfAborted()
    return song
  }
}

function artworkUrl(obj) {
  const a = obj?.artwork?.dictionary?.url
  if (a)
    return a
      .replaceAll('{w}', '600')
      .replaceAll('{h}', '600')
      .replaceAll('{f}', 'jpg')
  const images = obj?.coverArt?.sources || obj?.visualIdentity?.image
  if (images?.length)
    return [...images].sort(
      (a, b) => (b.width || b.maxWidth || 0) - (a.width || a.maxWidth || 0),
    )[0].url
  return obj?.thumbnail || obj?.thumbnails?.at(-1)?.url
}
function imageType(data) {
  if (data[0] === 255 && data[1] === 216 && data[2] === 255) return 'jpg'
  if (data.toString('hex', 0, 8) === '89504e470d0a1a0a') return 'png'
  if (
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'webp'
}
async function fetchImage(url, signal) {
  if (!url) return
  try {
    const u = new URL(url)
    if (
      u.protocol !== 'https:' ||
      u.port ||
      u.username ||
      u.password ||
      !/(^|\.)(scdn\.co|spotifycdn\.com|mzstatic\.com|ytimg\.com|ggpht\.com|googleusercontent\.com|sndcdn\.com|spotifycdn\.net)$/.test(
        u.hostname,
      )
    )
      return
    const r = await fetch(u, {
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    })
    if (!r.ok || Number(r.headers.get('content-length')) > 10000000) {
      await r.body?.cancel()
      return
    }
    const chunks = []
    let size = 0
    for await (const part of r.body) {
      size += part.length
      if (size > 10000000) return
      chunks.push(part)
    }
    const data = Buffer.concat(chunks)
    if (imageType(data)) return data
  } catch {
    signal.throwIfAborted()
  }
}
module.exports = { artworkUrl, fetchImage, imageType, matchRecording, enrich }
