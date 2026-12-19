const { spawn } = require('node:child_process')
const { enhancedLrc } = require('./enhanced-lrc.cjs')
const { artworkUrl, fetchImage, imageType, enrich } = require('./recording.cjs')
const fs = require('node:fs/promises'),
  path = require('node:path')
const agent = `VoyagerSpace/${require('../package.json').version} (Windows; local music player)`
const clean = (v) =>
  String(v ?? '')
    .replace(/[\x00-\x1f]/g, ' ')
    .trim()
    .slice(0, 240)
const norm = (v) =>
  clean(v)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
const fail = (code) => {
  throw Error(code)
}
function parseLink(input) {
  let u
  try {
    u = new URL(input)
  } catch {
    fail('link')
  }
  if (
    u.protocol !== 'https:' ||
    u.username ||
    u.password ||
    u.port ||
    input.length > 2048
  )
    fail('link')
  const host = u.hostname.replace(/^www\./, ''),
    p = u.pathname.split('/').filter(Boolean)
  const result = (source, kind, url) => ({ source, kind, url })
  if (
    [
      'spotify.link',
      'spotify.app.link',
      'spoti.fi',
      'on.soundcloud.com',
      'soundcloud.app.goo.gl',
      'apple.co',
    ].includes(host)
  )
    return result(host, 'short', u.href)
  if (
    ['youtube.com', 'music.youtube.com', 'm.youtube.com', 'youtu.be'].includes(
      host,
    )
  ) {
    const source = host === 'music.youtube.com' ? 'YouTube Music' : 'YouTube'
    const list = u.searchParams.get('list')
    const id =
      host === 'youtu.be'
        ? p[0]
        : ['shorts', 'live', 'embed'].includes(p[0])
          ? p[1]
          : u.searchParams.get('v')
    const base = 'https://www.youtube.com/'
    if (id && /^[\w-]{11}$/.test(id))
      return result(source, 'track', base + 'watch?v=' + id)
    if (list && /^[\w-]{2,128}$/.test(list))
      return result(source, 'playlist', base + 'playlist?list=' + list)
    if (
      p[0]?.startsWith('@') ||
      (['channel', 'c', 'user'].includes(p[0]) && p[1])
    )
      return result(
        source,
        'profile',
        base + p.slice(0, p[0][0] === '@' ? 1 : 2).join('/') + '/playlists',
      )
  }
  if (host === 'soundcloud.com' || host === 'm.soundcloud.com') {
    if (!p.length || p.length > 3 || p.some((s) => !/^[\w-]+$/.test(s)))
      fail('link')
    const base = 'https://soundcloud.com/' + p[0]
    if (
      !p[1] ||
      (!p[2] && ['sets', 'tracks', 'albums', 'likes', 'reposts'].includes(p[1]))
    )
      return result('SoundCloud', 'profile', base + '/sets')
    if (p.length === 2 || p[1] === 'sets')
      return result(
        'SoundCloud',
        p.length === 2 ? 'track' : 'playlist',
        'https://soundcloud.com/' + p.join('/'),
      )
  }
  if (host === 'open.spotify.com') {
    if (/^intl-|^embed$/.test(p[0])) p.shift()
    if (
      ['user', 'artist', 'track', 'album', 'playlist'].includes(p[0]) &&
      p[1] &&
      /^[\w%.-]+$/.test(p[1])
    ) {
      const kind = ['user', 'artist'].includes(p[0]) ? 'profile' : p[0]
      return result(
        'Spotify',
        kind,
        'https://open.spotify.com/' + p.slice(0, 2).join('/'),
      )
    }
  }
  if (host === 'music.apple.com') {
    const i = p.findIndex((s) =>
      ['album', 'song', 'playlist', 'artist', 'profile', 'curator'].includes(s),
    )
    if (i >= 0 && p[i + 1]) {
      const song = u.searchParams.get('i')
      const kind =
        p[i] === 'song' || (p[i] === 'album' && song)
          ? 'track'
          : ['artist', 'profile', 'curator'].includes(p[i])
            ? 'profile'
            : p[i]
      return result(
        'Apple Music',
        kind,
        u.origin +
          u.pathname +
          (song && /^\d+$/.test(song) ? '?i=' + song : ''),
      )
    }
  }
  fail('link')
}
async function page(link, signal) {
  for (let i = 0; i < 6; i++) {
    const res = await fetch(link.url, {
      redirect: 'manual',
      signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
    })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      await res.body?.cancel()
      link = parseLink(new URL(res.headers.get('location'), link.url).href)
      if (link.kind !== 'short') return { link }
      continue
    }
    if (!res.ok || link.kind === 'short') fail('private')
    const html = await res.text()
    if (html.length > 12e6) fail('size')
    return { html }
  }
  fail('link')
}
const track = (title, artist, duration, album = '', url = '') => ({
  title: clean(title),
  artist: clean(artist),
  duration: Number(duration) || 0,
  album: clean(album),
  url,
})
const text = (v) =>
  clean(
    v
      ?.replace(/<[^>]*>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&quot;/g, '"'),
  )
