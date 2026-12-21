const fs = require('node:fs')
const path = require('node:path')
const { pipeline } = require('node:stream/promises')
const api = 'https://api.audius.co/v1/'
const maxSize = 500 * 1024 * 1024
const timeout = (signal, ms = 10000) =>
  AbortSignal.any([signal, AbortSignal.timeout(ms)])
const unavailable = () => {
  throw Error('source')
}

// A preview stream is never a substitute for an artist-enabled download.
const bandcampFormats = 'flac/mp3-320/mp3-v0/aac-hi/vorbis/wav'
function extraLink(input) {
  let u
  try {
    u = new URL(input)
  } catch {
    return
  }
  if (
    u.protocol !== 'https:' ||
    u.port ||
    u.username ||
    u.password ||
    input.length > 2048
  )
    return
  const pathname = u.pathname.replace(/\/$/, '')
  if (
    /^[a-z0-9-]+\.bandcamp\.com$/i.test(u.hostname) &&
    /^\/track\/[\w-]+$/.test(pathname)
  )
    return { kind: 'track', source: 'Bandcamp', url: u.origin + pathname }
  if (
    ['audius.co', 'www.audius.co'].includes(u.hostname) &&
    /^\/[\w.-]+\/[\w.%~|+-]+$/.test(pathname)
  )
    return {
      kind: 'track',
      source: 'Audius',
      url: 'https://audius.co' + pathname,
    }
}
function isrc(value) {
  const code = String(Array.isArray(value) ? value[0] : value || '')
    .toUpperCase()
    .replace(/[\s-]/g, '')
  return /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(code) ? code : ''
}
function audiusTrack(v) {
  if (
    !v ||
    !/^[A-Za-z0-9]+$/.test(v.id || '') ||
    !v.is_downloadable ||
    v.is_download_gated ||
    v.is_unlisted ||
    v.access?.download !== true ||
    v.download_conditions ||
    !v.download?.url
  )
    return
  const link = extraLink('https://audius.co' + v.permalink)
  if (!link || !v.title) return
  return {
    url: link.url,
    title: v.title,
    artist: v.user?.name,
    channel: v.user?.name,
    duration: v.duration,
    genre: v.genre,
    isrc: isrc(v.isrc),
    source: 'Audius',
  }
}
async function resolveAudius(url, signal) {
  const res = await fetch(
    api + 'resolve?url=' + encodeURIComponent(url) + '&app_name=VoyagerSpace',
    { redirect: 'manual', signal: timeout(signal) },
  )
  if (res.status === 200) return (await res.json()).data
  await res.body?.cancel()
  const target = new URL(res.headers.get('location') || '', api)
  if (
    target.origin !== 'https://api.audius.co' ||
    !/^\/v1\/tracks\/[A-Za-z0-9]+$/.test(target.pathname)
  )
    unavailable()
  const info = await fetch(target, {
    redirect: 'error',
    signal: timeout(signal),
  })
  if (!info.ok) unavailable()
  return (await info.json()).data
}
async function audius(url, signal, dir) {
  const raw = await resolveAudius(url, signal)
  const meta = audiusTrack(raw)
  if (!meta) unavailable()
  if (dir) {
    // Only the signed file from the official read-only track response.
    const file = new URL(raw.download.url)
    if (
      file.protocol !== 'https:' ||
      file.username ||
      file.password ||
      file.port ||
      !/^\/tracks\/cidstream\/[a-z0-9]+$/i.test(file.pathname) ||
      !file.searchParams.has('signature')
    )
      unavailable()
    const stop = timeout(signal, 600000)
    const res = await fetch(file, { signal: stop, redirect: 'error' })
    if (
      !res.ok ||
      !res.body ||
      Number(res.headers.get('content-length')) > maxSize
    ) {
      await res.body?.cancel()
      unavailable()
    }
    let size = 0
    await pipeline(
      res.body,
      async function* (stream) {
        for await (const chunk of stream) {
          size += chunk.length
          if (size > maxSize) throw Error('size')
          yield chunk
        }
      },
      fs.createWriteStream(path.join(dir, 'input.bin'), { flags: 'wx' }),
      { signal: stop },
    )
  }
  return { ...meta, track: meta.title, ext: 'bin', extractor: 'audius' }
}
const bandcampSearch = (q) =>
  'https://bandcamp.com/search?item_type=t&q=' + encodeURIComponent(q)
function bandcampResults(html) {
  const label = (str) =>
    String(str || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ')
      .trim()
  const rows = []
  for (const [chunk] of html.matchAll(
    /<li\b[^>]*class="[^"]*searchresult[^"]*"[^>]*>[\s\S]*?<\/li>/gi,
  )) {
    const a = chunk.match(
      /class="heading"[^>]*>\s*<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i,
    )
    if (!a) continue
    const link = extraLink(a[1])
    const artist = label(
      chunk.match(/class="subhead"[^>]*>([\s\S]*?)<\/div>/i)?.[1],
    )
      .split(/\bby\s+/i)
      .at(-1)
    if (link?.source !== 'Bandcamp' || !artist) continue
    rows.push({ ...link, title: label(a[2]), channel: artist, artist })
    if (rows.length >= 10) break
  }
  return rows
}
async function searchExtra(source, query, signal) {
  if (source === 'Audius') {
    const res = await fetch(
      api +
        'tracks/search?' +
        new URLSearchParams({ query, limit: '25', app_name: 'VoyagerSpace' }),
      { signal: timeout(signal), redirect: 'error' },
    )
    if (!res.ok) unavailable()
    return (await res.json()).data.map(audiusTrack).filter(Boolean)
  }
  const res = await fetch(bandcampSearch(query), {
    signal: timeout(signal),
    redirect: 'error',
  })
  if (!res.ok) unavailable()
  const html = await res.text()
  if (/<title>Client Challenge/i.test(html)) throw Error('browser')
  return bandcampResults(html)
}
module.exports = {
  extraLink,
  bandcampFormats,
  isrc,
  searchExtra,
  audius,
  audiusTrack,
  bandcampResults,
  bandcampSearch,
}
