const test = require('node:test')
const assert = require('node:assert/strict')
const { setPlayback, engine } = require('../src/audio.js')
const { frameQueue, readAhead } = require('../src/slow-frames.js')
const { flowSize } = require('../src/optical-flow.js')

test('flow analysis stays bounded for 4K, portrait and narrow video', () => {
  for (const [w, h] of [
    [3840, 2160],
    [2160, 3840],
    [1280, 80],
    [15, 12],
  ]) {
    for (const economy of [true, false]) {
      const [x, y] = flowSize(w, h, economy)
      assert(Math.max(x, y) <= (economy ? 384 : 640))
      assert(Math.min(x, y) >= 16)
      assert.equal((x % 16) + (y % 16), 0)
      if (w >= 16) assert.equal(x > y, w > h)
    }
  }
})

test('slow playback resamples by default and extra tracks follow both speed and pitch', () => {
  const primary = {},
    extra = { duration: 20, pause() {} }
  engine.ctx = {}
  engine.nodes = [{ media: primary }, { media: extra }]
  primary.paused = true
  try {
    for (const [rate, keep, preserve] of [
      [0.25, undefined, false],
      [0.5, false, false],
      [0.75, true, true],
      [0.75, false, false],
      [1, false, true],
      [2, false, true],
    ]) {
      setPlayback(primary, rate, keep)
      engine.sync()
      for (const media of [primary, extra]) {
        assert.equal(media.preservesPitch, preserve)
        assert.equal(media.playbackRate, rate)
        assert.equal(media.defaultPlaybackRate, rate)
      }
    }
  } finally {
    delete engine.ctx
    delete engine.nodes
  }
})

test('quarter-speed frames move forward through the full 167ms interval, even with jitter', () => {
  const q = frameQueue(8)
  const a = { close() {} },
    b = { close() {} }
  q.push(0, a)
  q.push(1 / 24, b)
  assert.deepEqual(q.sample(0), [a, b, 0])
  const sample = q.sample(0.025)
  assert.equal(sample[0], a)
  assert(Math.abs(sample[2] - 0.6) < 0.00001)
  assert.deepEqual(q.sample(0.022), sample)
  assert(q.sample(0.039)[2] > 0.93)
  assert.deepEqual(q.sample(1 / 24), [b, b, 0])
  q.clear()
  assert.equal(q.sample(0), null)
})
test('video buffer releases displaced, duplicate, late and discontinuous frames', () => {
  const q = frameQueue(2)
  let closed = []
  const frame = (n) => ({
    close() {
      closed.push(n)
    },
  })
  q.push(1, frame(1))
  q.push(1, frame(2))
  q.push(0.5, frame(3))
  const current = frame(4)
  q.push(1.04, current)
  q.push(2, frame(5))
  assert.deepEqual(closed, [2, 3, 1])
  assert.equal(q.sample(0.75), null)
  assert.deepEqual(q.sample(1.06), [current, current, 0])
  assert.equal(q.sample(1.5), null)
  q.clear()
  assert.deepEqual(closed, [2, 3, 1, 4, 5])
})
test('the muted reader releases its frames on seek and pause without moving the audio clock', () => {
  const video = Object.assign(new EventTarget(), {
    currentTime: 1,
    currentSrc: 'app://app/media/123',
    paused: false,
    playbackRate: 0.25,
    readyState: 4,
  })
  let cb,
    freed = 0
  const aux = Object.assign(new EventTarget(), {
    readyState: 4,
    requestVideoFrameCallback(fn) {
      cb = fn
      return 5
    },
    cancelVideoFrameCallback() {
      cb = null
    },
    play() {
      return Promise.resolve()
    },
    pause() {},
    removeAttribute() {},
    load() {},
  })
  global.document = Object.assign(new EventTarget(), {
    createElement: () => aux,
  })
  global.VideoFrame = class {
    close() {
      freed++
    }
  }
  try {
    const render = readAhead(video)
    assert.equal(render.sample(), null)
    assert.equal(aux.muted, true)
    cb(100, { mediaTime: 1 })
    cb(200, { mediaTime: 1.05 })
    video.currentTime = 1.025
    assert(Math.abs(render.sample()[2] - 0.5) < 1e-5)
    video.seeking = true
    video.dispatchEvent(new Event('seeking'))
    assert.equal(cb, null)
    assert.equal(freed, 2)
    assert.equal(render.sample(), null)
    video.currentTime = 0.3
    video.seeking = false
    assert.equal(render.sample(), null)
    assert.equal(aux.currentTime, 0.3)
    cb(300, { mediaTime: 0.3 })
    video.paused = true
    video.dispatchEvent(new Event('pause'))
    assert.equal(freed, 3)
    assert.equal(render.sample(), null)
    assert.equal(video.currentTime, 0.3)
    assert.equal(video.playbackRate, 0.25)
    render.close()
    assert.equal(cb, null)
  } finally {
    delete global.document
    delete global.VideoFrame
  }
})
