import React, { useEffect, useState, useRef } from 'react'
import { Headphones, Power, Plus, AudioLines, Speaker } from 'lucide-react'
import { bands, presets, eq12, spatialPoint, engine } from './audio.js'
import './studio.css'

export function Equalizer({ t, s, update, saved, store, Slider }) {
  const eq = eq12(s.eq)
  const profiles = {
    ...presets,
    ...Object.fromEntries(Object.entries(saved).map(([k, v]) => [k, eq12(v)])),
  }
  const selected =
    Object.keys(profiles).find((k) =>
      profiles[k].every((n, i) => n === eq[i]),
    ) || ''
  const setBand = (i, v) =>
    update({ eq: eq.map((g, j) => (i === j ? v : g)), bypass: false })
  const points = eq.map((gain, i) => [50 + i * 100, 120 - gain * 10])
  const curve =
    points.reduce(
      (path, [x, y], i) =>
        i
          ? path +
            ' C' +
            (x - 50) +
            ' ' +
            points[i - 1][1] +
            ' ' +
            (x - 50) +
            ' ' +
            y +
            ' ' +
            x +
            ' ' +
            y
          : 'M0 ' + y + ' L50 ' + y,
      '',
    ) +
    ' L1200 ' +
    points[11][1]
  return (
    <div className="equalizer">
      <div className="studioLine">
        <button
          className="eqPower"
          aria-pressed={!s.bypass}
          aria-label={t('Enable equalizer', 'Aktifkan equalizer')}
          onClick={() => update({ bypass: !s.bypass })}
        >
          <Power size={17} />
        </button>
        <div className="eqTitle">
          <b>{t('Graphic equalizer', 'Equalizer grafis')}</b>
          <small>
            {s.bypass ? t('Bypassed', 'Nonaktif') : t('12 bands', '12 pita')} ·
            ±12 dB
          </small>
        </div>
        <select
          aria-label="Preset"
          value={selected}
          onChange={(e) =>
            update({ eq: profiles[e.target.value], bypass: false })
          }
        >
          <option value="" disabled>
            {t('Custom', 'Kustom')}
          </option>
          {Object.keys(profiles).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button
          className="pill"
          onClick={() =>
            store({ ...saved, ['Mix ' + (Object.keys(saved).length + 1)]: eq })
          }
        >
          <Plus />
          {t('Save preset', 'Simpan preset')}
        </button>
      </div>
      <div className={'eqDesk' + (s.bypass ? ' disabled' : '')}>
        <div className="eqScale">
          {[12, 6, 0, -6, -12].map((v) => (
            <span key={v}>{v > 0 ? '+' + v : v}</span>
          ))}
        </div>
        <div className="eqPlot">
          <svg
            preserveAspectRatio="none"
            viewBox="0 0 1200 240"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="bandsFill" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="var(--gold)" stopOpacity=".35" />
                <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path fill="url(#bandsFill)" d={curve + ' V240 H0 Z'} />
            <path
              stroke="var(--gold)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              fill="none"
              d={curve}
            />
          </svg>
          {bands.map((hz, i) => (
            <label key={hz} title={hz + ' Hz · ' + eq[i] + ' dB'}>
              <output>
                {eq[i] > 0 ? '+' : ''}
                {eq[i]}
              </output>
              <input
                aria-label={hz + ' Hz'}
                aria-valuetext={eq[i] + ' dB'}
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={eq[i]}
                onDoubleClick={() => setBand(i, 0)}
                onChange={(e) => setBand(i, +e.target.value)}
              />
              <span>{hz >= 1000 ? hz / 1000 + 'k' : hz}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="studioLine fxLine">
        <AudioLines size={19} />
        <span>{t('Effect', 'Efek')}</span>
        <select
          aria-label={t('Effect', 'Efek')}
          value={s.effect}
          onChange={(e) => update({ effect: e.target.value })}
        >
          <option value="dry">{t('None', 'Tanpa efek')}</option>
          <option value="small">{t('Room', 'Ruangan')}</option>
          <option value="hall">{t('Hall', 'Aula')}</option>
          <option value="water">{t('Underwater', 'Bawah air')}</option>
        </select>
        <span>{t('Intensity', 'Intensitas')}</span>
        <Slider
          label={t('Intensity', 'Intensitas')}
          value={s.mix}
          disabled={s.effect === 'dry'}
          onChange={(mix) => update({ mix })}
        />
        <output>{Math.round(s.mix * 100)}%</output>
      </div>
    </div>
  )
}
export function OrbitRoom({ p, main, drag, t }) {
  const dot = useRef()
  const pulse = useRef()
  const r = Math.min(2, Math.max(0.7, Math.hypot(p.x, p.z))) * 21
  useEffect(() => {
    let frame
    const since = performance.now()
    let pausedAt = main.current.currentTime
    let last = since
    const draw = (now) => {
      const media = main.current
      const time = media.paused
        ? pausedAt + (now - last) / 1000
        : media.currentTime
      if (!media.paused) {
        pausedAt = time
        last = now
      }
      const [x, y, z] = spatialPoint(p, time)
      dot.current.style.left = 50 + x * 21 + '%'
      dot.current.style.top = 50 + z * 21 + '%'
      pulse.current.setAttribute('x2', 50 + x * 21)
      pulse.current.setAttribute('y2', 50 + z * 21)
      if (p.motion !== 'still') frame = requestAnimationFrame(draw)
    }
    draw(since)
    return () => cancelAnimationFrame(frame)
  }, [p, main])
  return (
    <div
      className="room"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        drag(e)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e)
      }}
    >
      <small>{t('Front', 'Depan')}</small>
      <svg className="roomMap" viewBox="0 0 100 100" aria-hidden="true">
        <path
          d="M50 7V93 M7 50H93"
          stroke="var(--field-line)"
          strokeWidth=".3"
        />
        {[12, 23, 34, 44].map((n) => (
          <circle
            key={n}
            cx="50"
            cy="50"
            r={n}
            fill="none"
            stroke="var(--field-line)"
            strokeWidth=".35"
          />
        ))}
        <g
          fill="none"
          stroke="var(--gold)"
          strokeWidth=".55"
          strokeDasharray="1.5 2"
        >
          {p.motion === 'orbit' && <circle cx="50" cy="50" r={r} />}
          {p.motion === 'swing' && (
            <line
              x1={50 - r}
              x2={50 + r}
              y1={50 + p.z * 21}
              y2={50 + p.z * 21}
            />
          )}
        </g>
        <line
          ref={pulse}
          x1="50"
          y1="50"
          strokeWidth=".7"
          stroke="var(--gold)"
        />
      </svg>
      <Headphones />
      <i ref={dot} />
      <small>{t('Back', 'Belakang')}</small>
    </div>
  )
}

export function useOutput(cfg, pref, main, sound, comp, toast, t, opened) {
  const [devices, setDevices] = useState([])
  const output = cfg.output || ''
  useEffect(() => {
    if (!opened && !output) return
    let stopped = false
    const load = async () => {
      const list = await navigator.mediaDevices
        .enumerateDevices()
        .catch(() => [])
      if (stopped) return
      const outputs = list.filter(
        (d) =>
          d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default',
      )
      setDevices(outputs)
      if (output && !outputs.some((d) => d.deviceId === output)) {
        pref({ output: '' })
        toast(
          t(
            'Output disconnected. Using system default.',
            'Output terputus. Menggunakan perangkat bawaan.',
          ),
        )
      }
    }
    load()
    navigator.mediaDevices.addEventListener('devicechange', load)
    return () => {
      stopped = true
      navigator.mediaDevices.removeEventListener('devicechange', load)
    }
  }, [output, opened])
  useEffect(() => {
    if (!output && !engine.ctx) return
    let canceled = false
    if (!engine.ctx) {
      engine.init(main.current)
      engine.update(sound, cfg.volume, comp)
    }
    if (engine.ctx.sinkId !== output)
      engine.ctx.setSinkId(output).catch(() => {
        if (canceled) return
        if (output) pref({ output: '' })
        toast(
          t('Could not switch audio output', 'Gagal mengganti output audio'),
        )
      })
    return () => {
      canceled = true
    }
  }, [output])
  return (
    <div className="row outputRow">
      <Speaker size={18} />
      <span>{t('Audio output', 'Output audio')}</span>
      <select
        aria-label={t('Audio output', 'Output audio')}
        value={output}
        onChange={(e) => pref({ output: e.target.value })}
      >
        <option value="">{t('System default', 'Bawaan sistem')}</option>
        {devices.map((d, i) => (
          <option key={d.deviceId} value={d.deviceId}>
            {d.label || t('Output ', 'Keluaran ') + (i + 1)}
          </option>
        ))}
      </select>
    </div>
  )
}
