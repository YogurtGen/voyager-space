import React, {
  useState as S,
  useEffect as E,
  useMemo as M,
  useRef as R,
  useCallback as C,
} from 'react'
import { flushSync } from 'react-dom'
import { PhotoTimeline } from './virtual-rows.jsx'
import { FloatingLyric, LyricOverlay } from './floating-lyric.jsx'
import { Preview } from './previews.jsx'
import { CardSphere } from './components/card-sphere'
import {
  Catalogue,
  Details,
  SongMenu,
  AddSongs,
  DeletePlaylist,
} from './catalogue.jsx'
import { MusicNav } from './components/music-nav'
import { createRoot } from 'react-dom/client'
import {
  Play,
  Box,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Shuffle,
  Repeat,
  Repeat1,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Settings,
  FolderPlus,
  FolderOpen,
  Folder,
  RefreshCw,
  AudioLines,
  Orbit,
  Image,
  Music,
  History,
  Film,
  Heart,
  Maximize2,
  Minimize2,
  Minus,
  Square,
  X,
  SlidersHorizontal,
  Mic2,
  Captions,
  ListMusic,
  PictureInPicture2,
  Plus,
  Check,
  Ellipsis,
  Disc3,
  Trash2,
  Sparkles,
  Lock,
  Pin,
  Move,
  Clock3,
  CalendarDays,
  MoonStar,
  Tag,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Download,
  Upload,
  RotateCcw,
  RotateCw,
  FileImage,
  FileText,
  ScanLine,
  Crop,
  GalleryHorizontalEnd,
  Grid2X2,
  Headphones,
  Eye,
  EyeOff,
  Radio,
  Layers,
  LoaderCircle,
  Bookmark,
  MousePointer2,
  ArrowUpRight,
  Rewind,
  FastForward,
  MonitorPlay,
  Expand,
  Shrink,
  Camera,
  ChartNoAxesColumn,
  Star,
} from 'lucide-react'
import lib from './library.cjs'
import { engine, initialSound, basePos, setPlayback } from './audio.js'
import { SpeedControl, SlowFrames } from './speed.jsx'
import { Equalizer, OrbitRoom, useOutput } from './studio'
import { PhotoEditor, pdfImages, exportPDF } from './photo.jsx'
import { Panorama } from './panorama.jsx'
import { VideoZoom } from './video-zoom.jsx'
import { VideoBox } from './video-box.jsx'
import './vault.css'
import { createTrail } from './shuffle.cjs'
import { songSession, restoreSong } from './song-session.cjs'
import { useUpdates } from './updates.jsx'
import { useDiscord, DiscordSettings } from './discord.jsx'
import { Online } from './online.jsx'
import {
  localSong,
  useFindDetails,
  FindDetails,
  SongAction,
} from './song-tools.jsx'
import { Visual } from './visualizer.jsx'
import { Listening, useCoverTone } from './listening.jsx'
import './ui.css'
import './components/gallery.css'
import './views.css'
import './sky.css'
import './speed.css'
import {
  artwork,
  PopupView,
  MusicView,
  Dock,
  Gallery,
  VideoView,
  VideoControls,
} from './views.jsx'
const { demo, parseLyrics, groups, playlistFile } = lib
const api = window.voyager
function stored(k, init) {
  const [v, set] = S(() => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? init
    } catch {
      return init
    }
  })
  E(() => {
    try {
      localStorage.setItem(k, JSON.stringify(v))
    } catch {
      console.warn('Storage full')
    }
  }, [v])
  return [v, set]
}
function Icon({
  icon: I,
  label,
  active,
  onClick,
  className = '',
  size = 19,
  fill = false,
  ...props
}) {
  return (
    <button
      aria-label={label}
      title={label}
      className={'icon ' + (active ? 'active ' : '') + className}
      onClick={onClick}
      {...props}
    >
      <I size={size} fill={fill ? 'currentColor' : 'none'} />
    </button>
  )
}
function Mark() {
  // The note is a cutout, so it follows the actual gradient during track changes.
  return (
    <svg className="mark" viewBox="0 0 256 256" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M128 8a120 120 0 1 0 0 240 120 120 0 1 0 0-240Z
           M94 87q0-10 10-12l75-16q14-3 14 10v84c0 17-15 29-33 29-14 0-23-8-23-20 0-15 15-25 35-25V95l-57 12v63c0 17-15 29-33 29-14 0-23-8-23-20 0-15 15-25 35-25Z"
      />
    </svg>
  )
}
const time = (n) =>
  isFinite(n) && n >= 0
    ? [
        ...(n >= 3600 ? [Math.floor(n / 3600)] : []),
        Math.floor(n / 60) % 60,
        Math.floor(n % 60),
      ]
        .map((v, i) => (i ? String(v).padStart(2, '0') : v))
        .join(':')
    : '0:00'
