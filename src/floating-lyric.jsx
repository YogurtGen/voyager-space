import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import {
  Monitor,
  Move,
  RefreshCw,
  RotateCcw,
  Captions,
  Check,
  ChevronDown,
  SlidersHorizontal,
} from 'lucide-react'
import { paperWordTimes } from './library.cjs'
import './floating-lyric.css'

const api = window.voyager
const defaults = {
  x: 73,
  y: 48,
  angle: -8,
  tiltX: 5,
  tiltY: -22,
  size: 100,
  style: 'paper',
}
const prismDefaults = {
  x: 50,
  y: 50,
  angle: 0,
  tiltX: 0,
  tiltY: 0,
  size: 100,
  transparency: 18,
  tint: '#aa23ff',
}
const styles = ['paper', 'drift', 'prism', 'glass', 'neon', 'classic']
const driftDefaults = { x: 73, y: 48, angle: 0, tiltX: 0, tiltY: 0, size: 100 }
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const turns = [-9, 5, -4, 10, -6, 3, 8, -5]
const offsets = [3, -5, 3, 6, -4, -1, -5, 3]

// Keep the same words mounted as each phrase grows. Move the group toward
// its anchor while the new word swings up from below.
function Handwriting({ words, count, seed }) {
  const group = useRef(null)
  useLayoutEffect(() => {
    const box = group.current
    const center = () => {
      const shown = Array.from(box.children).slice(0, count)
      if (!shown.length) return
      const left = Math.min(...shown.map((w) => w.offsetLeft))
      const right = Math.max(...shown.map((w) => w.offsetLeft + w.offsetWidth))
      const bottom = Math.max(...shown.map((w) => w.offsetTop + w.offsetHeight))
      box.style.transform =
        'translate(' +
        (box.clientWidth - right - left) / 2 +
        'px,' +
        (box.clientHeight - bottom) / 2 +
        'px)'
    }
    center()
    const observer = new ResizeObserver(center)
    observer.observe(box)
    return () => observer.disconnect()
  }, [count])
  return (
    <div className="driftGroup" ref={group}>
      {words.map((word, i) => {
        const k = (seed + i) % 8
        return (
          <span
            key={i}
            style={{
              '--turn': turns[k] + 'deg',
              '--lift': offsets[k] * 1.6 + '%',
              '--swing': (k % 3 ? 1 : -1) * (44 + k * 4) + 'deg',
              '--side': (k % 2 ? 0.54 : -0.48) + 'em',
              visibility: i < count ? 'visible' : 'hidden',
            }}
          >
            <b
              className={i < count && Number.isFinite(count) ? 'arriving' : ''}
            >
              {word}
            </b>
          </span>
        )
      })}
    </div>
  )
}

// Share the Now Playing line styling, but pass only nearby lines over IPC.
function ClassicLines({ rows, reduced }) {
  const rail = useRef(null)
  const last = useRef()
  const id = rows.find((r) => r.active)?.id
  useLayoutEffect(() => {
    const box = rail.current
    const current = box.querySelector('[aria-current]')
    if (!current) return
    const previous = [...box.children].find(
      (el) => el.dataset.line === last.current,
    )
    const offset = (el) => -(el.offsetTop + el.offsetHeight / 2) + 'px'
    const center = () => {
      box.style.transform = 'translateY(' + offset(current) + ')'
    }
    center()
    const motion =
      previous &&
      previous !== current &&
      !reduced &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      box.animate(
        [
          { transform: 'translateY(' + offset(previous) + ')' },
          { transform: box.style.transform },
        ],
        { duration: 410, easing: 'ease' },
      )
    last.current = id
    const observer = new ResizeObserver(center)
    observer.observe(box)
    observer.observe(current)
    return () => {
      observer.disconnect()
      if (motion) motion.cancel()
    }
  }, [id, reduced])
  return (
    <div className="verseWindow">
      <div className="classicRail" ref={rail}>
        {rows.map((r) => (
          <div
            key={r.id}
            data-line={r.id}
            className="verseLine"
            aria-current={r.active || undefined}
          >
            {r.text || '♪'}
          </div>
        ))}
      </div>
    </div>
  )
}

