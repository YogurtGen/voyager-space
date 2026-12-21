const { spawn } = require('node:child_process')
const {
  extraLink,
  bandcampFormats,
  isrc,
  searchExtra,
  audius,
  bandcampSearch,
} = require('./extra-sources.cjs')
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
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
const fail = (code) => {
  throw Error(code)
}
const MIX_LIMIT = 50
const PLAYLIST_LIMIT = 2000
function parseLink(input, includePlaylist = true) {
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
  const extra = extraLink(input)
  if (extra) return extra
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
    const trackUrl = id && /^[\w-]{11}$/.test(id) ? base + 'watch?v=' + id : ''
    if ((includePlaylist || !trackUrl) && list && /^[\w-]{2,128}$/.test(list)) {
      // Artist mixes (RDEM…) need playnext to open their generated queue.
      const mix = list.startsWith('RD')
      return {
        ...result(
          source,
          'playlist',
          base + 'playlist?list=' + list + (mix ? '&playnext=1' : ''),
        ),
        ...(mix && { mixLimit: MIX_LIMIT }),
        ...(trackUrl && { trackUrl }),
      }
    }
    if (trackUrl) return result(source, 'track', trackUrl)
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
    const set = u.searchParams.get('in')?.replace(/^\/+|\/+$/g, '')
    if (includePlaylist && p.length === 2 && /^[\w-]+\/sets\/[\w-]+$/.test(set))
      return {
        ...result('SoundCloud', 'playlist', 'https://soundcloud.com/' + set),
        trackUrl: base + '/' + p[1],
      }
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
function sameService(a, b) {
  return a === b || (a.startsWith('YouTube') && b.startsWith('YouTube'))
}
function entryLink(entry, source) {
  const youtube = source.startsWith('YouTube')
  for (const value of [entry.webpage_url, entry.url, entry.permalink_url]) {
    if (!value) continue
    try {
      const child = parseLink(value, false)
      if (child.kind === 'track' && sameService(source, child.source))
        return child
    } catch {}
  }
  // Flat SoundCloud sets often only include permalinks for the first five
  // tracks. Accept numeric references only from the set extractor.
  if (
    source === 'SoundCloud' &&
    /^https:\/\/api(?:-v2)?\.soundcloud\.com\/tracks\/\d+$/.test(entry.url)
  ) {
    const id = entry.url.split('/').pop()
    return { url: 'https://api-v2.soundcloud.com/tracks/' + id, id }
  }
  if (
    youtube &&
    /^[\w-]{11}$/.test(entry.id) &&
    (!entry.ie_key || entry.ie_key === 'Youtube')
  )
    return parseLink('https://www.youtube.com/watch?v=' + entry.id)
}
async function soundcloudTitle(song, signal) {
  const target = song.url.replace(
    'https://api-v2.soundcloud.com/',
    'https://api.soundcloud.com/',
  )
  try {
    const response = await fetch(
      'https://soundcloud.com/oembed?format=json&url=' +
        encodeURIComponent(target),
      {
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(5500)]),
      },
    )
    if (!response.ok) return
    const data = await response.json()
    const suffix = ' by ' + data.author_name
    const title = clean(data.title)
    if (!title) return
    const info = extractInfo({
      title: title.endsWith(suffix) ? title.slice(0, -suffix.length) : title,
      uploader: data.author_name,
    })
    if (signal.aborted) return
    song.title = info.title || song.title
    song.artist = info.artist || song.artist
    song.missingTitle = false
  } catch {
    // The track is still downloadable by ID if its public preview fails.
  }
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
        isrc: isrc(e.isrc || e.external_ids?.isrc || e.externalIds?.isrc),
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
            isrc: isrc(info.isrc),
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
            isrc: isrc(e.isrc || e.contentDescriptor?.identifiers?.isrc),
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
function compareCode(a, b) {
  const left = isrc(a.isrc),
    right = isrc(b.isrc)
  return left && right ? (left === right ? 1 : -1) : 0
}
function queryVariants(song) {
  const artist = mainArtist(song.artist),
    title = baseTitle(song.title)
  const simple = (s) =>
    s
      .normalize('NFKC')
      .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
      .trim()
  const queries = new Set([artist + ' ' + title])
  const simplified = simple(artist + ' ' + title)
  if (simplified && simplified !== artist + ' ' + title) queries.add(simplified)
  if (isrc(song.isrc)) queries.add(isrc(song.isrc))
  if (song.reviewKey)
    queries.add('"' + title + '" ' + artist + ' official audio')
  return [...queries]
}
function libraryIndex(rows) {
  const index = new Map()
  for (const song of rows) {
    const code = isrc(song.isrc),
      name = norm(baseTitle(song.title))
    if (!song.id || !name) continue
    for (const key of ['title:' + name, ...(code ? ['code:' + code] : [])]) {
      if (!index.has(key)) index.set(key, [])
      index.get(key).push(song)
    }
  }
  return index
}
function localMatches(song, index) {
  if (!index) return []
  const code = isrc(song.isrc),
    name = norm(baseTitle(song.title)),
    artist = norm(mainArtist(song.artist))
  const rows = new Set([
    ...(index.get('code:' + code) || []),
    ...(index.get('title:' + name) || []),
  ])
  return [...rows].filter((v) => {
    const match = compareCode(song, v)
    if (match < 0 || differentVersion(song, v) || !durationOK(song, v.duration))
      return false
    if (match > 0) return true
    return (
      artist &&
      song.duration > 0 &&
      norm(mainArtist(v.artist)) === artist &&
      (!song.album || !v.album || norm(song.album) === norm(v.album))
    )
  })
}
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
    if (
      compareCode(song, v) < 0 ||
      (v.duration && !durationOK(song, v.duration))
    )
      continue
    const stripped = norm(
      baseTitle(
        name.replace(
          /\s*[(\[]?(?:official\s+)?(?:audio|music video|video|lyrics?|visualizer|lyric video)[\])]?\s*$/i,
          '',
        ),
      ),
    )
    const exact =
      stripped === title ||
      stripped === artist + title ||
      stripped === title + artist
    if (!exact || !officialAudio(song, v) || differentVersion(song, v)) continue
    const score =
      compareCode(song, v) * 100 +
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
  const versions = (s) =>
    new Set(
      [
        ...(s.match(versionWords) || []),
        ...(s.match(
          /кавер|ремикс|замедленн\p{L}*|ускоренн\p{L}*|歌ってみた|カバー|リミックス|커버|리믹스/giu,
        ) || []),
      ].map(norm),
    )
  const wanted = versions(song.title)
  const title = clean(hit.title)
  const found = versions(title)
  return (
    [...found].some((v) => !wanted.has(v)) ||
    [...wanted].some((v) => !found.has(v)) ||
    (/\b(?:cover[s]?|karaoke|tribute)\b/i.test(
      hit.channel || hit.uploader || '',
    ) &&
      norm(hit.channel || hit.uploader) !== norm(song.artist))
  )
}
// Permit a single spelling edit only on longer titles, not a changed number
// (e.g. Part 1 vs Part 2). Keep this separate from automatic downloads.
function nearTitle(a, b) {
  if (
    Math.min(a.length, b.length) < 9 ||
    Math.abs(a.length - b.length) > 1 ||
    a.replace(/\D/g, '') !== b.replace(/\D/g, '') ||
    !/^[a-z0-9]+$/.test(a + b)
  )
    return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1)
  return (
    a.slice(i + Number(a.length > b.length)) ===
    b.slice(i + Number(b.length > a.length))
  )
}
function reviewTitle(title) {
  let value = clean(title)
  // Strip stacked upload labels without cutting off a word (e.g. Claudio).
  const suffix =
    /[\s|–—:(\[-]+(?:official\s+)?(?:audio|audio only|lyrics?|lyric video|visuali[sz]er|music video|video|free download|hq audio|hd audio)[\])]?$/i
  for (let i = 0; i < 3; i++) {
    const next = value.replace(suffix, '')
    if (next === value || !next) break
    value = next
  }
  return norm(baseTitle(value))
}
function reviewCandidates(song, entries, soundcloud, provider) {
  const wanted = norm(baseTitle(song.title)),
    artist = norm(mainArtist(song.artist))
  const candidates = []
  if (!wanted) return candidates
  for (const v of entries) {
    if (
      !v ||
      v.is_live ||
      ['is_live', 'is_upcoming'].includes(v.live_status) ||
      ['private', 'premium_only', 'subscriber_only', 'needs_auth'].includes(
        v.availability,
      )
    )
      continue
    const title = clean(v.title || v.track),
      channel = clean(v.channel || v.uploader || v.artist)
    const code = compareCode(song, v)
    if (code < 0) continue
    const label = reviewTitle(title)
    const recordingTitle =
      label === wanted
        ? label
        : artist && label.startsWith(artist)
          ? label.slice(artist.length)
          : artist && label.endsWith(artist)
            ? label.slice(0, -artist.length)
            : label
    const trackName = norm(baseTitle(v.track))
    const exact =
      recordingTitle === wanted ||
      trackName === wanted ||
      norm(title) === wanted
    const near = !exact && nearTitle(wanted, recordingTitle)
    if (!exact && !near && code !== 1 && !norm(title).includes(wanted)) continue
    let url
    if (provider) {
      const link = extraLink(v.url)
      if (!link || link.source !== provider) continue
      url = link.url
    } else if (soundcloud) {
      try {
        const link = parseLink(v.webpage_url || v.url, false)
        if (link.source !== 'SoundCloud' || link.kind !== 'track') continue
        url = link.url
      } catch {
        continue
      }
    } else {
      if (!/^[\w-]{11}$/.test(v.id)) continue
      url = 'https://www.youtube.com/watch?v=' + v.id
    }
    const duration = Number(v.duration) > 0 ? Number(v.duration) : 0
    const owner =
      !!artist &&
      [
        norm(channel),
        norm(
          channel.replace(
            /^official\s+|\s*(?:- Topic|VEVO|\(?official\)?|official artist channel)$/gi,
            '',
          ),
        ),
      ].includes(artist)
    const versionMismatch =
      differentVersion(song, v) ||
      (!!v.track && differentVersion(song, { title: v.track }))
    const video =
      /\b(?:video|visuali[sz]er|mv|trailer)\b/i.test(title) &&
      norm(title) !== norm(song.title)
    const timed = song.duration > 0 && duration > 0
    const gap = timed ? Math.abs(song.duration - duration) : Infinity
    const credited = !!artist && norm(mainArtist(v.artist)) === artist
    const creditConflict = !!v.artist && !!artist && !credited
    const verified = !!v.channel_is_verified || / - Topic$/i.test(channel)
    const byArtist =
      owner ||
      credited ||
      (artist && recordingTitle !== label && verified && gap <= 1)
    const release = norm(v.album)
    const albumMatch = !!release && release === norm(song.album)
    const reason = versionMismatch
      ? 'version'
      : video
        ? 'video'
        : creditConflict || (!byArtist && code !== 1)
          ? 'artist'
          : !exact && !(near && owner && gap <= 1) && code !== 1
            ? 'title'
            : !timed && code !== 1
              ? 'timing'
              : timed && gap > 2.5
                ? 'duration'
                : !exact && !near && code === 1 && !byArtist
                  ? 'title'
                  : null
    const recommended = !reason
    const score =
      code * 100 +
      (recommended ? 50 : 0) +
      (owner ? 14 : credited ? 12 : byArtist ? 7 : 0) +
      (exact ? 16 : near ? 10 : 0) +
      (timed ? 12 - Math.min(24, gap * 2) : 0) +
      (verified ? 6 : 0) +
      (albumMatch ? 5 : 0) +
      (/\bofficial audio\b/i.test(title) ? 3 : 0) -
      (versionMismatch ? 60 : video ? 40 : creditConflict ? 20 : 0)
    candidates.push({
      recommended,
      reason,
      recordingTitle: trackName || recordingTitle,
      release,
      isrcMatch: code === 1,
      versionMismatch,
      video,
      title,
      channel,
      url,
      duration,
      score,
      source: provider || (soundcloud ? 'SoundCloud' : 'YouTube'),
    })
  }
  return candidates.sort(
    (a, b) =>
      Number(b.recommended) - Number(a.recommended) || b.score - a.score,
  )
}
function mergeCandidates(candidates, hits) {
  const positions = new Map(candidates.map((v, i) => [v.url, i]))
  for (const hit of hits) {
    const i = positions.get(hit.url)
    if (i == null) {
      if (candidates.length >= 60) continue
      positions.set(hit.url, candidates.length)
      candidates.push(hit)
    } else {
      const old = candidates[i]
      if (
        !old.manual &&
        old.reason !== 'failed' &&
        ((hit.recommended && !old.recommended) ||
          (hit.recommended === old.recommended && hit.score > old.score))
      )
        candidates[i] = hit
    }
  }
}
function createDownloads({
  bin,
  progress,
  hash,
  cacheCover,
  openExternal,
  library,
  isLocal,
  chooseAudio,
}) {
  const reviews = new Map()
  const manualFiles = new Map()
  const items = new Map()
  let preview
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
  async function yt(url, signal, dir, collectionLimit) {
    if (manualFiles.has(url)) {
      const { file, meta } = manualFiles.get(url)
      if (dir) await fs.copyFile(file, path.join(dir, 'input.' + meta.ext))
      return meta
    }
    const provider = extraLink(url)?.source
    if (provider === 'Audius') return audius(url, signal, dir)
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
      collectionLimit && !dir ? '--yes-playlist' : '--no-playlist',
      '--no-update',
    ]
    if (dir)
      args.push(
        '--no-simulate',
        '--print-json',
        '--max-filesize',
        '500M',
        '-f',
        provider === 'Bandcamp' ? bandcampFormats : 'bestaudio/best',
        '--write-thumbnail',
        '-P',
        dir,
        '-o',
        'input.%(ext)s',
      )
    else if (provider === 'Bandcamp')
      args.push('--skip-download', '-f', bandcampFormats, '-J')
    else if (url.startsWith('https://music.youtube.com/search?'))
      args.push('--skip-download', '--playlist-end', '1', '-J')
    else
      args.push(
        '--flat-playlist',
        '--playlist-end',
        String(collectionLimit || PLAYLIST_LIMIT),
        '-J',
      )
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
    const info = await yt(
      url,
      signal,
      undefined,
      kind === 'track' ? undefined : link.mixLimit || PLAYLIST_LIMIT,
    )
    if (!info) fail('empty')
    if (kind === 'profile') {
      return (info.entries || []).flatMap((e) => {
        try {
          const child = parseLink(e.webpage_url || e.url)
          return child.kind === 'playlist' && sameService(source, child.source)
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
              e.is_live ||
              ['is_live', 'is_upcoming'].includes(e.live_status) ||
              /^\[(?:Private|Deleted) video\]$/i.test(e.title) ||
              [
                'private',
                'premium_only',
                'subscriber_only',
                'needs_auth',
              ].includes(e.availability)
            )
              return []
            try {
              // An entry can itself carry a list or set parameter. Never
              // recursively expand it while downloading a single song.
              const entry = entryLink(e, source)
              if (!entry) return []
              const meta = extractInfo(e)
              return [
                {
                  ...meta,
                  title:
                    meta.title ||
                    (entry.id
                      ? 'SoundCloud · ' + entry.id
                      : source === 'SoundCloud'
                        ? entry.url.split('/').pop().replaceAll('-', ' ')
                        : entry.url.split('v=').pop()),
                  missingTitle: source === 'SoundCloud' && !meta.title,
                  url: entry.url,
                },
              ]
            } catch {
              return []
            }
          })
    return tracks.length
      ? [
          {
            ...link,
            image: artworkUrl(info),
            title: clean(info.title) || link.title || tracks[0].title,
            tracks,
            skipped: Math.max(0, (info.entries?.length || 0) - tracks.length),
            truncated:
              Number(info.playlist_count) > PLAYLIST_LIMIT &&
              info.entries?.length === PLAYLIST_LIMIT,
          },
        ]
      : []
  }
  async function inspect(links, signal) {
    items.clear()
    reviews.clear()
    manualFiles.clear()
    const seen = new Map(),
      choices = [],
      errors = []
    if (!Array.isArray(links) || !links.length || links.length > 50)
      fail('link')
    for (const raw of links) {
      signal.throwIfAborted()
      try {
        const link = parseLink(raw)
        let resolved
        try {
          resolved = await resolve(link, signal)
          if (!resolved.length) fail('empty')
        } catch (e) {
          // Shared links can point at a private set or a personal mix.
          // Still offer the public track, explicitly labelled as a single.
          if (!link.trackUrl || signal.aborted) throw e
          resolved = await resolve(
            { ...link, kind: 'track', url: link.trackUrl, trackUrl: undefined },
            signal,
          )
          errors.push({ title: link.url, reason: 'singleOnly' })
        }
        if (!resolved.length) fail('empty')
        for (const item of resolved) {
          if (seen.has(item.url)) {
            const prior = seen.get(item.url)
            if (item.tracks) {
              Object.assign(items.get(prior.key), item, { title: prior.title })
              prior.count = item.tracks.length
              prior.skipped = item.skipped
              prior.truncated = item.truncated
            }
            continue
          }
          const key = ++seq
          items.set(key, item)
          const { title, kind, source, tracks } = item
          const choice = {
            key,
            title,
            kind,
            source,
            count: tracks?.length,
            skipped: item.skipped,
            mixLimit: item.mixLimit,
            truncated: item.truncated,
            artist: kind === 'track' ? tracks[0].artist : '',
          }
          seen.set(item.url, choice)
          choices.push(choice)
        }
      } catch (e) {
        errors.push({ title: clean(raw).split('?')[0], reason: e.message })
      }
    }
    signal.throwIfAborted()
    return { choices, errors }
  }
  async function loadList(item, signal) {
    if (!item) fail('empty')
    if (!item.tracks) {
      const [list] = await resolve(item, signal)
      if (!list?.tracks?.length || list.url !== item.url) fail('empty')
      // Keep the playlist name shown in the profile selector.
      Object.assign(item, list, { title: item.title || list.title })
    }
    return item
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
    const local = localMatches(song, batch.index)
    if (local.length === 1 && (await isLocal?.(local[0].id))) {
      return {
        id: local[0].id,
        title: song.title,
        existing: true,
        extra: {},
        local: true,
      }
    }
    const tried = new Set()
    let problem
    const query = mainArtist(song.artist) + ' ' + song.title
    const queries = new Set([
      'https://music.youtube.com/search?q=' +
        encodeURIComponent(query) +
        '#songs',
      'ytsearch12:' + song.artist + ' ' + song.title + ' audio',
      ...queryVariants(song).map((q) => 'ytsearch12:' + q),
    ])
    const choices = []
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
        if (e.message === 'tools' && !batch.providers.length) throw e
        problem ??= e.message
        continue
      }
      const entries = results.entries || [results]
      const matches = rankedMatches(song, entries)
      mergeCandidates(choices, reviewCandidates(song, entries, false))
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
    const candidates = choices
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
    const alternateQuery = song.reviewKey
      ? baseTitle(song.title) + ' ' + mainArtist(song.artist)
      : query
    for (const provider of batch.providers) {
      stage('search')
      try {
        const hits = await providerMatches(
          provider,
          song,
          alternateQuery,
          signal,
        )
        candidates.push(...hits)
        searched = true
      } catch (e) {
        signal.throwIfAborted()
      }
    }
    if (searched || batch.providers.length || batch.index || problem) {
      candidates.sort(
        (a, b) =>
          Number(b.recommended) - Number(a.recommended) || b.score - a.score,
      )
      const unique = []
      mergeCandidates(unique, candidates)
      candidates.splice(0, candidates.length, ...unique)
      throw Object.assign(new Error('review'), {
        review: {
          title: song.title,
          artist: song.artist,
          duration: song.duration,
          candidate: candidates[0],
          bandcampBrowser:
            batch.providers.includes('Bandcamp') && Date.now() < bandcampPause,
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
  let bandcampPause = 0
  async function providerMatches(provider, song, keywords, signal) {
    if (provider === 'Bandcamp' && Date.now() < bandcampPause) return []
    try {
      const found = await searchExtra(provider, keywords, signal)
      const hits = reviewCandidates(song, found, false, provider)
      if (provider === 'Bandcamp') {
        // Search cards omit duration. Inspect just the strongest plausible
        // match, without downloading the audio or using a preview stream.
        const hit = hits.find((v) => v.reason === 'timing')
        if (hit) {
          try {
            const info = await yt(hit.url, signal)
            const details = reviewCandidates(
              song,
              [
                {
                  ...info,
                  title: info.track || hit.title,
                  channel: info.artist || hit.channel,
                  url: hit.url,
                },
              ],
              false,
              provider,
            )
            mergeCandidates(hits, details)
          } catch {
            signal.throwIfAborted()
          }
        }
      }
      return hits
    } catch (e) {
      if (e.message === 'browser') bandcampPause = Date.now() + 300000
      throw e
    }
  }
  async function manualSource(args, signal) {
    const entry = reviews.get(args.key)
    if (!entry) fail('link')
    let url, source, meta
    if (args.file === true) {
      const file = await chooseAudio?.()
      if (!file) return { canceled: true }
      const ext = path.extname(file).slice(1).toLowerCase()
      if (
        !/^(mp3|flac|aac|wav|m4a|ogg|opus|weba)$/.test(ext) ||
        (await fs.stat(file)).size > 500 * 1024 * 1024
      )
        fail('format')
      const { common, format } = await require('music-metadata').parseFile(
        file,
        { skipCovers: true },
      )
      if (!format.duration) fail('format')
      meta = {
        title: common.title || path.basename(file),
        artist: common.artist,
        duration: format.duration,
        ext,
      }
      source = 'File'
      url = 'local:' + hash(file)
      manualFiles.set(url, { file, meta })
    } else {
      let link = parseLink(args.url, false)
      if (
        link.kind === 'short' &&
        ['on.soundcloud.com', 'soundcloud.app.goo.gl'].includes(link.source)
      ) {
        link = (await page(link, signal)).link
        if (link?.trackUrl) link = parseLink(link.trackUrl, false)
      }
      if (
        link?.kind !== 'track' ||
        ![
          'YouTube',
          'YouTube Music',
          'SoundCloud',
          'Bandcamp',
          'Audius',
        ].includes(link.source)
      )
        fail('link')
      url = link.url
      source = link.source
      meta = await yt(url, signal)
      if (
        !meta?.title ||
        meta.entries ||
        meta.is_live ||
        meta.live_status === 'is_upcoming'
      )
        fail('source')
    }
    signal.throwIfAborted()
    const choices = entry.row.candidates
    const candidate = {
      source,
      url,
      title: clean(meta.title),
      channel: clean(meta.artist || meta.uploader || meta.channel),
      duration: Number(meta.duration) || 0,
      manual: true,
      recommended: false,
      score: 0,
      versionMismatch:
        differentVersion(entry.song, meta) ||
        !durationOK(entry.song, meta.duration),
    }
    let index = choices.findIndex((c) => c.url === url)
    if (index === -1) {
      index = choices.length
      choices.push(candidate)
    } else choices[index] = candidate
    return { candidates: choices, index }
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
        if (!raw) fail('source')
        if (!/^[a-z0-9]{2,6}$/.test(raw.ext)) fail('format')
        if (!song.url && raw.duration && !durationOK(song, raw.duration))
          fail('match')
        stage('tags')
        if (song.url) {
          meta = {
            ...extractInfo(raw),
            isrc: isrc(raw.isrc),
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
              ...(isrc(meta.isrc)
                ? ['-metadata', 'TSRC=' + isrc(meta.isrc)]
                : []),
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
      if (cover) {
        const image = require('./discord.cjs').publicImage(
          cover === album ? meta.albumImage : meta.image,
        )
        if (image) extra.publicCover = image
      }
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
        file,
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
      providers: ['Bandcamp', 'Audius'].filter((s) => options[s.toLowerCase()]),
      index: options.local && library ? libraryIndex(library()) : null,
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
          : await loadList(item, signal)
        if (!list?.tracks?.length) fail('empty')
        const indices = !approved && options.selections?.[key]
        const tracks = indices
          ? indices.map((i) => list.tracks[i])
          : list.tracks
        const art =
          !approved && item.kind !== 'track' && cacheCover
            ? fetchImage(list.image, signal)
                .then((image) => image && cacheCover(image))
                .catch(() => undefined)
            : undefined
        const jobs = new Map()
        for (const [index, song] of tracks.entries()) {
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
              ? tracks.reduce((total, s) => total + s.positions.length, 0)
              : tracks.length,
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
                if (withLyrics && !row.local)
                  result[
                    row.lyric === 'none' || row.lyric === 'error'
                      ? 'missing'
                      : row.lyric === 'existing'
                        ? 'existingLyrics'
                        : row.lyric
                  ]++
                if (!song.url && !row.local)
                  job.source = {
                    title: row.title,
                    url: row.url?.startsWith('local:') ? 'File' : row.url,
                  }
              }
              for (const i of positions) ids[i] = done.get(identity)
              if (song.reviewKey) reviews.delete(song.reviewKey)
            } catch (e) {
              if (signal.aborted) break
              if (e.review) job.review = e.review
              else {
                job.error = { title: song.title, reason: e.message }
                if (song.approved) {
                  const failed = reviews
                    .get(song.reviewKey)
                    ?.row.candidates.find((c) => c.url === song.approved)
                  if (failed) {
                    failed.recommended = false
                    failed.reason = 'failed'
                    failed.score = -100
                  }
                }
                if (!song.reviewKey)
                  job.review = {
                    title: song.title,
                    artist: song.artist,
                    duration: song.duration,
                    candidates: [],
                    search:
                      'https://www.youtube.com/results?search_query=' +
                      encodeURIComponent(song.artist + ' ' + song.title),
                  }
              }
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
            const held = reviews.get(job.song.reviewKey)
            if (held) {
              mergeCandidates(held.row.candidates, job.review.candidates)
              continue
            }
            const row = { ...job.review, key: ++seq }
            reviews.set(row.key, {
              key,
              row,
              group,
              match: batch.match,
              soundcloud: batch.soundcloud,
              providers: batch.providers,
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
    cancel: () => {
      preview?.abort()
      active?.abort()
    },
    async perform(action, args) {
      if (active) return { error: 'busy' }
      preview?.abort()
      if (action === 'previewTitles') {
        const item = items.get(args.key)
        if (
          item?.source !== 'SoundCloud' ||
          !item.tracks ||
          !Number.isInteger(args.start) ||
          args.start < 0
        )
          return { error: 'link' }
        preview = new AbortController()
        const { signal } = preview
        const songs = item.tracks.slice(args.start, args.start + 12)
        const pending = songs.filter((s) => s.missingTitle).values()
        async function worker() {
          for (const song of pending) {
            if (signal.aborted) break
            await soundcloudTitle(song, signal)
          }
        }
        await Promise.all([worker(), worker(), worker()])
        return { tracks: songs.map(({ title, artist }) => ({ title, artist })) }
      }
      active = new AbortController()
      try {
        const signal = active.signal
        // Refind runs in a separate downloader so a playlist waiting for
        // review keeps its candidates, selections and local file handles.
        if (action === 'refind') {
          reviews.clear()
          manualFiles.clear()
          let song = track(args.title, args.artist, args.duration)
          let link = args.url ? parseLink(args.url, false) : null
          if (link?.kind === 'short') {
            link = (await page(link, signal)).link
            if (!link) fail('link')
            if (link.trackUrl) link = parseLink(link.trackUrl, false)
            args = { ...args, url: link.url }
          }
          const catalogue =
            link && ['Spotify', 'Apple Music'].includes(link.source)
          if (catalogue) {
            if (link.kind !== 'track') fail('link')
            const [item] = await resolve(link, signal)
            if (item?.tracks?.length !== 1) fail('link')
            song = item.tracks[0]
          }
          if (!song.title) fail('empty')
          const key = ++seq
          const row = { key, candidates: [] }
          reviews.set(key, {
            row,
            song,
            originalId: args.id,
            match: true,
            soundcloud: true,
            providers: ['Bandcamp', 'Audius'],
          })
          if ((link && !catalogue) || args.file) {
            const result = await manualSource({ ...args, key }, signal)
            return { ...result, key }
          }
          args = { key }
          action = 'moreReview'
        }
        if (action === 'refindSave') {
          const entry = reviews.get(args.key)
          const choice = entry?.row.candidates[args.index]
          if (
            !choice?.url ||
            !Number.isInteger(args.index) ||
            entry.originalId !== args.id
          )
            fail('link')
          const folder = args.folder
          const slug = hash(choice.url).slice(0, 12)
          if (
            choice.url === 'local:' + args.id ||
            args.originalName?.toLowerCase().endsWith(' [' + slug + '].mp3')
          )
            fail('same')
          await fs.mkdir(folder, { recursive: true })
          const files = new Map()
          for (const name of await fs.readdir(folder))
            if (name.endsWith(' [' + slug + '].mp3')) files.set(slug, name)
          const song = {
            ...entry.song,
            approved: choice.url,
            duration: choice.duration || 0,
            url: '',
          }
          return await saveOne(
            song,
            {
              folder,
              signal,
              files,
              writing: new Map(),
              lookup: true,
              withLyrics: true,
            },
            () => {},
          )
        }
        if (action === 'inspect') return await inspect(args.links, signal)
        if (action === 'manualSource') return await manualSource(args, signal)
        if (action === 'tracks') {
          const item = await loadList(items.get(args.key), signal)
          return {
            tracks: item.tracks.map(
              ({ title, artist, duration, url, missingTitle }) => ({
                title,
                artist,
                duration,
                missingTitle,
                linked: !!url && url === item.trackUrl,
              }),
            ),
            skipped: item.skipped,
            truncated: item.truncated,
          }
        }
        if (action === 'moreReview') {
          const entry = reviews.get(args.key)
          if (!entry) fail('link')
          const { row, song } = entry
          const keywords =
            clean(args.query) || [song.title, mainArtist(song.artist)].join(' ')
          const sources = []
          if (entry.match)
            sources.push(['ytsearch20:' + keywords + ' official audio', false])
          if (entry.soundcloud) sources.push(['scsearch16:' + keywords, true])
          const found = await Promise.allSettled([
            ...entry.providers.map((provider) =>
              providerMatches(provider, song, keywords, signal),
            ),
            ...sources.map(async ([query, sc]) => {
              const result = await yt(query, signal)
              return reviewCandidates(song, result.entries || [], sc)
            }),
          ])
          signal.throwIfAborted()
          if (!found.some((v) => v.status === 'fulfilled')) fail('network')
          const matches = found
            .flatMap((v) => v.value || [])
            .sort((a, b) => b.score - a.score)
          // Keep indexes stable while the user is comparing existing selections.
          mergeCandidates(row.candidates, matches)
          return {
            candidates: row.candidates,
            key: row.key,
            title: song.title,
            artist: song.artist,
          }
        }
        if (action === 'openReview') {
          const row = reviews.get(args.key)?.row
          const url =
            args.index === -2 && row
              ? bandcampSearch(row.artist + ' ' + row.title)
              : args.index === -1
                ? row?.search
                : row?.candidates[args.index]?.url
          if (!url || !url.startsWith('https://')) fail('link')
          await openExternal(url)
          return { opened: true }
        }
        if (action === 'approve' || action === 'retry') {
          const retry = action === 'retry'
          const picks = retry
            ? [...reviews.keys()]
                .filter((key) => !args.picks?.some((p) => p.key === key))
                .map((key) => ({ key }))
            : args.picks
          if (!Array.isArray(picks) || !picks.length) fail('empty')
          const approved = new Map(),
            seen = new Set()

          for (const { key, index } of picks) {
            const entry = reviews.get(key)
            const choice = entry?.row.candidates[index]
            if (!entry || (!retry && !choice?.url) || seen.has(key))
              fail('link')
            seen.add(key)
            if (!approved.has(entry.key))
              approved.set(entry.key, { group: entry.group, songs: [] })
            approved.get(entry.key).songs.push({
              ...entry.song,
              positions: entry.positions,
              reviewKey: key,
              approved: choice?.url,
              duration: choice?.duration || entry.song.duration,
              ...(choice
                ? { url: '', isrc: choice.manual ? '' : entry.song.isrc }
                : {}),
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
          // Only accept positions in the exact catalogue snapshot previewed
          // by the user. Source URLs never come from the renderer.
          for (const key of args.keys) {
            const indices = args.selections?.[key]
            if (indices === undefined) continue
            const tracks = items.get(key).tracks
            if (
              !tracks ||
              !Array.isArray(indices) ||
              !indices.length ||
              indices.length > tracks.length ||
              indices.some(
                (idx, i) =>
                  !Number.isInteger(idx) ||
                  idx < 0 ||
                  idx >= tracks.length ||
                  (i > 0 && idx <= indices[i - 1]),
              )
            )
              fail('link')
          }
          if (
            !args.match &&
            !args.soundcloud &&
            !args.bandcamp &&
            !args.audius &&
            !(args.local && library) &&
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
  localMatches,
  libraryIndex,
  queryVariants,
  lyrics,
}