function catalog(link, html) {
  const { kind, source, url } = link
  if (kind === 'profile') {
    const lists = new Map()
    for (const m of html.matchAll(
      /<a\s[^>]*?href="([^"]*\/playlist\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
    )) {
      try {
        const v = parseLink(new URL(m[1], url).href)
        if (v.kind !== 'playlist' || v.source !== source) continue
        const title =
          text(m[2].match(/<span[^>]*>([\s\S]*?)<\/span>/)?.[1] || m[2]) ||
          decodeURIComponent(v.url.split('/').at(-2)).replaceAll('-', ' ')
        if (!lists.has(v.url)) lists.set(v.url, { ...v, title })
      } catch {}
    }
    return [...lists.values()]
  }
  const data = (id) => {
    const hit = [
      ...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi),
    ].find((m) => m[1].includes(id))
    if (!hit) fail('private')
    return JSON.parse(hit[2])
  }
  let title, tracks, image
  if (source === 'Spotify') {
    const obj = data('__NEXT_DATA__').props?.pageProps?.state?.data?.entity
    if (!obj) fail('private')
    title = obj.name || obj.title
    image = artworkUrl(obj)
    tracks = (kind === 'track' ? [obj] : obj.trackList || [])
      .filter(Boolean)
      .map((e) => ({
        ...track(
          e.title || e.name,
          e.artists?.map((x) => x.name).join(', ') || e.subtitle,
          (e.duration ?? e.durationMs ?? e.duration_ms) / 1000,
          kind === 'album' ? title : e.album?.name || '',
        ),
        image: artworkUrl(e) || (kind === 'album' ? image : undefined),
        spotifyId: e.uri?.match(/^spotify:track:([a-zA-Z0-9]+)$/)?.[1],
        genre: clean(e.genre),
        albumArtist: kind === 'album' ? obj.artists?.[0]?.name : undefined,
      }))
  } else {
    const sections = data('serialized-server-data').data[0].data.sections
    const info = sections.find((s) => s.itemKind === 'songDetailItemLockup')
      ?.items?.[0]
    const head = sections[0].items[0]
    title = info?.name || head.title
    image = artworkUrl(head)
    const parsed = new URL(url),
      id = parsed.searchParams.get('i')
    const country = parsed.pathname.split('/')[1]?.match(/^[a-z]{2}$/i)?.[0]
    tracks = info
      ? [
          {
            ...track(info.name, info.artistName, 0, info.albumName),
            image,
            appleId: info.songId || id || parsed.pathname.split('/').pop(),
            country,
          },
        ]
      : sections
          .filter((s) => s.itemKind === 'trackLockup')
          .flatMap((s) => s.items)
          .filter(
            (e) =>
              !id ||
              String(e.contentDescriptor?.identifiers?.storeAdamID) === id,
          )
          .map((e) => ({
            ...track(
              e.title,
              e.subtitleLinks?.map((v) => v.title).join(', ') ||
                sections[0].items[0].subtitleLinks?.[0]?.title,
              e.duration / 1000,
              kind === 'album' || id ? title : e.tertiaryLinks?.[0]?.title,
            ),
            country,
            appleId: e.contentDescriptor?.identifiers?.storeAdamID,
            image:
              artworkUrl(e) || (kind === 'album' || id ? image : undefined),
            albumImage: kind === 'album' || id ? image : undefined,
          }))
  }
  tracks = tracks.filter((s) => s.title)
  if (!tracks.length) fail('empty')
  return [
    {
      ...link,
      image,
      title: clean(kind === 'track' ? tracks[0].title : title),
      tracks,
    },
  ]
}
function extractInfo(x) {
  const parts = clean(x.title).split(/\s+[-–—]\s+/)
  const artist =
    x.artist || (parts.length > 1 ? parts.shift() : x.uploader || x.channel)
  let title = clean(x.track || parts.join(' - '))
    .replace(
      /\s*[(\[](?:official|audio|lyric|visualizer|music video|4k|HD)[^\])]*[\])]/gi,
      '',
    )
    .trim()
  const prefix = clean(artist) + ' - '
  if (artist && title.toLowerCase().startsWith(prefix.toLowerCase()))
    title = title.slice(prefix.length)
  return {
    ...track(
      title,
      clean(artist).replace(/ - Topic$/i, ''),
      x.duration,
      x.album,
    ),
    genre: clean(x.genre || x.genres?.[0]),
    albumArtist: clean(x.album_artist),
  }
}
const mainArtist = (name) =>
  clean(name)
    .split(/,| & | feat\.? | ft\.? | • | · /i)[0]
    .trim()
const baseTitle = (title) =>
  clean(title)
    .replace(/\s*[(\[]?\b(?:feat(?:uring)?|ft)\.?\s+[^\])]*[\])]?/gi, '')
    .replace(
      /\s*(?:-|[(\[])\s*(?:\d{4} )?remaster(?:ed)?(?: \d{4})?[\])]?\s*$/i,
      '',
    )
    .trim()
const durationOK = (song, duration) =>
  !song.duration || (duration > 0 && Math.abs(song.duration - duration) <= 2.5)
