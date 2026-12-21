import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useLayoutEffect,
} from 'react'
import {
  House,
  Search,
  Plus,
  Heart,
  Play,
  Pause,
  Shuffle,
  Trash2,
  Ellipsis,
  GripVertical,
  ChevronRight,
  ChevronLeft,
  Check,
  ImagePlus,
  PenLine,
  Sparkles,
  ListMusic,
  ListPlus,
  Clock3,
  Library,
  Mic2,
  ArrowLeft,
} from 'lucide-react'
import { Lines, useCoverTone } from './listening'
import { artwork } from './views'
import lib from './library.cjs'
import './catalogue.css'

const matches = (item, q) =>
  !q ||
  [item.title, item.artist, item.album, item.genre, ...(item.tags || [])].some(
    (s) => s?.toLowerCase().includes(q.toLowerCase().trim()),
  )
const songCount = (n, t) => n + ' ' + t(n === 1 ? 'song' : 'songs', 'lagu')
const icon = (I, label, click, props = {}) => (
  <button
    className="catIcon"
    aria-label={label}
    title={label}
    onClick={click}
    {...props}
  >
    <I size={18} />
  </button>
)

export function DeletePlaylist({ t, list, Art, close, remove }) {
  const dialog = useRef()
  useLayoutEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className="deletePlaylist"
      ref={dialog}
      aria-labelledby="deleteTitle"
      aria-describedby="deleteName deleteNote"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div>
        <h2 id="deleteTitle">{t('Delete playlist?', 'Hapus playlist?')}</h2>
        <div className="deleteSummary">
          <Art x={list} />
          <div>
            <b id="deleteName">{list.title}</b>
            <small>{songCount(list.ids.length, t)}</small>
          </div>
        </div>
        <p id="deleteNote">
          {t(
            'This removes the playlist from your library. Your songs and files will stay on this device.',
            'Playlist ini akan dihapus dari koleksi. Lagu dan file tetap tersimpan di perangkat ini.',
          )}
        </p>
        <div className="deleteActions">
          <button onClick={close}>{t('Cancel', 'Batal')}</button>
          <button onClick={remove}>
            <Trash2 size={16} />
            {t('Delete playlist', 'Hapus playlist')}
          </button>
        </div>
      </div>
    </dialog>
  )
}

