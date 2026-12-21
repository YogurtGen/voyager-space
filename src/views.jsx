import React, { useRef, useState, useEffect, useMemo } from 'react'
import {
  Play,
  Pause,
  ArrowDownRight,
  Shrink,
  Heart,
  Tag,
  Plus,
  FolderPlus,
  Image as Photo,
  Film,
  History,
  Orbit,
  Search,
  Settings,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  ListMusic,
  SkipBack,
  SkipForward,
  Shuffle,
} from 'lucide-react'
import { preview, Preview } from './previews.jsx'
import { VirtualRows } from './virtual-rows.jsx'
import PopupCards from './components/popup-cards'
import DiscCascadeCarousel from './components/disc-cascade-carousel'
import CardFan from './components/card-fan'
import ArcGallery from './components/arc-gallery'
import WarpGrid from './components/warp-grid'
import ImageGallery from './components/image-gallery'

export const artwork = (z) =>
  z.cover ||
  (z.art != null
    ? '/assets/cover' + z.art + '.jpg'
    : z.type === 'photo'
      ? z.src
      : null)
function mediaImage(z) {
  if (artwork(z)) return artwork(z)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 500
  const ctx = canvas.getContext('2d')
  const a = parseInt(z.id.slice(0, 5), 16) % 360 || 205
  ctx.fillStyle = 'hsl(' + a + ' 53% 20%)'
  ctx.fillRect(0, 0, 500, 500)
  for (let i = 0; i < 25; i++) {
    ctx.strokeStyle = 'hsl(' + a + ' 68% ' + (30 + i * 2) + '%)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(250, 250, 60 + i * 6, 212, i * 0.096, 0, Math.PI * 2)
    ctx.stroke()
  }
  return canvas.toDataURL()
}
export function PopupView({
  items,
  t,
  enter,
  rolling,
  title,
  shown,
  show,
  sub,
  names,
  mainArea,
  albumScroll,
  reset,
}) {
  const section = useRef()
  React.useLayoutEffect(() => {
    mainArea.current.scrollTo(0, albumScroll.current)
    albumScroll.current = 0
  }, [reset, title])
  const down = () =>
    section.current.scrollIntoView({
      block: 'start',
      behavior: document.body.classList.contains('reduced')
        ? 'instant'
        : 'smooth',
    })
  return (
    <div className={'popupView ' + (rolling ? 'spinNow' : '')}>
      <section className="popupIntro">
        <div className="albumHeading">
          <h1>{title}</h1>
        </div>
        <button className="scrollPrompt" onClick={down}>
          {t('Scroll', 'Gulir')}
          <i />
        </button>
      </section>
      <div className="popupWrap" ref={section}>
        {Array.from(
          { length: Math.ceil(Math.min(items.length, shown) / 6) },
          (_, batch) => (
            <PopupCards
              key={batch + ':' + reset + items.length}
              order="left"
              angle={82}
              bounce={0.5}
              dim={0.5}
              className="popupGrid"
            >
              <div data-still="" className="blueFloor" />
              {items.slice(batch * 6, batch * 6 + 6).map((z) => (
                <button
                  className="popupCard"
                  aria-label={z.title}
                  title={z.title}
                  key={z.id}
                  onClick={() => enter(z)}
                >
                  {artwork(z) || z.type !== 'video' ? (
                    <img
                      loading="lazy"
                      src={mediaImage(z)}
                      alt=""
                      draggable={false}
                    />
                  ) : (
                    <video muted src={z.src + '#t=0.3'} preload="metadata" />
                  )}
                  <span>
                    <small>{names[z.type]}</small>
                    <b>{z.title}</b>
                    <small>{sub(z)}</small>
                  </span>
                </button>
              ))}
            </PopupCards>
          ),
        )}
        {items.length > shown && (
          <button className="pill" onClick={() => show(shown + 60)}>
            {t('Show more', 'Tampilkan lagi')}
          </button>
        )}
        {!items.length && (
          <p>
            {t(
              'No matches. Add a folder or change your filter.',
              'Tidak ada hasil. Tambah folder atau ubah filter.',
            )}
          </p>
        )}
      </div>
    </div>
  )
}
export function MusicView(props) {
  // Keep playback ticks out of both carousels without closing over stale player state.
  const live = useRef(props)
  live.current = props
  return (
    <MusicCarousel
      live={live}
      view={props.view}
      tab={props.tab}
      lang={props.cfg.lang}
      reduced={props.cfg.reduced}
      navigatorRef={props.navigatorRef}
    />
  )
}
const MusicCarousel = React.memo(function MusicCarousel({
  live,
  view,
  tab,
  lang,
  reduced,
  navigatorRef,
}) {
  const { t, time } = live.current
  const position = tab === 'song' ? live.current.lastDisc : live.current.lastFan
  const [initial] = useState(() => {
    const i = view.findIndex((v) => v.id === position.current)
    if (i >= 0 && (tab === 'song' || i < 250)) return i
    if (tab !== 'song') return Math.floor(Math.min(view.length, 250) / 2)
    return Math.min(1, view.length - 1)
  })
  const [active, set] = useState(initial)
  const remember = (index) => {
    position.current = view[index]?.id
    set(index)
  }
  const artist = t('Artist', 'Artis')
  const data = useMemo(
    () =>
      (tab === 'playlist' ? view.slice(0, 250) : view).map((z, i) => ({
        ...z,
        src: artwork(z) || undefined,
        image: tab === 'playlist' ? mediaImage(z) : undefined,
        label: z.title,
        note: z.title.slice(0, 24),
        labelStyle: i % 2 ? 'block' : undefined,
        credits: [
          { label: artist, value: z.artist || '—' },
          { label: 'Album', value: z.album || '—' },
          {
            label: t('Length', 'Durasi'),
            value: z.duration ? time(z.duration) : '—',
          },
        ],
        reviews: [
          { source: artist, quote: z.artist || z.title },
          { source: 'Album', quote: z.album || z.genre || z.title },
        ],
      })),
    [view, lang, tab],
  )
  if (tab === 'playlist')
    return (
      <section className="fanView">
        <CardFan
          navigatorRef={navigatorRef}
          items={data}
          initialIndex={initial}
          showLikes={false}
          onChange={remember}
          onSelect={(z) => live.current.enter(view.find((v) => v.id === z.id))}
          autoplay={!reduced && data.length > 1}
          className="fanBox dark"
          background="none"
        />
        <button
          className="fanOpen"
          onClick={() => live.current.enter(view[active])}
        >
          <ListMusic size={17} />
          {view[active]?.title} · {view[active]?.items.length}{' '}
          <ArrowDownRight size={17} />
        </button>
      </section>
    )
  return (
    <div className="discView">
      <DiscCascadeCarousel
        items={data}
        brand="voyager"
        frame={false}
        navigatorRef={navigatorRef}
        indexLabel=""
        defaultIndex={initial}
        loop={view.length > 2}
        autoplay={reduced ? 0 : 3600}
        spin={reduced ? 0 : 24}
        background="transparent"
        color="#ecebe7"
        hint={t('Drag · ← →', 'Seret · ← →')}
        ariaLabel={t('Music catalogue', 'Katalog lagu')}
        onIndexChange={remember}
        onSelect={(_, i) => live.current.openSong(view[i])}
        height="100%"
        discSize="clamp(170px, min(50cqh, 38vw), 420px)"
      />
      <button
        className="trackEdit"
        title={t('Add to playlist', 'Tambah ke playlist')}
        onClick={(e) => live.current.editItem(view[active] || view[0], e)}
      >
        <Plus size={16} />
      </button>
    </div>
  )
})
function MusicNote() {
  return <img src="/assets/music.svg" width="100%" height="100%" alt="" />
}