function nearbyLines(parsed, index, songId) {
  const first = Math.max(0, index - 2)
  return parsed.slice(first, index + 3).map(({ text }, i) => ({
    text,
    id: songId + '-' + (first + i),
    active: first + i === index,
  }))
}

// Animate sample lyrics only in the editor when no timed song is loaded.
function SampleLyrics({ options, t, reduced }) {
  const [step, advance] = useState(0)
  const drift = options.style === 'drift'
  const lines = [
    { text: t('Under the moon', 'Di bawah bulan') },
    { text: t('Follow the stars with me', 'Ikuti bintang bersamaku') },
    { text: t('Into the night', 'Menembus malam') },
    { text: t('Until the morning light', 'Hingga cahaya pagi') },
  ]
  const still =
    reduced || matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (still) return
    const timer = setInterval(() => advance((n) => n + 1), drift ? 420 : 2250)
    return () => clearInterval(timer)
  }, [still, drift])
  const index = drift || still ? 1 : step % lines.length
  const text = lines[index].text
  const length = text.split(' ').length
  return (
    <Words
      frame={{
        options,
        reduced,
        index,
        text,
        key: 'sample-' + index,
        rows: nearbyLines(lines, index, 'sample'),
        count:
          drift && !still
            ? Math.min(length, 1 + (step % (length + 3)))
            : Infinity,
      }}
    />
  )
}

