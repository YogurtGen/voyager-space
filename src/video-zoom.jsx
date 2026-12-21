import { useLayoutEffect, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { initialZoom, zoomAt, imageBounds } from './video-zoom.js'

const center = { x: 0, y: 0 }
export function VideoZoom({ source, panorama, trackId, t }) {
  const [percent, setPercent] = useState(100)
  const adjust = useRef()
  useLayoutEffect(() => {
    const video = source.current,
      stage = video.closest('.movie')
    let view = initialZoom,
      moved = false
    const points = new Map()
    const bounds = () =>
      panorama
        ? { x: 1, y: 1 }
        : imageBounds(
            stage.clientWidth,
            stage.clientHeight,
            video.videoWidth,
            video.videoHeight,
          )
    function update(scale, point = center, movement) {
      view = zoomAt(view, scale, point, bounds(), movement)
      stage.classList.toggle('zoomed', view.scale > 1)
      stage.dataset.zoom = String(view.scale)
      stage.style.setProperty(
        '--view-transform',
        `translate(${view.x * 100}%,${view.y * 100}%) scale(${view.scale})`,
      )
      setPercent(Math.round(view.scale * 100))
    }
    adjust.current = (factor) => update(factor ? view.scale * factor : 1)
    function local(p) {
      const rect = stage.getBoundingClientRect()
      return {
        x: (p.x - rect.left) / rect.width - 0.5,
        y: (p.y - rect.top) / rect.height - 0.5,
      }
    }
    function wheel(e) {
      // Windows precision touchpads expose pinch as a non-passive Ctrl+wheel.
      if (!e.ctrlKey || e.target.closest('.rateMenu,.boxShade')) return
      e.preventDefault()
      const dy =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? stage.clientHeight : 1)
      const amount = Math.min(
        0.55,
        Math.min(12, Math.abs(dy)) * 0.007 + Math.abs(dy) * 0.0013,
      )
      update(view.scale * Math.exp(-Math.sign(dy) * amount), local(e))
    }
    function down(e) {
      if (e.button !== 0 || !e.target.closest('.videoViewport,.pano')) return
      if (!points.size) moved = false
      if (e.pointerType === 'mouse' && (panorama || view.scale === 1)) return
      if (panorama !== 'box') e.target.setPointerCapture(e.pointerId)
      points.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (points.size > 1) moved = true
    }
    function move(e) {
      const from = points.get(e.pointerId)
      if (!from) return
      const to = { x: e.clientX, y: e.clientY }
      if (points.size === 2) {
        const other = Array.from(points.values()).find((p) => p !== from)
        const distance = (p) =>
          Math.max(1, Math.hypot(p.x - other.x, p.y - other.y))
        const middle = (p) =>
          local({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 })
        const a = middle(from),
          b = middle(to)
        update((view.scale * distance(to)) / distance(from), a, {
          x: b.x - a.x,
          y: b.y - a.y,
        })
        e.stopPropagation()
      } else if (!panorama && view.scale > 1) {
        if (!moved && Math.hypot(to.x - from.x, to.y - from.y) < 3) return
        moved = true
        update(view.scale, center, {
          x: (to.x - from.x) / stage.clientWidth,
          y: (to.y - from.y) / stage.clientHeight,
        })
      }
      points.set(e.pointerId, to)
    }
    function up(e) {
      points.delete(e.pointerId)
    }
    function cancelTap(e) {
      if (moved && e.target.matches('video,.pano')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    function resize() {
      if (view.scale > 1) update(view.scale)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(stage)
    video.addEventListener('resize', resize)
    stage.addEventListener('wheel', wheel, { passive: false })
    const events = {
      pointerdown: down,
      pointermove: move,
      pointerup: up,
      pointercancel: up,
      lostpointercapture: up,
      click: cancelTap,
      dblclick: cancelTap,
    }
    for (const [type, handler] of Object.entries(events))
      stage.addEventListener(type, handler, true)
    setPercent(100)
    return () => {
      observer.disconnect()
      video.removeEventListener('resize', resize)
      stage.removeEventListener('wheel', wheel)
      for (const [type, handler] of Object.entries(events))
        stage.removeEventListener(type, handler, true)
      stage.classList.remove('zoomed')
      delete stage.dataset.zoom
      stage.style.removeProperty('--view-transform')
    }
  }, [source, panorama, trackId])
  return (
    <div
      className="videoZoom"
      title={t(
        'Ctrl + scroll or pinch to zoom',
        'Ctrl + gulir atau cubit untuk zoom',
      )}
    >
      <button
        aria-label={t('Zoom out', 'Perkecil')}
        disabled={percent === 100}
        onClick={() => adjust.current(0.8)}
      >
        <Minus size={15} />
      </button>
      <button
        title={t('Reset zoom', 'Atur ulang zoom')}
        onClick={() => adjust.current(0)}
      >
        {percent}%
      </button>
      <button
        aria-label={t('Zoom in', 'Perbesar')}
        disabled={percent === 800}
        onClick={() => adjust.current(1.25)}
      >
        <Plus size={15} />
      </button>
    </div>
  )
}
