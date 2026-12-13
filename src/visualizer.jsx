import { useEffect, useRef } from 'react'
import { engine } from './audio.js'
import { Rhythm } from './rhythm.js'

const tau = Math.PI * 2
const rand = Math.random
export function Visual({ kind, reduced, playing, disc }) {
  const ref = useRef(null)
  const live = useRef(playing)
  live.current = playing
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext('2d')
    const sky = kind === 'stars'
    const cover = disc.current
    const rhythm = new Rhythm()
    const levels = new Float32Array(96)
    let bins, hz, steps
    function prepare(analyser) {
      bins = new Float32Array(analyser.frequencyBinCount)
      hz = analyser.context.sampleRate / analyser.fftSize
      // Low frequencies get more room. Use bands, so no peaks fall through the gaps.
      steps = Array.from({ length: levels.length + 1 }, (_, i) =>
        Math.min(
          bins.length - 1,
          Math.max(
            1,
            Math.round((35 + 15000 * (i / levels.length) ** 2.5) / hz),
          ),
        ),
      )
    }
    const dust = Array.from({ length: sky ? 680 : 210 }, () => [
      rand() - 0.5,
      rand() - 0.5,
      rand(),
      rand() * tau,
    ])
    const particles = Array.from({ length: 340 }, () => [
      rand() * tau,
      1.42 + rand() ** 1.25 * 1.24,
      rand(),
      rand() - 0.5,
    ])
    let frame,
      w,
      h,
      r,
      rim,
      halo,
      clock = 0,
      last = 0
    function resize() {
      const scale = Math.min(1.75, devicePixelRatio)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      ctx.setTransform(scale, 0, 0, scale, (w * scale) / 2, (h * scale) / 2)
      r = Math.min(w * 0.15, h * 0.235)
      canvas.parentElement.style.setProperty('--disc-size', r * 2 + 'px')
      // Keep the bright rim attached to the cover, including at peak scale.
      // The outer radius stays below 48% of the canvas height.
      rim = ctx.createRadialGradient(0, 0, r, 0, 0, r * 1.45)
      rim.addColorStop(0, '#ebf5ff98')
      rim.addColorStop(0.22, '#eaf7ff72')
      rim.addColorStop(0.55, '#dbedff2c')
      rim.addColorStop(1, '#c2dfff00')
      halo = ctx.createRadialGradient(0, 0, r, 0, 0, r * 1.73)
      halo.addColorStop(0, '#f1f7ff8f')
      halo.addColorStop(0.12, '#eef6ff84')
      halo.addColorStop(0.32, '#e6f1ff5c')
      halo.addColorStop(0.56, '#dcebff2d')
      halo.addColorStop(0.82, '#c8e1ff09')
      halo.addColorStop(1, '#c2dfff00')
      if (reduced) draw(0)
    }
    function point(x, y, size, alpha, glint = false) {
      ctx.globalAlpha = alpha
      ctx.fillRect(x - size / 2, y - size / 2, size, size)
      if (glint) {
        ctx.globalAlpha = alpha * 0.47
        ctx.fillRect(x - size * 2.5, y - 0.45, size * 5, 0.9)
        ctx.fillRect(x - 0.45, y - size * 2.5, 0.9, size * 5)
      }
    }
    function draw(now) {
      if (!reduced) frame = requestAnimationFrame(draw)
      if (!r) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const analyser = engine.analyser
      const active = Boolean(!reduced && live.current && analyser)
      if (active) {
        if (!bins || bins.length !== analyser.frequencyBinCount)
          prepare(analyser)
        analyser.getFloatFrequencyData(bins)
      }
      rhythm.update(bins, hz || 1, dt, active)
      const { energy, pulse, speed, angle } = rhythm
      const scale = 1 + 0.145 * pulse + 0.023 * energy
      const spread = 1 + 0.084 * pulse + 0.024 * energy
      cover.style.scale = scale.toFixed(4)
      clock += dt * (active ? 1 + energy * 0.45 : 0.24)
      ctx.clearRect(-w / 2, -h / 2, w, h)
      // A narrow light tracks volume. Only attacks light the wide halo.
      if (energy > 0.001 || pulse > 0.001) {
        ctx.save()
        ctx.scale(scale, scale)
        ctx.fillStyle = rim
        ctx.globalAlpha = 0.31 * (1 - Math.exp(-4 * energy))
        ctx.fillRect(-r * 1.45, -r * 1.45, r * 2.9, r * 2.9)
        if (pulse > 0.001) {
          ctx.fillStyle = halo
          ctx.globalAlpha = 0.58 * Math.min(1, 1.18 * pulse)
          ctx.fillRect(-r * 1.8, -r * 1.8, r * 3.6, r * 3.6)
        }
        ctx.restore()
      }
      ctx.fillStyle = '#fff'
      for (const [x, y, z, phase] of dust) {
        const twinkle = 0.72 + 0.26 * Math.sin(phase + clock * (0.35 + z))
        const py =
          y * h * (1 + pulse * 0.014) + 7 * Math.cos(phase + clock * 0.14)
        const fade = Math.min(1, (h / 2 - Math.abs(py) - 7) / (h * 0.09))
        if (fade <= 0) continue
        point(
          x * w * (1 + pulse * 0.014) + 12 * Math.sin(phase + clock * 0.15),
          py,
          0.7 + z ** 5 * (1.7 + pulse * 0.95),
          twinkle * (0.28 + 0.72 * z) * fade,
          z > 0.977,
        )
      }
      if (sky) {
        ctx.save()
        ctx.rotate(-0.26)
        // Clear the far side over the sleeve, then paint the near side across it.
        const tilt = 0.322
        const orbitRadius = r * spread
        const trail = 0.011 + Math.min(0.062, speed * 0.014)
        for (const front of [false, true]) {
          if (front) {
            ctx.globalCompositeOperation = 'destination-out'
            ctx.globalAlpha = 1
            ctx.fillStyle = '#000'
            ctx.beginPath()
            ctx.arc(0, 0, r * scale, 0, tau)
            ctx.fill()
            ctx.globalCompositeOperation = 'source-over'
          }
          const start = front ? 0 : Math.PI
          for (const [orbit, weight, opacity] of [
            [1.53, 1, 0.42],
            [1.86, 14, 0.065],
            [1.86, 5, 0.1],
            [1.86, 1.6, 0.77],
            [1.96, 0.85, 0.44],
            [2.42, 1, 0.4],
          ]) {
            ctx.beginPath()
            ctx.ellipse(
              0,
              0,
              orbit * orbitRadius,
              orbit * orbitRadius * tilt,
              0,
              start,
              start + Math.PI,
            )
            ctx.strokeStyle = '#e3f3ff'
            ctx.globalAlpha = opacity * (front ? 1 : 0.66) * (1 + pulse * 0.28)
            ctx.lineWidth = weight
            ctx.stroke()
          }
          for (const [phase, dist, z, offset] of particles) {
            const a = phase + angle / dist ** 1.5
            if (Math.sin(a) >= 0 !== front) continue
            const radius = orbitRadius * dist
            const x = radius * Math.cos(a),
              y = radius * (tilt * Math.sin(a) + offset * 0.06)
            ctx.fillStyle = z > 0.94 ? '#ffe6b7' : z > 0.68 ? '#b8ddff' : '#fff'
            if (z > 0.94) {
              ctx.strokeStyle = ctx.fillStyle
              ctx.lineWidth = 1.3
              for (let j = 0; j < 5; j++) {
                ctx.globalAlpha = (0.38 - j * 0.072) * Math.min(1, speed)
                ctx.beginPath()
                ctx.ellipse(
                  0,
                  radius * offset * 0.06,
                  radius,
                  radius * tilt,
                  0,
                  a - trail * (j + 1),
                  a - trail * j,
                )
                ctx.stroke()
              }
            }
            point(
              x,
              y,
              0.65 + z * z * (1.9 + pulse * 1.1) + energy * 0.65,
              0.32 + 0.68 * z,
              z > 0.968,
            )
          }
        }
        ctx.restore()
      } else {
        ctx.lineCap = 'round'
        const ring = r * (1.15 + 0.18 * pulse + 0.03 * energy)
        ctx.lineWidth = Math.max(1.5, r * 0.017)
        for (let j = 0; j < 96; j++) {
          let db = -90
          if (active) {
            for (
              let k = steps[j];
              k < Math.max(steps[j] + 1, steps[j + 1]);
              k++
            )
              db = Math.max(db, bins[k])
          }
          const target = Math.min(1, Math.max(0, (db + 81) / 65))
          levels[j] +=
            (target - levels[j]) *
            -Math.expm1(-dt * (target > levels[j] ? 55 : 10))
          const peak = levels[j]
          const base =
            0.06 +
            0.033 * Math.cos(j * 0.29 + clock) +
            0.022 * Math.sin(j * 0.72 - clock)
          const tip = ring + r * (base + 0.53 * peak ** 1.45 + 0.045 * pulse)
          for (const side of [-1, 1]) {
            const a = ((j + 0.5) * tau) / 192,
              x = Math.sin(a) * side,
              y = Math.cos(a)
            ctx.globalAlpha = 0.73 + 0.26 * peak
            ctx.strokeStyle = j % 3 === 0 ? '#bbe1ff' : '#fff'
            ctx.beginPath()
            ctx.moveTo(x * ring, y * ring)
            ctx.lineTo(x * tip, y * tip)
            ctx.stroke()
            point(x * (tip + 6), y * (tip + 6), 1.4, 0.42 + peak * 0.54)
          }
        }
      }
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    if (!reduced) frame = requestAnimationFrame(draw)
    return () => {
      cover.style.removeProperty('scale')
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [kind, reduced, disc])
  return (
    <canvas
      ref={ref}
      className="spectrum"
      style={{ pointerEvents: 'none', zIndex: kind === 'stars' ? 1 : 0 }}
      aria-hidden="true"
    />
  )
}
