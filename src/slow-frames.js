// Interpolate on the player's clock, not on the (often uneven) arrival
// of video frame callbacks. A seek or loop explicitly starts a new timeline.
export function frameQueue(capacity) {
  const frames = []
  let cursor = -Infinity
  function clear() {
    while (frames.length) frames.shift().image.close()
    cursor = -Infinity
  }
  function push(time, image) {
    if (
      !Number.isFinite(time) ||
      (frames.length && time <= frames.at(-1).time) ||
      time < cursor - 0.2
    ) {
      image.close()
      return
    }
    frames.push({ time, image })
    while (frames.length > capacity) frames.shift().image.close()
  }
  function sample(time) {
    cursor = Math.max(cursor, time)
    while (frames.length > 1 && frames[1].time <= cursor)
      frames.shift().image.close()
    const [a, b] = frames
    if (!a || cursor < a.time || cursor - a.time > 0.2) return null
    // Hold the latest frame on starvation. Never fade over a discontinuity.
    if (!b || b.time - a.time > 0.2) return [a.image, a.image, 0]
    return [a.image, b.image, (cursor - a.time) / (b.time - a.time)]
  }
  return { clear, push, sample }
}

// Only the muted reader runs ahead. It never controls transport, sound,
// subtitles, A-B loops or history, and never writes anything to disk.
export function readAhead(video) {
  const reader = document.createElement('video')
  reader.muted = true
  reader.playsInline = true
  reader.preservesPitch = false
  reader.disablePictureInPicture = true
  const queue = frameQueue(8)
  let handle,
    lastTime,
    active = false,
    failed = false
  function reset() {
    active = false
    if (handle != null) reader.cancelVideoFrameCallback(handle)
    handle = null
    reader.pause()
    lastTime = undefined
    queue.clear()
  }
  function fail() {
    failed = true
    reset()
  }
  function capture(_, frame) {
    if (!active) return
    if (!reader.seeking && reader.readyState >= 2) {
      try {
        const image = new VideoFrame(reader)
        queue.push(frame.mediaTime, image)
      } catch {
        fail()
        return
      }
      // Aim for about three frames in front, with a bounded number of
      // decoder surfaces even at high source frame rates.
      const gap = frame.mediaTime - lastTime
      lastTime = frame.mediaTime
      if (gap > 0 && gap < 0.2) {
        const lead = Math.min(0.14, Math.max(0.035, 3 * gap))
        const error = lead - (frame.mediaTime - video.currentTime)
        const speed = Math.max(
          0.125,
          Math.min(1.5, video.playbackRate + error * 4),
        )
        if (Math.abs(reader.playbackRate - speed) > 0.055)
          reader.playbackRate = speed
      }
    }
    handle = reader.requestVideoFrameCallback(capture)
  }
  function start() {
    if (
      failed ||
      active ||
      video.paused ||
      video.seeking ||
      document.hidden ||
      video.readyState < 3 ||
      !video.currentSrc ||
      video.playbackRate >= 1
    )
      return
    active = true
    if (reader.src !== video.currentSrc) reader.src = video.currentSrc
    reader.currentTime = video.currentTime
    reader.playbackRate = 1
    handle = reader.requestVideoFrameCallback(capture)
    reader.play().catch((e) => {
      if (e.name !== 'AbortError') fail()
    })
  }
  function sample() {
    if (!active) start()
    if (!active) return null
    if (lastTime != null && video.currentTime - lastTime > 0.3) {
      // Don't repeatedly seek or fight the main decoder on a slow device.
      fail()
      return null
    }
    return queue.sample(video.currentTime)
  }
  const events = ['seeking', 'pause', 'waiting', 'emptied', 'ended']
  const restart = () => {
    failed = false
    reset()
  }
  video.addEventListener('loadedmetadata', restart)
  for (const event of events) video.addEventListener(event, reset)
  document.addEventListener('visibilitychange', reset)
  reader.addEventListener('error', fail)
  return {
    sample,
    close() {
      reset()
      video.removeEventListener('loadedmetadata', restart)
      for (const event of events) video.removeEventListener(event, reset)
      document.removeEventListener('visibilitychange', reset)
      reader.removeEventListener('error', fail)
      reader.removeAttribute('src')
      reader.load()
    },
  }
}
