const net = require('node:net')
const { randomUUID } = require('node:crypto')
const { enrich } = require('./recording.cjs')

const appId = '1584383854301683744'
function label(value) {
  if (
    typeof value !== 'string' ||
    /(?:[A-Z]:[\\/]|\\\\|file:|voyager:|\/media\/|\/cover\/)/i.test(value)
  )
    return ''
  return value
    .replace(/[\x00-\x1f]/g, ' ')
    .trim()
    .slice(0, 128)
    .replace(/[\ud800-\udbff]$/, '')
}

// Only share public CDN images. Never upload cover bytes or expose local URLs.
function publicImage(url) {
  if (typeof url !== 'string' || url.length > 256) return
  try {
    const u = new URL(url)
    if (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      /(^|\.)(scdn\.co|spotifycdn\.com|mzstatic\.com|ytimg\.com|sndcdn\.com)$/.test(
        u.hostname,
      )
    )
      return u.origin + u.pathname
  } catch {}
}
function activity(song, now = Date.now()) {
  if (song?.type !== 'song' || !label(song.title)) return null
  const details = label(song.title),
    state = label(song.artist)
  const item = { type: 2, details }
  if (state) item.state = state
  const { position, duration, speed } = song
  if (
    Number.isFinite(position) &&
    position >= 0 &&
    Number.isFinite(duration) &&
    duration > position &&
    duration < 86400 &&
    speed >= 0.25 &&
    speed <= 3
  ) {
    const start = Math.floor((now - (position * 1000) / speed) / 1000)
    item.timestamps = {
      start,
      end: start + Math.max(1, Math.round(duration / speed)),
    }
  }
  const art = publicImage(song.image)
  if (art)
    item.assets = { large_image: art, large_text: label(song.album) || details }
  return item
}

function packet(op, obj) {
  const body = Buffer.from(JSON.stringify(obj))
  const header = Buffer.alloc(8)
  header.writeUInt32LE(op)
  header.writeUInt32LE(body.length, 4)
  return Buffer.concat([header, body])
}
// Discord RPC frames may arrive split across reads, or several at once.
function decoder(receive) {
  let buf = Buffer.alloc(0)
  return (bytes) => {
    buf = Buffer.concat([buf, bytes])
    while (buf.length >= 8) {
      const size = buf.readUInt32LE(4)
      if (size > 1024 * 1024) throw Error('Invalid Discord frame')
      if (buf.length < 8 + size) return
      const op = buf.readUInt32LE(0)
      const payload = JSON.parse(buf.toString('utf8', 8, 8 + size))
      buf = buf.subarray(8 + size)
      receive(op, payload)
    }
  }
}