function Words({ frame, scene }) {
  const { options: o, text, key, reduced, count = Infinity } = frame
  const line = useRef(null)
  const words = text.split(/\s+/).filter(Boolean)
  const paper = o.style === 'paper'
  const drift = o.style === 'drift'
  const classic = o.style === 'classic'
  const groupSize = Math.ceil(
    words.length / Math.max(1, Math.ceil(words.length / 7)),
  )
  const start =
    drift && count > 0 && Number.isFinite(count)
      ? Math.floor((count - 1) / groupSize) * groupSize
      : 0
  const prism = o.style === 'prism'
  const current = prism
    ? words[Number.isFinite(count) ? count - 1 : 0] || ''
    : ''
  // Fit transformed text to the visible client area, including portrait windows.
  useLayoutEffect(() => {
    const node = line.current
    const box = node.parentElement
    function fit() {
      node.style.translate = '0px 0px'
      node.style.scale = '1'
      const b = box.getBoundingClientRect()
      const textBox = node.firstElementChild
      const r = textBox.getBoundingClientRect()
      node.style.scale = String(
        Math.min(1, (b.width * 0.95) / r.width, (b.height * 0.94) / r.height),
      )
      const a = textBox.getBoundingClientRect()
      const pad = Math.min(b.width, b.height) * 0.025
      const dx =
        Math.max(0, b.left + pad - a.left) -
        Math.max(0, a.right + pad - b.right)
      const dy =
        Math.max(0, b.top + pad - a.top) -
        Math.max(0, a.bottom + pad - b.bottom)
      node.style.translate = dx + 'px ' + dy + 'px'
      if (prism && current) {
        const f = textBox.getBoundingClientRect()
        if (!f.width || !f.height) return
        const sx = textBox.offsetWidth / f.width
        const sy = textBox.offsetHeight / f.height
        node.style.setProperty(
          '--scene-size',
          b.width * sx + 'px ' + b.height * sy + 'px',
        )
        node.style.setProperty(
          '--scene-offset',
          (b.left - f.left) * sx + 'px ' + (b.top - f.top) * sy + 'px',
        )
      }
    }
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    observer.observe(node)
    fit()
    return () => observer.disconnect()
  }, [o.angle, o.tiltX, o.tiltY, o.size, o.style, o.x, o.y, text, current])
  return (
    <div className={'floatSurface ' + (reduced ? 'quiet' : '')}>
      {prism && (
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          style={{ position: 'absolute' }}
        >
          <defs>
            {/* Stroke the filled silhouette. Variable font paths can overlap
                inside letters like A and R when stroked individually. */}
            <filter id="invert-rim" colorInterpolationFilters="sRGB">
              <feMorphology
                in="SourceAlpha"
                operator="dilate"
                radius="1"
                result="outer"
              />
              <feOffset in="outer" dy="1" result="shifted" />
              <feFlood floodColor="#0b0714" floodOpacity="0.72" />
              <feComposite in2="shifted" operator="in" result="shadow" />
              <feFlood floodColor="white" floodOpacity="0.76" />
              <feComposite in2="outer" operator="in" />
              <feComposite in2="shadow" operator="over" />
              <feComposite in2="SourceAlpha" operator="out" />
            </filter>
          </defs>
        </svg>
      )}
      <div
        className={'floatAnchor ' + o.style + 'Anchor'}
        ref={line}
        style={{
          left: o.x + '%',
          top: o.y + '%',
          '--lyric-size': String(o.size / 100),
          '--prism-fill': prism ? 1 - o.transparency / 100 : undefined,
          '--prism-color': prism ? o.tint : undefined,
          '--prism-rim': prism ? 'url(#invert-rim)' : undefined,
          '--prism-image': prism && scene ? 'url("' + scene + '")' : undefined,
          '--fit': String(
            Math.min(1, Math.sqrt(38 / Math.max(1, text.length))),
          ),
        }}
      >
        <div
          className={'floatText ' + o.style}
          style={{
            transform:
              'perspective(60cqw) rotateZ(' +
              o.angle +
              'deg) rotateX(' +
              o.tiltX +
              'deg) rotateY(' +
              o.tiltY +
              'deg)',
          }}
        >
          <div
            className={'floatLine' + (prism && scene ? ' inverseLive' : '')}
            data-word={prism ? current : undefined}
            key={
              classic
                ? 'classic'
                : prism
                  ? key + ':' + count
                  : drift
                    ? key + ':' + start
                    : key
            }
          >
            {classic ? (
              <ClassicLines
                rows={frame.rows ?? [{ text, id: key, active: true }]}
                reduced={reduced}
              />
            ) : drift ? (
              <Handwriting
                words={words.slice(start, start + groupSize)}
                count={count - start}
                seed={(frame.index ?? 0) + start}
              />
            ) : prism ? (
              current
            ) : paper ? (
              words.map((word, i) => (
                <span
                  key={i}
                  style={{
                    '--turn': turns[i % 8] + 'deg',
                    '--lift': offsets[i % 8] + '%',
                    visibility: i < count ? 'visible' : 'hidden',
                  }}
                >
                  <b className={i < count ? 'on' : ''}>{word}</b>
                </span>
              ))
            ) : (
              text
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
export function LyricOverlay() {
  const [frame, set] = useState(null)
  const [scene, setScene] = useState(null)
  useEffect(() => {
    let generation = 0
    function clearScene() {
      generation++
      setScene(null)
    }
    const off = api.onlyricFrame((next) => {
      if (next?.options.style !== 'prism' || next.options.transparency >= 100)
        clearScene()
      set(next)
    })
    const offScene = api.onlyricScene((url) => {
      if (!url) return clearScene()
      const ticket = ++generation
      const image = new Image()
      image.src = url
      image
        .decode()
        .then(() => {
          if (generation === ticket) setScene(url)
        })
        .catch(() => {
          if (generation === ticket) clearScene()
        })
    })
    api.lyricReady()
    return () => {
      generation++
      offScene()
      off()
    }
  }, [])
  return frame?.text ? <Words frame={frame} scene={scene} /> : null
}

export function FloatingLyric({
  t,
  Modal,
  open,
  close,
  parsed,
  active,
  media,
  syncPosition,
  song,
  playing,
  reduced,
  options,
  setOptions,
  running,
  setRunning,
  toast,
}) {
  const [choices, list] = useState([])
  const [selected, choose] = useState('')
  const [busy, wait] = useState(false)
  const [error, fail] = useState(false)
  const target = choices.find((v) => v.id === selected)
  const cue = song && parsed[active]
  const text = cue?.text || ''
  const songId = song?.id
  const [preview, setPreview] = useState(null)
  const [liveFrame, setLiveFrame] = useState(null)
  const snapshot = open && preview?.target === target ? preview : null
  const { prismLayout, driftLayout, ...regular } = options
  const prism = regular.style === 'prism'
  const drift = regular.style === 'drift'
  const o = drift
    ? { ...driftDefaults, ...driftLayout, style: 'drift' }
    : prism
      ? { ...prismDefaults, ...prismLayout, style: 'prism' }
      : {
          ...(regular.style === 'classic' ? driftDefaults : defaults),
          ...regular,
        }
  const change = (values) =>
    setOptions(
      drift
        ? { ...options, driftLayout: { ...driftLayout, ...values } }
        : prism
          ? { ...options, prismLayout: { ...prismLayout, ...values } }
          : { ...options, ...values },
    )
  const [status, setStatus] = useState('')
  async function refresh() {
    wait(true)
    fail(false)
    try {
      const rows = await api.floatingLyric('windows')
      if (!Array.isArray(rows)) throw Error()
      list(rows)
      choose((old) => (rows.some((w) => w.id === old) ? old : ''))
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (open) refresh()
  }, [open])
  useEffect(() => {
    setPreview(null)
    if (!open || !target) return
    let disposed = false
    let capturing = false
    async function capture() {
      if (capturing || document.hidden) return
      capturing = true
      const url = await api
        .floatingLyric('preview', target.id)
        .catch(() => null)
      capturing = false
      if (!disposed) setPreview({ target, url })
    }
    const timer = setTimeout(capture, 120)
    window.addEventListener('focus', capture)
    return () => {
      disposed = true
      clearTimeout(timer)
      window.removeEventListener('focus', capture)
    }
  }, [open, target])
  useEffect(
    () =>
      api.onlyricClosed((reason) => {
        setRunning('')
        choose('')
        if (reason === 'closed' || reason === 'error') {
          const msg = t(
            'Floating Lyric stopped. Choose an open window.',
            'Floating Lyric berhenti. Pilih jendela yang terbuka.',
          )
          setStatus(msg)
          toast(msg)
        }
      }),
    [document.documentElement.lang],
  )
  useLayoutEffect(() => {
    if (!running && !open) return
    const el = media.current
    let timer, previous, line, times
    function send(frame) {
      const id = frame ? frame.key + ':' + frame.count : ''
      if (id === previous) return
      previous = id
      if (open) setLiveFrame(frame)
      if (running)
        api.floatingLyric('update', frame).catch(() => setRunning(''))
    }
    if (!playing || !songId || !parsed.length || !el) {
      send(null)
      return
    }
    // Use the actual playback clock. timeupdate alone can arrive a quarter
    // second late, especially after a seek or at a faster playback rate.
    function tick() {
      clearTimeout(timer)
      if (el.paused || el.ended || el.seeking) return send(null)
      const now = el.currentTime
      const index = parsed.findLastIndex((l) => l.at <= now)
      const current = parsed[index]
      if (line !== index) {
        line = index
        times =
          o.style === 'paper' || o.style === 'prism' || o.style === 'drift'
            ? paperWordTimes(
                current,
                parsed[index + 1]?.at ?? (el.duration || Infinity),
              )
            : null
        syncPosition(now)
      }
      const count = times
        ? times.findLastIndex((at) => at <= now) + 1
        : Infinity
      send(
        current?.text
          ? {
              key: songId + '-' + index,
              index,
              rows:
                o.style === 'classic'
                  ? nearbyLines(parsed, index, songId)
                  : undefined,
              text: current.text,
              count,
              reduced,
              options: o,
            }
          : null,
      )
      const next = Math.min(
        parsed[index + 1]?.at ?? Infinity,
        times?.[count] ?? Infinity,
      )
      if (Number.isFinite(next) && el.playbackRate > 0 && el.readyState >= 2)
        timer = setTimeout(
          tick,
          clamp(((next - now) * 1000) / el.playbackRate, 5, 1000),
        )
    }
    const events = [
      'playing',
      'pause',
      'seeking',
      'seeked',
      'ratechange',
      'timeupdate',
      'ended',
    ]
    for (const name of events) el.addEventListener(name, tick)
    tick()
    return () => {
      clearTimeout(timer)
      for (const name of events) el.removeEventListener(name, tick)
    }
  }, [
    open,
    running,
    playing,
    songId,
    parsed,
    reduced,
    options,
    media,
    syncPosition,
  ])
  if (!open) return null
  const valid = song && parsed.some((l) => l.text)
  async function toggle() {
    wait(true)
    setStatus('')
    try {
      if (running && (running === selected || !target)) {
        await api.floatingLyric('stop')
        setRunning('')
      } else if (target && (await api.floatingLyric('start', target.id))) {
        setRunning(target.id)
      } else throw Error()
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  function move(e) {
    const box = e.currentTarget.getBoundingClientRect()
    change({
      x: clamp(Math.round(((e.clientX - box.left) * 100) / box.width), 0, 100),
      y: clamp(Math.round(((e.clientY - box.top) * 100) / box.height), 0, 100),
    })
  }
  const sample =
    text ||
    (song && parsed.find((l) => l.text)?.text) ||
    t('Follow the stars', 'Ikuti cahaya bintang')
  const aspect =
    snapshot?.aspect || (target ? target.width / target.height : 16 / 9)
  const stopping = running && (selected === running || !target)
  return (
    <Modal title="Floating Lyric" close={close} wide fixedHeader>
      <div className="floatSetup">
        <div className="floatTarget">
          <Monitor size={18} />
          <select
            aria-label={t('Target window', 'Jendela tujuan')}
            title={target?.name}
            value={selected}
            onChange={(e) => {
              choose(e.target.value)
              setStatus('')
            }}
          >
            <button type="button">
              <selectedcontent />
            </button>
            <option value="">{t('Choose a window', 'Pilih jendela')}</option>
            {choices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <button
            className="floatRefresh"
            disabled={busy}
            title={t(
              'Refresh windows and preview',
              'Segarkan jendela dan pratinjau',
            )}
            onClick={refresh}
          >
            <RefreshCw size={14} />
            {target
              ? t('Refresh preview', 'Segarkan pratinjau')
              : t('Refresh', 'Segarkan')}
          </button>
        </div>
        <div className="floatDesk">
          <div
            className={'floatPreview' + (snapshot?.url ? ' hasWindow' : '')}
            style={{
              '--aspect': aspect,
              aspectRatio: aspect,
              width: 'min(100%, ' + aspect * 31 + 'vh)',
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              move(e)
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
            }}
          >
            {snapshot?.url && (
              <img
                src={snapshot.url}
                alt=""
                draggable={false}
                onLoad={({ currentTarget: img }) => {
                  const ratio = img.naturalWidth / img.naturalHeight
                  setPreview((old) =>
                    old === snapshot ? { ...old, aspect: ratio } : old,
                  )
                }}
                onError={() =>
                  setPreview((old) =>
                    old === snapshot ? { target, url: null } : old,
                  )
                }
              />
            )}
            {!valid && (drift || o.style === 'classic') ? (
              <SampleLyrics key={o.style} options={o} t={t} reduced={reduced} />
            ) : (
              <Words
                scene={snapshot?.url}
                frame={
                  liveFrame ?? {
                    options: o,
                    text: sample,
                    key: sample,
                    reduced,
                    rows:
                      o.style === 'classic' && song && parsed.length
                        ? nearbyLines(parsed, Math.max(0, active), songId)
                        : undefined,
                  }
                }
              />
            )}
          </div>
        </div>
        <div className="floatHint">
          <Move size={14} />
          {target && !snapshot
            ? t('Loading window preview…', 'Memuat pratinjau jendela…')
            : target && !snapshot.url
              ? t(
                  'Preview unavailable. Restore the window and refresh.',
                  'Pratinjau tidak tersedia. Buka jendela lalu segarkan.',
                )
              : t(
                  'Drag lyrics to position',
                  'Geser lirik untuk mengatur posisi',
                )}
          <span>
            {o.x}% · {o.y}%
          </span>
        </div>
        <div className="floatStyles">
          {styles.map((s) => (
            <button
              key={s}
              aria-pressed={o.style === s}
              onClick={() => setOptions({ ...options, style: s })}
            >
              <b className={s}>Aa</b>
              {s === 'paper'
                ? 'Paper Style'
                : s === 'prism'
                  ? 'Invert'
                  : s[0].toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
        {prism && (
          <div className="invertOptions">
            <div className="invertPalette">
              <span>{t('Tint', 'Warna')}</span>
              {[
                ['#ffffff', t('Monochrome', 'Monokrom')],
                [prismDefaults.tint, t('Violet', 'Ungu')],
                ['#ff438d', t('Rose', 'Merah muda')],
                ['#ffad2f', t('Amber', 'Kuning jingga')],
                ['#36efb2', t('Mint', 'Hijau mint')],
                ['#29beff', t('Sky', 'Biru langit')],
              ].map(([tint, name]) => (
                <button
                  key={tint}
                  title={name}
                  aria-label={name}
                  aria-pressed={o.tint === tint}
                  style={{ backgroundColor: tint }}
                  onClick={() => change({ tint })}
                >
                  {o.tint === tint && <Check size={14} strokeWidth={3} />}
                </button>
              ))}
              <label>
                <input
                  type="color"
                  value={o.tint}
                  aria-label={t('Custom tint', 'Warna kustom')}
                  onChange={(e) => change({ tint: e.target.value })}
                />
                {o.tint.toUpperCase()}
              </label>
            </div>
            <small>
              {t(
                'Invert samples the active target window locally. No images are saved.',
                'Invert membaca tampilan jendela pilihan yang aktif secara lokal tanpa menyimpan gambar.',
              )}
            </small>
          </div>
        )}
        <details className="floatAdjust">
          <summary>
            <SlidersHorizontal size={15} />
            {prism
              ? t(
                  'Position, tilt & transparency',
                  'Posisi, kemiringan dan transparansi',
                )
              : t(
                  'Size, rotation & 3D tilt',
                  'Ukuran, rotasi dan kemiringan 3D',
                )}
            <span>
              {o.size}% · {o.angle}°
            </span>
            <ChevronDown size={15} />
          </summary>
          <div className="floatAngles">
            {[
              ['angle', t('Rotation', 'Rotasi'), -180, 180],
              ['size', t('Size', 'Ukuran'), 50, 200],
              ['tiltX', t('3D tilt · X', 'Kemiringan 3D · X'), -65, 65],
              ['tiltY', t('3D tilt · Y', 'Kemiringan 3D · Y'), -65, 65],
              ...(prism
                ? [['transparency', t('Transparency', 'Transparansi'), 0, 100]]
                : []),
            ].map(([field, label, min, max]) => (
              <label
                key={field}
                className={
                  field === 'transparency' ? 'floatOpacity' : undefined
                }
              >
                {label}
                <output>
                  {o[field]}
                  {field === 'size' || field === 'transparency' ? '%' : '°'}
                </output>
                <input
                  type="range"
                  aria-label={label}
                  min={min}
                  max={max}
                  value={o[field]}
                  onChange={(e) => change({ [field]: +e.target.value })}
                />
              </label>
            ))}
          </div>
        </details>
        <small role="status">
          {error
            ? t(
                'Could not read the window list. Refresh to try again.',
                'Daftar jendela tidak tersedia. Coba segarkan.',
              )
            : status ||
              (!valid
                ? t(
                    'Preview only. Play a song with synced lyrics.',
                    'Pratinjau saja. Putar lagu dengan lirik sinkron.',
                  )
                : running
                  ? t(
                      'Enabled. Switch to the selected window to see lyrics.',
                      'Aktif. Buka jendela pilihan untuk melihat lirik.',
                    )
                  : t(
                      'Lyrics appear in the active window during playback.',
                      'Lirik muncul saat jendela pilihan aktif dan musik diputar.',
                    ))}
        </small>
        <div className="floatBottom">
          <button
            onClick={() =>
              change(
                drift || o.style === 'classic'
                  ? driftDefaults
                  : prism
                    ? prismDefaults
                    : { ...defaults, style: o.style },
              )
            }
          >
            <RotateCcw size={15} />
            {t('Reset', 'Atur ulang')}
          </button>
          <button
            className={'pill ' + (stopping ? '' : 'primary')}
            disabled={busy || (!stopping && !target)}
            onClick={toggle}
          >
            {stopping ? <Check /> : <Captions />}
            {stopping
              ? t('Turn off', 'Matikan')
              : running
                ? t('Switch window', 'Ganti jendela')
                : t('Enable overlay', 'Aktifkan overlay')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