export function Dock({
  t,
  choose,
  nav,
  route,
  page,
  toggleDock,
  setModal,
  now,
}) {
  const [hover, set] = useState(-5)
  const items = [
    ['folder', t('Add folder', 'Tambah folder'), FolderPlus, '#2aa7f8'],
    ['space', nav.space, Orbit, '#292a3e'],
    ['music', nav.music, MusicNote, '#f93160'],
    ['video', nav.video, Film, '#655be3'],
    ['photo', nav.photo, Photo, '#159f79'],
    ['history', nav.history, History, '#ef8a21'],
    ['play', t('Now playing', 'Sedang diputar'), Play, '#141417'],
    ['search', t('Search', 'Cari'), Search, '#006af4'],
    ['settings', t('Settings', 'Pengaturan'), Settings, '#666978'],
  ]
  return (
    <div
      className="lobby"
      onMouseDown={(e) => e.target === e.currentTarget && toggleDock()}
    >
      <div className="dock" role="navigation" onMouseLeave={() => set(-5)}>
        {items.map(([id, name, I, background], i) => {
          const magnify = Math.max(0, 1 - Math.abs(hover - i) / 2.55)
          return (
            <button
              key={id}
              aria-label={name}
              style={{ width: 44 + 24 * magnify }}
              onClick={() => {
                if (id === 'folder') {
                  choose()
                } else if (id === 'play') now()
                else if (nav[id]) route(id)
                else setModal(id)
              }}
              onPointerDown={(e) => {
                if (e.button === 0) e.preventDefault()
              }}
              onFocus={() => set(i)}
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                set(i + (e.clientX - r.left) / r.width - 0.5)
              }}
            >
              <span
                style={{
                  backgroundColor: background,
                  transform:
                    'translateY(' +
                    -13 * magnify +
                    'px) scale(' +
                    (1 + 0.52 * magnify) +
                    ')',
                }}
              >
                <I size={27} />
              </span>
              <em>{name}</em>
              {id === page && <i />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
export function Gallery({ items, t, choose, launch, grid }) {
  const ref = useRef()
  ref.current = launch
  const list = useMemo(
    () =>
      items.map((v) => ({
        id: v.id,
        type: v.type,
        mtime: v.mtime,
        src: v.cover || v.src,
        name: v.name,
        label: v.title.toUpperCase().slice(0, 20),
        open: () => ref.current(v),
      })),
    [items],
  )
  return (
    <ImageGallery
      experiments={list}
      brandName="VOYAGER"
      studioCode="VGR"
      copyrightText={items.length + ' ' + t('PHOTOS', 'FOTO')}
      tLabel={t}
      onTools={(k) => (k === 'folder' ? choose() : grid())}
    />
  )
}

export function VideoView({
  t,
  launch,
  arc,
  editItem,
  videoList,
  sub,
  target,
}) {
  const ref = useRef()
  ref.current = launch
  const [idx, select] = useState(() =>
    Math.max(
      0,
      videoList.findIndex((v) => v.id === target),
    ),
  )
  const pageSize = 20,
    start = idx < videoList.length ? Math.floor(idx / pageSize) * pageSize : 0
  const large = !arc && (videoList.length > pageSize || !!target)
  const sections = useMemo(() => [{ items: videoList }], [videoList])
  const label = t('Video', 'Video')
  const data = useMemo(
    () =>
      large
        ? []
        : videoList.slice(start, start + pageSize).map((z) => {
            let resolve
            const src = artwork(z)
            const pending = src
              ? null
              : new Promise((done) => {
                  resolve = done
                })
            const text = [sub(z), ...(z.tags || [])].join(' · ')
            return {
              ...z,
              src,
              image: src,
              preview: pending,
              resolve,
              original: z,
              alt: z.title,
              caption: text,
              meta: text,
              href: '#watch',
              open: () => ref.current(z),
            }
          }),
    [videoList, start, large, label],
  )
  useEffect(() => {
    const controller = new AbortController()
    for (const item of data)
      if (item.resolve)
        preview(item.original, controller.signal, 640).then((src) => {
          if (src) item.resolve(src)
        })
    return () => controller.abort()
  }, [data])
  return (
    <div className={arc ? 'arcView' : 'warpView'}>
      {arc ? (
        <ArcGallery
          items={data}
          curve={1}
          split={1}
          parallax={1}
          accent="#f2f2f2"
          ink="rgba(242,242,242,.66)"
          titleWeight={400}
          captionWeight={300}
          cursor={<span className="arcPointer">{t('Play', 'Putar')}</span>}
        >
          <h2>
            {t('Videos.', 'Video.')}{' '}
            <span>{t('Scroll or Drag.', 'Gulir atau Seret.')}</span>
          </h2>
        </ArcGallery>
      ) : (
        <>
          <div className="projectHeading">
            {t('Videos', 'Video')}
            <small>
              {videoList.length}
              <ArrowDownRight />
            </small>
          </div>
          {large ? (
            <VirtualRows
              video
              sections={sections}
              target={target}
              render={(item) => (
                <button
                  className="clipTile"
                  onClick={() => launch(item)}
                  onContextMenu={(e) => editItem(item, e)}
                >
                  <span className="clipPoster">
                    <Film />
                    <Preview item={item} width={640} />
                  </span>
                  <strong>{item.title}</strong>
                  <small>{[sub(item), ...(item.tags || [])].join(' · ')}</small>
                </button>
              )}
            />
          ) : (
            <WarpGrid items={data} warp={1} />
          )}
        </>
      )}
      <div className="videoIndex">
        {videoList.length > pageSize && (
          <div className="sliceNav">
            <button
              aria-label={t('Previous videos', 'Video sebelumnya')}
              disabled={!start}
              onClick={() => select(start - pageSize)}
            >
              ‹
            </button>
            {start + 1}–{Math.min(videoList.length, start + pageSize)} /{' '}
            {videoList.length}
            <button
              aria-label={t('Next videos', 'Video berikutnya')}
              disabled={start + pageSize >= videoList.length}
              onClick={() => select(start + pageSize)}
            >
              ›
            </button>
          </div>
        )}
        <select
          aria-label={t('Video index', 'Indeks video')}
          value={idx}
          onChange={(e) => select(+e.target.value)}
        >
          {videoList.slice(start, start + pageSize).map((z, i) => (
            <option key={z.id} value={i + start}>
              {z.title}
            </option>
          ))}
        </select>
        <button
          title={t('Play', 'Putar')}
          onClick={() => launch(videoList[idx] || videoList[0])}
        >
          <Play size={15} />
        </button>
        <button
          title={t('Edit tags', 'Edit tag')}
          onClick={() => editItem(videoList[idx] || videoList[0])}
        >
          <Tag size={15} />
        </button>
      </div>
    </div>
  )
}
// Layout and interaction based on Chetan Verma's MIT Video Player.
export function VideoControls({
  exitFull,
  rateControl,
  zoomControl,
  playing,
  toggle,
  speed,
  changeSpeed,
  pos,
  dur,
  jump,
  cfg,
  pref,
  t,
}) {
  const clock = (n) =>
    Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
  return (
    <div className="filmControls" onDoubleClick={(e) => e.stopPropagation()}>
      <div>
        {clock(pos)}
        <input
          type="range"
          min="0"
          max={dur || 1}
          step=".01"
          value={pos}
          onChange={(e) => jump(+e.target.value)}
          aria-label={t('Seek', 'Posisi')}
        />
        {clock(dur || 0)}
      </div>
      <div>
        <button
          onClick={toggle}
          aria-label={playing ? t('Pause', 'Jeda') : t('Play', 'Putar')}
        >
          {playing ? <Pause size={20} /> : <Play size={20} />}
        </button>
        <button
          onClick={() => pref({ volume: cfg.volume ? 0 : 0.7 })}
          aria-label={t('Mute', 'Bisu')}
        >
          {cfg.volume ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
        <input
          type="range"
          aria-label="Volume"
          max={1}
          min={0}
          step=".01"
          value={cfg.volume}
          onChange={(e) => pref({ volume: +e.target.value })}
        />
        <span />
        {zoomControl}
        {exitFull && rateControl}
        {exitFull ? (
          <button
            onClick={exitFull}
            aria-label={t('Exit fullscreen', 'Keluar layar penuh')}
            title={t('Exit fullscreen (Esc)', 'Keluar layar penuh (Esc)')}
          >
            <Shrink size={18} />
          </button>
        ) : (
          [0.5, 1, 1.5, 2].map((s) => (
            <button
              key={s}
              className={speed === s ? 'currentRate' : ''}
              onClick={() => changeSpeed(s)}
            >
              {s}x
            </button>
          ))
        )}
      </div>
    </div>
  )
}
