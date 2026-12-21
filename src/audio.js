const legacy = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
export const bands = [
  25, 45, 80, 140, 250, 450, 800, 1400, 2500, 4500, 8000, 16000,
]
export function eq12(values) {
  if (values?.length === 12) return values
  if (values?.length !== 10) return bands.map(() => 0)
  return bands.map((f) => {
    const i = legacy.findIndex((hz) => hz >= f)
    if (i <= 0) return values[0]
    const fraction =
      Math.log(f / legacy[i - 1]) / Math.log(legacy[i] / legacy[i - 1])
    return (
      Math.round(2 * (values[i - 1] + fraction * (values[i] - values[i - 1]))) /
      2
    )
  })
}
const original = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  ASMR: [-3, -2, -1, 1, 2, 2, 2, 3, 2, 0],
  DJ: [5, 4, 2, 0, -2, -1, 0, 2, 4, 3],
  Vocal: [-3, -2, -2, 0, 2, 4, 3, 2, 0, -2],
  Bass: [6, 5, 3, 2, 0, 0, 0, 0, 0, 0],
}
export const presets = Object.fromEntries(
  Object.entries(original).map(([name, gains]) => [name, eq12(gains)]),
)
export function spatialPoint({ x, y, z, speed, motion }, seconds) {
  const a = (seconds * 2 * Math.PI) / speed
  const r = Math.min(2, Math.max(0.7, Math.hypot(x, z)))
  if (motion === 'orbit') {
    const phase = x || z ? Math.atan2(x, -z) : 0
    return [Math.sin(phase + a) * r, y, -Math.cos(phase + a) * r]
  }
  if (motion === 'swing') return [Math.sin(a) * r, y, z]
  return [x, y, z]
}
export const basePos = {
  x: 0,
  y: 0,
  z: -1,
  motion: 'still',
  speed: 12,
  gain: 1,
}
export const initialSound = {
  eq: presets.Flat,
  mode: 'stereo',
  effect: 'dry',
  mix: 0.38,
  pos: basePos,
}
const ease = (param, val) =>
  param.setTargetAtTime(val, engine.ctx.currentTime, 0.025)