const bound = (v, min, max) => Math.max(min, Math.min(max, v))
function Art({ x, children }) {
  const style =
    x?.art != null
      ? {
          backgroundImage: 'url(/assets/covers.png)',
          backgroundSize: '300% 200%',
          backgroundPosition:
            (x.art % 3) * 50 + '% ' + (x.art > 2 ? 100 : 0) + '%',
        }
      : {}
  return (
    <span className={'art ' + x?.type} style={style}>
      {x?.art == null &&
        (x?.type === 'photo' ? (
          <Preview item={x} />
        ) : x?.cover ? (
          <img loading="lazy" src={x.cover || x.src} />
        ) : x?.type === 'video' ? (
          <Preview item={x} />
        ) : (
          <Disc3 size="54%" />
        ))}
      {children}
    </span>
  )
}
function Slider({
  value,
  min = 0,
  max = 1,
  step = 0.01,
  onChange,
  label,
  ...props
}) {
  return (
    <input
      aria-label={label}
      className="slider"
      type="range"
      value={value}
      min={min}
      max={max || 1}
      step={step}
      style={{
        '--v': bound(((value - min) / ((max || 1) - min)) * 100, 0, 100) + '%',
      }}
      onChange={(e) => onChange(+e.target.value)}
      {...props}
    />
  )
}
function Modal({ title, close, children, wide = false, fixedHeader = false }) {
  return (
    <div
      className="shade"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        className={'modal ' + (wide ? 'wide' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="top">
          <h2>{title}</h2>
          <Icon icon={X} label="×" onClick={close} />
        </div>
        {fixedHeader ? <div className="modalBody">{children}</div> : children}
      </div>
    </div>
  )
}
function SleepTimer({ t, close, timer, apply, video, looping }) {
  const [now, setNow] = S(Date.now)
  E(() => {
    if (typeof timer !== 'number') return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [timer])
  const endLabel = video
    ? t('End of video', 'Saat video selesai')
    : t('End of song', 'Saat lagu selesai')
  return (
    <Modal title={t('Sleep timer', 'Timer tidur')} close={close}>
      <div className="sleepTimer">
        {timer && (
          <div className="sleepStatus">
            <MoonStar size={22} />
            <div>
              <small>
                {timer === 'end'
                  ? t('Timer active', 'Timer aktif')
                  : t('Time remaining', 'Sisa waktu')}
              </small>
              <strong role="timer">
                {timer === 'end'
                  ? endLabel
                  : time(Math.max(0, Math.ceil((timer - now) / 1000)))}
              </strong>
            </div>
            <button className="pill" onClick={() => apply(null)}>
              {t('Cancel timer', 'Batalkan timer')}
            </button>
          </div>
        )}
        <div className="sleepChoices">
          <button onClick={() => apply('end')}>
            {video ? <Film size={19} /> : <Music size={19} />}
            {endLabel}
          </button>
          <button onClick={() => apply(30)}>
            <Clock3 size={19} />
            {t('30 minutes', '30 menit')}
          </button>
        </div>
        {looping && (
          <small>
            {t(
              'Choosing the end of this track turns off A–B looping.',
              'Memilih akhir media akan mematikan pengulangan A–B.',
            )}
          </small>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            apply(e.currentTarget.elements.minutes.valueAsNumber)
          }}
        >
          <label htmlFor="sleepMinutes">
            {t('Custom duration', 'Durasi bebas')}
          </label>
          <div className="sleepDuration">
            <input
              id="sleepMinutes"
              name="minutes"
              type="number"
              min="1"
              max="1440"
              step="1"
              required
              placeholder="1–1440"
            />
            <span>{t('minutes', 'menit')}</span>
            <button className="pill primary">
              {timer
                ? t('Update timer', 'Ubah timer')
                : t('Start timer', 'Mulai timer')}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
function Toggle({ on, set, children }) {
  return (
    <button
      className="row switch"
      role="switch"
      aria-checked={!!on}
      onClick={() => set(!on)}
    >
      {children}
      <i className={on ? 'on' : ''} />
    </button>
  )
}
function Tabs({ list, value, set }) {
  return (
    <div className="tabs">
      {Object.entries(list).map(([k, s]) => (
        <button
          key={k}
          className={k === value ? 'sel' : ''}
          onClick={() => set(k)}
        >
          {s}
        </button>
      ))}
    </div>
  )
}

const defaults = {
  lang: 'en',
  demo: __VOYAGER_SAMPLES__,
  volume: 0.72,
  auto: true,
  seconds: 8,
  corner: 'BR',
  pin: true,
  reduced: false,
  history: true,
  output: '',
  showIndex: true,
}
function App({ playlistState }) {
  const [transfer, setTransfer] = S('')
  const [libraryBase, setLibraryBase] = S('')
  E(() => {
    api.libraryBase().then(setLibraryBase)
  }, [])
  const [searchingLyrics, setSearchingLyrics] = S(false)
  const [overlayPrefs, setOverlayPrefs] = stored('floatingLyric', {})
  const [overlayTarget, setOverlayTarget] = S('')
  const [anchor, setAnchor] = S(null)
  const [dock, setDock] = S(false),
    [tools, showTools] = S(false),
    [zipped, zip] = S(false)
  const [cfg, setCfg] = stored('prefs', defaults),
    pref = (p) => setCfg((o) => ({ ...o, ...p }))
  const t = (en, id) => (cfg.lang === 'id' ? id : en)
  const names = {
    song: t('Song', 'Lagu'),
    video: 'Video',
    photo: t('Photo', 'Foto'),
    playlist: 'Playlist',
    album: 'Album',
    artist: t('Artist', 'Artis'),
    genre: 'Genre',
  }
  const nav = {
    space: 'Space',
    music: t('Music', 'Musik'),
    video: t('Videos', 'Video'),
    photo: t('Photos', 'Foto'),
    history: t('History', 'Riwayat'),
  }
  const [spaceDark, setSpaceDark] = stored('spaceDark', true)
  const [page, setPage] = S('lobby'),
    [modal, setModal] = S(''),
    [group, setGroup] = S(null),
    [folder, setFolder] = S([]),
    [scanning, setScanning] = S(false),
    [files, setFiles] = S([]),
    [query, setQuery] = S(''),
    [tab, setTab] = S('catalogue'),
    [filter, setFilter] = S('all'),
    [root, setRoot] = S(''),
    [libraryTarget, focusMedia] = S(''),
    [rolling, roll] = S(false),
    [notice, notify] = S(''),
    [shown, show] = S(60),
    [focus, setFocus] = S(0)
  const [fav, setFav] = stored('hearts', []),
    [lists, setLists] = S(playlistState.lists),
    [tags, setTags] = stored('tags', {}),
    [extras, setExtras] = stored('downloadMetadata', {}),
    [savedLog, setLog] = stored('plays', []),
    log = M(
      () =>
        __VOYAGER_SAMPLES__
          ? savedLog
          : savedLog.filter((v) => !/^(?:demo[0-5]|clip)$/.test(v.id)),
      [savedLog],
    ),
    [loopMode, setLoopMode] = stored('repeat', 0),
    [random, shuffle] = stored('shuffle', false)
  const trail = M(createTrail, [])
  const [session] = S(() => songSession(localStorage, log, cfg.history))
  E(() => {
    trail.clear()
  }, [random, trail])
  const [sound, setSound] = stored('audio', initialSound),
    [comp, setComp] = S([]),
    [queue, setQ] = S([]),
    [idx, setIdx] = S(0),
    [pos, seek] = S(0),
    [dur, setDur] = S(0),
    [speed, setSpeed] = S(1),
    [loop, setLoop] = S([]),
    [sleep, setSleep] = S(null),
    [playing, playState] = S(false),
    [pop, setPop] = S(false),
    [panelRevision, refreshPanel] = S(0),
    [lyric, setLyric] = S(''),
    [target, setTarget] = S(null),
    [big, setBig] = S(false),
    [full, setFull] = S(false),
    [wide, setWide] = S(false),
    [idle, setIdle] = S(true),
    [arc, setArc] = stored('arc', false),
    [visual, setVisual] = S('album'),
    [pano, setPano] = S(false)
  const [picked, pick] = S([]),
    [photo, setPhoto] = S(null),
    [edit, setEdit] = S(false),
    [historyYear, setYear] = S(new Date().getFullYear()),
    [privateMedia, setPrivate] = S(null),
    [artistFilter, setArtist] = S(''),
    [tagFilter, setTag] = S(''),
    [compact, compactSet] = stored('compact', false)
  const updates = useUpdates(
    t,
    full || (modal && modal !== 'settings'),
    transfer,
  )
  const m = R(),
    clickDelay = R(),
    track = R(null),
    queueSource = R(null),
    lastDisc = R(null),
    lastFan = R(null),
    musicVisit = R(null),
    restoringMusic = R(null),
    cataloguePosition = R(null),
    albumScroll = R(0),
    visualDisc = R(null),
    lastSpin = R([]),
    row = R(),
    message = R(),
    navigatorRef = R(null),
    scanTicket = R(0),
    manualRefresh = R(null),
    playEvent = R(null),
    mainArea = R(),
    resume = R({}),
    saved = R(null),
    failed = R(new Set())
  const toast = (s) => {
    notify(s)
    clearTimeout(message.current)
    message.current = setTimeout(() => notify(''), 3800)
  }
  E(() => {
    if (playlistState.failed)
      toast(
        t(
          'Could not open playlist storage. Using local data.',
          'Penyimpanan playlist tidak bisa dibuka. Menggunakan data lokal.',
        ),
      )
    else if (playlistState.restored)
      toast(
        t('Playlists restored', 'Playlist dipulihkan') +
          ' · ' +
          playlistState.restored,
      )
    else if (playlistState.repair)
      toast(
        t(
          'Playlists restored from backup',
          'Playlist dipulihkan dari cadangan',
        ),
      )
  }, [])
  E(() => {
    // Retain compatibility with older builds. An unreadable startup snapshot
    // must never replace the last copy with an empty array.
    if (playlistState.failed && lists === playlistState.lists) return
    let mirrored = false
    try {
      localStorage.setItem('lists', JSON.stringify(lists))
      mirrored = true
    } catch {}
    if (lists === playlistState.lists) return
    api.playlists('save', lists).catch(() => {
      toast(
        mirrored
          ? t(
              'Saved to browser storage only. Copy your playlists before closing.',
              'Hanya tersimpan di browser. Salin playlist sebelum menutup aplikasi.',
            )
          : t(
              'Could not save playlist changes.',
              'Perubahan playlist gagal disimpan.',
            ),
      )
    })
  }, [lists])
  const outputRow = useOutput(
    cfg,
    pref,
    m,
    sound,
    comp,
    toast,
    t,
    modal === 'settings',
  )
  const music = M(
    () =>
      [...files, ...(__VOYAGER_SAMPLES__ && cfg.demo ? demo : [])].map((x) =>
        extras[x.id] || tags[x.id]
          ? {
              ...x,
              ...extras[x.id],
              ...tags[x.id],
              ...(x.foundDetails &&
                Object.fromEntries(
                  ['artist', 'album', 'genre', 'albumArtist']
                    .filter(
                      (k) => x[k] && !tags[x.id]?.[k] && !extras[x.id]?.[k],
                    )
                    .map((k) => [k, x[k]]),
                )),
              ...(tags[x.id]?.customCover
                ? { cover: tags[x.id].customCover, art: null }
                : {}),
            }
          : x,
      ),
    [files, cfg.demo, tags, extras],
  )
  const byid = M(() => new Map(music.map((x) => [x.id, x])), [music])
  const songs = M(() => music.filter((x) => x.type === 'song'), [music])
  const detailScan = useFindDetails(songs, scanning, setFiles, cfg.autoFind)
  const [scanTarget, setScanTarget] = S(null)
  function showScan(song = null) {
    setScanTarget(song)
    if (!detailScan.job?.running) detailScan.reset()
    setModal('findDetails')
  }
  const collections = M(() => {
    const a = groups(songs, 'album')
    const l = [
      ...lists.filter((l) => !l.example),
      ...(__VOYAGER_SAMPLES__ && cfg.demo
        ? [
            'Golden Hour',
            'Blue Waves',
            'Deep Space',
            'Polar Lights',
            'Stillness',
            'Nightfall',
          ].map((title, i) => ({
            id: 'collection' + i,
            title,
            ids: [i, (i + 2) % 6, (i + 4) % 6].map((j) => 'demo' + j),
            example: true,
          }))
        : []),
    ]
    return [
      ...a,
      ...l.map((entry) => {
        const x = entry.example
          ? lists.find((v) => v.id === entry.id) || entry
          : entry
        const items = x.ids.map((id) => byid.get(id)).filter(Boolean)
        const cover = x.customCover || x.cover || items[0]?.cover
        return {
          ...x,
          cover,
          art: cover ? null : items[0]?.art,
          items,
          type: 'playlist',
        }
      }),
    ]
  }, [lists, songs, byid, cfg.demo])
  const playlists = M(
    () => collections.filter((v) => v.type === 'playlist'),
    [collections],
  )
  const albums = M(
    () => collections.filter((v) => v.type === 'album'),
    [collections],
  )
  const catalogue =
    page === 'music' && (tab === 'catalogue' || group?.type === 'playlist')
  const editingList = playlists.find((v) => v.id === target?.id)
  const space = M(() => {
    if (page !== 'space') return []
    const raw = music.filter((x) => !root || x.root === root),
      maps = collections
        .map((x) => ({
          ...x,
          items: x.items.filter((v) => !root || v.root === root),
        }))
        .filter((x) => x.items.length)
    const base = [...raw, ...maps].filter((x) =>
      filter === 'all' ? x.type !== 'photo' : x.type === filter,
    )
    return base
  }, [music, collections, root, filter, page])
  const drawSpin = M(() => lib.spinPool(space), [space])
  const fallback = M(
    () => songs[0] || music.find((x) => x.type === 'video'),
    [music, songs],
  )
  const current =
    queue[idx] ||
    (session.pending && byid.get(session.pending.id)) ||
    (session.pending && scanning ? null : fallback)
  const x = byid.get(current?.id) || current
  const video = x?.type === 'video'
  const discordStatus = useDiscord(cfg, m, track, x, modal === 'vault')
  const listening = big && !video
  const albumView = listening && visual === 'album'
  const tone = useCoverTone(
    (listening || catalogue || pop) && x && !video ? artwork(x) : null,
  )
  const parsed = M(() => parseLyrics(lyric), [lyric])
  const active = parsed.findLastIndex((l) => l.at <= pos)
  const isModal = (s) => modal === s
  const downloadPanelOpen = R(false)
  downloadPanelOpen.current = isModal('downloads')
  const heart = (z) =>
    setFav((old) =>
      old.includes(z.id) ? old.filter((i) => i !== z.id) : [...old, z.id],
    )
  const close = () => {
    setModal('')
    setQuery('')
    setPrivate(null)
    if (modal === 'vault') api.vault('lock')
  }
  // Only resume when returning through navigation. Opening a specific album
  // or song from Space must always follow that explicit selection.
  React.useLayoutEffect(() => {
    if (page !== 'music') return
    if (restoringMusic.current)
      mainArea.current.scrollTop = restoringMusic.current.scroll
    restoringMusic.current = null
    musicVisit.current = null
  }, [page])
  function navigate(p) {
    focusMedia('')
    if (page === 'music' && p !== 'music') {
      musicVisit.current = {
        tab,
        group:
          catalogue && group
            ? {
                id: group.id,
                type: group.type,
                songId: group.songId,
                origin: group.origin,
              }
            : group,
        shown,
        scroll: mainArea.current.scrollTop,
        catalogue: cataloguePosition.current?.(),
      }
    }
    const visit = p === 'music' && page !== 'music' ? musicVisit.current : null
    restoringMusic.current = visit
    if (visit) setTab(visit.tab)
    roll(false)
    close()
    setDock(false)
    showTools(false)
    setBig(false)
    setPano(false)
    setGroup(visit?.group ?? null)
    setPage(p)
    show(visit?.shown ?? 60)
    setFocus(0)
    mainArea.current.scrollTo(0, 0)
  }
  function clearComp() {
    engine.clear()
    setComp([])
  }
  function openSource(item, at = 0, play = true) {
    if (!item) return
    session.detach()
    const el = m.current
    clearComp()
    el.pause()
    track.current = item
    el.src = item.src
    playEvent.current = null
    setPlayback(el, speed, cfg.keepSlowPitch)
    if (at > 0) el.currentTime = at
    seek(at)
    setDur(item.duration || 0)
    setLoop([])
    setPano(false)
    if (play) start()
  }
  function start() {
    const el = m.current
    if (!el.src) return
    engine.init(el)
    engine.ctx.resume()
    engine.update(
      sound,
      cfg.volume,
      engine.nodes.slice(1).map((n, i) => comp[i]),
    )
    el.play().catch((e) => {
      if (e.name !== 'AbortError')
        toast(
          t(
            'Unable to play this file or codec',
            'Berkas atau codec tidak dapat diputar',
          ),
        )
    })
  }
  function launch(z, items = [z], index, sourceId) {
    if (!z) return
    if (z.type === 'photo') {
      setPhoto(z)
      setEdit(false)
      setModal('photo')
      return
    }
    if (z.items) {
      sourceId = z.id
      items = z.items
      z = items[0]
      index = 0
    }
    if (!z) return
    const list = items.filter((v) => ['song', 'video'].includes(v.type))
    if (random && queue[idx] && list.some((item) => item.id === queue[idx].id))
      trail.selected(queue, idx)
    else trail.clear()
    queueSource.current = sourceId
    setQ(list)
    setIdx(
      index != null && list[index] === z
        ? index
        : Math.max(
            0,
            list.findIndex((v) => v.id === z.id),
          ),
    )
    openSource(z, z.type === 'video' ? resume.current[z.id] || 0 : 0)
    setBig(z.type === 'video')
    close()
  }
  function toggle() {
    if (!x) return
    if (!queue.length) launch(x, video ? [x] : songs)
    else if (m.current.paused) start()
    else m.current.pause()
  }
  function applySleep(minutes) {
    if (minutes === 'end') setLoop([])
    setSleep(
      typeof minutes === 'number' ? Date.now() + minutes * 60000 : minutes,
    )
    close()
    toast(
      minutes === null
        ? t('Sleep timer canceled', 'Timer tidur dibatalkan')
        : minutes === 'end'
          ? video
            ? t(
                'Stopping at the end of this video',
                'Berhenti saat video selesai',
              )
            : t(
                'Stopping at the end of this song',
                'Berhenti saat lagu selesai',
              )
          : t(`Stopping in ${minutes} min`, `Berhenti dalam ${minutes} menit`),
    )
  }
  E(() => {
    if (typeof sleep !== 'number') return
    // Use a wall-clock deadline even when playback is paused or the PC sleeps.
    const id = setInterval(() => {
      if (Date.now() < sleep) return
      m.current.pause()
      setSleep(null)
    }, 1000)
    return () => clearInterval(id)
  }, [sleep])
  async function fullscreen(enabled = !full) {
    try {
      setIdle(true)
      setFull(await api.fullscreen(enabled))
    } catch {
      toast(
        t(
          'Could not change fullscreen mode',
          'Gagal mengubah mode layar penuh',
        ),
      )
    }
  }
  E(() => {
    const stop = api.onfullscreen(setFull)
    api.fullscreen().then(setFull)
    return stop
  }, [])
  E(() => {
    if (!big || !video) setWide(false)
  }, [big, full, video])
  E(() => () => clearTimeout(clickDelay.current), [big, x?.id, full, pano])
  E(() => {
    setIdle(true)
    if (!big || !video || !full || modal) return
    let timer,
      open = false,
      lastX,
      lastY
    const hide = () => {
      clearTimeout(timer)
      open = false
      setIdle(true)
    }
    const reveal = (event) => {
      const { clientX: x, clientY: y } = event
      if (event.type === 'pointermove' && x === lastX && y === lastY) return
      lastX = x
      lastY = y
      const over = event.target.closest?.('.filmControls')
      if (!over && event.buttons) return
      const fromBottom = window.innerHeight - y
      if (!open && fromBottom > 38) return
      if (!over && fromBottom > 145) return hide()
      open = true
      clearTimeout(timer)
      setIdle(false)
      timer = setTimeout(hide, 2700)
    }
    window.addEventListener('pointermove', reveal)
    window.addEventListener('pointerdown', reveal)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', reveal)
      window.removeEventListener('pointerdown', reveal)
    }
  }, [big, video, full, modal])
  function skip(seconds) {
    const el = m.current
    if (!Number.isFinite(el.duration)) return
    const next = bound(el.currentTime + seconds, 0, el.duration)
    if (loop.length === 2 && (next < loop[0] || next >= loop[1])) setLoop([])
    jump(next)
  }
  function jump(v) {
    if (isFinite(m.current.duration))
      m.current.currentTime = bound(v, 0, m.current.duration)
  }
  const seekLine = C((seconds) => jump(seconds), [])
  function step(n, end = false) {
    const list = queue.length ? queue : songs
    if (!list.length) return
    if (end && loopMode === 2) {
      playEvent.current = null
      jump(0)
      start()
      return
    }
    if (end && idx === list.length - 1 && !loopMode && !random) return
    const i = random
      ? trail.step(list, idx, n)
      : (idx + n + list.length) % list.length
    if (random && n < 0 && i === idx) return jump(0)
    setQ(list)
    setIdx(i)
    openSource(list[i])
    if (list[i].type === 'video') setBig(true)
  }
  function enqueue(z) {
    const add = z.items || [z]
    if (!add.length) return
    queueSource.current = null
    if (!queue.length) {
      const initial = x ? [x, ...add] : add
      setQ(initial)
      setIdx(0)
      openSource(initial[0], 0, false)
    } else setQ([...queue, ...add])
    toast(t('Added to queue', 'Ditambahkan ke antrean'))
  }
  function spin() {
    if (!space.length) return
    const next = drawSpin(lastSpin.current, failed.current)
    if (!next)
      return toast(t('No playable media', 'Tidak ada media yang bisa diputar'))
    lastSpin.current = [...lastSpin.current, next.id].slice(-5)
    // A new request must also retrigger a spin when only one item matches.
    roll({ item: next })
  }
  function openSpaceItem(item) {
    if (!['photo', 'video'].includes(item.type)) return enter(item)
    transition(() => {
      navigate(item.type)
      if (item.type === 'photo') zip(true)
      else {
        setArtist('')
        setTag('')
        setArc(false)
      }
      focusMedia(item.id)
    })
  }
  async function openFolder(dir) {
    if (!(await api.openFolder(dir).catch(() => false)))
      toast(
        t(
          'Could not open this folder. Check its location.',
          'Folder tidak bisa dibuka. Periksa lokasinya.',
        ),
      )
  }
  async function rescan(refresh = false) {
    const ticket = crypto.randomUUID()
    scanTicket.current = ticket
    manualRefresh.current = refresh ? t : null
    setScanning(true)
    try {
      const dirs = await api.folders()
      if (scanTicket.current !== ticket) return
      setFolder(dirs)
      if (!refresh) setFiles([])
      await api.scan(ticket)
    } catch {
      if (scanTicket.current !== ticket) return
      manualRefresh.current = null
      setScanning(false)
      toast(t('Could not scan the library', 'Koleksi tidak bisa dipindai'))
    }
  }
  function stopScan() {
    scanTicket.current = null
    manualRefresh.current = null
    setScanning(false)
    api.scan(false)
  }
  async function choose() {
    await api.choose()
    await rescan()
  }
  async function adjust(dir, kinds) {
    await api.folders(dir, kinds)
    if (root === dir) setRoot('')
    if (queue.some((z) => z.root === dir && !kinds.includes(z.type))) {
      m.current.pause()
      m.current.removeAttribute('src')
      m.current.load()
      clearComp()
      trail.clear()
      setQ([])
      setIdx(0)
      setBig(false)
    }
    rescan()
  }
  E(() => {
    try {
      resume.current = JSON.parse(localStorage.getItem('resume')) || {}
    } catch {}
    let batchTicket,
      all = [],
      timer
    const off = api.onbatch((b) => {
      if (b.ticket && b.ticket !== scanTicket.current) return
      if (batchTicket !== b.ticket) {
        clearTimeout(timer)
        timer = null
        batchTicket = b.ticket
        all = []
      }
      if (b.items) all.push(...b.items)
      // Swap once on manual refresh so browsing and playback can continue.
      if (manualRefresh.current) {
        if (!b.done) return
        const translate = manualRefresh.current
        manualRefresh.current = null
        if (b.total != null) setFiles(all)
        all = []
        setScanning(false)
        toast(
          b.errors
            ? translate(
                'Some folders are unavailable',
                'Beberapa folder tidak tersedia',
              )
            : translate('Library refreshed', 'Koleksi diperbarui'),
        )
        return
      }
      if (b.done || all.length === 1) {
        clearTimeout(timer)
        timer = null
        const copy = all
        all = []
        setFiles((old) => old.concat(copy))
      } else if (!timer)
        timer = setTimeout(() => {
          timer = null
          const copy = all
          all = []
          if (batchTicket === scanTicket.current)
            setFiles((old) => old.concat(copy))
        }, 350)
      if (b.done) {
        setScanning(false)
        if (b.errors)
          toast(
            t('Some folders are unavailable', 'Beberapa folder tidak tersedia'),
          )
      }
    })
    const stopUpdates = api.onlibraryDelta(({ updates, removed }) => {
      setFiles((old) => {
        const next = new Map(old.map((item) => [item.id, item]))
        for (const id of removed) next.delete(id)
        for (const item of updates) next.set(item.id, item)
        return [...next.values()]
      })
    })
    const lock = api.onlock(() => {
      setPrivate(null)
      setModal((old) => (old === 'vault' ? '' : old))
    })
    rescan()
    return () => {
      clearTimeout(timer)
      off()
      stopUpdates()
      lock()
    }
  }, [])
  E(() => {
    document.documentElement.lang = cfg.lang
    document.body.classList.toggle('reduced', !!cfg.reduced)
  }, [cfg.lang, cfg.reduced])
  E(() => {
    // The scanner posts the first file separately, then batches. Wait for
    // the collection to be built, and never override a user selection.
    if (
      !cfg.history ||
      scanning ||
      !session.pending ||
      !byid.has(session.pending.id)
    )
      return
    const restored = restoreSong(session.pending, songs, collections)
    if (!restored) return
    queueSource.current = restored.source
    setQ(restored.queue)
    setIdx(restored.index)
    openSource(restored.item, restored.at, false)
  }, [cfg.history, scanning, songs, collections, byid])
  E(() => {
    if (!cfg.history) {
      session.clear()
      return
    }
    const el = m.current
    const playing = () =>
      session.playing(track.current, el, queueSource.current)
    const save = () => session.save(track.current, el, queueSource.current)
    const checkpoint = () =>
      session.save(track.current, el, queueSource.current, true)
    el.addEventListener('playing', playing)
    el.addEventListener('timeupdate', checkpoint)
    for (const name of ['pause', 'seeked', 'ended'])
      el.addEventListener(name, save)
    window.addEventListener('pagehide', save)
    if (!el.paused && el.readyState >= 3) playing()
    return () => {
      el.removeEventListener('playing', playing)
      el.removeEventListener('timeupdate', checkpoint)
      for (const name of ['pause', 'seeked', 'ended'])
        el.removeEventListener(name, save)
      window.removeEventListener('pagehide', save)
    }
  }, [cfg.history, session])
  E(() => {
    engine.update(sound, cfg.volume, comp)
  }, [sound, cfg.volume, comp])
  E(() => {
    setLyric('')
    let ok = true
    if (x?.type === 'song' || x?.type === 'video')
      api.lrc(x.id, false).then((v) => {
        if (ok)
          setLyric(localStorage.getItem('lrc-' + x.id) || v || x.words || '')
      })
    return () => {
      ok = false
    }
  }, [x?.id, x?.autoLyrics])
  E(() => {
    if (modal === 'lyrics')
      document.querySelector('.lyricActive')?.scrollIntoView({
        block: 'center',
        behavior: cfg.reduced ? 'instant' : 'smooth',
      })
  }, [active, modal])
  E(() => {
    setPlayback(m.current, speed, cfg.keepSlowPitch)
    engine.sync()
  }, [speed, cfg.keepSlowPitch])
  E(() => {
    const el = m.current
    let last = performance.now()
    const id = setInterval(() => {
      if (!track.current || el.paused || el.seeking || el.readyState < 3) {
        last = performance.now()
        return
      }
      const dt = Math.min(1, (performance.now() - last) / 1000)
      last = performance.now()
      const z = track.current
      if (!cfg.history || !cfg.volume) return
      if (z.type === 'video')
        resume.current[z.id] =
          el.currentTime > el.duration - 2 ? 0 : el.currentTime
      if (!playEvent.current)
        playEvent.current = {
          when: Date.now(),
          id: z.id,
          seconds: 0,
          title: z.title,
          artist: z.artist,
          genre: z.genre,
          type: z.type,
        }
      const event = playEvent.current
      event.seconds += dt
      event.valid = event.seconds >= Math.min(30, (el.duration || 60) / 2)
      setLog((l) =>
        [{ ...event }, ...(l[0]?.when === event.when ? l.slice(1) : l)].slice(
          0,
          6000,
        ),
      )
      if (z.type === 'video')
        localStorage.setItem('resume', JSON.stringify(resume.current))
    }, 950)
    return () => clearInterval(id)
  }, [cfg.volume, cfg.history])
  E(() => {
    if (loop.length !== 2) return
    const id = setInterval(() => {
      const el = m.current
      if (!el.paused && el.currentTime >= loop[1] - 0.012) jump(loop[0])
    }, 12)
    return () => clearInterval(id)
  }, [loop])

  const commands = R()
  commands.current = {
    toggle,
    next: () => step(1),
    prev: () => step(-1),
    closed: () => setPop(false),
    ready: () => {
      setPop(true)
      refreshPanel((n) => n + 1)
    },
    seekLine: (msg) => {
      if (msg.id === x?.id && Number.isFinite(msg.at)) jump(msg.at)
    },
  }
  E(
    () =>
      api.onsync((a) => {
        if (a?.type === 'seekLine') commands.current.seekLine(a)
        else if (
          typeof a === 'string' &&
          Object.hasOwn(commands.current, a) &&
          a !== 'seekLine'
        )
          commands.current[a]()
      }),
    [],
  )
  E(() => {
    if (pop)
      api.send({
        sheet: true,
        id: x?.id,
        parsed: video ? [] : parsed,
        plain: video || parsed.length ? '' : lyric,
      })
  }, [pop, x?.id, video, parsed, lyric, panelRevision])
  E(() => {
    if (!pop) return
    api.send({
      id: x?.id,
      tone,
      active,
      title: x?.title,
      artist: x?.artist,
      art: x?.art,
      cover: x?.cover,
      video,
      playing,
      progress: pos / (dur || 1),
      cfg,
    })
  }, [pop, x, playing, pos, active, tone, cfg, panelRevision])
  E(() => {
    if (!pop || !video) return
    const c = document.createElement('canvas')
    c.width = 480
    c.height = 270
    const ctx = c.getContext('2d')
    const timer = setInterval(() => {
      const v = m.current
      if (!v.videoWidth) return
      const s = Math.min(480 / v.videoWidth, 270 / v.videoHeight),
        w = v.videoWidth * s,
        h = v.videoHeight * s
      ctx.clearRect(0, 0, 480, 270)
      ctx.drawImage(v, (480 - w) / 2, (270 - h) / 2, w, h)
      api.send({ frame: c.toDataURL('image/jpeg', 0.74) })
    }, 50)
    return () => clearInterval(timer)
  }, [pop, video])
  E(() => {
    function key(e) {
      if (e.key === 'F11') {
        e.preventDefault()
        if (!e.repeat) fullscreen()
        return
      }
      if (e.key === 'Escape') {
        if (e.defaultPrevented || e.repeat || e.isComposing) return
        if (document.querySelector('select:open, .rateMenu:popover-open'))
          return
        if (modal === 'photo' && edit) setEdit(false)
        else if (modal) close()
        else if (dock) setDock(false)
        else if (full) fullscreen(false)
        else if (wide) setWide(false)
        else if (big) setBig(false)
        else if (group) backFromGroup()
        else if (page === 'photo' && zipped && pics.length) showGallery()
        else if (page !== 'lobby') route('lobby')
        return
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'k' && modal !== 'vault') {
        e.preventDefault()
        if (catalogue && !big && !modal)
          document.querySelector('.catSearch input')?.focus()
        else setModal('search')
        return
      }
      if (
        big &&
        !modal &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'f'
      ) {
        e.preventDefault()
        if (!e.repeat) fullscreen()
        return
      }
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
      if (
        modal === 'photo' &&
        !edit &&
        ['ArrowLeft', 'ArrowRight'].includes(e.key)
      )
        return cyclePhoto(e.key === 'ArrowLeft' ? -1 : 1)
      if (modal) return

      if (e.key.toLowerCase() === 'm' && !e.ctrlKey) {
        toggleDock()
        return
      }
      if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
        e.preventDefault()
        toggle()
      }
      if (big && e.key === 'ArrowRight') skip(5)
      if (big && e.key === 'ArrowLeft') skip(-5)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  function cyclePhoto(n) {
    if (pics.length)
      setPhoto(
        pics[
          (pics.findIndex((v) => v.id === photo.id) + n + pics.length) %
            pics.length
        ],
      )
  }
  function editItem(z, e, remove) {
    if (!z) return
    e?.preventDefault()
    setTarget(z)
    if (z.type !== 'song') return setModal('tags')
    const rect = (
      e?.currentTarget || document.activeElement
    )?.getBoundingClientRect()
    setAnchor({
      x: e?.clientX || rect?.right || innerWidth / 2,
      y: e?.clientY || rect?.bottom || innerHeight / 2,
      remove,
    })
    setModal('songMenu')
  }
  function rememberRecording({ next, extra }) {
    setFiles((old) => [...old.filter((v) => v.id !== next.id), next])
    if (extra && Object.keys(extra).length)
      setExtras((old) => ({ ...old, [next.id]: { ...old[next.id], ...extra } }))
    api.folders().then(setFolder)
  }
  async function commitSong(item, version, saved, resumePlayback) {
    const id = item.id
    const replacement = saved && (byid.get(saved.next.id) || saved.next)
    const current = track.current?.id === id
    const wasPlaying = resumePlayback || !m.current.paused,
      at = m.current.currentTime
    if (current) {
      m.current.pause()
      m.current.removeAttribute('src')
      m.current.load()
    }
    if (current || comp.some((z) => z.id === id)) clearComp()
    const result = await api
      .songTool('trash', {
        id,
        version,
        replacement: replacement?.id,
        replacementVersion: saved?.version,
      })
      .catch(() => null)
    if (!result?.ok) {
      if (current) openSource(item, at, wasPlaying)
      return false
    }
    session.replace(id, replacement)
    const changeIds = (ids) =>
      ids.flatMap((v) => (v !== id ? [v] : replacement ? [replacement.id] : []))
    const changeItems = (items) =>
      items.flatMap((v) =>
        v.id !== id ? [v] : replacement ? [replacement] : [],
      )
    setFiles((old) => old.filter((v) => v.id !== id))
    setLists((old) =>
      old.map((list) =>
        list.ids.includes(id) ? { ...list, ids: changeIds(list.ids) } : list,
      ),
    )
    setFav((old) => [...new Set(changeIds(old))])
    setGroup((old) =>
      old?.items
        ? {
            ...old,
            items: changeItems(old.items),
            ...(old.ids ? { ids: changeIds(old.ids) } : {}),
          }
        : old,
    )
    if (queue.some((v) => v.id === id)) {
      const next = changeItems(queue)
      const nextIdx = Math.max(
        0,
        Math.min(changeItems(queue.slice(0, idx)).length, next.length - 1),
      )
      trail.clear()
      setQ(next)
      setIdx(nextIdx)
      if (current && next.length) openSource(next[nextIdx], 0, wasPlaying)
      else if (current) {
        track.current = null
        playEvent.current = null
        setBig(false)
        seek(0)
        setDur(0)
      }
    }
    close()
    toast(
      replacement
        ? t('Recording replaced', 'Rekaman diganti')
        : t('Song moved to the Recycle Bin', 'Lagu dipindahkan ke Recycle Bin'),
    )
    return true
  }
  function changeList(list, changes, move) {
    // Follow edits only if the queue still represents this exact playlist.
    if (
      changes.ids &&
      queueSource.current === list.id &&
      queue.length === list.items.length &&
      queue.every((v, i) => v.id === list.items[i].id)
    ) {
      const next = changes.ids.map((id) => byid.get(id)).filter(Boolean)
      let at = idx
      if (move) {
        const { from, to } = move
        if (from === idx && to == null) {
          next.splice(idx, 0, queue[idx])
          queueSource.current = null
        } else if (idx === from) at = to
        else if (from < idx && (to == null || to >= idx)) at--
        else if (from > idx && to != null && to <= idx) at++
      }
      setQ(next)
      setIdx(at)
    }
    setLists((old) => {
      const existing = old.find((v) => v.id === list.id)
      const updated = {
        ...(existing || {
          id: list.id,
          title: list.title,
          ids: list.ids,
          example: !!list.example,
        }),
        ...changes,
      }
      return existing
        ? old.map((v) => (v === existing ? updated : v))
        : [...old, updated]
    })
  }
  function originalArt(z) {
    if (z.type === 'playlist') {
      const cover = lists.find((l) => l.id === z.id)?.cover
      return cover ? { cover } : z.items[0] || { type: 'playlist' }
    }
    const file =
      files.find((v) => v.id === z.id) || demo.find((v) => v.id === z.id)
    return file ? { ...file, ...extras[z.id] } : z
  }
  function details(z) {
    setTarget(z)
    setModal('tags')
  }
  function newList(song = null) {
    setTarget(song)
    setModal('list')
  }
  function deleteList(list) {
    if (list.example) return
    setTarget(list)
    setModal('deletePlaylist')
  }
  function sub(z) {
    return z?.items
      ? z.items.length + ' ' + t('tracks', 'lagu')
      : z?.artist || z?.folder || names[z?.type] || ''
  }
  function openCatalogue(selection) {
    const origin = { page, tab, scroll: mainArea.current.scrollTop }
    close()
    roll(false)
    transition(() => {
      setPage('music')
      setTab('catalogue')
      setGroup({ ...selection, origin })
      setBig(false)
      mainArea.current.scrollTop = 0
    }, catalogue && !big)
  }
  function backFromGroup() {
    const origin = group?.origin
    transition(
      () => {
        if (origin) {
          if (origin.page === 'music' && origin.tab === 'album')
            albumScroll.current = origin.scroll
          setTab(origin.tab)
          setPage(origin.page)
        }
        setGroup(null)
      },
      catalogue &&
        (!origin
          ? tab === 'catalogue'
          : origin.page === 'music' && origin.tab === 'catalogue'),
    )
  }
  function openSong(song) {
    if (page === 'space') launch(lib.songCollection(song, songs))
    else if (!playing && (!queue.length || x?.id !== song.id)) {
      queueSource.current = null
      trail.clear()
      setQ(lib.songCollection(song, songs).items)
      setIdx(0)
      openSource(song, 0, false)
    }
    if (page === 'music') lastDisc.current = song.id
    openCatalogue({ type: 'artist', songId: song.id })
  }
  function enter(z) {
    if (page === 'space' && z.type === 'song') return openSong(z)
    if (z.type === 'album' || (page === 'space' && z.items))
      return openCatalogue({ type: z.type, id: z.id })
    if (z.items) {
      close()
      transition(() => {
        if (z.type === 'playlist' && page !== 'music') {
          setPage('music')
          setTab('catalogue')
        }
        setGroup(z)
        setBig(false)
        show(60)
        mainArea.current.scrollTop = 0
      })
    } else launch(z)
  }
  const types = {
    song: Music,
    video: Film,
    playlist: ListMusic,
    album: Disc3,
    photo: Image,
    artist: Headphones,
    genre: Layers,
  }
  function showGallery() {
    focusMedia('')
    mainArea.current.scrollTop = 0
    zip(false)
  }
  const photoDate = M(
    () =>
      new Intl.DateTimeFormat(t('en-US', 'id-ID'), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    [cfg.lang],
  )
  function card(z, options = {}) {
    const I = types[z.type]
    return (
      <article
        key={z.id}
        onContextMenu={(e) => !z.items && editItem(z, e)}
        className={'card ' + (picked.includes(z.id) ? 'chosen' : '')}
      >
        <button
          className="poster"
          aria-label={z.title}
          onClick={() => enter(z)}
        >
          <Art x={z}>
            {options.badge && (
              <span className="badge">
                <I size={13} />
                {names[z.type]}
              </span>
            )}
            {z.type === 'video' && z.duration > 0 && (
              <small className="duration">{time(z.duration)}</small>
            )}
            <span className="hoverPlay">
              {z.type === 'photo' ? (
                <Expand />
              ) : z.items ? (
                <ArrowUpRight />
              ) : (
                <Play fill="currentColor" />
              )}
            </span>
          </Art>
        </button>
        <div className="cardInfo">
          <button onClick={() => enter(z)} className="text" title={z.title}>
            <b>{z.title}</b>
            <small>
              {z.type === 'photo' && z.taken
                ? photoDate.format(z.taken)
                : sub(z)}
            </small>
          </button>
          {z.type === 'photo' ? (
            <>
              <Icon
                icon={Ellipsis}
                label={t('Edit details', 'Edit detail')}
                onClick={() => details(z)}
              />
              <Icon
                icon={picked.includes(z.id) ? Check : Square}
                className="photoPick"
                aria-pressed={picked.includes(z.id)}
                active={picked.includes(z.id)}
                label={t('Select for PDF', 'Pilih untuk PDF')}
                onClick={() =>
                  pick((p) =>
                    p.includes(z.id)
                      ? p.filter((i) => i !== z.id)
                      : [...p, z.id],
                  )
                }
              />
            </>
          ) : !options.badge && !z.items ? (
            <Icon
              icon={z.type === 'video' ? Tag : Ellipsis}
              label={t('More', 'Lainnya')}
              onClick={(e) => editItem(z, e)}
            />
          ) : null}
        </div>
      </article>
    )
  }
  function trackRow(z, i, arr, actions = false) {
    const on = z.id === x?.id && playing
    return (
      <div
        className={'track ' + (on ? 'current' : '')}
        key={z.id + i}
        onContextMenu={(e) => !z.items && editItem(z, e)}
      >
        <button
          className="item"
          onClick={() => (z.items ? enter(z) : launch(z, arr, i))}
        >
          <Art x={z} />
          <span className="text">
            <b>{z.title}</b>
            <small>{sub(z)}</small>
          </span>
        </button>
        <small className="albumName">{z.album || names[z.type]}</small>
        <small>{z.duration ? time(z.duration) : ''}</small>
        {actions ? (
          <>
            <Icon
              icon={ArrowUp}
              label={t('Move up', 'Naikkan')}
              disabled={i <= idx + 1}
              onClick={() => {
                const l = queue.slice()
                ;[l[i], l[i - 1]] = [l[i - 1], l[i]]
                setQ(l)
              }}
            />
            <Icon
              icon={X}
              disabled={i === idx}
              label={t('Remove', 'Hapus')}
              onClick={() => {
                setQ(queue.filter((_, j) => j !== i))
                if (i < idx) setIdx(idx - 1)
              }}
            />
          </>
        ) : (
          <>
            {z.type !== 'photo' && (
              <Icon
                icon={Heart}
                fill={fav.includes(z.id)}
                active={fav.includes(z.id)}
                label={t('Favorites', 'Favorit')}
                onClick={() => heart(z)}
              />
            )}
            {z.type === 'song' || z.type === 'video' ? (
              <Icon
                icon={Ellipsis}
                label={t('More', 'Lainnya')}
                onClick={(e) => editItem(z, e)}
              />
            ) : null}
          </>
        )}
      </div>
    )
  }
  const years = [
    ...new Set([
      new Date().getFullYear(),
      ...log.map((l) => new Date(l.when).getFullYear()),
    ]),
  ].sort((a, b) => b - a)
  const events = log.filter(
      (l) => new Date(l.when).getFullYear() === historyYear,
    ),
    heard = events.filter((l) => l.type === 'song')
  function top(prop) {
    const entries = new Map()
    for (const l of heard)
      for (const k of (l[prop] || '').split(', ').filter(Boolean)) {
        if (!entries.has(k))
          entries.set(k, {
            key: k,
            name: prop === 'id' ? l.title : k,
            secs: 0,
            count: 0,
          })
        const r = entries.get(k)
        r.secs += l.seconds / l[prop].split(', ').length
        r.count += Number(l.valid)
      }
    return [...entries.values()]
      .sort(
        (a, b) =>
          (prop === 'id' ? b.count - a.count : 0) ||
          b.secs - a.secs ||
          a.name.localeCompare(b.name),
      )
      .filter((l) => prop !== 'id' || l.count)
      .slice(0, 5)
  }
  const stats = page === 'history' ? top('id') : []
  const allVideos = M(() => music.filter((z) => z.type === 'video'), [music])
  const videoList = M(
    () =>
      allVideos.filter(
        (z) =>
          (!artistFilter || z.artist === artistFilter) &&
          (!tagFilter || z.tags?.includes(tagFilter)),
      ),
    [allVideos, artistFilter, tagFilter],
  )
  const musicList = M(
    () =>
      tab === 'fav'
        ? music.filter((x) => fav.includes(x.id))
        : tab === 'song' || tab === 'catalogue'
          ? songs
          : ['artist', 'genre'].includes(tab)
            ? groups(songs, tab)
            : collections.filter((g) => g.type === tab),
    [tab, music, songs, fav, collections],
  )
  const pics = M(
    () =>
      music
        .filter((z) => z.type === 'photo')
        .sort((a, b) => (b.taken || 0) - (a.taken || 0)),
    [music],
  )
  const results = M(
    () =>
      modal !== 'search'
        ? []
        : [...music, ...collections]
            .filter((z) =>
              [
                z.title,
                z.artist,
                z.name,
                z.folder,
                z.album,
                z.genre,
                ...(z.tags || []),
              ].some((v) =>
                v?.toLowerCase().includes(query.toLowerCase().trim()),
              ),
            )
            .slice(0, 120),
    [music, collections, query, modal],
  )
  const view =
    group?.items?.map((v) => byid.get(v.id) || v) ||
    (page === 'music' ? musicList : page === 'video' ? videoList : pics)
  const listView = group || (page === 'music' && ['song', 'fav'].includes(tab))
  const scrollBy = (dir) =>
    row.current?.scrollBy({
      left: dir * (row.current.clientWidth * 0.66),
      behavior: cfg.reduced ? 'instant' : 'smooth',
    })
  const addFolder = (
    <button className="pill" onClick={choose}>
      <FolderPlus />
      {t('Add folder', 'Tambah folder')}
    </button>
  )
  const rateControl = (
    <SpeedControl
      speed={speed}
      change={setSpeed}
      {...{ video, cfg, pref, t }}
    />
  )
  const box = video && big && pano === 'box'
  const sphere = pano === 180 || pano === 360
  const blendFrames = video && big && speed < 1 && cfg.smoothVideo !== false
  const nothing = (
    <div className="empty">
      <Folder size={40} />
      <h3>{t('No media here yet', 'Belum ada media di sini')}</h3>
      {addFolder}
    </div>
  )
  const spinButton = (
    <button
      className="pill primary"
      onClick={() => {
        close()
        spin()
      }}
      disabled={!space.length}
      aria-busy={!!rolling}
    >
      <Shuffle size={19} />
      {t('Spin random', 'Putar acak')}
    </button>
  )
  const overlayLaunch = (
    <button
      className="floatLaunch icon"
      aria-label="Floating Lyric"
      data-running={!!overlayTarget}
      aria-haspopup="dialog"
      title={
        overlayTarget
          ? t('Floating Lyric is on', 'Floating Lyric aktif')
          : 'Floating Lyric'
      }
      onClick={() => setModal('floatingLyric')}
    >
      <Captions size={19} />
      <span>Floating Lyric</span>
    </button>
  )
  const overlayEntry = (
    <button className="floatEntry" onClick={() => setModal('floatingLyric')}>
      <Captions size={19} /> Floating Lyric
      <span className="status">
        {overlayTarget ? t('On', 'Aktif') : t('Set up', 'Atur')}
      </span>
      <ChevronRight size={15} />
    </button>
  )
  const actions = (
    <>
      <Icon
        active={!!lyric}
        icon={Mic2}
        label={t('Lyrics', 'Lirik')}
        onClick={() => setModal('lyrics')}
      />
      {!video && overlayLaunch}
      <Icon
        icon={SlidersHorizontal}
        label={t('Audio settings', 'Pengaturan audio')}
        onClick={() => setModal('audio')}
      />
      <Icon
        icon={ListMusic}
        label={t('Queue', 'Antrean')}
        onClick={() => setModal('queue')}
      />
      <Icon
        icon={PictureInPicture2}
        label={t('Floating panel', 'Panel melayang')}
        active={pop}
        onClick={async () => setPop(await api.pop(cfg.corner, cfg.pin))}
      />
      {video && big ? (
        <Icon
          icon={wide || full ? Minimize2 : Maximize2}
          label={
            wide && !full
              ? t('Restore video size', 'Kembalikan ukuran video')
              : t('Fit to window', 'Paskan ke jendela')
          }
          aria-pressed={wide || full}
          onClick={() => {
            if (full) {
              fullscreen(false)
              setWide(true)
            } else setWide(!wide)
          }}
        />
      ) : (
        <Icon
          icon={big ? Minimize2 : Maximize2}
          label={t('Now playing', 'Sedang diputar')}
          onClick={() => setBig(!big)}
        />
      )}
    </>
  )
  const special =
    page === 'music' && !compact && ['song', 'playlist', 'album'].includes(tab)
  const immersive =
    !group &&
    (page === 'lobby' ||
      page === 'space' ||
      special ||
      page === 'video' ||
      page === 'photo')
  const light = immersive && !big && page === 'space' && !spaceDark
  const toggleDock = () => {
    if (page !== 'lobby' || big) transition(() => navigate('lobby'))
    else setDock(!dock)
  }
  const route = (p) => {
    setDock(false)
    transition(() => navigate(p))
  }
  const mainTools = {
    t,
    api,
    choose,
    nav,
    route,
    page,
    toggleDock,
    now: () => {
      if (!x) {
        route('music')
        return
      }
      if (!queue.length) launch(x, video ? [x] : songs)
      setBig(true)
    },
  }
  const listTabs = {
    song: t('Songs', 'Lagu'),
    album: 'Album',
    playlist: 'Playlist',
    artist: names.artist,
    genre: 'Genre',
    fav: t('Favorites', 'Favorit'),
  }
  const transition = (change, panelOnly = false) => {
    if (
      cfg.reduced ||
      !document.startViewTransition ||
      window.matchMedia('(prefers-reduced-motion:reduce)').matches
    )
      return change()
    const update = () => flushSync(change)
    if (panelOnly)
      document.startViewTransition({ update, types: ['catalogue'] })
    else document.startViewTransition(update)
  }
  const switchTab = (v) => {
    if (tab === v && !group && !compact && v !== 'catalogue') return
    transition(
      () => {
        setGroup(null)
        setTab(v)
        compactSet(false)
        setFocus(0)
        show(60)
        mainArea.current.scrollTo(0, 0)
      },
      catalogue && v === 'catalogue',
    )
  }
  const canPlay = !!x
  const sleepButton = (
    <Icon
      icon={MoonStar}
      size={17}
      className="sleepButton"
      active={!!sleep}
      aria-pressed={!!sleep}
      label={t('Sleep timer', 'Timer tidur')}
      onClick={() => {
        notify('')
        setModal('sleep')
      }}
    />
  )
  return (
    <div
      className={
        'app ' +
        (modal === 'vault' ? 'vaultMode ' : '') +
        (page === 'music' && !big ? 'musicScreen ' : '') +
        (page === 'photo' && !big ? 'photoScreen ' : '') +
        (catalogue && !big ? 'catalogScreen ' : '') +
        (light ? 'day ' : '') +
        (immersive ? 'immersive ' : '') +
        (big ? 'largeView ' : '') +
        (listening ? 'listening ' : '') +
        (big && full ? 'playbackFull ' : '') +
        (wide ? 'videoWide ' : '') +
        (full && idle ? 'controlsIdle ' : '')
      }
      style={
        listening || (catalogue && !big) ? { '--cover-tone': tone } : undefined
      }
    >
      <header className="shellBar">
        <button
          className="brand"
          onClick={modal === 'vault' ? close : toggleDock}
          title={
            page === 'lobby' && !big
              ? t('Lobby menu · M', 'Menu lobi · M')
              : t('Back · Esc / Lobby · M', 'Kembali · Esc / Lobi · M')
          }
          aria-label="Voyager"
        >
          <Mark />
          <span>Voyager</span>
          <ChevronDown size={14} />
        </button>
        {page === 'music' && !big && (
          <MusicNav
            {...{
              tab,
              group,
              compact,
              switchTab,
              t,
              listTabs,
              view,
              navigatorRef,
              enter,
            }}
          />
        )}
        {dock && (
          <div className="quickNav">
            {Object.entries(nav).map(([k, v]) => (
              <button key={k} onClick={() => route(k)}>
                {v}
              </button>
            ))}
          </div>
        )}
        <div className={'barActions ' + (page === 'lobby' ? 'bare' : '')}>
          {page === 'space' && !group && !big && (
            <>
              {spinButton}
              <div className="spaceFilters">
                {folder.length > 0 && (
                  <select
                    aria-label="Folder"
                    className="folderPicker"
                    title={root || t('All folders', 'Semua folder')}
                    value={root}
                    disabled={!!rolling}
                    onChange={(e) => setRoot(e.target.value)}
                  >
                    <button type="button">
                      <selectedcontent />
                    </button>
                    <option value="">
                      <FolderOpen size={15} aria-hidden="true" />
                      <span>{t('All folders', 'Semua folder')}</span>
                    </option>
                    {folder.map((f) => (
                      <option key={f.dir} value={f.dir} title={f.dir}>
                        <Folder size={15} aria-hidden="true" />
                        <span>
                          {f.dir.split(/[\\/]/).filter(Boolean).pop() || f.dir}
                          <small>{f.dir}</small>
                        </span>
                      </option>
                    ))}
                  </select>
                )}
                <select
                  aria-label={t('Media type', 'Jenis media')}
                  value={filter}
                  disabled={!!rolling}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <button type="button">
                    <selectedcontent />
                  </button>
                  <option value="all">
                    <Grid2X2 size={15} aria-hidden="true" />
                    <span>{t('All media', 'Semua media')}</span>
                  </option>
                  {Object.entries({
                    song: Music,
                    video: Film,
                    album: Disc3,
                    playlist: ListMusic,
                    photo: Image,
                  }).map(([k, Glyph]) => (
                    <option key={k} value={k}>
                      <Glyph size={15} aria-hidden="true" />
                      <span>{names[k]}</span>
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
          {page === 'music' && !group && !big && !catalogue && (
            <>
              <Icon
                icon={Plus}
                label={t('New playlist', 'Playlist baru')}
                onClick={() => {
                  setTarget(null)
                  setModal('list')
                }}
              />
              <Icon
                icon={compact ? Disc3 : ListMusic}
                label={t('Change view', 'Ganti tampilan')}
                onClick={() => transition(() => compactSet(!compact))}
              />
            </>
          )}
          {page === 'music' && !big && (
            <Icon
              icon={Sparkles}
              active={detailScan.job?.running}
              label={t('Auto-find details', 'Cari detail otomatis')}
              onClick={() => showScan()}
            />
          )}
          {(page === 'music' || transfer || (big && !video)) && (
            <Icon
              className={'downloadButton' + (transfer ? ' downloading' : '')}
              icon={transfer ? LoaderCircle : Download}
              active={!!transfer}
              label={t('Download music', 'Unduh musik')}
              onClick={() => setModal('downloads')}
            />
          )}
          {page === 'video' && !big && (
            <>
              <button onClick={() => transition(() => setArc(!arc))}>
                {arc ? 'Casual' : 'Slide'} <GalleryHorizontalEnd size={16} />
              </button>
              <Icon
                icon={Tag}
                label={t('Filter', 'Filter')}
                onClick={() => setModal('filters')}
              />
              <Icon
                icon={Lock}
                label="Vault"
                className="vaultKey"
                aria-pressed={modal === 'vault'}
                title={
                  modal === 'vault'
                    ? t('Lock and leave', 'Kunci dan keluar')
                    : 'Vault'
                }
                onClick={() => {
                  if (modal === 'vault') return close()
                  m.current.pause()
                  api.vault('lock').then(() => setModal('vault'))
                }}
              />
            </>
          )}
          {page === 'photo' &&
            !big &&
            pics.length > 0 &&
            (zipped ? (
              <button
                className="galleryReturn"
                onClick={() => transition(showGallery)}
              >
                <ArrowLeft size={16} />
                {t('Back to gallery', 'Kembali ke galeri')}
                <kbd aria-hidden="true">Esc</kbd>
              </button>
            ) : (
              <Icon
                icon={Grid2X2}
                label={t('Photo grid', 'Kisi foto')}
                onClick={() => transition(() => zip(true))}
              />
            ))}
          {!big && ['space', 'music', 'video', 'photo'].includes(page) && (
            <Icon
              className="refreshLibrary"
              icon={RefreshCw}
              label={t('Refresh library', 'Segarkan koleksi')}
              aria-busy={scanning}
              disabled={scanning}
              onClick={() => rescan(true)}
            />
          )}
          <Icon
            icon={FolderPlus}
            label={t('Add folder', 'Tambah folder')}
            onClick={choose}
          />
          <Icon
            icon={Search}
            label={t('Search', 'Cari')}
            onClick={() => setModal('search')}
          />
          {(sleep ||
            (canPlay && (page !== 'lobby' || big || queue.length > 0))) &&
            sleepButton}
          <Icon
            icon={Settings}
            label={t('Settings', 'Pengaturan')}
            onClick={() => setModal('settings')}
          />
          <div className="win">
            <Icon
              icon={Minus}
              size={16}
              label={t('Minimize', 'Minimalkan')}
              onClick={() => api.window('min')}
            />
            <Icon
              icon={Square}
              size={12}
              label={t('Maximize', 'Maksimalkan')}
              onClick={() => api.window('max')}
            />
            <Icon
              icon={X}
              size={16}
              label={t('Close', 'Tutup')}
              onClick={() => api.window('close')}
            />
          </div>
        </div>
      </header>
      {page === 'lobby' && !big && (
        <Dock
          {...mainTools}
          setModal={(v) => {
            setDock(false)
            setModal(v)
          }}
        />
      )}
      {modal === 'filters' && (
        <Modal title="Filter" close={close}>
          {[
            [
              artistFilter,
              setArtist,
              allVideos.map((v) => v.artist),
              names.artist,
            ],
            [
              tagFilter,
              setTag,
              allVideos.flatMap((v) => v.tags || []),
              t('Other tags', 'Tag lainnya'),
            ],
          ].map(([val, set, opt, name]) => (
            <label key={name} className="row">
              {name}
              <select value={val} onChange={(e) => set(e.target.value)}>
                <option value="">{t('All', 'Semua')}</option>
                {[...new Set(opt.filter(Boolean))].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          <button className="pill primary" onClick={close}>
            {t('Apply', 'Terapkan')}
          </button>
        </Modal>
      )}
      {immersive && !big && page !== 'lobby' && (
        <aside
          className={'access ' + (tools ? 'open' : '')}
          onMouseLeave={() => showTools(false)}
        >
          <button
            className="menuHandle"
            onClick={toggleDock}
            title={t('Lobby menu', 'Menu lobi')}
          >
            <Grid2X2 size={16} />
          </button>
          {canPlay && (
            <button
              className="menuHandle"
              title={x.title}
              onClick={() => showTools(true)}
              onMouseEnter={() => showTools(true)}
            >
              {playing ? <AudioLines size={17} /> : <Headphones size={17} />}
            </button>
          )}
          {tools && canPlay && (
            <div className="popTransport">
              <Icon
                icon={SkipBack}
                label={t('Previous', 'Sebelumnya')}
                onClick={() => step(-1)}
              />
              <Icon
                icon={playing ? Pause : Play}
                label={playing ? t('Pause', 'Jeda') : t('Play', 'Putar')}
                onClick={toggle}
              />
              <Icon
                icon={SkipForward}
                label={t('Next', 'Berikutnya')}
                onClick={() => step(1)}
              />
              <span className="text">
                <b>{x.title}</b>
                <Slider label="Seek" max={dur} value={pos} onChange={jump} />
              </span>
              {actions}
            </div>
          )}
        </aside>
      )}
      <main ref={mainArea} hidden={big} className={immersive ? 'full' : ''}>
        {page === 'lobby' ? null : page === 'space' &&
          !group &&
          !music.length ? (
          nothing
        ) : page === 'space' && !group ? (
          <CardSphere
            items={space}
            {...{ t, rolling, spin, artwork, sub, names, choose }}
            enter={openSpaceItem}
            poolKey={root + '|' + filter}
            dark={spaceDark}
            onThemeChange={(mode) => setSpaceDark(mode === 'dark')}
            lang={cfg.lang}
            reduced={cfg.reduced}
            onFinish={() => roll(false)}
          />
        ) : catalogue ? (
          <Catalogue
            empty={nothing}
            positionRef={cataloguePosition}
            initialPosition={restoringMusic.current?.catalogue}
            queueId={queueSource.current}
            {...{
              t,
              Art,
              songs,
              albums,
              group,
              launch,
              x,
              playing,
              toggle,
              heart,
              fav,
              time,
              log,
              lyric,
              parsed,
              active,
              shuffle,
              random,
              choose,
              byid,
            }}
            lists={playlists}
            back={backFromGroup}
            browse={(change) => transition(change, true)}
            open={(v) => {
              setGroup(v)
              setTab('catalogue')
            }}
            newList={() => newList()}
            change={changeList}
            drop={deleteList}
            add={(l) => {
              setTarget(l)
              setModal('addSongs')
            }}
            edit={details}
            menu={editItem}
            seek={seekLine}
            reduced={cfg.reduced}
            lyrics={() => setModal('lyrics')}
            overlayLaunch={overlayLaunch}
            now={() => setBig(true)}
          />
        ) : special && !group && view.length > 0 ? (
          tab === 'album' ? (
            <PopupView
              items={view}
              {...{ t, enter, shown, show, sub, names, mainArea, albumScroll }}
              title={t('Albums', 'Album')}
            />
          ) : (
            <MusicView
              key={tab + view.length}
              navigatorRef={navigatorRef}
              {...{
                t,
                view,
                enter,
                openSong,
                lastDisc,
                lastFan,
                tab,
                time,
                sub,
                editItem,
                switchTab,
                cfg,
              }}
            />
          )
        ) : page === 'video' && videoList.length ? (
          <VideoView
            {...{ t, launch, arc, editItem, videoList, sub }}
            target={libraryTarget}
          />
        ) : page === 'photo' && !zipped && pics.length ? (
          <Gallery
            items={pics}
            {...{ t, choose, launch }}
            grid={() => transition(() => zip(true))}
          />
        ) : (
          <section className={page === 'photo' ? 'page photoPage' : 'page'}>
            <div className="top">
              <h1>
                {group && (
                  <Icon
                    label={t('Back', 'Kembali')}
                    icon={ArrowLeft}
                    onClick={() => transition(() => setGroup(null))}
                  />
                )}
                {group?.title || nav[page]}
                {page === 'photo' && !group && (
                  <small>{pics.length.toLocaleString(cfg.lang)}</small>
                )}
              </h1>
              <div className="buttons">
                {group ? (
                  <>
                    <button
                      className="pill primary"
                      disabled={!view.length}
                      onClick={() => launch(group)}
                    >
                      <Play />
                      {t('Play', 'Putar')}
                    </button>
                    {group.type === 'playlist' && !group.example && (
                      <Icon
                        icon={Trash2}
                        label={t('Delete playlist', 'Hapus playlist')}
                        onClick={() => deleteList(group)}
                      />
                    )}
                  </>
                ) : page === 'history' ? (
                  <>
                    <div className="historyYear">
                      <select
                        aria-label={t('History year', 'Tahun riwayat')}
                        value={historyYear}
                        onChange={(e) => setYear(+e.target.value)}
                      >
                        <button type="button">
                          <CalendarDays size={16} aria-hidden="true" />
                          <selectedcontent />
                        </button>
                        {years.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Icon
                      icon={Trash2}
                      label={t('Clear history', 'Hapus riwayat')}
                      onClick={() => {
                        if (
                          confirm(
                            t('Clear all history?', 'Hapus semua riwayat?'),
                          )
                        ) {
                          setLog([])
                          session.clear()
                          setYear(new Date().getFullYear())
                          playEvent.current = null
                          resume.current = {}
                          localStorage.removeItem('resume')
                        }
                      }}
                    />
                  </>
                ) : (
                  <>
                    {page === 'video' && (
                      <button
                        className="pill"
                        onClick={() => {
                          m.current.pause()
                          api.vault('lock').then(() => setModal('vault'))
                        }}
                      >
                        <Lock />
                        Vault
                      </button>
                    )}
                    {page === 'music' && (
                      <button
                        className="pill"
                        onClick={() => {
                          setTarget(null)
                          setModal('list')
                        }}
                      >
                        <Plus />
                        Playlist
                      </button>
                    )}
                    {page === 'photo' && (
                      <>
                        <button
                          className="pill"
                          onClick={async () => {
                            try {
                              const imgs = await pdfImages(t)
                              if (imgs) {
                                setPhoto(imgs[0])
                                pick([])
                                setTarget(imgs)
                                setModal('pages')
                              }
                            } catch (e) {
                              console.error(e.stack)
                              toast(
                                t('Cannot open PDF', 'PDF tidak dapat dibuka'),
                              )
                            }
                          }}
                        >
                          <FileImage />
                          PDF → PNG
                        </button>
                        <button
                          className="pill"
                          disabled={!picked.length}
                          onClick={() => {
                            setTarget(
                              picked.map((k) => byid.get(k)).filter(Boolean),
                            )
                            setModal('pdf')
                          }}
                        >
                          <FileText />
                          PDF ({picked.length})
                        </button>
                      </>
                    )}
                    {addFolder}
                  </>
                )}
              </div>
            </div>
            {page === 'history' && !group ? (
              <>
                <div className="recap">
                  <div>
                    <small>
                      {historyYear} ·{' '}
                      {t('LISTENING TIME', 'WAKTU MENDENGARKAN')}
                    </small>
                    <h1>
                      {Math.floor(
                        heard.reduce((s, l) => s + l.seconds, 0) / 60,
                      )}{' '}
                      {t('minutes', 'menit')}
                    </h1>
                  </div>
                  {stats[0] && (
                    <button onClick={() => launch(byid.get(stats[0].key))}>
                      <small>{t('Song of the Year', 'Lagu Tahun Ini')}</small>
                      <h2>{stats[0].name}</h2>
                    </button>
                  )}
                </div>
                <div className="ranks">
                  {['id', 'artist', 'genre'].map((k, j) => (
                    <div key={k}>
                      <h3>
                        {
                          [
                            t('Top songs', 'Lagu teratas'),
                            t('Top artists', 'Artis teratas'),
                            'Genre',
                          ][j]
                        }
                      </h3>
                      {top(k).map((z, i) => (
                        <div key={z.key} className="row">
                          <b>
                            {i + 1} · {z.name}
                          </b>
                          <small>
                            {j === 0 ? z.count + '×' : time(z.secs)}
                          </small>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <h2>{t('Recently played', 'Baru diputar')}</h2>
                {!events.length && (
                  <p>
                    {t(
                      'Your listening history will appear here.',
                      'Riwayat pemutaran akan muncul di sini.',
                    )}
                  </p>
                )}
                {events.slice(0, shown).map((l, i) => (
                  <div className="row" key={l.when + i}>
                    <button
                      onClick={() => launch(byid.get(l.id))}
                      disabled={!byid.has(l.id)}
                    >
                      {l.title}
                    </button>
                    <small>{new Date(l.when).toLocaleString(cfg.lang)}</small>
                  </div>
                ))}
              </>
            ) : (
              <>
                {!group && page === 'video' && (
                  <div className="top">
                    <Tabs
                      list={{ flat: 'Casual', arc: 'Slide' }}
                      value={arc ? 'arc' : 'flat'}
                      set={(v) => setArc(v === 'arc')}
                    />
                    <div className="buttons">
                      {[
                        [
                          artistFilter,
                          setArtist,
                          allVideos.map((v) => v.artist),
                          names.artist,
                        ],
                        [
                          tagFilter,
                          setTag,
                          allVideos.flatMap((v) => v.tags || []),
                          t('Other tags', 'Tag lainnya'),
                        ],
                      ].map(([val, set, opt, name]) => (
                        <select
                          key={name}
                          value={val}
                          onChange={(e) => set(e.target.value)}
                        >
                          <option value="">{name}</option>
                          {[...new Set(opt.filter(Boolean))].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      ))}
                    </div>
                  </div>
                )}
                {!view.length ? (
                  nothing
                ) : page === 'photo' && !group ? (
                  <PhotoTimeline
                    items={pics}
                    t={t}
                    launch={launch}
                    render={card}
                    target={libraryTarget}
                  />
                ) : listView ? (
                  <div>
                    {view.slice(0, shown).map((v, i) => trackRow(v, i, view))}
                  </div>
                ) : (
                  <div
                    className={
                      'grid ' +
                      (page === 'video'
                        ? arc
                          ? 'arc'
                          : 'films'
                        : page === 'photo'
                          ? 'photos'
                          : '')
                    }
                  >
                    {view.slice(0, shown).map((z) => card(z))}
                  </div>
                )}
              </>
            )}
            {page !== 'photo' &&
              shown < (page === 'history' ? events : view).length && (
                <button className="pill" onClick={() => show(shown + 60)}>
                  {t('Show more', 'Tampilkan lagi')}
                </button>
              )}
          </section>
        )}
      </main>

      <section
        className={'stage ' + (video ? 'cinema ' : '') + (big ? '' : 'off')}
      >
        <div
          className={'stageMedia ' + (video ? 'movie' : '')}
          onDoubleClick={(e) => {
            if (
              e.target.closest(
                'button, input, select, .panoTools, .filmControls, .boxScene, .boxNav, .boxShade',
              )
            )
              return
            clearTimeout(clickDelay.current)
            fullscreen()
          }}
        >
          <div
            className={'videoViewport' + (box ? ' boxScene' : '')}
            hidden={!video || sphere}
          >
            <div className="videoWorld">
              <div className="boxFace" data-face="0">
                <video
                  hidden={!video || sphere}
                  ref={m}
                  playsInline
                  onClick={(e) => {
                    if (box) return
                    clearTimeout(clickDelay.current)
                    if (e.detail < 2)
                      clickDelay.current = setTimeout(toggle, 225)
                  }}
                  onTimeUpdate={(e) => seek(e.target.currentTime)}
                  onDurationChange={(e) => setDur(e.target.duration || 0)}
                  onPlay={() => {
                    playState(true)
                    engine.sync(true)
                  }}
                  onPause={() => {
                    playState(false)
                    engine.sync()
                  }}
                  onSeeked={() => engine.sync(true)}
                  onEnded={() => {
                    if (
                      sleep === 'end' ||
                      (typeof sleep === 'number' && Date.now() >= sleep)
                    ) {
                      setSleep(null)
                      playEvent.current = null
                    } else if (loop.length === 2) {
                      jump(loop[0])
                      start()
                    } else if (box) {
                      jump(0)
                      start()
                    } else step(1, true)
                  }}
                  onError={() => {
                    if (track.current) {
                      failed.current.add(track.current.id)
                      toast(
                        t(
                          'File unavailable or unsupported',
                          'Berkas tidak tersedia atau tidak didukung',
                        ),
                      )
                    }
                  }}
                />
                {blendFrames && !sphere && !box && <SlowFrames source={m} />}
              </div>
              {box && (
                <VideoBox
                  source={m}
                  videos={allVideos}
                  current={x}
                  t={t}
                  keepPitch={cfg.keepSlowPitch}
                  reduced={cfg.reduced}
                  smooth={blendFrames}
                  replaceMain={(item) => {
                    if (item.id !== x.id) {
                      launch(item)
                      setPano('box')
                    }
                  }}
                />
              )}
            </div>
          </div>
          {video && big && (
            <VideoControls
              exitFull={full ? () => fullscreen(false) : null}
              rateControl={rateControl}
              zoomControl={
                <VideoZoom source={m} trackId={x.id} panorama={pano} t={t} />
              }
              changeSpeed={setSpeed}
              {...{
                playing,
                toggle,
                speed,
                pos,
                dur,
                jump,
                cfg,
                pref,
                t,
              }}
            />
          )}
          {sphere && video && big && (
            <Panorama
              key={pano}
              degrees={pano}
              source={m}
              blend={blendFrames}
              t={t}
            />
          )}
          {albumView && (
            <Listening
              id={x?.id}
              parsed={parsed}
              active={active}
              plain={lyric}
              seek={seekLine}
              reduced={cfg.reduced}
            >
              <button
                onClick={toggle}
                aria-label={
                  playing
                    ? t('Pause song', 'Jeda lagu')
                    : t('Play song', 'Putar lagu')
                }
              >
                <Art x={x} />
              </button>
            </Listening>
          )}
          {listening && !albumView && (
            <>
              <Visual
                kind={visual}
                reduced={cfg.reduced}
                playing={playing}
                disc={visualDisc}
              />
              <button
                ref={visualDisc}
                className="record"
                onClick={toggle}
                aria-label={
                  playing
                    ? t('Pause song', 'Jeda lagu')
                    : t('Play song', 'Putar lagu')
                }
              >
                <Art x={x} />
              </button>
            </>
          )}
        </div>
        <div className="stageTools">
          {video && actions}
          <Icon
            icon={ChevronDown}
            label={t('Back', 'Kembali')}
            onClick={() => setBig(false)}
          />
          <Icon icon={Rewind} label="−5s" onClick={() => skip(-5)} />
          <Icon icon={FastForward} label="+5s" onClick={() => skip(5)} />
          {big && !full && rateControl}
          <button
            className="pill"
            title={t('Loop A–B in seconds', 'Ulang A–B dalam detik')}
            aria-pressed={loop.length === 2}
            onClick={() => setModal('loop')}
          >
            <Repeat />
            {loop.length === 2 ? time(loop[0]) + ' – ' + time(loop[1]) : 'A–B'}
          </button>
          {video ? (
            <>
              <div className="projections" role="group" aria-label="Panorama">
                <Orbit size={17} />
                {[180, 360].map((deg) => (
                  <button
                    key={deg}
                    title={t(deg + '° panorama', 'Panorama ' + deg + '°')}
                    aria-pressed={pano === deg}
                    onClick={() => setPano(pano === deg ? false : deg)}
                  >
                    {deg}°
                  </button>
                ))}
                <button
                  title={t('Video box', 'Kotak video')}
                  aria-pressed={box}
                  onClick={() => setPano(box ? false : 'box')}
                >
                  <Box size={15} />
                  Box
                </button>
              </div>
              <Icon
                icon={Tag}
                label={t('Edit tags', 'Edit tag')}
                onClick={() => editItem(x)}
              />
            </>
          ) : (
            <Tabs
              value={visual}
              list={{
                album: lyric.trim()
                  ? t('Lyrics', 'Lirik')
                  : t('Cover', 'Sampul'),
                rings: t('Spectrum', 'Spektrum'),
                stars: t('Stars', 'Bintang'),
              }}
              set={setVisual}
            />
          )}
          <Icon
            icon={full ? Shrink : Expand}
            label={
              full
                ? t('Exit fullscreen', 'Keluar layar penuh')
                : t('Fullscreen', 'Layar penuh')
            }
            title={
              full
                ? t('Exit fullscreen (Esc)', 'Keluar layar penuh (Esc)')
                : t('Fullscreen (F)', 'Layar penuh (F)')
            }
            aria-pressed={full}
            onClick={() => fullscreen()}
          />
        </div>
      </section>
      <footer
        className="playerBar"
        hidden={(immersive && !big) || (video && big)}
      >
        <div className="now" onContextMenu={(e) => x && editItem(x, e)}>
          <button
            className="item"
            onClick={() => {
              if (!queue.length && x) launch(x, video ? [x] : songs)
              setBig(!big)
            }}
            disabled={!x}
          >
            <Art x={x} />
            <span className="text">
              <b>{x?.title || t('Nothing playing', 'Belum ada media')}</b>
              <small>{x ? sub(x) : t('Choose a track', 'Pilih lagu')}</small>
            </span>
          </button>
          {x && (
            <Icon
              icon={Heart}
              active={fav.includes(x.id)}
              fill={fav.includes(x.id)}
              label={t('Favorite', 'Favorit')}
              onClick={() => heart(x)}
            />
          )}
        </div>
        <div className="transport">
          <div className="buttons">
            <Icon
              icon={Shuffle}
              className="playbackMode"
              aria-pressed={!!random}
              label={t('Shuffle', 'Acak')}
              active={random}
              onClick={() => shuffle(!random)}
              size={17}
            />
            <Icon
              icon={SkipBack}
              label={t('Previous', 'Sebelumnya')}
              onClick={() => step(-1)}
              fill
            />
            <Icon
              icon={playing ? Pause : Play}
              size={21}
              label={playing ? t('Pause', 'Jeda') : t('Play', 'Putar')}
              className="play"
              onClick={toggle}
              fill
              disabled={!x}
            />
            <Icon
              icon={SkipForward}
              label={t('Next', 'Berikutnya')}
              onClick={() => step(1)}
              fill
            />
            <Icon
              icon={loopMode === 2 ? Repeat1 : Repeat}
              className="playbackMode"
              aria-pressed={loopMode !== 0}
              active={loopMode !== 0}
              label={
                [
                  t('Repeat off', 'Pengulangan mati'),
                  t('Repeat all', 'Ulang semua'),
                  t('Repeat one', 'Ulang satu'),
                ][loopMode]
              }
              onClick={() => setLoopMode((loopMode + 1) % 3)}
              size={17}
            />
            {(canPlay || sleep) && sleepButton}
          </div>
          <div className="progress">
            <small>{time(pos)}</small>
            <Slider
              value={pos}
              max={dur}
              label={t('Seek', 'Posisi')}
              onChange={jump}
            />
            <small>{time(dur || x?.duration)}</small>
          </div>
        </div>
        <div className="extras">
          <div className="volume">
            <Icon
              icon={cfg.volume ? Volume2 : VolumeX}
              label={t('Mute', 'Bisu')}
              onClick={() => {
                if (cfg.volume) saved.current = cfg.volume
                pref({ volume: cfg.volume ? 0 : saved.current || 0.72 })
              }}
            />
            <Slider
              label="Volume"
              value={cfg.volume}
              onChange={(volume) => pref({ volume })}
            />
          </div>
          {actions}
        </div>
      </footer>
      <Online
        {...{ t, close, Modal }}
        visible={modal === 'downloads'}
        busy={transfer}
        setBusy={setTransfer}
        onFinish={async (result) => {
          if (Object.keys(result.extras).length)
            setExtras((old) => ({ ...old, ...result.extras }))
          if (result.lists.length)
            setLists((old) => [
              ...old.map((v) => {
                const updated = result.lists.find((l) => l.id === v.id)
                if (updated?.previous) {
                  const unchanged =
                    updated.previous.join(',') === v.ids.join(',')
                  const added = updated.ids.filter(
                    (id) =>
                      !updated.previous.includes(id) && !v.ids.includes(id),
                  )
                  return {
                    ...v,
                    ids: unchanged ? updated.ids : [...v.ids, ...added],
                  }
                }
                return updated?.cover ? { ...v, cover: updated.cover } : v
              }),
              ...result.lists.filter(
                (list) => !list.previous && !old.some((v) => v.id === list.id),
              ),
            ])
          if (result.saved || result.existing) await rescan()
          if (!downloadPanelOpen.current)
            toast(
              [
                result.saved && result.saved + ' ' + t('saved', 'tersimpan'),
                result.existing &&
                  result.existing + ' ' + t('already local', 'sudah ada'),
                result.errors.length &&
                  result.errors.length + ' ' + t('failed', 'gagal'),
                result.review.length &&
                  result.review.length +
                    ' ' +
                    t('need review', 'perlu ditinjau'),
                result.canceled && t('Canceled', 'Dibatalkan'),
              ]
                .filter(Boolean)
                .join(' · '),
            )
        }}
      />
      {modal === 'sleep' && (
        <SleepTimer
          {...{ t, close, video }}
          timer={sleep}
          apply={applySleep}
          looping={loop.length === 2}
        />
      )}
      {modal === 'search' && (
        <Modal
          title={t('Search library', 'Cari koleksi')}
          close={close}
          fixedHeader
        >
          <input
            autoFocus
            aria-label={t('Search library', 'Cari koleksi')}
            placeholder={t(
              'Songs, videos, albums, tags, folders…',
              'Lagu, video, album, tag, folder…',
            )}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) enter(results[0])
            }}
          />
          <div className="libraryResults" key={query}>
            {results.map((z, i) => trackRow(z, i, results))}
            {!results.length && <p>{t('No results', 'Tidak ada hasil')}</p>}
          </div>
        </Modal>
      )}
      {modal === 'settings' && (
        <Modal title={t('Settings', 'Pengaturan')} close={close} fixedHeader>
          <div className="row">
            {t('Language', 'Bahasa')}
            <select
              value={cfg.lang}
              onChange={(e) => pref({ lang: e.target.value })}
            >
              <option value="en">English</option>
              <option value="id">Bahasa Indonesia</option>
            </select>
          </div>
          {outputRow}
          {updates.settings}
          <DiscordSettings
            {...{ cfg, pref, t, Toggle, time }}
            status={discordStatus}
            song={playing && x?.type === 'song' ? x : null}
            pos={pos}
            dur={dur}
          />
          <div className="autoDetails">
            <Toggle on={cfg.autoFind} set={(autoFind) => pref({ autoFind })}>
              <span>
                {t('Auto-find song details', 'Cari detail lagu otomatis')}
                <small>
                  {t(
                    'Check existing and new local songs with iTunes and LRCLIB. Only song details from tags or filenames are sent.',
                    'Periksa lagu lokal lama dan baru lewat iTunes dan LRCLIB. Hanya detail lagu dari tag atau nama file yang dikirim.',
                  )}
                </small>
              </span>
            </Toggle>
            <button className="pill" onClick={() => showScan()}>
              <Sparkles size={16} />
              {detailScan.job?.running
                ? detailScan.job.done + ' / ' + detailScan.job.total
                : t('Scan music folders', 'Pindai folder musik')}
            </button>
          </div>
          <div className="row">
            <span>{t('Playlist backups', 'Cadangan playlist')}</span>
            <button
              className="pill"
              onClick={async () => {
                if (await api.playlistFolder())
                  toast(
                    t(
                      'Could not open backup folder',
                      'Folder cadangan tidak bisa dibuka',
                    ),
                  )
              }}
            >
              <FolderOpen />
              {t('Open backup folder', 'Buka folder cadangan')}
            </button>
          </div>
          <h3>{t('Library folders', 'Folder koleksi')}</h3>
          <div className="folder baseFolder">
            <div className="row">
              <span>
                <b>{libraryBase}</b>
                <small>Music · Video · Photo</small>
              </span>
            </div>
            <div className="baseFolderActions">
              <button
                className="pill"
                disabled={!libraryBase}
                onClick={() => openFolder(libraryBase)}
              >
                <FolderOpen />
                {t('Go to folder', 'Buka folder')}
              </button>
              <button
                className="pill"
                onClick={async () => {
                  try {
                    setLibraryBase(await api.libraryBase(true))
                    await rescan()
                  } catch {
                    toast(
                      t(
                        'Cannot create folders here',
                        'Folder tidak bisa dibuat di sini',
                      ),
                    )
                  }
                }}
              >
                {t('Change location', 'Ganti lokasi')}
              </button>
            </div>
            <small>
              {t(
                'Existing files stay in their original folders.',
                'Berkas lama tetap di folder asal.',
              )}
            </small>
          </div>
          <Toggle
            on={cfg.showIndex !== false}
            set={(showIndex) => pref({ showIndex })}
          >
            {t('Show indexing progress', 'Tampilkan progres pemindaian')}
          </Toggle>
          <div className="buttons">
            {addFolder}
            <button
              className="pill"
              onClick={() => (scanning ? stopScan() : rescan(true))}
            >
              <RefreshCw />
              {scanning
                ? t('Stop scan', 'Hentikan')
                : t('Rescan', 'Pindai ulang')}
            </button>
          </div>
          {folder.map((f) => (
            <div key={f.dir} className="folder">
              <div className="row">
                <small>{f.dir}</small>
                <Icon
                  label={t('Go to folder', 'Buka folder')}
                  icon={FolderOpen}
                  onClick={() => openFolder(f.dir)}
                />
                <Icon
                  label={t(
                    'Remove folder from library',
                    'Keluarkan folder dari koleksi',
                  )}
                  icon={X}
                  onClick={() => adjust(f.dir, [])}
                />
              </div>
              <div className="buttons">
                {['song', 'video', 'photo'].map((k) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={f.kinds.includes(k)}
                      onChange={() => {
                        const next = f.kinds.includes(k)
                          ? f.kinds.filter((i) => i !== k)
                          : [...f.kinds, k]
                        if (next.length) adjust(f.dir, next)
                      }}
                    />
                    {names[k]}
                  </label>
                ))}
              </div>
            </div>
          ))}
          {__VOYAGER_SAMPLES__ && (
            <Toggle
              on={cfg.demo}
              set={(demo) => {
                if (!demo && queue.some((z) => z.example)) {
                  m.current.pause()
                  clearComp()
                  m.current.removeAttribute('src')
                  m.current.load()
                  trail.clear()
                  setQ([])
                  setIdx(0)
                  setBig(false)
                }
                setGroup(null)
                pref({ demo })
              }}
            >
              {t('Voyager sample library', 'Koleksi contoh Voyager')}
            </Toggle>
          )}
          <Toggle on={cfg.history} set={(history) => pref({ history })}>
            {t('Save playback history', 'Simpan riwayat pemutaran')}
          </Toggle>
          <Toggle on={cfg.reduced} set={(reduced) => pref({ reduced })}>
            {t('Reduce motion', 'Kurangi gerak')}
          </Toggle>
          <h3>{t('Floating panel', 'Panel melayang')}</h3>
          {overlayEntry}
          <Toggle on={cfg.pin} set={(pin) => pref({ pin })}>
            {t('Always on top', 'Selalu di atas')}
          </Toggle>
          <Toggle on={cfg.auto} set={(auto) => pref({ auto })}>
            {t('Collapse when idle', 'Kecilkan saat tidak aktif')}
          </Toggle>
          <div className="row">
            {t('Delay', 'Jeda')}
            <Slider
              min={3}
              max={60}
              step={1}
              value={cfg.seconds}
              onChange={(seconds) => pref({ seconds })}
            />
            {cfg.seconds}s
          </div>
          <div className="row">
            {t('Corner', 'Sudut')}
            <select
              value={cfg.corner}
              onChange={(e) => pref({ corner: e.target.value })}
            >
              {Object.entries({
                BR: t('Bottom right', 'Kanan bawah'),
                BL: t('Bottom left', 'Kiri bawah'),
                TL: t('Top left', 'Kiri atas'),
                TR: t('Top right', 'Kanan atas'),
              }).map(([k, l]) => (
                <option value={k} key={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <button
            className="pill"
            onClick={() => {
              setCfg(defaults)
              setSound(initialSound)
              clearComp()
              setSpeed(1)
              setLoop([])
              setLoopMode(0)
              shuffle(false)
              compactSet(false)
              setArc(false)
            }}
          >
            <RotateCcw />
            {t('Restore settings', 'Pulihkan pengaturan')}
          </button>
        </Modal>
      )}
      {modal === 'queue' && (
        <Modal title={t('Queue', 'Antrean')} close={close}>
          {!queue.length && (
            <p>
              {t(
                'Play a song or video to start.',
                'Putar lagu atau video untuk mulai.',
              )}
            </p>
          )}
          {queue.map((z, i) => trackRow(z, i, queue, true))}
        </Modal>
      )}
      <FloatingLyric
        {...{ t, Modal, close, parsed, active, playing, toast }}
        media={m}
        syncPosition={seek}
        song={x?.type === 'song' ? x : null}
        reduced={cfg.reduced}
        open={modal === 'floatingLyric'}
        options={overlayPrefs}
        setOptions={setOverlayPrefs}
        running={overlayTarget}
        setRunning={setOverlayTarget}
      />
      {modal === 'lyrics' && (
        <Modal title={t('Lyrics', 'Lirik')} close={close}>
          {overlayEntry}
          <button
            className="pill"
            disabled={!x || !!transfer || searchingLyrics}
            onClick={async () => {
              setSearchingLyrics(true)
              try {
                const r = await api.online('lyrics', {
                  song: {
                    title: x.title,
                    artist: x.artist,
                    album: x.album,
                    duration: dur || x.duration,
                  },
                })
                if (!r?.text)
                  return toast(
                    t(
                      'No matching lyrics available',
                      'Lirik yang cocok tidak tersedia',
                    ),
                  )
                if (
                  lyric &&
                  !confirm(
                    t(
                      'Replace the lyrics in Voyager?',
                      'Ganti lirik di Voyager?',
                    ),
                  )
                )
                  return
                localStorage.setItem('lrc-' + x.id, r.text)
                if (!track.current || track.current.id === x.id)
                  setLyric(r.text)
                toast(
                  r.enhanced
                    ? t('Enhanced LRC saved', 'Enhanced LRC tersimpan')
                    : r.synced
                      ? t('Synced lyrics saved', 'Lirik sinkron tersimpan')
                      : t('Plain lyrics saved', 'Teks lirik tersimpan'),
                )
              } catch {
                toast(t('Could not save lyrics', 'Gagal menyimpan lirik'))
              } finally {
                setSearchingLyrics(false)
              }
            }}
          >
            <Download />
            {searchingLyrics
              ? '…'
              : t('Find lyrics on LRCLIB', 'Cari lirik di LRCLIB')}
          </button>
          <div className="buttons">
            <button
              disabled={!x}
              className="pill"
              onClick={async () => {
                const text = await api.lrc(x.id, true)
                if (text) {
                  setLyric(text)
                  localStorage.setItem('lrc-' + x.id, text)
                }
              }}
            >
              <Upload />
              {t('Open LRC or TXT', 'Buka LRC atau TXT')}
            </button>
            <button
              className="pill"
              disabled={!x}
              onClick={() => setModal('write')}
            >
              {t('Edit & sync', 'Edit dan sinkronkan')}
            </button>
          </div>
          <div className="lyrics">
            {parsed.length ? (
              parsed.map((l, i) => (
                <button
                  key={i}
                  className={i === active ? 'lyricActive' : ''}
                  onClick={() => jump(l.at)}
                >
                  {l.text || '♪'}
                </button>
              ))
            ) : (
              <p>
                {lyric ||
                  t(
                    'Add a matching .lrc file next to the track or open one here.',
                    'Simpan berkas .lrc senama di samping lagu atau buka di sini.',
                  )}
              </p>
            )}
          </div>
        </Modal>
      )}
      {modal === 'write' && (
        <LyricEdit
          {...{ t, close, lyric, pos, toggle, playing }}
          save={(l) => {
            setLyric(l)
            localStorage.setItem('lrc-' + x.id, l)
            setModal('lyrics')
          }}
        />
      )}
      {modal === 'loop' && (
        <Modal
          title={t('Loop A–B in seconds', 'Ulang A–B dalam detik')}
          close={close}
        >
          {sleep === 'end' && (
            <p>
              {t(
                'Applying an A–B loop cancels the end-of-track sleep timer.',
                'Mengaktifkan pengulangan A–B akan membatalkan timer akhir media.',
              )}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const a = +e.target.a.value,
                b = +e.target.b.value
              if (a < b && b <= dur) {
                if (sleep === 'end') setSleep(null)
                setLoop([a, b])
                jump(a)
                close()
              } else
                toast(
                  t(
                    'B must be after A and within the track',
                    'B harus setelah A dan dalam durasi media',
                  ),
                )
            }}
          >
            {['a', 'b'].map((key, i) => (
              <label key={key} className="row">
                {key.toUpperCase()}
                <input
                  name={key}
                  type="number"
                  required
                  min="0"
                  step=".001"
                  defaultValue={
                    loop[i] ?? (i ? Math.min(dur, pos + 2) : pos).toFixed(3)
                  }
                />
                <button
                  className="pill"
                  type="button"
                  onClick={(e) => (e.target.form[key].value = pos.toFixed(3))}
                >
                  {t('Now', 'Sekarang')}
                </button>
              </label>
            ))}
            <div className="buttons">
              <button className="pill primary">{t('Apply', 'Terapkan')}</button>
              <button
                className="pill"
                type="button"
                onClick={() => {
                  setLoop([])
                  close()
                }}
              >
                {t('Clear', 'Hapus')}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {modal === 'tags' && target && (
        <Details
          {...{ t, Modal, close, Art, enqueue }}
          target={{
            ...target,
            originalArt: originalArt(target),
          }}
          save={(fields) => {
            if (target.type === 'playlist') changeList(target, fields)
            else {
              setTags((old) => ({
                ...old,
                [target.id]: { ...old[target.id], ...fields },
              }))
              setTag('')
              setArtist('')
            }
          }}
        />
      )}
      {modal === 'songMenu' && target && (
        <SongMenu
          {...{ t, anchor, target, close, Art, enqueue, heart }}
          liked={fav.includes(target.id)}
          lists={playlists}
          change={changeList}
          details={() => details(target)}
          tools={
            localSong(target)
              ? (action) =>
                  action === 'findDetails' ? showScan(target) : setModal(action)
              : null
          }
          newList={() => newList(target)}
        />
      )}
      {modal === 'findDetails' && (
        <FindDetails
          {...{ t, Modal, close, Art }}
          scan={detailScan}
          target={byid.get(scanTarget?.id) || scanTarget}
        />
      )}
      {['trashSong', 'refind'].includes(modal) && target && (
        <SongAction
          key={target.id}
          {...{ t, Modal, close, Art, time, target }}
          player={m}
          remove={modal === 'trashSong'}
          commit={commitSong}
          remember={rememberRecording}
        />
      )}
      {modal === 'addSongs' && editingList && (
        <AddSongs
          {...{ t, Modal, close, songs, Art }}
          list={editingList}
          change={changeList}
        />
      )}
      {modal === 'deletePlaylist' && editingList && (
        <DeletePlaylist
          {...{ t, Art, close }}
          list={editingList}
          remove={() => {
            if (queueSource.current === editingList.id)
              queueSource.current = null
            setLists((old) => old.filter((v) => v.id !== editingList.id))
            setGroup(null)
            close()
            toast(t('Playlist deleted', 'Playlist dihapus'))
          }}
        />
      )}
      {modal === 'list' && (
        <Modal title={t('Create playlist', 'Buat playlist')} close={close}>
          {target && (
            <p>
              {target.title} · {target.artist}
            </p>
          )}
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              const title = e.target.elements.title.value.trim()
              if (!title) return
              const created = {
                title,
                id: crypto.randomUUID(),
                ids: target ? [target.id] : [],
                type: 'playlist',
              }
              setLists((old) => [...old, created])
              if (!target && page === 'music') {
                setGroup(created)
                setTab('catalogue')
              }
              close()
              toast(t('Playlist saved', 'Playlist disimpan'))
            }}
          >
            <input
              name="title"
              placeholder={t('Playlist name', 'Nama playlist')}
              required
            />
            <button className="pill primary">{t('Create', 'Buat')}</button>
          </form>
          <button
            className="pill"
            onClick={async () => {
              const imported = (await api.importText()).map((f) => ({
                ...playlistFile(f, songs),
                id: crypto.randomUUID(),
              }))
              if (!imported.length) return
              setLists([...lists, ...imported])
              const n = imported.reduce((s, l) => s + l.missing, 0)
              toast(
                imported.reduce((s, l) => s + l.ids.length, 0) +
                  t(' matched · ', ' cocok · ') +
                  n +
                  t(' missing or ambiguous', ' hilang atau ambigu'),
              )
              close()
              setGroup(null)
              setTab('playlist')
            }}
          >
            <Upload />
            {t('Import local M3U or CSV', 'Impor M3U atau CSV lokal')}
          </button>
        </Modal>
      )}
      {modal === 'audio' && (
        <Sound
          {...{
            sound,
            setSound,
            comp,
            setComp,
            clearComp,
            t,
            close,
            songs,
            toast,
          }}
          source={x}
          main={m}
        />
      )}
      {modal === 'photo' && (
        <PhotoEditor
          details={details}
          {...{ photo, t, close, edit, setEdit, cyclePhoto, toast }}
        />
      )}
      {['pages', 'pdf'].includes(modal) && (
        <Modal
          title={
            modal === 'pdf' ? t('Page order', 'Urutan halaman') : 'PDF → PNG'
          }
          close={close}
        >
          {target.map((v, i) => (
            <div key={v.id} className="row">
              <button
                onClick={() => {
                  setPhoto(v)
                  setEdit(false)
                  setModal('photo')
                }}
              >
                <Art x={v} />
                {v.title}
              </button>
              {modal === 'pdf' ? (
                <>
                  <Icon
                    icon={ArrowUp}
                    label={t('Move up', 'Naikkan')}
                    disabled={!i}
                    onClick={() => {
                      const a = target.slice()
                      ;[a[i - 1], a[i]] = [a[i], a[i - 1]]
                      setTarget(a)
                    }}
                  />
                  <Icon
                    icon={X}
                    label={t('Remove', 'Hapus')}
                    onClick={() => setTarget(target.filter((z) => z !== v))}
                  />
                </>
              ) : (
                <Icon
                  icon={Download}
                  label="PNG"
                  onClick={() =>
                    api
                      .save(v.title, 'png', v.bytes)
                      .catch(() =>
                        toast(t('Choose a new name', 'Gunakan nama baru')),
                      )
                  }
                />
              )}
            </div>
          ))}
          {modal === 'pdf' && (
            <button
              className="pill primary"
              disabled={!target.length}
              onClick={async () => {
                try {
                  if (await exportPDF(target)) {
                    pick([])
                    close()
                  }
                } catch {
                  toast(
                    t(
                      'Export failed. Choose a new name.',
                      'Ekspor gagal. Gunakan nama baru.',
                    ),
                  )
                }
              }}
            >
              {t('Save as A4 PDF', 'Simpan PDF A4')}
            </button>
          )}
        </Modal>
      )}
      {modal === 'vault' && (
        <VaultScreen
          {...{ t, close, privateMedia, setPrivate }}
          output={cfg.output}
          library={allVideos.filter((v) => !v.example)}
          onChange={async (moved) => {
            if (moved.length) {
              const removed = new Set(moved)
              if (removed.has(track.current?.id)) {
                m.current.pause()
                m.current.removeAttribute('src')
                m.current.load()
                track.current = null
                clearComp()
                trail.clear()
                setQ([])
                setIdx(0)
              } else if (queue.some((z) => removed.has(z.id))) {
                const next = queue.filter((z) => !removed.has(z.id))
                setQ(next)
                setIdx(
                  Math.max(
                    0,
                    next.findIndex((z) => z.id === x?.id),
                  ),
                )
              }
              setLog((old) => old.filter((z) => !removed.has(z.id)))
              for (const id of moved) delete resume.current[id]
              localStorage.setItem('resume', JSON.stringify(resume.current))
            }
            await rescan()
          }}
        />
      )}
      {updates.notification}
      {(notice ||
        (scanning && !manualRefresh.current && cfg.showIndex !== false)) &&
        modal !== 'vault' && (
          <div className="toast">
            {notice || (
              <>
                {t('Indexing files… ', 'Memindai berkas… ') + files.length}
                <Icon
                  size={15}
                  icon={X}
                  label={t(
                    'Hide indexing progress',
                    'Sembunyikan progres pemindaian',
                  )}
                  onClick={() => pref({ showIndex: false })}
                />
              </>
            )}
          </div>
        )}
    </div>
  )
}

function LyricEdit({ t, close, lyric, pos, toggle, playing, save }) {
  const [value, set] = S(lyric),
    [idx, next] = S(0)
  const lines = value.split('\n')
  function tap() {
    if (idx >= lines.length) return
    lines[idx] =
      '[' +
      String(Math.floor(pos / 60)).padStart(2, '0') +
      ':' +
      (pos % 60).toFixed(2).padStart(5, '0') +
      ']' +
      lines[idx].replace(/^\[\d+:.*?\]/, '')
    next(idx + 1)
    set(lines.join('\n'))
  }
  return (
    <Modal title={t('Sync lyrics', 'Sinkronkan lirik')} close={close}>
      <textarea
        value={value}
        onChange={(e) => set(e.target.value)}
        rows="12"
        placeholder={t('One line at a time', 'Satu baris setiap larik')}
      />
      <p>{lines[idx]}</p>
      <div className="buttons">
        <Icon
          label={t('Play or pause', 'Putar atau jeda')}
          icon={playing ? Pause : Play}
          onClick={toggle}
        />
        <button className="pill" onClick={tap}>
          {t('Mark line', 'Tandai baris')} {idx + 1} · {time(pos)}
        </button>
        <button className="pill" onClick={() => next(0)}>
          <RotateCcw />
        </button>
        <button className="pill primary" onClick={() => save(value)}>
          {t('Save', 'Simpan')}
        </button>
        <Icon
          icon={Download}
          label="LRC"
          onClick={() =>
            api
              .save('Voyager', 'lrc', new TextEncoder().encode(value))
              .catch(() => {})
          }
        />
      </div>
    </Modal>
  )
}
function Sound({
  sound: s,
  setSound,
  comp,
  setComp,
  clearComp,
  source,
  main,
  t,
  close,
  songs,
  toast,
}) {
  const [index, choose] = S(0),
    [saved, store] = stored('presets', {}),
    [tab, setTab] = S('eq')
  const update = (p) => setSound((v) => ({ ...v, ...p }))
  const p = comp[index - 1]?.pos || s.pos
  const move = (change) =>
    index
      ? setComp((a) =>
          a.map((v, i) =>
            i === index - 1 ? { ...v, pos: { ...v.pos, ...change } } : v,
          ),
        )
      : update({ pos: { ...p, ...change } })
  const add = (id) => {
    const song = songs.find((v) => v.id === id)
    if (!song || !source) return
    engine.init(main.current)
    const el = new Audio(song.src)
    el.loop = true
    engine.add(el)
    el.onloadedmetadata = () => engine.sync(true)
    el.onerror = () =>
      toast(t('Unable to load track', 'Lagu tidak bisa dimuat'))
    setComp([...comp, { ...song, pos: { ...basePos, x: 1.4, gain: 0.45 } }])
    choose(comp.length + 1)
    update({ mode: '3d' })
  }
  E(() => {
    if (index > comp.length) choose(0)
  }, [comp.length, index])
  const drag = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    move({
      x: bound(((e.clientX - r.x) / r.width - 0.5) / 0.21, -2, 2),
      z: bound(((e.clientY - r.y) / r.height - 0.5) / 0.21, -2, 2),
      motion: 'still',
    })
  }
  return (
    <Modal
      title={t('Audio studio', 'Studio audio')}
      wide
      close={close}
      fixedHeader
    >
      <Tabs
        value={tab}
        set={setTab}
        list={{ eq: 'Equalizer', room: t('Spatial sound', 'Suara spasial') }}
      />
      {tab === 'eq' ? (
        <Equalizer {...{ s, t, update, saved, store, Slider }} />
      ) : (
        <div className="spatialDesk">
          <div className="top">
            <Tabs
              value={s.mode}
              set={(mode) => update({ mode })}
              list={{ stereo: 'Stereo', '2d': '2D', '3d': '3D' }}
            />
            <select
              aria-label={t('Add track', 'Tambah lagu')}
              value=""
              onChange={(e) => add(e.target.value)}
            >
              <option value="">{t('Add track', 'Tambah lagu')} +</option>
              {songs.slice(0, 500).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title}
                </option>
              ))}
            </select>
          </div>
          {comp.length > 0 && (
            <div className="row mixTrack">
              <select
                aria-label={t('Active track', 'Lagu aktif')}
                title={(index ? comp[index - 1] : source)?.title}
                value={index}
                onChange={(e) => choose(+e.target.value)}
              >
                <button type="button">
                  <selectedcontent />
                </button>
                {[source, ...comp].map((v, i) => (
                  <option key={i} value={i}>
                    {i + 1} · {v?.title}
                  </option>
                ))}
              </select>
              <Slider
                label="Volume"
                value={p.gain}
                onChange={(gain) => move({ gain })}
              />
              <button
                onClick={() => {
                  clearComp()
                  choose(0)
                }}
              >
                {t('Solo main', 'Hanya utama')}
              </button>
            </div>
          )}
          {s.mode === '3d' && !index && (
            <>
              <Toggle
                on={s.center}
                set={(center) => update({ center, pos: basePos })}
              >
                {t(
                  'Front vocals · stereo estimate',
                  'Vokal depan · estimasi stereo',
                )}
              </Toggle>
              {s.center && (
                <>
                  <small>
                    {t(
                      'Moves shared midrange to the front. Other centered sounds may be included.',
                      'Menggeser frekuensi tengah yang sama ke depan. Suara lain di tengah bisa ikut.',
                    )}
                  </small>
                  <div className="row">
                    {t('Center', 'Tengah')}
                    <Slider
                      label="Center"
                      value={s.voice ?? 1}
                      onChange={(voice) => update({ voice })}
                    />
                  </div>
                  <div className="row">
                    {t('Sides', 'Sisi')}
                    <Slider
                      label="Sides"
                      value={s.backing ?? 1}
                      onChange={(backing) => update({ backing })}
                    />
                  </div>
                </>
              )}
            </>
          )}
          {s.mode === 'stereo' ? (
            <p>{t('Original stereo field', 'Stereo asli')}</p>
          ) : s.mode === '2d' ? (
            <div className="row">
              L
              <Slider
                label="Pan"
                min={-2}
                max={2}
                value={p.x}
                onChange={(x) => move({ x, motion: 'still' })}
              />
              R
            </div>
          ) : (
            <>
              <div className="spatialBody">
                <OrbitRoom {...{ p, main, drag, t }} />
                <div className="spatialParams">
                  <div className="row">
                    <span>{t('Motion', 'Gerakan')}</span>
                    <select
                      aria-label={t('Motion', 'Gerakan')}
                      value={p.motion}
                      onChange={(e) => move({ motion: e.target.value })}
                    >
                      <option value="still">{t('Still', 'Diam')}</option>
                      <option value="orbit">Orbit</option>
                      <option value="swing">{t('Swing', 'Bolak-balik')}</option>
                    </select>
                  </div>
                  <div className="row">
                    {t('Height', 'Tinggi')}
                    <Slider
                      label="Y"
                      value={p.y}
                      min={-2}
                      max={2}
                      onChange={(y) => move({ y })}
                    />
                    <output>{p.y.toFixed(1)}</output>
                  </div>
                  {p.motion !== 'still' && (
                    <div className="row">
                      {t('Cycle', 'Siklus')}
                      <Slider
                        label="s"
                        min={2}
                        max={45}
                        step={1}
                        value={p.speed}
                        onChange={(speed) => move({ speed })}
                      />
                      <output>{p.speed}s</output>
                    </div>
                  )}
                  <small>
                    {t(
                      'Drag the light to place the sound. Turn on motion to preview its path.',
                      'Seret titik untuk mengatur posisi suara. Pilih gerakan untuk melihat lintasan.',
                    )}
                  </small>
                </div>
              </div>
            </>
          )}
        </div>
      )}
      <button
        className="pill"
        onClick={() => {
          clearComp()
          choose(0)
          setSound(initialSound)
        }}
      >
        <RotateCcw />
        {t('Reset audio', 'Atur ulang audio')}
      </button>
    </Modal>
  )
}
function VaultScreen({
  t,
  close,
  privateMedia,
  setPrivate,
  output,
  library,
  onChange,
}) {
  const [selecting, pickSource] = S(false),
    [filter, setFilter] = S(''),
    [selection, select] = S(new Set()),
    [report, setReport] = S(null)
  const privatePlayer = R(null)
  const vaultGrid = R(null)
  E(() => {
    if (privateMedia && output)
      privatePlayer.current?.setSinkId(output).catch(() => {})
  }, [privateMedia, output])
  const [mode, setMode] = S(''),
    [files, set] = S([]),
    [key, code] = S(''),
    [error, err] = S(''),
    [busy, wait] = S(false),
    [progress, prog] = S(0)
  E(() => {
    api.vault('exists').then((exists) => setMode(exists ? 'login' : 'create'))
    return api.onprogress(prog)
  }, [])
  E(() => {
    if (mode !== 'open' || privateMedia || busy) return
    let id
    const reset = () => {
      clearTimeout(id)
      id = setTimeout(close, 120000)
    }
    reset()
    window.addEventListener('pointerdown', reset)
    return () => {
      clearTimeout(id)
      window.removeEventListener('pointerdown', reset)
    }
  }, [mode, privateMedia, busy])
  async function act(action, password, recovery) {
    if (busy) return
    wait(true)
    setReport(null)
    err('')
    prog(0)
    try {
      const res = await api.vault(action, password, recovery)
      if (res?.canceled) return
      if (res?.reset) {
        set([])
        code('')
        setMode('create')
        return
      }
      if (!res || res.error) {
        if (res?.error === 'wait')
          return err(
            t(
              'Please wait before trying again.',
              'Tunggu sebelum mencoba lagi.',
            ),
          )
        if (res?.error === 'EEXIST')
          return err(
            t(
              'File already exists. Choose a new name.',
              'Berkas sudah ada. Pilih nama lain.',
            ),
          )
        if (['login', 'recover', 'create'].includes(action))
          return err(
            t(
              'Check your password or recovery key.',
              'Periksa kata sandi atau kunci pemulihan.',
            ),
          )
        return err(
          t(
            'Operation failed. Check your files and disk space.',
            'Gagal. Periksa berkas dan ruang penyimpanan.',
          ),
        )
      }
      set(res.files)
      code(res.code || '')
      setMode('open')
      if (res.failed) {
        setReport({
          completed: res.completed,
          kept: res.kept,
          failed: res.failed,
          action,
        })
        document.querySelector('.vaultPage')?.scrollTo(0, 0)
        select(new Set(res.failed.map((f) => f.id)))
        if (!res.failed.length) {
          pickSource(false)
          setFilter('')
        }
        if (res.moved.length || res.restored) await onChange(res.moved)
      }
    } catch {
      err(
        t(
          'Could not complete this action.',
          'Tindakan tidak dapat diselesaikan.',
        ),
      )
    } finally {
      wait(false)
    }
  }
  const id = document.documentElement.lang
  const unlocked = mode === 'open' && !key
  E(() => {
    // Only open visible private streams. Keep them out of the shared preview cache.
    if (!vaultGrid.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) target.src = target.dataset.src
          else if (target.hasAttribute('src')) {
            target.removeAttribute('src')
            target.load()
          }
        }
      },
      { rootMargin: '120px' },
    )
    vaultGrid.current
      .querySelectorAll('video')
      .forEach((video) => observer.observe(video))
    return () => observer.disconnect()
  }, [unlocked, files, selecting, privateMedia])
  const source = selecting ? library : files
  const visible = M(() => {
    const q = filter.trim().toLowerCase()
    return q ? source.filter((v) => v.title.toLowerCase().includes(q)) : source
  }, [source, filter])
  const selected = source.filter((v) => selection.has(v.id)).map((v) => v.id)
  const allVisible =
    visible.length > 0 && visible.every((v) => selection.has(v.id))
  function toggle(items, value) {
    select((old) => {
      const next = new Set(old)
      for (const item of items) value ? next.add(item.id) : next.delete(item.id)
      return next
    })
  }
  const checkbox = (v) => (
    <input
      type="checkbox"
      disabled={busy}
      checked={selection.has(v.id)}
      aria-label={t('Select ', 'Pilih ') + v.title}
      onChange={(e) => toggle([v], e.target.checked)}
    />
  )
  return (
    <section className={'vaultPage ' + (unlocked ? 'unlocked' : 'locked')}>
      <div className="eventHorizon" aria-hidden="true" />
      <div className="vaultBody">
        {!unlocked && (
          <>
            <Lock size={25} />
            <h1>Voyager Vault</h1>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {mode === 'reset' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              act('reset', e.target.elements.word.value, id)
            }}
          >
            <h3>{t('Reset Vault', 'Reset Vault')}</h3>
            <p>
              {t(
                'This permanently erases every video in Vault. Type RESET to continue.',
                'Semua video di Vault akan terhapus permanen. Ketik RESET untuk melanjutkan.',
              )}
            </p>
            <input
              name="word"
              autoFocus
              autoComplete="off"
              required
              pattern="RESET"
              placeholder="RESET"
            />
            <div className="buttons">
              <button type="button" onClick={() => setMode('login')}>
                {t('Cancel', 'Batal')}
              </button>
              <button disabled={busy} className="pill danger">
                {t('Erase Vault', 'Hapus isi Vault')}
              </button>
            </div>
          </form>
        ) : mode && mode !== 'open' ? (
          <form
            key={mode}
            onSubmit={(e) => {
              e.preventDefault()
              const f = e.target.elements
              if (mode !== 'login' && f.pass.value !== f.confirm.value)
                return err(t('Passwords do not match', 'Kata sandi berbeda'))
              act(mode, f.pass.value, f.code?.value)
            }}
          >
            <p>
              {t(
                'Vault stores encrypted videos on this PC. Keep a backup and save your recovery key separately.',
                'Vault menyimpan video terenkripsi di PC ini. Simpan cadangan dan kunci pemulihan secara terpisah.',
              )}
            </p>
            {mode === 'recover' && (
              <input
                required
                name="code"
                placeholder={t('Recovery key', 'Kunci pemulihan')}
              />
            )}
            <input
              required
              type="password"
              name="pass"
              autoComplete="off"
              minLength={10}
              placeholder={t(
                'Password · 10+ characters',
                'Kata sandi · 10+ karakter',
              )}
            />
            {mode !== 'login' && (
              <input
                required
                type="password"
                name="confirm"
                placeholder={t('Confirm password', 'Konfirmasi kata sandi')}
              />
            )}
            <div className="buttons">
              <button disabled={busy} className="pill primary">
                <Lock />
                {mode === 'login'
                  ? t('Unlock', 'Buka')
                  : mode === 'create'
                    ? t('Create vault', 'Buat Vault')
                    : t('Reset password', 'Ganti kata sandi')}
              </button>
              {mode !== 'create' && (
                <button
                  type="button"
                  onClick={() =>
                    setMode(mode === 'login' ? 'recover' : 'login')
                  }
                >
                  {mode === 'login'
                    ? t('Forgot password?', 'Lupa sandi?')
                    : t('Back', 'Kembali')}
                </button>
              )}
            </div>
            {mode !== 'create' && (
              <button
                type="button"
                className="resetVault"
                disabled={busy}
                onClick={() => {
                  err('')
                  setMode('reset')
                }}
              >
                {t('Lost both? Reset Vault', 'Lupa keduanya? Reset Vault')}
              </button>
            )}
          </form>
        ) : key ? (
          <>
            <p>
              {t(
                'Keep this one-time recovery key in a separate safe place.',
                'Simpan kunci pemulihan ini di tempat lain yang aman.',
              )}
            </p>
            <input readOnly value={key} onFocus={(e) => e.target.select()} />
            <button className="pill" onClick={() => code('')}>
              {t('I saved my key', 'Kunci sudah disimpan')}
            </button>
          </>
        ) : privateMedia ? (
          <div className="vaultPlayer">
            <video
              ref={privatePlayer}
              src={'/private/' + privateMedia.id}
              controls
              autoPlay
              controlsList="nodownload noremoteplayback"
              disablePictureInPicture
            />
            <button className="pill" onClick={() => setPrivate(null)}>
              <ArrowLeft />
              {t('Back', 'Kembali')}
            </button>
          </div>
        ) : mode === 'open' ? (
          <>
            <div className="top vaultHead">
              <h1>
                {selecting
                  ? t('Video library', 'Koleksi video')
                  : 'Voyager Vault'}
              </h1>
              <div className="buttons">
                <button
                  className="pill"
                  disabled={busy}
                  onClick={() => {
                    pickSource(!selecting)
                    setFilter('')
                    select(new Set())
                    setReport(null)
                    err('')
                  }}
                >
                  {selecting ? <ArrowLeft /> : <Folder />}
                  {selecting
                    ? t('Back', 'Kembali')
                    : t('From library', 'Dari koleksi')}
                </button>
                {!selecting && !selected.length && (
                  <button
                    disabled={busy}
                    className="pill primary"
                    onClick={() => act('move', null, id)}
                  >
                    <Lock />
                    {t('Move to Vault', 'Pindahkan ke Vault')}
                  </button>
                )}
                {!selecting && !selected.length && (
                  <button
                    disabled={busy}
                    className="pill"
                    onClick={() => act('add')}
                  >
                    <Plus />
                    {t('Encrypt a copy', 'Enkripsi salinan')}
                  </button>
                )}
              </div>
            </div>
            {report && (
              <div className="vaultReport" role="status">
                <b>
                  {report.completed}{' '}
                  {report.action === 'add'
                    ? t('copied', 'disalin')
                    : report.action === 'restore'
                      ? t('moved out of Vault', 'dikeluarkan dari Vault')
                      : t('moved to Vault', 'dipindahkan ke Vault')}
                </b>
                {!!report.kept.length && (
                  <p>
                    {t(
                      'Encrypted copies saved. Originals still present for ',
                      'Salinan terenkripsi tersimpan. Berkas asli masih ada untuk ',
                    )}
                    {report.kept.join(', ')}
                  </p>
                )}
                {!!report.failed.length && (
                  <details open>
                    <summary>
                      {report.failed.length}{' '}
                      {t(
                        'failed. Check the files and available space.',
                        'gagal. Periksa berkas dan ruang penyimpanan.',
                      )}
                    </summary>
                    {report.failed.map((f) => (
                      <div key={f.id}>
                        {f.name || t('Missing file', 'Berkas tidak ditemukan')}
                        {f.exists &&
                          t(
                            ' — already exists. Choose a different destination.',
                            ' — sudah ada. Pilih tujuan lain.',
                          )}
                      </div>
                    ))}
                  </details>
                )}
              </div>
            )}
            {(source.length > 0 || busy) && (
              <div className="vaultBatch">
                {busy ? (
                  <>
                    <span role="status">
                      {t('Processing ', 'Memproses ')}
                      {progress}%
                    </span>
                    <progress max="100" value={progress} />
                  </>
                ) : (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        disabled={!visible.length}
                        checked={allVisible}
                        ref={(el) => {
                          if (el)
                            el.indeterminate =
                              !allVisible &&
                              visible.some((v) => selection.has(v.id))
                        }}
                        onChange={(e) => toggle(visible, e.target.checked)}
                      />
                      {filter.trim()
                        ? t('Select results', 'Pilih hasil')
                        : t('Select all', 'Pilih semua')}
                    </label>
                    {selected.length ? (
                      <>
                        <button
                          className="vaultClear"
                          onClick={() => select(new Set())}
                        >
                          {selected.length} {t('selected', 'dipilih')}{' '}
                          <X size={15} />
                        </button>
                        {selecting && (
                          <button
                            className="pill"
                            onClick={() => act('add', selected)}
                          >
                            {t('Copy', 'Salin')}
                          </button>
                        )}
                        <button
                          className="pill primary"
                          onClick={() =>
                            act(selecting ? 'move' : 'restore', selected, id)
                          }
                        >
                          {selecting ? <Lock /> : <ExternalLink />}
                          {selecting
                            ? t('Move to Vault', 'Pindahkan ke Vault')
                            : t('Move out of Vault', 'Keluarkan dari Vault')}
                        </button>
                      </>
                    ) : (
                      <small>
                        {selecting
                          ? t(
                              'Choose videos to move or copy into Vault.',
                              'Pilih video untuk dipindahkan atau disalin ke Vault.',
                            )
                          : t(
                              'Select videos to move them out of Vault.',
                              'Pilih video untuk dikeluarkan dari Vault.',
                            )}
                      </small>
                    )}
                  </>
                )}
              </div>
            )}
            {selecting ? (
              <div className="vaultSelect">
                <input
                  type="search"
                  disabled={busy}
                  placeholder={t('Search videos', 'Cari video')}
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
                {visible.map((v) => (
                  <label className="row" key={v.id}>
                    {checkbox(v)}
                    <span>
                      <b>{v.title}</b>
                      <small>{v.folder}</small>
                    </span>
                  </label>
                ))}
                {!visible.length && (
                  <p>
                    {library.length
                      ? t('No matching videos', 'Tidak ada video yang cocok')
                      : t(
                          'Add a video folder first, or select files from Vault.',
                          'Tambahkan folder video atau pilih berkas dari Vault.',
                        )}
                  </p>
                )}
              </div>
            ) : files.length ? (
              <div className="vaultGrid" ref={vaultGrid}>
                {files.map((f) => (
                  <article key={f.id}>
                    <button
                      className="vaultFilm"
                      aria-label={f.title}
                      onClick={() =>
                        selected.length
                          ? toggle([f], !selection.has(f.id))
                          : setPrivate(f)
                      }
                      disabled={busy}
                    >
                      <video
                        muted
                        preload="metadata"
                        data-src={'/private/' + f.id + '#t=0.1'}
                      />
                      {!selected.length && <Play />}
                    </button>
                    <div className="row">
                      {checkbox(f)}
                      <b title={f.title}>{f.title}</b>
                      {!selected.length && (
                        <Icon
                          icon={ExternalLink}
                          disabled={busy}
                          label={t('Move out of Vault', 'Keluarkan dari Vault')}
                          onClick={() => act('restore', f.id, id)}
                        />
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="vaultEmpty">
                <Lock />
                <h2>{t('Vault is empty', 'Vault kosong')}</h2>
                <p>
                  {t(
                    'Choose videos from your library or computer.',
                    'Pilih video dari koleksi atau komputer.',
                  )}
                </p>
              </div>
            )}
          </>
        ) : null}
      </div>
    </section>
  )
}
function Panel() {
  const [data, set] = S(null),
    [sheet, setSheet] = S(null),
    [small, shrink] = S(false),
    [hold, pin] = S(false),
    [over, hover] = S(false),
    image = R(null)
  E(() => {
    const off = api.onsync((v) => {
      if (v.frame) {
        if (image.current) image.current.src = v.frame
      } else if (v.sheet) setSheet(v)
      else set(v)
    })
    api.send('ready')
    return off
  }, [])
  const cfg = data?.cfg || defaults,
    t = (en, id) => (cfg.lang === 'id' ? id : en)
  const seekLine = C(
    (at) => api.send({ type: 'seekLine', id: data?.id, at }),
    [data?.id],
  )
  const words = sheet && sheet.id === data?.id ? sheet : null
  E(() => {
    document.body.classList.toggle('reduced', !!cfg.reduced)
  }, [cfg.reduced])
  E(() => {
    if (small || !cfg.auto || hold || over) return
    const id = setTimeout(() => shrink(true), cfg.seconds * 1000)
    return () => clearTimeout(id)
  }, [cfg.auto, cfg.seconds, hold, small, over])
  E(() => {
    api.spinPanel(small, cfg.corner, cfg.reduced, cfg.pin)
  }, [small, cfg.corner, cfg.reduced, cfg.pin])
  return (
    <div
      className={'mini ' + (small ? 'bubble' : data?.video ? '' : 'musicMini')}
      style={{ '--cover-tone': data?.tone || '#234c7c' }}
      onMouseEnter={() => hover(true)}
      onMouseLeave={() => hover(false)}
    >
      {small ? (
        <button
          className="bubbleButton"
          title={data?.title}
          onClick={() => shrink(false)}
          style={{
            '--progress': bound(data?.progress || 0, 0, 1) * 360 + 'deg',
          }}
        >
          <Mark />
        </button>
      ) : (
        <>
          <div className="miniTop">
            <Move size={15} />
            <b>{data?.title || 'Voyager'}</b>
            <Icon
              icon={Pin}
              label={t('Stay open', 'Tetap terbuka')}
              active={hold}
              onClick={() => pin(!hold)}
            />
            <Icon
              icon={Maximize2}
              label="Voyager"
              onClick={() => api.window('show')}
            />
            <Icon
              icon={X}
              label={t('Close', 'Tutup')}
              onClick={() => api.window('close')}
            />
          </div>
          {data?.video ? (
            <img ref={image} />
          ) : (
            <Listening
              id={data?.id}
              parsed={words?.parsed || []}
              plain={words?.plain || ''}
              active={data?.active ?? -1}
              seek={seekLine}
              reduced={cfg.reduced}
            >
              <Art x={data} />
            </Listening>
          )}
          <div className="buttons">
            <Icon
              fill
              icon={SkipBack}
              label={t('Previous', 'Sebelumnya')}
              onClick={() => api.send('prev')}
            />
            <Icon
              icon={data?.playing ? Pause : Play}
              fill
              className="play"
              label={t('Play / pause', 'Putar / jeda')}
              onClick={() => api.send('toggle')}
            />
            <Icon
              fill
              icon={SkipForward}
              label={t('Next', 'Berikutnya')}
              onClick={() => api.send('next')}
            />
          </div>
        </>
      )}
    </div>
  )
}
async function mount() {
  const root = createRoot(document.getElementById('root'))
  if (location.hash === '#panel') return root.render(<Panel />)
  if (location.hash === '#floating-lyric') return root.render(<LyricOverlay />)
  let legacy = null
  try {
    legacy = JSON.parse(localStorage.getItem('lists') ?? '[]')
  } catch {}
  const playlistState = await api.playlists('load', legacy).catch(() => ({
    lists: Array.isArray(legacy)
      ? legacy.filter(
          (l) => l && Array.isArray(l.ids) && typeof l.title === 'string',
        )
      : [],
    failed: true,
  }))
  root.render(<App playlistState={playlistState} />)
}
mount()
