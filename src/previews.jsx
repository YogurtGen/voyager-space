import { useState, useEffect, useRef } from 'react'

const unavailable =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><rect width="600" height="400" fill="#102442"/><path d="M280 170L330 200L280 230Z" fill="#acd5ff"/></svg>',
  )
async function poster(item, signal) {
  const video = document.createElement('video')
  video.muted = true
  video.preload = 'metadata'
  try {
    const frame = await new Promise((resolve) => {
      const stop = () => done(false)
      function done(ok) {
        clearTimeout(timer)
        signal.removeEventListener('abort', stop)
        resolve(ok)
      }
      const timer = setTimeout(() => done(video.readyState >= 2), 2400)
      signal.addEventListener('abort', stop, { once: true })
      video.onerror = stop
      video.onloadedmetadata = () => {
        video.currentTime = Math.min(
          2,
          Number.isFinite(video.duration) ? video.duration * 0.12 : 1,
        )
      }
      video.onseeked = () => done(true)
      video.src = item.src
    })
    if (!frame || !video.videoWidth || signal.aborted) return
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(video.videoWidth, 640)
    canvas.height = Math.min(
      1080,
      (canvas.width * video.videoHeight) / video.videoWidth,
    )
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.84),
    )
    if (!blob || signal.aborted) return
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  } finally {
    video.onerror = video.onloadedmetadata = video.onseeked = null
    video.removeAttribute('src')
    video.load()
  }
}

// Keep only compressed previews. Release decoders whenever a view goes away.
const recent = new Map(),
  queue = []
let active = 0,
  bytes = 0
async function photo(item, signal, width) {
  const response = await fetch(item.cover || item.src, { signal })
  if (!response.ok) throw Error('preview')
  const blob = await response.blob()
  signal.throwIfAborted()
  const bitmap = await createImageBitmap(blob, {
    resizeWidth: width,
    resizeQuality: 'medium',
  })
  try {
    signal.throwIfAborted()
    const scale = Math.min(1, (width * 1.5) / bitmap.height)
    const canvas = new OffscreenCanvas(
      Math.max(1, bitmap.width * scale),
      Math.max(1, bitmap.height * scale),
    )
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const small = await canvas.convertToBlob({
      type: 'image/webp',
      quality: 0.83,
    })
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result)
      reader.readAsDataURL(small)
    })
  } finally {
    bitmap.close()
  }
}
async function pump() {
  while (active < 2 && queue.length) {
    const { item, width, key, signal, resolve } = queue.shift()
    if (signal.aborted) {
      resolve(null)
      continue
    }
    active++
    try {
      let src = recent.get(key)
      if (!src) {
        src =
          item.type === 'video' && !item.cover
            ? await poster(item, signal)
            : await photo(item, signal, width)
        if (src && !signal.aborted && !recent.has(key)) {
          bytes += src.length
          recent.set(key, src)
          while (recent.size > 120 || bytes > 20 * 1024 * 1024) {
            const oldest = recent.keys().next().value
            bytes -= recent.get(oldest).length
            recent.delete(oldest)
          }
        }
      }
      resolve(signal.aborted ? null : src || unavailable)
    } catch {
      resolve(signal.aborted ? null : unavailable)
    } finally {
      active--
    }
  }
}
export function preview(item, signal, width = 400) {
  if (item.type === 'video' && !item.cover) width = 640
  const key = [item.cover || item.src, item.mtime, width].join('|')
  if (recent.has(key)) return Promise.resolve(recent.get(key))
  return new Promise((resolve) => {
    queue.push({ key, item, signal, width, resolve })
    pump()
  })
}
export function Preview({ item, width = 400 }) {
  const anchor = useRef()
  const [src, set] = useState('')
  useEffect(() => {
    const task = new AbortController()
    set('')
    let timer
    function start() {
      timer = setTimeout(
        () =>
          preview(item, task.signal, width).then((url) => {
            if (url && !task.signal.aborted) set(url)
          }),
        45,
      )
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        start()
      },
      { rootMargin: '60px 0px' },
    )
    observer.observe(anchor.current.parentElement)
    return () => {
      observer.disconnect()
      clearTimeout(timer)
      task.abort()
    }
  }, [item.src, item.mtime, item.cover, width])
  return (
    <>
      <span hidden ref={anchor} />
      {src && (
        <img
          className={
            /\.(png|webp)$/i.test(item.name)
              ? 'localPreview alphaPreview'
              : 'localPreview'
          }
          src={src}
          alt=""
          decoding="async"
          draggable={false}
        />
      )}
    </>
  )
}
