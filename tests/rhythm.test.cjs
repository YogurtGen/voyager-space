const test = require('node:test')
const assert = require('node:assert/strict')
const { Rhythm } = require('../src/rhythm.js')

function sequence(bpm, fps = 60, sampleRate = 48000) {
  const r = new Rhythm()
  const bins = new Float32Array(sampleRate > 64000 ? 2048 : 1024).fill(
    -Infinity,
  )
  const hz = sampleRate / (2 * bins.length)
  const low = Math.round(60 / hz)
  bins[Math.round(500 / hz)] = -34
  let peak = 0,
    start
  for (let i = 0; i < fps * 10; i++) {
    const seconds = i / fps
    bins[low] = bpm ? -19 - (seconds % (60 / bpm)) * 240 : -Infinity
    r.update(bins, hz, 1 / fps, true)
    if (i === fps * 5 - 1) start = r.angle
    if (i >= fps * 5) peak = Math.max(peak, r.pulse)
  }
  return { speed: (r.angle - start) / 5, peak, r }
}
test('Orbit accelerates with repeated attacks, then coasts to a stop on pause', () => {
  const calm = sequence(0),
    slow = sequence(60),
    fast = sequence(150)
  assert(calm.peak < 0.01 && fast.peak > 0.7)
  assert(slow.speed > calm.speed && fast.speed > slow.speed * 1.5)
  const { r } = fast
  const before = r.angle
  for (let i = 0; i < 90; i++) r.update(null, 1, 1 / 60, false)
  assert(r.angle > before && r.speed < 0.001 && r.pulse < 0.001)
})
test('Rhythm responds consistently across common sample rates and display speeds', () => {
  const expected = sequence(120)
  for (const [fps, rate] of [
    [30, 44100],
    [60, 96000],
    [144, 48000],
  ]) {
    const result = sequence(120, fps, rate)
    assert(Math.abs(result.speed / expected.speed - 1) < 0.18)
    assert(result.peak > 0.65 && result.peak <= 1)
  }
})
test('Sustained bass settles after its initial pulse', () => {
  const r = new Rhythm()
  const bins = new Float32Array(1024).fill(-Infinity)
  bins[3] = -18
  for (let i = 0; i < 4; i++) r.update(bins, 48000 / 2048, 1 / 60, true)
  assert(r.pulse > 0.75)
  for (let i = 0; i < 120; i++) r.update(bins, 48000 / 2048, 1 / 60, true)
  assert(r.pulse < 0.01 && r.energy > 0.3)
})
