import { engine, setPlayback } from './audio.js'

// A face points towards the listener. The source sits opposite its normal.
// CSS has +Y down; Web Audio has +Y up and looks down -Z.
export const faces = [
  ['Front', 'Depan', 0, 0, [0, 0, -1]],
  ['Right', 'Kanan', 90, 0, [1, 0, 0]],
  ['Back', 'Belakang', 180, 0, [0, 0, 1]],
  ['Left', 'Kiri', -90, 0, [-1, 0, 0]],
  ['Top', 'Atas', 0, 90, [0, 1, 0]],
  ['Bottom', 'Bawah', 0, -90, [0, -1, 0]],
]
export function relativePosition([x, y, z], yaw, pitch) {
  const depth = z * Math.cos(yaw) - x * Math.sin(yaw)
  return [
    x * Math.cos(yaw) + z * Math.sin(yaw),
    y * Math.cos(pitch) + depth * Math.sin(pitch),
    depth * Math.cos(pitch) - y * Math.sin(pitch),
  ]
}
// CSS hit testing can target the world itself when a face is behind its
// original plane. Intersect the pointer ray with the six wall normals.
export function faceAt(x, y, yaw, pitch) {
  let max = -Infinity,
    index = 0
  faces.forEach((face, i) => {
    const [a, b, c] = relativePosition(face[4], yaw, pitch)
    const dot = x * a + y * b - c
    if (dot > max) {
      max = dot
      index = i
    }
  })
  return index
}

// Route only the six room sources through HRTF. The studio EQ, effects,
// selected output and master level stay downstream of the room.
export function createRoom(main) {
  engine.init(main)
  const { ctx, input } = engine
  const tracks = new Map()
  let yaw = 0,
    pitch = 0
  function position() {
    for (const [index, { pan, gain, muted }] of tracks) {
      const [x, y, z] = relativePosition(faces[index][4], yaw, pitch)
      const level = muted ? 0 : (0.7 - 0.3 * z) / Math.sqrt(tracks.size)
      for (const [param, value] of [
        [pan.positionX, x],
        [pan.positionY, y],
        [pan.positionZ, z],
        [gain.gain, level],
      ])
        param.setTargetAtTime(value, ctx.currentTime, 0.02)
    }
  }
  function sync(force, preserve = main.preservesPitch, only) {
    for (const [index, { media }] of tracks) {
      if (index === 0 || (only && only !== media)) continue
      setPlayback(media, main.playbackRate, preserve)
      if (force && media.duration && Number.isFinite(media.duration)) {
        const at = main.currentTime % media.duration
        if (Math.abs(media.currentTime - at) > 0.12) media.currentTime = at
      }
      if (main.paused || main.seeking || main.readyState < 3) media.pause()
      else if (media.paused) media.play().catch(() => {})
    }
  }
  function remove(index) {
    const track = tracks.get(index)
    if (!track) return
    const { media, node, pan, gain, ready } = track
    node.disconnect(pan)
    pan.disconnect()
    gain.disconnect()
    tracks.delete(index)
    if (!index) node.connect(engine.nodes[0].gain)
    else {
      media.removeEventListener('loadedmetadata', ready)
      media.pause()
      media.removeAttribute('src')
      media.load()
    }
    position()
  }
  function add(index, media) {
    const node = index
      ? ctx.createMediaElementSource(media)
      : engine.nodes[0].node
    const pan = ctx.createPanner(),
      gain = ctx.createGain()
    pan.panningModel = 'HRTF'
    pan.rolloffFactor = 0
    gain.gain.value = 0
    if (!index) node.disconnect(engine.nodes[0].gain)
    node.connect(pan).connect(gain).connect(input)
    const ready = () => sync(true, main.preservesPitch, media)
    tracks.set(index, { node, pan, gain, media, ready })
    if (index) media.addEventListener('loadedmetadata', ready)
    position()
  }
  add(0, main)
  const events = [
    'playing',
    'pause',
    'waiting',
    'seeked',
    'seeking',
    'ended',
    'ratechange',
  ]
  const follow = (e) => sync(e.type === 'playing' || e.type === 'seeked')
  for (const type of events) main.addEventListener(type, follow)
  return {
    add,
    remove,
    sync,
    look(a, b) {
      yaw = a
      pitch = b
      position()
    },
    mute(i, value) {
      if (tracks.has(i)) tracks.get(i).muted = value
      position()
    },
    close() {
      for (const type of events) main.removeEventListener(type, follow)
      for (const index of tracks.keys()) remove(index)
    },
  }
}