function discordPresence(
  notify,
  { connect = net.createConnection, lookup = enrich } = {},
) {
  let socket,
    ready = false,
    desired,
    retry,
    sendTimer,
    refreshTimer,
    deadline,
    pending,
    transitionTimer,
    request,
    previous,
    status
  let nextSend = 0,
    failures = 0
  const cache = new Map()
  function report(next) {
    if (status !== next) notify(next)
    status = next
  }
  function close() {
    clearTimeout(transitionTimer)
    clearTimeout(refreshTimer)
    clearTimeout(deadline)
    clearTimeout(sendTimer)
    clearTimeout(retry)
    retry = null
    request?.abort()
    request = null
    const old = socket
    socket = null
    if (old && !old.destroyed) {
      if (ready)
        old.end(
          packet(1, {
            cmd: 'SET_ACTIVITY',
            args: { pid: process.pid, activity: null },
            nonce: randomUUID(),
          }),
        )
      else old.destroy()
      old.unref()
      setTimeout(() => old.destroy(), 1000).unref()
    }
    previous = desired = pending = null
    nextSend = failures = 0
    ready = false
    report('idle')
  }
  // Keep the last activity visible through ended/emptied/waiting. Cancel
  // work for the departing song, including any throttled cover update.
  function transition() {
    if (!desired) return
    desired = null
    clearTimeout(refreshTimer)
    clearTimeout(sendTimer)
    request?.abort()
    request = null
    transitionTimer = setTimeout(close, 1500)
  }
  function publish() {
    if (!ready || !desired || pending) return
    clearTimeout(sendTimer)
    const item = desired.item
    const json = JSON.stringify(item)
    if (json === previous) return
    const delay = nextSend - Date.now()
    if (delay > 0) {
      sendTimer = setTimeout(publish, delay)
      return
    }
    const nonce = randomUUID()
    clearTimeout(refreshTimer)
    pending = { nonce, json, id: desired.id, image: item.assets?.large_image }
    nextSend = Date.now() + 4100
    socket.write(
      packet(1, {
        cmd: 'SET_ACTIVITY',
        args: { pid: process.pid, activity: item },
        nonce,
      }),
    )
    clearTimeout(deadline)
    deadline = setTimeout(() => socket?.destroy(), 12000)
  }
  function artwork() {
    if (!ready || !desired?.key || desired.item.assets || request) return
    const { key, song } = desired
    function apply(url) {
      if (!url || desired?.key !== key) return
      desired.item.assets = {
        large_image: url,
        large_text: song.album || song.title,
      }
      publish()
    }
    if (cache.has(key)) return apply(cache.get(key))
    const current = (request = new AbortController())
    lookup(song, current.signal)
      .then((result) => {
        if (current.signal.aborted) return
        const image = publicImage(result?.albumImage)
        if (cache.size >= 100) cache.delete(cache.keys().next().value)
        cache.set(key, image)
        apply(image)
      })
      .catch(() => {})
      .finally(() => {
        if (current === request) request = null
      })
  }
  function open(n = 0) {
    if (!desired) return
    report('connecting')
    const client = (socket = connect('\\\\?\\pipe\\discord-ipc-' + n))
    let rejected = false
    deadline = setTimeout(() => client.destroy(), 5000)
    client.once('connect', () =>
      client.write(packet(0, { v: 1, client_id: appId })),
    )
    const decode = decoder((op, data) => {
      if (client !== socket) return
      if (op === 3) return client.write(packet(4, data))
      if (op === 2) {
        rejected = data?.code === 4000
        return client.destroy()
      }
      if (op !== 1) return
      if (!ready && data.evt === 'READY') {
        clearTimeout(deadline)
        ready = true
        artwork()
        publish()
      } else if (pending && data.nonce === pending.nonce) {
        clearTimeout(deadline)
        const sent = pending
        pending = null
        if (data.evt === 'ERROR') {
          // Never deduplicate a rejected update. An invalid cover should
          // not prevent publishing the song, and late errors from a skip
          // must not remove the next song's artwork.
          previous = null
          if (desired && desired.id === sent.id) {
            if (sent.image && desired.item.assets?.large_image === sent.image) {
              delete desired.item.assets
              desired.rejectedImage = sent.image
            }
            failures++
            nextSend = Math.max(
              nextSend,
              Date.now() + Math.min(60000, 4100 * 2 ** (failures - 1)),
            )
            report('error')
          }
        } else {
          previous = sent.json
          failures = 0
          report('active')
          // A client can lose the visible activity without closing IPC.
          // Refresh the latest activity, retaining its original timestamps.
          refreshTimer = setTimeout(() => {
            if (!desired || !ready || pending) return
            previous = null
            publish()
          }, 45000)
        }
        publish()
      }
    })
    client.on('data', (chunk) => {
      try {
        decode(chunk)
      } catch {
        client.destroy()
      }
    })
    client.on('error', () => client.destroy())
    client.once('close', () => {
      if (client !== socket) return
      const connected = ready
      socket = null
      ready = false
      clearTimeout(refreshTimer)
      clearTimeout(deadline)
      clearTimeout(sendTimer)
      previous = pending = null
      if (!desired) return
      if (rejected) return report('invalid')
      if (!connected && n < 9) return open(n + 1)
      report('offline')
      retry = setTimeout(
        () => {
          retry = null
          open()
        },
        connected ? 1500 : 15000,
      )
    })
  }
  function update(input) {
    const item = activity(input)
    if (!item) return close()
    clearTimeout(transitionTimer)
    const id = input.id || item.details
    const rejectedImage = desired?.id === id ? desired.rejectedImage : undefined
    if (id !== desired?.id) {
      failures = 0
      nextSend = Math.min(nextSend, Date.now() + 4100)
    }
    if (rejectedImage && item.assets?.large_image === rejectedImage)
      delete item.assets
    const song = {
      title: item.details,
      artist: item.state,
      album: label(input.album),
      duration: input.duration,
    }
    const key =
      input.lookup && !item.assets && !rejectedImage && item.state
        ? JSON.stringify(song)
        : null
    if (key !== desired?.key) {
      request?.abort()
      request = null
    } else if (key && desired?.item.assets) item.assets = desired.item.assets
    desired = { id, item, song, key, rejectedImage }
    if (!socket && !retry) open()
    else if (ready) {
      artwork()
      publish()
    }
  }
  return { update, transition, close }
}

module.exports = { discordPresence, activity, packet, decoder, publicImage }