export function Details({ t, target, Art, close, Modal, save, enqueue }) {
  const [cover, setCover] = useState(target.customCover || null)
  const [error, setError] = useState('')
  const list = target.type === 'playlist'
  const choose = async () => {
    try {
      const url = await window.voyager.pickCover()
      if (url) {
        const image = new Image()
        image.src = url
        await image.decode()
        setCover(url)
        setError('')
      }
    } catch {
      setError(
        t(
          'Choose a valid JPG, PNG or WebP up to 12 MB.',
          'Pilih JPG, PNG atau WebP yang valid hingga 12 MB.',
        ),
      )
    }
  }
  const input = (field, label, value, required = false) => (
    <label>
      {label}
      <input
        name={field}
        defaultValue={value || ''}
        required={required}
        maxLength={field === 'tags' ? 500 : 180}
      />
    </label>
  )
  return (
    <Modal
      title={
        list
          ? t('Name & details', 'Nama & detail')
          : t('Edit details', 'Edit detail')
      }
      close={close}
    >
      <form
        className="metaEdit"
        onSubmit={(e) => {
          e.preventDefault()
          const raw = Object.fromEntries(new FormData(e.currentTarget))
          const values = Object.fromEntries(
            Object.entries(raw).map(([k, v]) => [k, v.trim()]),
          )
          if (!values.title) return setError(t('Enter a title', 'Isi judul'))
          if (!list) {
            const tags = new Map()
            for (const part of values.tags.split(',')) {
              const tag = part.trim()
              if (tag && !tags.has(tag.toLowerCase()))
                tags.set(tag.toLowerCase(), tag)
            }
            values.tags = [...tags.values()]
          }
          save({ ...values, customCover: cover })
          close()
        }}
      >
        <div className="metaHead">
          <button
            type="button"
            className="metaCover"
            onClick={choose}
            aria-label={t('Change cover', 'Ganti sampul')}
          >
            <Art
              x={
                cover
                  ? { ...target, art: null, cover }
                  : target.originalArt || target
              }
            />
            <span>
              <ImagePlus size={16} />
              {t('Change cover', 'Ganti sampul')}
            </span>
          </button>
          <div>
            {input('title', t('Title', 'Judul'), target.title, true)}
            {cover && (
              <button
                type="button"
                className="resetCover"
                onClick={() => setCover(null)}
              >
                {t('Use original cover', 'Pakai sampul asli')}
              </button>
            )}
          </div>
        </div>
        {!list && (
          <>
            <div className="metaFields">
              {input(
                'artist',
                target.type === 'photo'
                  ? t('Photographer', 'Fotografer')
                  : t('Artist', 'Artis'),
                target.artist,
              )}
              {input('genre', 'Genre', target.genre)}
              {target.type === 'song' && input('album', 'Album', target.album)}
              {target.type === 'song' &&
                input(
                  'albumArtist',
                  t('Album artist', 'Artis album'),
                  target.albumArtist,
                )}
            </div>
            {input(
              'tags',
              t(
                'Other tags, separated by commas',
                'Tag lainnya, pisahkan dengan koma',
              ),
              target.tags?.join(', '),
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <small>
          {t(
            'Saved in Voyager. Original files stay unchanged.',
            'Disimpan di Voyager. Berkas asli tetap utuh.',
          )}
        </small>
        <div className="buttons">
          {target.type === 'video' && (
            <button
              type="button"
              className="pill"
              onClick={() => enqueue(target)}
            >
              {t('Add to queue', 'Tambah ke antrean')}
            </button>
          )}
          <button className="pill primary">{t('Save', 'Simpan')}</button>
        </div>
      </form>
    </Modal>
  )
}

export function SongMenu({
  t,
  anchor,
  target,
  lists,
  close,
  Art,
  change,
  newList,
  enqueue,
  heart,
  liked,
  details,
  tools,
}) {
  const [sub, setSub] = useState(false),
    [q, search] = useState('')
  const ref = useRef()
  useLayoutEffect(() => {
    const box = ref.current
    const fit = () => {
      const w = box.offsetWidth,
        h = box.offsetHeight
      box.style.left =
        Math.max(
          8,
          Math.min(
            innerWidth - w - 8,
            anchor.x + w > innerWidth ? anchor.x - w : anchor.x,
          ),
        ) + 'px'
      box.style.top =
        Math.max(8, Math.min(innerHeight - h - 8, anchor.y)) + 'px'
    }
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    fit()
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [anchor])
  useEffect(() => {
    const outside = (e) => {
      if (!ref.current?.contains(e.target)) close()
    }
    const back = (e) => {
      if (e.key === 'Escape' && sub) {
        e.preventDefault()
        setSub(false)
      }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', back)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', back)
    }
  }, [sub, close])
  const item = (I, label, fn, extra) => (
    <button role="menuitem" onClick={fn}>
      <I size={17} />
      {label}
      {extra}
    </button>
  )
  const filtered = lists.filter((l) =>
    l.title.toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <div ref={ref} className="songPop" role="menu" aria-label={target.title}>
      {sub ? (
        <>
          {item(ChevronLeft, t('Add to playlist', 'Tambah ke playlist'), () =>
            setSub(false),
          )}
          <input
            autoFocus
            type="search"
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder={t('Find a playlist', 'Cari playlist')}
          />
          {item(Plus, t('New playlist', 'Playlist baru'), newList)}
          <div className="popLists">
            {filtered.map((l) => {
              const added = l.ids.includes(target.id)
              return (
                <button
                  role="menuitem"
                  key={l.id}
                  disabled={added}
                  onClick={() => change(l, { ids: [...l.ids, target.id] })}
                >
                  <Art x={l} />
                  <span>
                    {l.title}
                    <small>
                      {added
                        ? t('Added', 'Sudah ditambahkan')
                        : songCount(l.items.length, t)}
                    </small>
                  </span>
                  {added ? <Check size={17} /> : <Plus size={17} />}
                </button>
              )
            })}
            {!filtered.length && q && (
              <p>{t('No results', 'Tidak ada hasil')}</p>
            )}
          </div>
        </>
      ) : (
        <>
          {item(
            ListPlus,
            t('Add to playlist', 'Tambah ke playlist'),
            () => setSub(true),
            <ChevronRight size={16} />,
          )}
          {anchor.remove &&
            item(
              Trash2,
              t('Remove from this playlist', 'Hapus dari playlist ini'),
              () => {
                anchor.remove()
                close()
              },
            )}
          {item(
            Heart,
            liked
              ? t('Remove from favorites', 'Hapus dari favorit')
              : t('Add to favorites', 'Tambah ke favorit'),
            () => {
              heart(target)
              close()
            },
          )}
          {item(ListMusic, t('Add to queue', 'Tambah ke antrean'), () => {
            enqueue(target)
            close()
          })}
          <hr />
          {item(PenLine, t('Edit details', 'Edit detail'), details)}
          {tools && (
            <>
              {item(
                Sparkles,
                t('Auto-find details', 'Cari detail otomatis'),
                () => tools('findDetails'),
              )}
              {item(Search, t('Refind this song', 'Cari ulang lagu ini'), () =>
                tools('refind'),
              )}
              <hr />
              <button
                role="menuitem"
                className="trashTrack"
                onClick={() => tools('trashSong')}
              >
                <Trash2 size={17} />
                {t('Delete song', 'Hapus lagu')}
              </button>
            </>
          )}
        </>
      )}
    </div>
  )
}

export function AddSongs({ t, Modal, close, songs, list, change, Art }) {
  const [q, search] = useState(''),
    [limit, more] = useState(60)
  const found = songs.filter((s) => matches(s, q))
  const added = new Set(list.ids)
  return (
    <Modal title={t('Add songs', 'Tambah lagu')} close={close}>
      <div className="pickSongs">
        <b>{list.title}</b>
        <input
          autoFocus
          value={q}
          onChange={(e) => {
            search(e.target.value)
            more(60)
          }}
          type="search"
          placeholder={t('Search songs or artists', 'Cari lagu atau artis')}
        />
        <div>
          {found.slice(0, limit).map((s) => (
            <button
              key={s.id}
              disabled={added.has(s.id)}
              onClick={() => change(list, { ids: [...list.ids, s.id] })}
            >
              <Art x={s} />
              <span>
                {s.title}
                <small>{s.artist}</small>
              </span>
              {added.has(s.id) ? (
                <>
                  <Check size={16} />
                  {t('Added', 'Sudah ada')}
                </>
              ) : (
                <>
                  <Plus size={16} />
                  {t('Add', 'Tambah')}
                </>
              )}
            </button>
          ))}
          {!found.length && (
            <p>{t('No songs found', 'Lagu tidak ditemukan')}</p>
          )}
          {found.length > limit && (
            <button onClick={() => more(limit + 60)}>
              {t('Show more', 'Tampilkan lagi')}
            </button>
          )}
        </div>
        <button className="pill primary" onClick={close}>
          {t('Done', 'Selesai')}
        </button>
      </div>
    </Modal>
  )
}

export function Catalogue({
  positionRef,
  initialPosition,
  t,
  Art,
  songs,
  lists,
  albums,
  group,
  back,
  open,
  browse,
  newList,
  change,
  drop,
  add,
  edit,
  menu,
  launch,
  queueId,
  x,
  playing,
  toggle,
  heart,
  fav,
  time,
  log,
  empty,
  lyric,
  parsed,
  active,
  seek,
  reduced,
  lyrics,
  overlayLaunch,
  now,
  shuffle,
  random,
  choose,
  byid,
}) {
  const [filter, setFilter] = useState(initialPosition?.filter ?? 'all'),
    [side, setSide] = useState(
      initialPosition?.side ?? (group?.origin ? group.type : 'playlist'),
    ),
    [query, search] = useState(initialPosition?.query ?? ''),
    [limit, more] = useState(initialPosition?.limit ?? 80)
  const [drag, setDrag] = useState(null)
  const center = useRef()
  const sidebar = useRef()
  const right = useRef()
  const restore = useRef(initialPosition)
  React.useImperativeHandle(
    positionRef,
    () => () => ({
      filter,
      side,
      query,
      limit,
      center: center.current.scrollTop,
      left: sidebar.current.scrollTop,
      right: right.current.scrollTop,
    }),
    [filter, side, query, limit],
  )
  const artists = useMemo(() => lib.groups(songs, 'artist'), [songs])
  const genres = useMemo(() => lib.groups(songs, 'genre'), [songs])
  const favorites = useMemo(
    () => ({
      type: 'fav',
      id: 'liked',
      title: t('Liked Songs', 'Lagu disukai'),
      items: fav.map((k) => byid.get(k)).filter((v) => v?.type === 'song'),
    }),
    [fav, byid, t],
  )
  const kinds = {
    playlist: lists,
    artist: artists,
    genre: genres,
    album: albums,
    fav: [favorites],
    song: songs,
  }
  const labels = {
    all: t('All', 'Semua'),
    playlist: 'Playlist',
    album: 'Album',
    artist: t('Artists', 'Artis'),
    genre: 'Genre',
    fav: t('Favorites', 'Favorit'),
    song: t('Songs', 'Lagu'),
  }
  const songSelection = useMemo(() => {
    const song = byid.get(group?.songId)
    return song && lib.songCollection(song, songs)
  }, [byid, songs, group?.songId])
  const selected =
    songSelection ||
    (group && kinds[group.type]?.find((l) => l.id === group.id))
  const detail = query.trim() ? null : selected
  const playlist = detail?.type === 'playlist' ? detail : null
  const tone = useCoverTone(detail ? artwork(detail) : null)
  const recent = useMemo(
    () =>
      [
        ...new Set(
          log
            .slice()
            .sort((a, b) => b.when - a.when)
            .map((e) => e.id),
        ),
      ]
        .map((id) => byid.get(id))
        .filter((v) => v?.type === 'song'),
    [log, byid],
  )
  const rows =
    detail?.items ||
    (query.trim()
      ? songs.filter((s) => matches(s, query))
      : filter === 'recent'
        ? recent
        : filter === 'song'
          ? songs
          : null)
  const firstHome = recent.length ? recent : lists.length ? lists : albums
  function backToTop() {
    center.current.scrollTo({
      top: 0,
      behavior:
        reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
    })
  }
  const goHome = () => select('all')
  const go = (item) => {
    if (!item.items) {
      launch(item, songs)
      return
    }
    if (detail?.id === item.id && detail.type === item.type) return backToTop()
    browse(() => {
      search('')
      open(item)
    })
  }
  const select = (k) => {
    if (!group && !query && filter === k) return backToTop()
    browse(() => {
      search('')
      open(null)
      setFilter(k)
    })
  }
  useLayoutEffect(() => {
    if (restore.current) {
      center.current.scrollTop = restore.current.center
      sidebar.current.scrollTop = restore.current.left
      right.current.scrollTop = restore.current.right
      restore.current = null
      return
    }
    more(80)
    center.current.scrollTop = 0
    setDrag(null)
  }, [group?.id, group?.songId, filter, query])
  useEffect(() => {
    const keys = (e) => {
      if (
        e.key === 'Escape' &&
        query &&
        !document.querySelector('.shade,.songPop') &&
        !e.defaultPrevented
      ) {
        e.preventDefault()
        search('')
      }
    }
    document.addEventListener('keydown', keys)
    return () => document.removeEventListener('keydown', keys)
  }, [query])
  const slots = playlist?.ids
    .map((id, i) => (byid.has(id) ? i : -1))
    .filter((i) => i >= 0)
  function updateOrder(i, j) {
    if (!playlist || i === j || !slots || slots[i] == null) return
    const ids = playlist.ids.slice()
    const [id] = ids.splice(slots[i], 1)
    if (j != null) ids.splice(slots[j], 0, id)
    change(playlist, { ids }, { from: i, to: j })
  }
  const cover = (item) =>
    item.type === 'fav' ? (
      <span className="catLiked">
        <Heart fill="white" />
      </span>
    ) : (
      <Art x={item} />
    )
  const shelf = (name, items, type, all = false) =>
    items?.length > 0 && (
      <section className="catShelf">
        <div>
          <h2>{name}</h2>
          {!all && items.length > 4 && (
            <button onClick={() => select(type)}>
              {t('Show all', 'Lihat semua')}
            </button>
          )}
        </div>
        <div className={all ? 'expanded' : ''}>
          {items.slice(0, all ? limit : 4).map((v) => (
            <button
              className={v.type}
              key={v.id}
              onClick={() => go(v)}
              onContextMenu={(e) => {
                if (v.type === 'song') menu(v, e)
              }}
            >
              {cover(v)}
              <b>{v.title}</b>
              <small>{v.items ? songCount(v.items.length, t) : v.artist}</small>
            </button>
          ))}
        </div>
        {all && limit < items.length && (
          <button className="pill" onClick={() => more(limit + 80)}>
            {t('Show more', 'Tampilkan lagi')}
          </button>
        )}
      </section>
    )
  const hit =
    detail && detail.id === queueId && x && rows?.some((s) => s.id === x.id)
  const total = detail?.items.reduce((sum, v) => sum + (v.duration || 0), 0)
  return (
    <div className="musicCatalog">
      <div className="catSearch">
        {icon(House, t('Catalogue home', 'Beranda katalog'), goHome)}
        <label>
          <Search size={19} />
          <input
            type="search"
            aria-label={t('Search catalogue', 'Cari di katalog')}
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim() && rows?.length)
                launch(rows[0], rows)
            }}
            placeholder={t('What do you want to play?', 'Mau putar apa?')}
          />
        </label>
      </div>
      <div className="catGrid">
        <aside className="catLeft">
          <header>
            <Library size={19} />
            <h3>{t('Your library', 'Koleksimu')}</h3>
            {icon(Plus, t('Create playlist', 'Buat playlist'), newList)}
          </header>
          <div className="catChips">
            {['playlist', 'artist', 'album'].map((k) => (
              <button
                key={k}
                aria-pressed={side === k}
                onClick={() => setSide(k)}
              >
                {labels[k]}
              </button>
            ))}
          </div>
          <div ref={sidebar} className="catSideLists">
            {[...(side === 'playlist' ? [favorites] : []), ...kinds[side]].map(
              (v) => (
                <button
                  key={v.id}
                  className={v.type}
                  aria-current={detail?.id === v.id ? 'true' : undefined}
                  onClick={() => go(v)}
                >
                  {cover(v)}
                  <span>
                    <b>{v.title}</b>
                    <small>{songCount(v.items.length, t)}</small>
                  </span>
                </button>
              ),
            )}
          </div>
        </aside>
        <section ref={center} className="catCenter">
          {!detail && !query.trim() && (
            <div className="catChips catFilters">
              {['all', 'artist', 'genre', 'album', 'fav', 'song'].map((k) => (
                <button
                  key={k}
                  aria-pressed={filter === k}
                  onClick={() => (k === 'fav' ? go(favorites) : select(k))}
                >
                  {labels[k]}
                </button>
              ))}
            </div>
          )}
          {query.trim() ? (
            <>
              <h2 className="catHeading">
                {t('Search results', 'Hasil pencarian')}
              </h2>
              {shelf(
                t('In your library', 'Dalam koleksi'),
                [...lists, ...artists, ...albums, ...genres].filter((v) =>
                  matches({ title: v.title }, query),
                ),
                'playlist',
                true,
              )}
            </>
          ) : detail ? (
            <div className="catDetail" style={{ '--listTone': tone }}>
              <div className="catHero">
                {playlist ? (
                  <button
                    className="catChange"
                    onClick={() => edit(playlist)}
                    title={t('Change cover', 'Ganti sampul')}
                  >
                    {cover(detail)}
                    <span>
                      <ImagePlus />
                      {t('Change cover', 'Ganti sampul')}
                    </span>
                  </button>
                ) : (
                  cover(detail)
                )}
                <div>
                  <button onClick={group?.origin ? back : goHome}>
                    <ArrowLeft size={15} />
                    {labels[detail.type]}
                  </button>
                  <h1 title={detail.title}>{detail.title}</h1>
                  <p>
                    {songCount(rows.length, t)}
                    {total > 0 ? '  ·  ' + time(total) : ''}
                  </p>
                </div>
              </div>
              <div className="catTools">
                {icon(
                  hit && playing ? Pause : Play,
                  hit && playing ? t('Pause', 'Jeda') : t('Play', 'Putar'),
                  () => (hit ? toggle() : launch(detail)),
                  { disabled: !rows.length },
                )}
                {icon(Shuffle, t('Shuffle', 'Acak'), () => shuffle(!random), {
                  className: 'catIcon playbackMode',
                  'aria-pressed': !!random,
                })}
                {playlist && (
                  <>
                    <button className="catPill" onClick={() => add(playlist)}>
                      <Plus size={16} />
                      {t('Add', 'Tambah')}
                    </button>
                    <button className="catPill" onClick={() => edit(playlist)}>
                      <PenLine size={14} />
                      {t('Name & details', 'Nama & detail')}
                    </button>
                    {!playlist.example &&
                      icon(Trash2, t('Delete playlist', 'Hapus playlist'), () =>
                        drop(playlist),
                      )}
                  </>
                )}
              </div>
            </div>
          ) : !songs.length && !lists.length ? (
            empty
          ) : filter === 'all' ? (
            <>
              {shelf(
                recent.length
                  ? t('Recents', 'Terakhir diputar')
                  : lists.length
                    ? t('Your playlists', 'Playlist kamu')
                    : t('Your albums', 'Album kamu'),
                firstHome,
                recent.length ? 'recent' : lists.length ? 'playlist' : 'album',
              )}
              {shelf(
                t('Jump back in', 'Putar lagi'),
                recent.length && lists.length ? lists : songs,
                recent.length && lists.length ? 'playlist' : 'song',
              )}
              {shelf(labels.artist, artists, 'artist')}
              {shelf('Album', albums, 'album')}
            </>
          ) : filter !== 'song' && filter !== 'recent' ? (
            shelf(labels[filter], kinds[filter], filter, true)
          ) : null}
          {rows && (
            <div className={'catTracks ' + (playlist ? 'canSort' : '')}>
              {!detail && (
                <h2>
                  {filter === 'recent' && !query
                    ? t('Recents', 'Terakhir diputar')
                    : labels.song}
                </h2>
              )}
              {rows.length > 0 && (
                <div className="catRow catLegend">
                  <span>#</span>
                  <span>{t('Title', 'Judul')}</span>
                  <span className="catAlbum">Album</span>
                  <Clock3 size={15} />
                </div>
              )}
              {rows.slice(0, limit).map((s, i) => {
                const current = x?.id === s.id
                const actions = (e) =>
                  menu(s, e, playlist ? () => updateOrder(i, null) : null)
                return (
                  <div
                    key={s.id + '-' + i}
                    className={
                      'catRow ' +
                      (current ? 'isCurrent ' : '') +
                      (drag?.over === i ? 'catDrop' : '')
                    }
                    onContextMenu={actions}
                    onDragOver={(e) => {
                      if (!drag) return
                      e.preventDefault()
                      if (drag.over !== i) setDrag({ ...drag, over: i })
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      if (drag) updateOrder(drag.index, i)
                      setDrag(null)
                    }}
                  >
                    {playlist ? (
                      <button
                        draggable
                        className="catGrip"
                        title={t(
                          'Drag to reorder or press ↑ ↓',
                          'Geser atau tekan ↑ ↓',
                        )}
                        aria-label={t('Move ', 'Pindahkan ') + s.title}
                        onKeyDown={(e) => {
                          if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
                          e.preventDefault()
                          const j = i + (e.key === 'ArrowUp' ? -1 : 1)
                          if (j < 0 || j >= rows.length) return
                          updateOrder(i, j)
                          requestAnimationFrame(() =>
                            center.current
                              ?.querySelectorAll('.catGrip')
                              [j]?.focus(),
                          )
                        }}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move'
                          e.dataTransfer.setData('text/plain', String(i))
                          setDrag({ index: i })
                        }}
                        onDragEnd={() => setDrag(null)}
                      >
                        <GripVertical size={16} />
                      </button>
                    ) : (
                      <span>{i + 1}</span>
                    )}
                    <button
                      className="catTitle"
                      onClick={() => launch(s, rows, i, detail?.id)}
                    >
                      <Art x={s} />
                      <span>
                        <b>{s.title}</b>
                        <small>{s.artist}</small>
                      </span>
                    </button>
                    <span className="catAlbum">{s.album || '—'}</span>
                    <span>{s.duration ? time(s.duration) : '—'}</span>
                    {icon(Heart, t('Favorite', 'Favorit'), () => heart(s), {
                      'aria-pressed': fav.includes(s.id),
                    })}
                    {icon(Ellipsis, t('More', 'Lainnya'), actions)}
                  </div>
                )
              })}
              {!rows.length && (
                <p className="catEmpty">
                  {query
                    ? t('No matching songs', 'Lagu tidak ditemukan')
                    : t('No songs yet', 'Belum ada lagu')}
                </p>
              )}
              {limit < rows.length && (
                <button className="pill" onClick={() => more(limit + 80)}>
                  {t('Show more', 'Tampilkan lagi')}
                </button>
              )}
            </div>
          )}
          {!songs.length && (
            <button className="pill" onClick={choose}>
              <Plus />
              {t('Add folder', 'Tambah folder')}
            </button>
          )}
        </section>
        <aside ref={right} className="catRight">
          <header>
            <h3>{t('Now playing', 'Sedang diputar')}</h3>
            {x && icon(Ellipsis, t('More', 'Lainnya'), (e) => menu(x, e))}
          </header>
          {x ? (
            <>
              <button className="catSleeve" onClick={now}>
                <Art x={x} />
              </button>
              <div className="catInfo">
                <span>
                  <b>{x.title}</b>
                  <small>{x.artist}</small>
                </span>
                {icon(Heart, t('Favorite', 'Favorit'), () => heart(x), {
                  'aria-pressed': fav.includes(x.id),
                })}
              </div>
              <div className="catLyrics">
                <div className="catLyricHead">
                  <button onClick={lyrics}>
                    <Mic2 size={16} />
                    {t('Lyrics', 'Lirik')}
                  </button>
                  {overlayLaunch}
                </div>
                {lyric.trim() ? (
                  <Lines
                    key={x.id}
                    {...{ parsed, active, seek, reduced }}
                    plain={lyric}
                  />
                ) : (
                  <button className="catFind" onClick={lyrics}>
                    {t('Find or open lyrics', 'Cari atau buka lirik')}{' '}
                    <ChevronRight size={16} />
                  </button>
                )}
              </div>
            </>
          ) : (
            <p>{t('Choose a song', 'Pilih lagu')}</p>
          )}
        </aside>
      </div>
    </div>
  )
}
