import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  Film,
  Plus,
  Volume2,
  VolumeX,
  FolderOpen,
  X,
  Search,
  Trash2,
} from 'lucide-react'
import { createRoom, faces, faceAt } from './box-audio.js'
import { SlowFrames } from './speed.jsx'
import './video-box.css'

const radians = Math.PI / 180
function Side({ i, room, item, muted, t, smooth }) {
  const ref = useRef()
  const [failed, error] = useState(false)
  useLayoutEffect(() => {
    const video = ref.current
    const url = item.file ? URL.createObjectURL(item.file) : item.src
    room.add(i, video)
    video.src = url
    return () => {
      room.remove(i)
      if (item.file) URL.revokeObjectURL(url)
    }
  }, [room, i, item])
  useLayoutEffect(() => room.mute(i, muted), [room, i, muted])
  return (
    <>
      <video ref={ref} loop playsInline onError={() => error(true)} />
      {smooth && <SlowFrames source={ref} />}
      {failed && (
        <small>{t('Cannot play video', 'Video tidak bisa diputar')}</small>
      )}
    </>
  )
}

export function VideoBox({
  source,
  videos,
  current,
  replaceMain,
  t,
  keepPitch,
  reduced,
  smooth,
}) {
  const stage = source.current.closest('.movie')
  const world = source.current.closest('.videoWorld')
  const [room, setRoom] = useState(null)
  const [items, setItems] = useState({})
  const [muted, mute] = useState({})
  const [pick, select] = useState(null)
  const [query, search] = useState('')
  const [focus, setFocus] = useState(0)
  const turn = useRef()
  const file = useRef()
  const name = (i) => t(faces[i][0], faces[i][1])
  useLayoutEffect(() => {
    const audio = createRoom(source.current)
    setRoom(audio)
    let yaw = 0.32,
      pitch = 0.06,
      drag = null,
      id
    function look() {
      pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch))
      world.style.setProperty('--yaw', yaw + 'rad')
      world.style.setProperty('--pitch', pitch + 'rad')
      audio.look(yaw, pitch)
      setFocus(faceAt(0, 0, yaw, pitch))
    }
    look()
    turn.current = (i) => {
      cancelAnimationFrame(id)
      const a = yaw,
        b = pitch,
        angle = faces[i][2] * radians - yaw,
        delta = Math.atan2(Math.sin(angle), Math.cos(angle))
      const start = performance.now()
      function frame() {
        const p = reduced ? 1 : Math.min(1, (performance.now() - start) / 360)
        const k = 1 - (1 - p) ** 3
        yaw = a + delta * k
        pitch = b + (faces[i][3] * radians - b) * k
        look()
        if (p < 1) id = requestAnimationFrame(frame)
      }
      frame()
    }
    function down(e) {
      if (e.button !== 0) return
      if (drag) {
        drag = null
        return
      }
      cancelAnimationFrame(id)
      const rect = world.parentElement.getBoundingClientRect()
      const distance = 0.58 * rect.height
      const index = faceAt(
        (e.clientX - rect.left - rect.width / 2) / distance,
        (rect.top + rect.height / 2 - e.clientY) / distance,
        yaw,
        pitch,
      )
      world.parentElement.setPointerCapture(e.pointerId)
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        a: yaw,
        b: pitch,
        index,
      }
    }
    function move(e) {
      if (!drag || drag.id !== e.pointerId) return
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < 5) return
      drag.moved = true
      const scale = 2 / stage.clientHeight / (Number(stage.dataset.zoom) || 1)
      yaw = drag.a - dx * scale
      pitch = drag.b + dy * scale
      look()
    }
    function up(e) {
      if (!drag || drag.id !== e.pointerId) return
      if (e.type === 'pointerup' && !drag.moved && drag.index != null)
        select(Number(drag.index))
      drag = null
    }
    const events = {
      pointerdown: down,
      pointermove: move,
      pointerup: up,
      pointercancel: up,
      lostpointercapture: up,
    }
    const viewport = world.parentElement
    for (const [type, fn] of Object.entries(events))
      viewport.addEventListener(type, fn)
    return () => {
      cancelAnimationFrame(id)
      for (const [type, fn] of Object.entries(events))
        viewport.removeEventListener(type, fn)
      world.style.removeProperty('--pitch')
      world.style.removeProperty('--yaw')
      audio.close()
    }
  }, [source, world, stage])
  useEffect(() => {
    room?.sync(false, !!keepPitch)
  }, [room, keepPitch])
  useEffect(() => {
    if (pick == null) return
    search('')
    function key(e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        select(null)
      }
      e.stopPropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [pick])
  function choose(item) {
    if (!pick) replaceMain(item)
    else setItems((old) => ({ ...old, [pick]: item }))
    mute((old) => ({ ...old, [pick]: false }))
    room.mute(pick, false)
    select(null)
  }
  const picked = pick === 0 ? current : items[pick]
  const matches =
    pick == null
      ? []
      : videos
          .filter((x) => x.title.toLowerCase().includes(query.toLowerCase()))
          .slice(0, 80)
  return (
    <>
      {smooth &&
        focus === 0 &&
        createPortal(
          <SlowFrames source={source} />,
          source.current.parentElement,
        )}
      {faces.slice(1).map(([en, id, a, b], j) => {
        const i = j + 1,
          item = items[i]
        return (
          <div
            className="boxFace"
            data-face={i}
            key={i}
            style={{
              transform: `rotateY(${-a}deg) rotateX(${-b}deg) translateZ(calc(var(--side) * -.5))`,
            }}
          >
            {item && room ? (
              <Side
                key={item.id}
                {...{ i, room, item, t }}
                smooth={smooth && focus === i}
                muted={muted[i]}
              />
            ) : (
              <div className="emptySide">
                <Plus />
                {t(en, id)}
              </div>
            )}
          </div>
        )
      })}
      {createPortal(
        <>
          <div className="boxNav">
            {faces.map((face, i) => (
              <button
                key={i}
                aria-pressed={focus === i}
                data-filled={i === 0 || !!items[i]}
                onClick={() => turn.current(i)}
              >
                {name(i)}
              </button>
            ))}
            <button
              className="boxAdd"
              title={t('Choose video', 'Pilih video')}
              onClick={() => select(focus)}
            >
              <Plus size={16} />
            </button>
          </div>
          {pick !== null && (
            <div
              className="boxShade"
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) select(null)
              }}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <section
                role="dialog"
                aria-label={name(pick)}
                className="boxPicker"
              >
                <div className="boxHeading">
                  <Film size={17} />
                  <b>{name(pick)}</b>
                  {picked && (
                    <button
                      title={
                        muted[pick]
                          ? t('Unmute', 'Bunyikan')
                          : t('Mute', 'Bisu')
                      }
                      onClick={() => {
                        room.mute(pick, !muted[pick])
                        mute({ ...muted, [pick]: !muted[pick] })
                      }}
                    >
                      {muted[pick] ? <VolumeX /> : <Volume2 />}
                    </button>
                  )}
                  {pick > 0 && picked && (
                    <button
                      title={t('Remove from box', 'Lepas dari kotak')}
                      onClick={() => choose(null)}
                    >
                      <Trash2 />
                    </button>
                  )}
                  <button
                    title={t('Close', 'Tutup')}
                    onClick={() => select(null)}
                  >
                    <X />
                  </button>
                </div>
                <label>
                  <Search size={16} />
                  <input
                    type="search"
                    autoFocus
                    value={query}
                    onChange={(e) => search(e.target.value)}
                    placeholder={t('Search videos', 'Cari video')}
                  />
                </label>
                {pick > 0 && (
                  <>
                    <input
                      type="file"
                      hidden
                      ref={file}
                      accept="video/*,.mkv,.webm"
                      onChange={(e) => {
                        const f = e.target.files[0]
                        if (f)
                          choose({
                            file: f,
                            title: f.name,
                            id: crypto.randomUUID(),
                          })
                      }}
                    />
                    <button
                      className="boxBrowse"
                      onClick={() => file.current.click()}
                    >
                      <FolderOpen size={16} />
                      {t('Open video file', 'Buka file video')}
                    </button>
                  </>
                )}
                <div className="boxChoices">
                  {!matches.length && (
                    <small>
                      {t('No matching videos', 'Video tidak ditemukan')}
                    </small>
                  )}
                  {matches.map((v) => (
                    <button
                      key={v.id}
                      title={v.title}
                      aria-pressed={picked?.id === v.id}
                      onClick={() => choose(v)}
                    >
                      <Film size={16} />
                      <span>{v.title}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}
        </>,
        stage,
      )}
    </>
  )
}