// A video on the artist's own channel can include dialogue. Require evidence
// of an audio release independently of artist and title similarity.
function officialAudio(song, hit) {
  const name = clean(hit.title)
  const artist = norm(mainArtist(song.artist))
  const channel = clean(hit.channel || hit.uploader)
  const topic = / - Topic$/i.test(channel)
  const owner = norm(channel.replace(/ - Topic$|VEVO$/i, ''))
  if (!hit.duration || !durationOK(song, hit.duration)) return false
  if (
    /\b(?:video|visuali[sz]er|mv|videoclipe|shorts|trailer)\b/i.test(name) &&
    norm(name) !== norm(song.title)
  )
    return false
  const supplied = /Auto-generated by YouTube|Provided to YouTube by/i.test(
    hit.description || '',
  )
  if (hit.artist && norm(mainArtist(hit.artist)) !== artist) return false
  if (supplied && hit.track && hit.artist) return true
  return (
    owner === artist &&
    (topic ||
      (hit.channel_is_verified &&
        song.duration &&
        /\bofficial audio\b/i.test(name)))
  )
}
function rankedMatches(song, entries) {
  const artist = norm(mainArtist(song.artist)),
    title = norm(baseTitle(song.title))
  if (!artist || !title) return []
  const versions =
    /\b(?:karaoke|remix|sped[ -]?up|slow(?:ed)?|live|instrumental|cover|acoustic|nightcore|extended|reverb|edit|8d|mashup|demo|clean|remaster(?:ed)?|radio version)\b/gi
  const wanted = new Set((song.title.match(versions) || []).map(norm))
  const scores = []
  for (const v of entries || []) {
    if (
      !v ||
      !/^[\w-]{11}$/.test(v.id) ||
      v.is_live ||
      v.live_status === 'is_live' ||
      ['private', 'premium_only', 'subscriber_only'].includes(v.availability)
    )
      continue
    const name = clean(v.track || v.title),
      channel = clean(v.artist || v.channel || v.uploader)
    const label = norm(name),
      owner = norm(channel.replace(/\s*-\s*Topic$|VEVO$/i, ''))
    const inTitle =
      label.includes(artist + title) ||
      label.includes(title + artist) ||
      (label.startsWith(artist) && label.slice(artist.length).includes(title))
    if (
      !label.includes(title) ||
      !(owner === artist || inTitle || norm(mainArtist(channel)) === artist)
    )
      continue
    const found = new Set((name.match(versions) || []).map(norm))
    if (
      found.size !== wanted.size ||
      [...wanted].some((tag) => !found.has(tag))
    )
      continue
    if (v.duration && !durationOK(song, v.duration)) continue
    const stripped = norm(
      name.replace(
        /\s*[(\[]?(?:official\s+)?(?:audio|music video|video|lyrics?|visualizer|lyric video)[\])]?\s*$/i,
        '',
      ),
    )
    const exact =
      stripped === title ||
      stripped === artist + title ||
      stripped === title + artist
    if (!exact || !officialAudio(song, v) || differentVersion(song, v)) continue
    const score =
      (v.track && v.artist ? 12 : 0) +
      (owner === artist ? 8 : 0) +
      (/ - Topic$/i.test(channel) ? 4 : 0) +
      (/official audio/i.test(name) ? 3 : 0) -
      (v.duration ? Math.abs((song.duration || v.duration) - v.duration) : 7)
    scores.push({ score, v })
  }
  return scores.sort((a, b) => b.score - a.score).map((row) => row.v)
}
function matchSong(song, entries) {
  return rankedMatches(song, entries)[0]
}
async function lyrics(song, signal = new AbortController().signal) {
  const artist = clean(song.artist).split(/,| feat\.? /i)[0],
    title = clean(song.title)
  if (!artist || !title) return
  const params = new URLSearchParams({ track_name: title, artist_name: artist })
  const res = await fetch('https://lrclib.net/api/search?' + params, {
    headers: { 'User-Agent': agent },
    signal: AbortSignal.any([signal, AbortSignal.timeout(13000)]),
  })
  if (!res.ok) fail('lyrics')
  const gap = (v) => (song.duration ? Math.abs(v.duration - song.duration) : 0)
  const sameAlbum = (v) =>
    !!song.album && norm(v.albumName) === norm(song.album)
  const found = (await res.json())
    .filter(
      (v) =>
        v &&
        !v.instrumental &&
        norm(v.trackName) === norm(title) &&
        norm(clean(v.artistName).split(/,| feat\.? /i)[0]) === norm(artist) &&
        gap(v) < 5,
    )
    .sort((a, b) => gap(a) - gap(b) || sameAlbum(b) - sameAlbum(a))
  // LRCLIB v1 includes the raw word data alongside each search result.
  // Avoid extra requests per track and reject large timing mismatches.
  for (const record of found) {
    if (gap(record) > 2) continue
    const text = enhancedLrc(record)
    if (text) return { synced: true, enhanced: true, text }
    if (
      /<\d+:\d+(?:[.,]\d+)?>/.test(record.syncedLyrics) &&
      record.syncedLyrics.length <= 150000
    )
      return { synced: true, enhanced: true, text: record.syncedLyrics }
  }
  const item =
    found.find((v) => v.syncedLyrics) || found.find((v) => v.plainLyrics)
  if (item)
    return {
      synced: !!item.syncedLyrics,
      text: (item.syncedLyrics || item.plainLyrics).slice(0, 150000),
    }
}

// A suggestion is always subject to user approval. Never infer ownership from
// the title alone, or silently substitute a performance for a studio recording.
const versionWords =
  /\b(?:cover|tribute|karaoke|instrumental|remix|mashup|sped[ -]?up|slowed|reverb|live|acoustic|demo|snippet|extended|edit|nightcore|remaster(?:ed)?|clean|bootleg|piano|8d|shorts?|teaser|preview|radio version|rework)\b/gi