// At low rates use the media decoder's continuous resampling path. Repeating
// short waveform segments for pitch correction can sound choppy at 0.25x.
export function setPlayback(media, rate, keepSlowPitch) {
  const preserve = rate >= 1 || !!keepSlowPitch
  if (media.preservesPitch !== preserve) media.preservesPitch = preserve
  if (media.defaultPlaybackRate !== rate) media.defaultPlaybackRate = rate
  if (media.playbackRate !== rate) media.playbackRate = rate
}
class Engine {
  init(media) {
    if (this.ctx) return
    const ctx = (this.ctx = new AudioContext())
    this.analyser = ctx.createAnalyser()
    this.analyser.fftSize = ctx.sampleRate > 64000 ? 4096 : 2048
    this.analyser.smoothingTimeConstant = 0.12
    this.filters = bands.map((f) => {
      const b = ctx.createBiquadFilter()
      b.type = 'peaking'
      b.frequency.value = Math.min(f, ctx.sampleRate * 0.48)
      b.Q.value = 1.2
      return b
    })
    this.input = this.filters[0]
    this.low = ctx.createBiquadFilter()
    this.low.type = 'lowpass'
    this.low.frequency.value = 22000
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -5
    limit.ratio.value = 14
    this.master = ctx.createGain()
    const output = [...this.filters, this.low]
    output.reduce((a, b) => a.connect(b))
    this.low
      .connect(limit)
      .connect(this.analyser)
      .connect(this.master)
      .connect(ctx.destination)
    this.verb = ctx.createConvolver()
    this.wet = ctx.createGain()
    this.wet.gain.value = 0
    this.low.connect(this.verb).connect(this.wet).connect(limit)
    this.nodes = []
    this.add(media)
    this.interval = setInterval(() => this.tick(), 33)
  }
  add(media) {
    const ctx = this.ctx,
      node = ctx.createMediaElementSource(media),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner(),
      spatial = ctx.createPanner()
    spatial.panningModel = 'HRTF'
    spatial.rolloffFactor = 0.32
    node.connect(gain)
    const entry = {
      media,
      node,
      gain,
      pan,
      spatial,
      pos: { ...basePos },
      mode: null,
    }
    this.nodes.push(entry)
    return entry
  }
  // Mid-band centre extraction. Subtract the exact same signal from the L/R
  // channels before rendering it as a separate source in front of the listener.
  splitCenter(n) {
    const c = this.ctx,
      mid = c.createGain(),
      minus = c.createGain(),
      lo = c.createBiquadFilter(),
      hi = c.createBiquadFilter()
    mid.channelCountMode = 'explicit'
    mid.channelCount = 1
    lo.type = 'highpass'
    lo.frequency.value = 165
    hi.type = 'lowpass'
    hi.frequency.value = 5600
    minus.gain.value = -1
    n.gain.connect(mid).connect(lo).connect(hi)
    n.center = c.createPanner()
    n.center.panningModel = 'HRTF'
    n.center.positionZ.value = -1
    n.focus = c.createGain()
    hi.connect(n.center).connect(n.focus).connect(this.input)
    n.bed = c.createGain()
    n.gain.connect(n.bed)
    hi.connect(minus).connect(n.bed)
    n.bed.connect(this.input)
  }
  clear() {
    this.nodes?.splice(1).forEach((n) => {
      n.media.pause()
      n.media.removeAttribute('src')
      n.media.load()
      n.node.disconnect()
      n.gain.disconnect()
      n.spatial.disconnect()
      n.pan.disconnect()
    })
  }
  sync(force = false) {
    if (!this.ctx) return
    const m = this.nodes[0].media
    for (const { media } of this.nodes.slice(1)) {
      setPlayback(media, m.playbackRate, m.preservesPitch)
      if (force && media.duration)
        media.currentTime = m.currentTime % media.duration
      if (m.paused) media.pause()
      else media.play().catch(() => {})
    }
  }
  point(n) {
    return spatialPoint(n.pos, this.nodes[0].media.currentTime)
  }
  tick() {
    for (const n of this.nodes) {
      const [x, y, z] = this.point(n)
      ease(n.gain.gain, n.pos.gain)
      if (n.mode === 'center') {
        ease(n.center.positionX, x)
        ease(n.center.positionY, y)
        ease(n.center.positionZ, z)
      } else if (n.mode === '3d') {
        ease(n.spatial.positionX, x)
        ease(n.spatial.positionY, y)
        ease(n.spatial.positionZ, z)
      } else if (n.mode === '2d')
        ease(n.pan.pan, Math.max(-1, Math.min(1, x / 2)))
    }
  }
  update(s, volume, others) {
    if (!this.ctx) return
    ease(this.master.gain, volume)
    const eq = eq12(s.eq)
    this.filters.forEach((f, i) => ease(f.gain, s.bypass ? 0 : eq[i]))
    ease(
      this.low.frequency,
      s.effect === 'water' ? 22000 * Math.pow(0.025, s.mix) : 22000,
    )
    if (this.fx !== s.effect && s.effect !== 'dry') {
      const ctx = this.ctx,
        len = ctx.sampleRate * (s.effect === 'hall' ? 3 : 1)
      const ir = ctx.createBuffer(2, len, ctx.sampleRate)
      for (let j = 0; j < 2; j++) {
        const arr = ir.getChannelData(j)
        for (let k = 0; k < len; k++)
          arr[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3)
      }
      this.verb.buffer = ir
    }
    this.fx = s.effect
    ease(this.wet.gain, s.effect === 'dry' ? 0 : s.mix)
    this.nodes.forEach((n, i) => {
      n.pos = (i ? others[i - 1]?.pos : s.pos) || basePos
      const mode = !i && s.center && s.mode === '3d' ? 'center' : s.mode
      if (n.mode !== mode) {
        n.mode = mode
        n.gain.disconnect()
        n.spatial.disconnect()
        n.pan.disconnect()
        n.bed?.disconnect()
        n.focus?.disconnect()
        if (mode === 'center') this.splitCenter(n)
        else if (mode === '3d') n.gain.connect(n.spatial).connect(this.input)
        else if (mode === '2d') n.gain.connect(n.pan).connect(this.input)
        else n.gain.connect(this.input)
      }
      if (mode === 'center') {
        ease(n.focus.gain, s.voice ?? 1)
        ease(n.bed.gain, s.backing ?? 1)
      }
    })
    this.tick()
  }
}
export const engine = new Engine()
