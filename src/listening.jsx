import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import './listening.css'

// Weight the middle of the cover and group similar hues. A bright border
// should not drown out a smaller, more colorful illustration.
export function coverTone(pixels, side) {
  const bins = Array.from({ length: 24 }, () => [0, 0, 0, 0])
  let neutral = 0,
    weight = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2]
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      range = max - min
    const x = (((i / 4) % side) + 0.5) / side - 0.5,
      y = (Math.floor(i / 4 / side) + 0.5) / side - 0.5
    const w = (pixels[i + 3] / 255) * (1 + 4 * Math.exp(-12 * (x * x + y * y)))
    neutral += (w * (r + g + b)) / 3
    weight += w
    if (range < 18 || max < 32 || min > 222) continue
    const hue =
      max === r
        ? (g - b) / range
        : max === g
          ? 2 + (b - r) / range
          : 4 + (r - g) / range
    const bin = bins[(Math.round(hue * 4) + 24) % 24]
    const score = w * Math.sqrt(range / 255) * Math.min(1, max / 100)
    bin[0] += score
    bin[1] += score * r
    bin[2] += score * g
    bin[3] += score * b
  }
  const [count, ...rgb] = bins.reduce((best, v) => (v[0] > best[0] ? v : best))
  if (!weight || count < weight * 0.002)
    return neutral / weight > 160 ? '#76695e' : '#394963'
  const peak = Math.max(...rgb)
  const floor = Math.min(...rgb)
  const tone = rgb.map((v) =>
    Math.round(26 + (106 * (v - floor)) / (peak - floor) + (18 * v) / peak),
  )
  return 'rgb(' + tone.join(',') + ')'
}

const tones = new Map()
export function useCoverTone(src) {
  const [tone, setTone] = useState('#234c7c')
  useEffect(() => {
    if (!src) {
      setTone('#234c7c')
      return
    }
    if (tones.has(src)) {
      setTone(tones.get(src))
      return
    }
    const img = new Image()
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = c.height = 56
        const ctx = c.getContext('2d')
        ctx.drawImage(img, 0, 0, 56, 56)
        const color = coverTone(ctx.getImageData(0, 0, 56, 56).data, 56)
        if (tones.size >= 100) tones.delete(tones.keys().next().value)
        tones.set(src, color)
        setTone(color)
      } catch {
        setTone('#234c7c')
      }
    }
    img.onerror = () => setTone('#234c7c')
    img.src = src
    return () => {
      img.onload = img.onerror = null
    }
  }, [src])
  return tone
}

export const Lines = React.memo(function Lines({
  parsed,
  active,
  plain,
  seek,
  reduced,
}) {
  const viewport = useRef()
  const first = useRef(true)
  useLayoutEffect(() => {
    const box = viewport.current
    if (!parsed.length) return
    const line = box.children[Math.max(0, active)]
    if (!line) return
    const center = (animate = false) =>
      box.scrollTo({
        top: line.offsetTop + (line.offsetHeight - box.clientHeight) / 2,
        behavior: animate && !reduced ? 'smooth' : 'instant',
      })
    center(!first.current)
    first.current = false
    const size = box.clientHeight,
      width = box.clientWidth,
      height = line.offsetHeight
    const observer = new ResizeObserver(() => {
      if (
        size !== box.clientHeight ||
        width !== box.clientWidth ||
        height !== line.offsetHeight
      )
        center()
    })
    observer.observe(box)
    observer.observe(line)
    return () => observer.disconnect()
  }, [active, parsed, reduced])
  return (
    <div
      ref={viewport}
      className={'verseWindow' + (parsed.length ? ' synced' : ' plain')}
    >
      {parsed.length
        ? parsed.map(({ at, text }, i) => (
            <button
              key={i}
              className="verseLine"
              aria-current={i === active ? 'true' : undefined}
              onClick={() => seek(at)}
            >
              {text || '♪'}
            </button>
          ))
        : plain}
    </div>
  )
})

export function Listening({
  id,
  parsed,
  active,
  plain,
  seek,
  reduced,
  children,
}) {
  const words =
    parsed.some((l) => l.text.trim()) || (!parsed.length && plain.trim())
  return (
    <div className={'listeningLayout' + (words ? ' withWords' : ' coverOnly')}>
      <div className="albumSleeve" key={id}>
        {children}
      </div>
      {words && (
        <Lines
          key={'lines-' + id}
          {...{ parsed, active, plain, seek, reduced }}
        />
      )}
    </div>
  )
}