function differentVersion(song, hit) {
  const wanted = new Set((song.title.match(versionWords) || []).map(norm))
  const title = clean(hit.title)
  const found = new Set((title.match(versionWords) || []).map(norm))
  return (
    [...found].some((v) => !wanted.has(v)) ||
    [...wanted].some((v) => !found.has(v)) ||
    (/\b(?:cover[s]?|karaoke|tribute)\b/i.test(
      hit.channel || hit.uploader || '',
    ) &&
      norm(hit.channel || hit.uploader) !== norm(song.artist))
  )
}
function reviewCandidates(song, entries, soundcloud) {
  const wanted = norm(baseTitle(song.title)),
    artist = norm(mainArtist(song.artist))
  const candidates = []
  if (!wanted) return candidates
  for (const v of entries) {
    if (
      !v ||
      v.is_live ||
      ['private', 'premium_only', 'subscriber_only'].includes(v.availability)
    )
      continue
    const title = clean(v.title),
      channel = clean(v.channel || v.uploader || v.artist)
    if (!norm(title).includes(wanted) && norm(v.track) !== wanted) continue
    let url
    if (soundcloud) {
      try {
        const link = parseLink(v.webpage_url || v.url)
        if (link.source !== 'SoundCloud' || link.kind !== 'track') continue
        url = link.url
      } catch {
        continue
      }
    } else {
      if (!/^[\w-]{11}$/.test(v.id)) continue
      url = 'https://www.youtube.com/watch?v=' + v.id
    }
    const duration = Number(v.duration) || 0
    const owner =
      !!artist &&
      [
        norm(channel),
        norm(channel.replace(/\s*(?:- Topic|VEVO|official)$/i, '')),
      ].includes(artist)
    const exactTitle = norm(
      baseTitle(
        title.replace(
          /\s*[(\[]?(?:official\s+)?(?:audio|lyrics?|lyric video|visuali[sz]er|music video|video)[\])]?\s*$/i,
          '',
        ),
      ),
    )
    const exact = [wanted, artist + wanted, wanted + artist].includes(
      exactTitle,
    )
    const versionMismatch = differentVersion(song, v)
    const video =
      /\b(?:video|visuali[sz]er|mv|trailer)\b/i.test(title) &&
      norm(title) !== norm(song.title)
    const close =
      song.duration > 0 && duration > 0 && durationOK(song, duration)
    const credited = !v.artist || norm(mainArtist(v.artist)) === artist
    const recommended =
      owner && exact && close && credited && !versionMismatch && !video
    const score =
      (recommended ? 50 : 0) +
      (owner ? 14 : artist && norm(title).includes(artist) ? 5 : 0) +
      (exact ? 8 : 0) +
      (close ? 9 : duration && song.duration ? -6 : 0) +
      (v.channel_is_verified ? 2 : 0) +
      (/ - Topic$/i.test(channel) ? 4 : 0) -
      (versionMismatch ? 45 : video ? 12 : 0)
    candidates.push({
      recommended,
      versionMismatch,
      video,
      title,
      channel,
      url,
      duration,
      score,
      source: soundcloud ? 'SoundCloud' : 'YouTube',
    })
  }
  return candidates.sort((a, b) => b.score - a.score)
}
function createDownloads({ bin, progress, hash, cacheCover, openExternal }) {
  const reviews = new Map()
  const items = new Map()
  let active,
    seq = 0
  const ff = path.join(bin, 'ffmpeg.exe')
  const run = (exe, args, signal, timeout = 90000) =>
    new Promise((resolve, reject) => {
      signal.throwIfAborted()
      const proc = spawn(exe, args, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: '1',
          PYTHONIOENCODING: 'utf-8',
        },
      })
      let out = '',
        err = '',
        problem
      const kill = () => {
        problem = signal.aborted ? 'cancel' : 'timeout'
        if (process.platform === 'win32' && proc.pid)
          spawn(
            path.join(process.env.SystemRoot, 'System32', 'taskkill.exe'),
            ['/pid', String(proc.pid), '/T', '/F'],
            { windowsHide: true, stdio: 'ignore' },
          ).on('error', () => proc.kill())
        else proc.kill()
      }
      const timer = setTimeout(kill, timeout)
      signal.addEventListener('abort', kill, { once: true })
      proc.stdout.setEncoding('utf8').on('data', (s) => {
        out += s
        if (out.length > 32000000 && !problem) kill()
      })
      proc.stderr.on('data', (s) => (err = (err + s).slice(-1400)))
      proc.on('error', () => {
        problem = 'tools'
      })
      proc.on('close', (code) => {
        signal.removeEventListener('abort', kill)
        clearTimeout(timer)
        if (code || problem)
          reject(
            Error(
              problem ||
                (/sign in|private|login|unavailable|not available/i.test(err)
                  ? 'private'
                  : exe === ff
                    ? 'convert'
                    : 'network'),
            ),
          )
        else resolve(out)
      })
    })
  async function yt(url, signal, dir) {
    const args = [
      '--ignore-config',
      '--no-plugin-dirs',
      '--no-cache-dir',
      '--no-remote-components',
      '--encoding',
      'utf-8',
      '--no-progress',
      '--no-warnings',
      '--socket-timeout',
      '15',
      '--retries',
      '1',
      '--extractor-retries',
      '1',
      '--js-runtimes',
      'node:' + process.execPath,
      '--ffmpeg-location',
      ff,
      '--no-playlist',
      '--no-update',
    ]
    if (dir)
      args.push(
        '--no-simulate',
        '--print-json',
        '--max-filesize',
        '500M',
        '-f',
        'bestaudio/best',
        '--write-thumbnail',
        '-P',
        dir,
        '-o',
        'input.%(ext)s',
      )
    else if (url.startsWith('https://music.youtube.com/search?'))
      args.push('--skip-download', '--playlist-end', '1', '-J')
    else args.push('--flat-playlist', '--playlist-end', '2000', '-J')
    const out = await run(
      path.join(bin, 'yt-dlp.exe'),
      [...args, '--', url],
      signal,
      dir ? 600000 : 120000,
    )
    return JSON.parse(out)
  }
  async function resolve(link, signal, depth = 0) {
    if (depth > 5) fail('link')
    const { kind, url, source } = link
    if (kind === 'short' || ['Spotify', 'Apple Music'].includes(source)) {
      const dst =
        source === 'Spotify' && kind !== 'profile'
          ? { ...link, url: url.replace('.com/', '.com/embed/') }
          : link
      const result = await page(dst, signal)
      if (result.link) return resolve(result.link, signal, depth + 1)
      return catalog(link, result.html)
    }
    const info = await yt(url, signal)
    if (kind === 'profile') {
      return (info.entries || []).flatMap((e) => {
        try {
          const child = parseLink(e.webpage_url || e.url)
          return child.kind === 'playlist'
            ? [{ ...child, source, title: clean(e.title) || child.url }]
            : []
        } catch {
          return []
        }
      })
    }
    const tracks =
      kind === 'track'
        ? [{ ...extractInfo(info), url }]
        : (info.entries || []).flatMap((e) => {
            if (
              !e ||
              e.live_status === 'is_live' ||
              ['private', 'premium_only', 'subscriber_only'].includes(
                e.availability,
              )
            )
              return []
            try {
              const entry = parseLink(e.webpage_url || e.url)
              if (entry.kind !== 'track') return []
              const meta = extractInfo(e)
              return [
                {
                  ...meta,
                  title:
                    meta.title ||
                    entry.url.split('/').pop().replaceAll('-', ' '),
                  url: entry.url,
                },
              ]
            } catch {
              return []
            }
          })
    return tracks.length
      ? [{ ...link, image: artworkUrl(info), title: clean(info.title), tracks }]
      : []
  }
  async function inspect(links, signal) {
    items.clear()
    reviews.clear()
    const seen = new Set(),
      choices = [],
      errors = []
    if (!Array.isArray(links) || !links.length || links.length > 50)
      fail('link')
    for (const raw of links) {
      signal.throwIfAborted()
      try {
        const resolved = await resolve(parseLink(raw), signal)
        if (!resolved.length) fail('empty')
        for (const item of resolved) {
          if (seen.has(item.url)) continue
          seen.add(item.url)
          const key = ++seq
          items.set(key, item)
          const { title, kind, source, tracks } = item
          choices.push({
            key,
            title,
            kind,
            source,
            count: tracks?.length,
            artist: kind === 'track' ? tracks[0].artist : '',
          })
        }
      } catch (e) {
        errors.push({ title: clean(raw).split('?')[0], reason: e.message })
      }
    }
    return { choices, errors }
  }
  async function completeInfo(song, signal, lookup) {
    let meta = lookup ? await enrich(song, signal) : song
    if (!meta.image && !meta.albumImage && meta.spotifyId) {
      try {
        const link = parseLink(
          'https://open.spotify.com/track/' + meta.spotifyId,
        )
        const [entry] = await resolve(link, signal)
        meta = { ...meta, image: entry?.image }
      } catch {
        signal.throwIfAborted()
      }
    }
    const [album, cover] = await Promise.all([
      fetchImage(meta.albumImage, signal),
      meta.image !== meta.albumImage
        ? fetchImage(meta.image, signal)
        : undefined,
    ])
    return { meta, cover: cover || album, album }
  }
  async function saveOne(song, batch, stage) {
    const { signal, writing } = batch
    let info
    // Different catalogue entries can resolve to the same source file.
    async function save(url) {
      while (writing.has(url)) await writing.get(url).catch(() => {})
      signal.throwIfAborted()
      const job = saveSource(
        song,
        url,
        batch,
        stage,
        () => (info ??= completeInfo(song, signal, batch.lookup)),
      )
      writing.set(url, job)
      try {
        return await job
      } finally {
        writing.delete(url)
      }
    }
    if (song.approved) return save(song.approved)
    if (song.url) return save(song.url)
    const tried = new Set()
    let problem
    const query = mainArtist(song.artist) + ' ' + song.title
    const queries = new Set([
      'https://music.youtube.com/search?q=' +
        encodeURIComponent(query) +
        '#songs',
      'ytsearch12:' + song.artist + ' ' + song.title + ' audio',
      'ytsearch12:' + mainArtist(song.artist) + ' ' + baseTitle(song.title),
    ])
    const choices = new Map()
    let searched = false
    for (const search of batch.match ? queries : []) {
      if (tried.size >= 3) break
      signal.throwIfAborted()
      stage('search')
      let results
      try {
        results = await yt(search, signal)
        searched = true
      } catch (e) {
        signal.throwIfAborted()
        if (e.message === 'tools') throw e
        problem ??= e.message
        continue
      }
      const entries = results.entries || [results]
      const matches = rankedMatches(song, entries)
      for (const hit of reviewCandidates(song, entries, false))
        choices.set(hit.url, hit)
      for (const hit of matches) {
        if (tried.has(hit.id)) continue
        tried.add(hit.id)
        try {
          return await save('https://www.youtube.com/watch?v=' + hit.id)
        } catch (e) {
          signal.throwIfAborted()
          if (
            ![
              'network',
              'timeout',
              'private',
              'format',
              'match',
              'convert',
            ].includes(e.message)
          )
            throw e
          problem = e.message
          if (tried.size >= 3) break
        }
      }
    }
    const candidates = [...choices.values()]
      .sort((a, b) => b.score - a.score)
      .filter((v) => !tried.has(v.url.slice(-11)))
      .slice(0, 12)
    if (batch.soundcloud) {
      stage('soundcloud')
      try {
        const results = await yt('scsearch8:' + query, signal)
        searched = true
        // A SoundCloud display name alone cannot authenticate the uploader.
        candidates.push(...reviewCandidates(song, results.entries || [], true))
      } catch (e) {
        signal.throwIfAborted()
        problem ??= e.message
      }
    }
    if (searched && (!tried.size || problem === 'match' || candidates.length)) {
      candidates.sort((a, b) => b.score - a.score)
      const unique = [
        ...new Map(candidates.map((hit) => [hit.url, hit])).values(),
      ]
      candidates.splice(0, candidates.length, ...unique)
      throw Object.assign(new Error('review'), {
        review: {
          title: song.title,
          artist: song.artist,
          duration: song.duration,
          candidate: candidates[0],
          candidates,
          search:
            (batch.soundcloud
              ? 'https://soundcloud.com/search/sounds?q='
              : 'https://www.youtube.com/results?search_query=') +
            encodeURIComponent(query),
        },
      })
    }
    fail(problem === 'private' ? 'source' : problem || 'match')
  }
  async function saveSource(song, url, batch, stage, getInfo) {
    const { folder, signal, withLyrics, lookup, files } = batch
    signal.throwIfAborted()
    const slug = hash(url).slice(0, 12)
    const dir = await fs.mkdtemp(path.join(folder, '.voyager-'))
    try {
      const existing = files.get(slug)
      let file,
        cover,
        album,
        meta = song
      if (existing) {
        stage('check')
        file = path.join(folder, existing)
        if (!(await fs.lstat(file)).isFile()) fail('file')
        {
          const { common, format } = await require('music-metadata').parseFile(
            file,
            { skipCovers: true },
          )
          if (!song.url && !durationOK(song, format.duration)) fail('match')
          meta = {
            ...song,
            ...track(
              common.title || song.title,
              common.artist || song.artist,
              format.duration,
              common.album || song.album,
            ),
            genre: common.genres?.[0] || song.genre,
            albumArtist: common.albumArtist || song.albumArtist,
          }
        }
        ;({ meta, cover, album } = await completeInfo(meta, signal, lookup))
      } else {
        stage('audio')
        // Spotify and Apple Music already supply the title and artist. Fetch
        // their metadata while the audio source is being prepared.
        // Await the process exit before cleaning up its directory on cancel.
        const pendingInfo = song.url ? null : getInfo().catch(() => null)
        const raw = await yt(url, signal, dir)
        if (!/^[a-z0-9]{2,6}$/.test(raw.ext)) fail('format')
        if (!song.url && raw.duration && !durationOK(song, raw.duration))
          fail('match')
        stage('tags')
        if (song.url) {
          meta = {
            ...extractInfo(raw),
            image: raw.extractor === 'soundcloud' ? artworkUrl(raw) : undefined,
          }
          if (!meta.title) meta.title = song.title
          ;({ meta, cover, album } = await completeInfo(meta, signal, lookup))
        } else {
          const prepared = await pendingInfo
          signal.throwIfAborted()
          if (prepared) ({ meta, cover, album } = prepared)
          if (raw.duration) meta = { ...meta, duration: raw.duration }
        }
        stage('encode')
        const name = [meta.artist, meta.title]
          .filter(Boolean)
          .join(' - ')
          .replace(/[<>:"/\\|?*]/g, '_')
          .slice(0, 105)
        file = path.join(folder, name + ' [' + slug + '].mp3')
        const temp = path.join(dir, 'song.mp3')
        const input = path.join(dir, 'input.' + raw.ext)
        const fallback = (await fs.readdir(dir)).find((f) =>
          /^input\.(?:jpg|jpeg|png|webp)$/i.test(f),
        )
        const art = cover ? 'catalog.' + imageType(cover) : fallback
        if (cover) await fs.writeFile(path.join(dir, art), cover)
        const convert = (picture) =>
          run(
            ff,
            [
              '-nostdin',
              '-loglevel',
              'error',
              '-y',
              '-protocol_whitelist',
              'file',
              '-i',
              input,
              ...(picture
                ? [
                    '-protocol_whitelist',
                    'file',
                    '-i',
                    path.join(dir, picture),
                    '-map',
                    '0:a:0',
                    '-map',
                    '1:v:0',
                    '-c:v',
                    'mjpeg',
                    '-vf',
                    'scale=600:600:force_original_aspect_ratio=decrease',
                    '-disposition:v:0',
                    'attached_pic',
                  ]
                : ['-map', '0:a:0']),
              '-map_metadata',
              '-1',
              '-c:a',
              'libmp3lame',
              '-q:a',
              '2',
              '-id3v2_version',
              '3',
              '-metadata',
              'title=' + meta.title,
              '-metadata',
              'artist=' + meta.artist,
              '-metadata',
              'album=' + meta.album,
              '-metadata',
              'album_artist=' + (meta.albumArtist || meta.artist),
              '-metadata',
              'genre=' + (meta.genre || ''),
              temp,
            ],
            signal,
            300000,
          )
        const verify = async (cover) => {
          await convert(cover)
          const { format } = await require('music-metadata').parseFile(temp, {
            skipCovers: true,
          })
          if (!song.url && !durationOK(song, format.duration)) fail('match')
          if (
            !format.duration ||
            (raw.duration && Math.abs(raw.duration - format.duration) > 3)
          )
            fail('convert')
          meta = { ...meta, duration: format.duration }
        }
        try {
          await verify(art)
        } catch (e) {
          if (!art || signal.aborted || e.message === 'match') throw e
          if (fallback && fallback !== art)
            await verify(fallback).catch(() => verify(false))
          else await verify(false)
        }
        signal.throwIfAborted()
        await fs.copyFile(temp, file, fs.constants.COPYFILE_EXCL)
        files.set(slug, path.basename(file))
      }
      let lyric = 'none'
      if (withLyrics) {
        stage('lyrics')
        try {
          const sidecar = file.slice(0, -4) + '.lrc'
          if (await fs.lstat(sidecar).catch(() => null)) lyric = 'existing'
          else {
            const found = await lyrics(meta, signal)
            if (found) {
              await fs.writeFile(sidecar, found.text, { flag: 'wx' })
              lyric = found.enhanced
                ? 'enhanced'
                : found.synced
                  ? 'synced'
                  : 'plain'
            }
          }
        } catch {
          lyric = 'error'
        }
      }
      const extra = {}
      if (existing) {
        for (const k of ['album', 'genre', 'albumArtist', 'artist'])
          if (meta[k]) extra[k] = meta[k]
        if (cover && cacheCover)
          extra.cover = await cacheCover(cover).catch(() => undefined)
      }
      if (album && album !== cover && cacheCover)
        extra.albumCover = await cacheCover(album).catch(() => undefined)
      return {
        id: hash(file),
        extra,
        lyric,
        existing: !!existing,
        title: meta.title,
        url,
      }
    } finally {
      await fs
        .rm(dir, { recursive: true, force: true, maxRetries: 3 })
        .catch(() => {})
    }
  }
  async function download(
    keys,
    folder,
    withLyrics,
    signal,
    lookup,
    options,
    approved,
  ) {
    const result = {
      saved: 0,
      existing: 0,
      enhanced: 0,
      synced: 0,
      existingLyrics: 0,
      plain: 0,
      missing: 0,
      lists: [],
      errors: [],
      sources: [],
      review: [],
      extras: {},
    }
    const done = new Map()
    await fs.mkdir(folder, { recursive: true })
    const files = new Map()
    for (const name of await fs.readdir(folder)) {
      const slug = name.match(/ \[([a-f0-9]{12})\]\.mp3$/i)?.[1]
      if (slug) files.set(slug, name)
    }
    const batch = {
      folder,
      signal,
      withLyrics,
      lookup,
      files,
      match: options.match,
      soundcloud: options.soundcloud,
      writing: new Map(),
    }
    for (const key of new Set(keys)) {
      if (signal.aborted) break
      const item = items.get(key)
      if (!item) fail('empty')
      const group = approved?.get(key)?.group || { ids: [] }
      const ids = group.ids
      const previous = ids.filter(Boolean)
      let cover = group.cover
      try {
        progress({ title: item.title })
        const list = approved
          ? { tracks: approved.get(key).songs }
          : item.tracks
            ? item
            : (await resolve(item, signal))[0]
        if (!list?.tracks?.length) fail('empty')
        const art =
          !approved && item.kind !== 'track' && cacheCover
            ? fetchImage(list.image, signal)
                .then((image) => image && cacheCover(image))
                .catch(() => undefined)
            : undefined
        const jobs = new Map()
        for (const [index, song] of list.tracks.entries()) {
          const identity =
            song.reviewKey || song.url || song.spotifyId || JSON.stringify(song)
          if (!jobs.has(identity))
            jobs.set(identity, { song, identity, positions: [] })
          jobs.get(identity).positions.push(...(song.positions || [index]))
        }
        // Keep playlist positions independent of download completion order.
        const pending = jobs.values()
        const tasks = new Map()
        let completed = 0
        const report = () =>
          progress({
            title: item.title,
            completed,
            total: approved
              ? list.tracks.reduce((total, s) => total + s.positions.length, 0)
              : list.tracks.length,
            saved: result.saved,
            tasks: [...tasks.values()],
          })
        async function worker() {
          while (!signal.aborted) {
            const job = pending.next().value
            if (!job) break
            const { song, identity, positions } = job
            const stage = (phase) => {
              tasks.set(identity, {
                index: positions[0],
                title: song.title,
                phase,
              })
              report()
            }
            try {
              if (!done.has(identity)) {
                stage('check')
                const row = await saveOne(song, batch, stage)
                if (Object.keys(row.extra).length)
                  result.extras[row.id] = row.extra
                done.set(identity, row.id)
                result[row.existing ? 'existing' : 'saved']++
                if (withLyrics)
                  result[
                    row.lyric === 'none' || row.lyric === 'error'
                      ? 'missing'
                      : row.lyric === 'existing'
                        ? 'existingLyrics'
                        : row.lyric
                  ]++
                if (!song.url) job.source = { title: row.title, url: row.url }
              }
              for (const i of positions) ids[i] = done.get(identity)
              if (song.reviewKey) reviews.delete(song.reviewKey)
            } catch (e) {
              if (signal.aborted) break
              if (e.review) job.review = e.review
              else job.error = { title: song.title, reason: e.message }
            } finally {
              tasks.delete(identity)
              completed += positions.length
              if (!signal.aborted) report()
            }
          }
        }
        await Promise.all(
          Array.from({ length: Math.min(3, jobs.size) }, worker),
        )
        for (const job of jobs.values()) {
          if (job.review) {
            const row = { ...job.review, key: ++seq }
            reviews.set(row.key, {
              key,
              row,
              group,
              match: batch.match,
              soundcloud: batch.soundcloud,
              song: job.song,
              positions: job.positions,
            })
            result.review.push(row)
          }
          if (job.source) result.sources.push(job.source)
          if (job.error) result.errors.push(job.error)
        }
        if (!approved) group.cover = cover = await art
      } catch (e) {
        if (!signal.aborted)
          result.errors.push({ title: item.title, reason: e.message })
      }
      const ordered = ids.filter(Boolean)
      if (ordered.length > previous.length && item.kind !== 'track') {
        group.id ??= 'download-' + hash(item.url + ':' + ordered.join(','))
        result.lists.push({
          id: group.id,
          ...(approved && previous.length ? { previous } : {}),
          title: item.title,
          ...(cover ? { cover } : {}),
          ids: ordered,
        })
      }
    }
    if (approved) result.review = [...reviews.values()].map((v) => v.row)
    return { ...result, canceled: signal.aborted }
  }
  return {
    busy: () => !!active,
    cancel: () => active?.abort(),
    async perform(action, args) {
      if (active) return { error: 'busy' }
      active = new AbortController()
      try {
        const signal = active.signal
        if (action === 'inspect') return await inspect(args.links, signal)
        if (action === 'moreReview') {
          const entry = reviews.get(args.key)
          if (!entry) fail('link')
          const { row, song } = entry
          const keywords =
            clean(args.query) || [song.title, mainArtist(song.artist)].join(' ')
          const existing = new Set(row.candidates.map((v) => v.url))
          const sources = []
          if (entry.match)
            sources.push(['ytsearch20:' + keywords + ' official audio', false])
          if (entry.soundcloud) sources.push(['scsearch16:' + keywords, true])
          const found = await Promise.allSettled(
            sources.map(async ([query, sc]) => {
              const result = await yt(query, signal)
              return reviewCandidates(song, result.entries || [], sc)
            }),
          )
          signal.throwIfAborted()
          if (!found.some((v) => v.status === 'fulfilled')) fail('network')
          const matches = found
            .flatMap((v) => v.value || [])
            .sort((a, b) => b.score - a.score)
          // Keep indexes stable while the user is comparing existing selections.
          for (const v of matches) {
            if (existing.has(v.url) || row.candidates.length >= 60) continue
            existing.add(v.url)
            row.candidates.push(v)
          }
          return { candidates: row.candidates }
        }
        if (action === 'openReview') {
          const row = reviews.get(args.key)?.row
          const url =
            args.index === -1 ? row?.search : row?.candidates[args.index]?.url
          if (!url) fail('link')
          await openExternal(url)
          return { opened: true }
        }
        if (action === 'approve') {
          if (!Array.isArray(args.picks) || !args.picks.length) fail('empty')
          const approved = new Map(),
            seen = new Set()

          for (const { key, index } of args.picks) {
            const entry = reviews.get(key)
            const choice = entry?.row.candidates[index]
            if (!choice?.url || seen.has(key)) fail('link')
            seen.add(key)
            if (!approved.has(entry.key))
              approved.set(entry.key, { group: entry.group, songs: [] })
            approved.get(entry.key).songs.push({
              ...entry.song,
              positions: entry.positions,
              reviewKey: key,
              approved: choice.url,
              duration: choice.duration,
            })
          }
          return await download(
            [...approved.keys()],
            args.folder,
            args.lyrics,
            signal,
            args.lookup,
            args,
            approved,
          )
        }
        if (action === 'download') {
          if (
            !Array.isArray(args.keys) ||
            !args.keys.length ||
            args.keys.some((k) => !items.has(k))
          )
            fail('empty')
          if (
            !args.match &&
            !args.soundcloud &&
            args.keys.some((k) =>
              ['Apple Music', 'Spotify'].includes(items.get(k).source),
            )
          )
            fail('match')
          reviews.clear()
          return await download(
            args.keys,
            args.folder,
            args.lyrics,
            signal,
            args.lookup,
            args,
          )
        }
        if (action === 'lyrics')
          return (await lyrics(args.song, signal)) || { error: 'lyrics' }
        fail('link')
      } catch (e) {
        return { error: active.signal.aborted ? 'cancel' : e.message }
      } finally {
        active = null
      }
    },
  }
}
module.exports = {
  createDownloads,
  parseLink,
  catalog,
  extractInfo,
  matchSong,
  rankedMatches,
  reviewCandidates,
  lyrics,
}
