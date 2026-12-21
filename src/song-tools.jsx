import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Download,
  FileAudio,
  PenLine,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { explain } from './online.jsx'
import './song-tools.css'

const api = window.voyager
export const localSong = (z) =>
  z?.type === 'song' && z.src?.startsWith('/media/')

export function useFindDetails(songs, scanning, setFiles, automatic) {
  const local = useMemo(() => songs.filter(localSong), [songs])
  const [job, setJob] = useState(null)
  const pending = useRef(null),
    seen = useRef(new Set())
  async function run(items, background = false) {
    if (pending.current || !items.length) return
    const task = (pending.current = { background, items })
    const report = {
      running: true,
      total: items.length,
      done: 0,
      updated: 0,
      errors: 0,
      background,
      fields: {},
    }
    for (const song of items) {
      if (task.stop) break
      const { id, title, artist, genre, album, albumArtist } = song
      seen.current.add(id)
      setJob({ ...report, title })
      const r = await api
        .songTool('find', {
          id,
          title,
          artist,
          genre,
          album,
          albumArtist,
          hasCover: !!song.cover,
          hasWords: !!(
            song.words ||
            song.autoLyrics ||
            localStorage.getItem('lrc-' + id)
          ),
        })
        .catch(() => ({ error: 'file' }))
      if (r.added?.length) {
        report.updated++
        report.fields = { ...report.fields }
        for (const key of r.added)
          report.fields[key] = (report.fields[key] || 0) + 1
        setFiles((old) =>
          old.map((v) =>
            v.id === id
              ? {
                  ...v,
                  ...r.fields,
                  autoLyrics: r.autoLyrics,
                  foundDetails: true,
                }
              : v,
          ),
        )
      } else if (r.error && !task.stop) report.errors++
      report.done++
    }
    pending.current = null
    setJob({ ...report, running: false, canceled: !!task.stop })
  }
  function stop() {
    if (pending.current) {
      pending.current.stop = true
      for (const item of pending.current.items) seen.current.add(item.id)
    }
    api.songTool('stopScan')
  }
  useEffect(() => {
    if (!automatic) {
      if (pending.current?.background) stop()
      return
    }
    if (scanning || job?.running) return
    const next = local.filter(
      (s) =>
        !seen.current.has(s.id) &&
        !s.foundDetails &&
        !/\[[a-f0-9]{12}\]\.mp3$/i.test(s.name),
    )
    if (!next.length) return
    const timer = setTimeout(() => run(next, true), 800)
    return () => clearTimeout(timer)
  }, [automatic, scanning, local, job?.running])
  return {
    local,
    run,
    stop,
    job,
    reset: () => {
      if (!pending.current) setJob(null)
    },
  }
}

function Summary({ song, Art }) {
  return (
    <div className="careSong">
      <Art x={song} />
      <div>
        <b>{song.title}</b>
        <small>
          {[song.artist, song.album].filter(Boolean).join(' · ') || song.name}
        </small>
      </div>
    </div>
  )
}

export function FindDetails({ t, Modal, close, Art, scan, target }) {
  const [folder, setFolder] = useState('')
  const { job, run, stop, local } = scan
  const names = {
    cover: t('Covers', 'Sampul'),
    lyrics: t('Lyrics', 'Lirik'),
    artist: t('Artists', 'Artis'),
    album: t('Albums', 'Album'),
    genre: 'Genre',
    albumArtist: t('Album artists', 'Artis album'),
  }
  const tracks = target
    ? [target]
    : folder
      ? local.filter((x) => x.root === folder)
      : local
  return (
    <Modal
      fixedHeader
      close={close}
      title={t('Auto-find details', 'Cari detail otomatis')}
    >
      <div className="careBody">
        {target && !job?.running ? (
          <Summary song={target} Art={Art} />
        ) : (
          !job?.running && (
            <select
              aria-label={t('Music folder', 'Folder musik')}
              value={folder}
              onChange={(e) => {
                setFolder(e.target.value)
                scan.reset()
              }}
            >
              <button type="button">
                <selectedcontent />
              </button>
              <option value="">
                {t('All music folders', 'Semua folder musik')}
              </option>
              {[...new Set(local.map((v) => v.root))].map((dir) => (
                <option key={dir} value={dir}>
                  {dir}
                </option>
              ))}
            </select>
          )
        )}
        <p>
          {t(
            'Find missing artwork, artist, album, genre and lyrics using song details and filenames. Voyager searches iTunes and LRCLIB and saves matches locally. Your audio files and edits stay unchanged.',
            'Cari sampul, artis, album, genre, dan lirik yang kosong berdasarkan detail lagu dan nama file. Voyager mencari di iTunes dan LRCLIB lalu menyimpan hasilnya secara lokal. File audio dan editanmu tetap utuh.',
          )}
        </p>
        {job && (
          <div className="scanStatus" role="status">
            <b>
              {job.running
                ? job.title
                : job.canceled
                  ? t('Scan stopped', 'Pemindaian dihentikan')
                  : t('Scan complete', 'Pemindaian selesai')}
            </b>
            <progress value={job.done} max={job.total} />
            <small>
              {job.done} / {job.total} · {job.updated}{' '}
              {t('updated', 'diperbarui')} ·{' '}
              {job.done - job.updated - job.errors} {t('unchanged', 'tetap')}{' '}
              {job.errors > 0 &&
                ' · ' + job.errors + ' ' + t('failed', 'gagal')}
            </small>
            {job.updated > 0 && (
              <div className="scanFields">
                {Object.keys(names)
                  .filter((k) => job.fields[k])
                  .map((k) => (
                    <span key={k}>
                      {names[k]} · {job.fields[k]}
                    </span>
                  ))}
              </div>
            )}
          </div>
        )}
        <div className="careActions">
          {job?.running ? (
            <>
              <button className="pill" onClick={stop}>
                {t('Stop', 'Hentikan')}
              </button>
              <button className="pill primary" onClick={close}>
                {t('Run in background', 'Jalankan di latar')}
              </button>
            </>
          ) : (
            <>
              <button className="pill" onClick={close}>
                {t('Close', 'Tutup')}
              </button>
              <button
                className="pill primary"
                disabled={!tracks.length}
                onClick={() => run(tracks)}
              >
                <Sparkles size={17} />
                {t('Scan', 'Pindai')} · {tracks.length}
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}

export function SongAction({
  t,
  Modal,
  close,
  Art,
  target,
  player,
  remove,
  commit,
  remember,
  time,
}) {
  const [title, setTitle] = useState(target.title)
  const [artist, setArtist] = useState(target.artist || '')
  const [url, setUrl] = useState('')
  const [result, show] = useState(null)
  const [pick, select] = useState(null)
  const [original, setOriginal] = useState(null)
  const [saved, save] = useState(null)
  const [busy, wait] = useState('')
  const [error, warn] = useState('')
  const alive = useRef(true)
  const operation = useRef(false)
  const pausedSource = useRef(null)
  const preview = useRef(null)
  const hasResults = !!result?.candidates?.length && !saved
  function pausePlayer() {
    const el = player.current
    if (el && !el.paused) {
      pausedSource.current = el.src
      el.pause()
    }
  }
  function resumePlayer() {
    const src = pausedSource.current
    pausedSource.current = null
    if (src && player.current?.src === src)
      player.current.play().catch(() => {})
  }
  const call = (action, args = {}) =>
    api.songTool(action, { ...args, id: target.id })
  useEffect(() => {
    alive.current = true
    call('checkFile').then((r) =>
      r.version
        ? setOriginal(r)
        : warn(t('File unavailable', 'File tidak tersedia')),
    )
    return () => {
      alive.current = false
      resumePlayer()
      if (operation.current) api.songTool('cancel')
    }
  }, [])
  function reset() {
    show(null)
    select(null)
    warn('')
  }
  async function perform(action, args) {
    if (operation.current) return
    operation.current = true
    wait(action)
    warn('')
    try {
      const r = await call(action, args)
      if (!alive.current || r?.canceled) return
      if (r.error) {
        warn(
          r.error === 'same'
            ? t(
                'That source is already in use. Choose another recording.',
                'Sumber ini sudah digunakan. Pilih rekaman lain.',
              )
            : explain(r.error, t),
        )
      } else if (action === 'refindSave') {
        save(r)
        remember(r)
      } else {
        show(r)
        select(r.index ?? null)
        if (!r.candidates?.length)
          warn(
            t(
              'No matching recordings. Try another title or paste a track link.',
              'Rekaman tidak ditemukan. Coba judul lain atau tempel tautan lagu.',
            ),
          )
      }
    } catch {
      warn(t('Cannot complete this request.', 'Permintaan gagal diproses.'))
    } finally {
      wait('')
      operation.current = false
    }
  }
  const search = (file = false) => {
    reset()
    perform('refind', {
      file,
      url: file ? '' : url.trim(),
      title,
      artist,
      duration: target.duration,
    })
  }
  async function confirm() {
    wait('trash')
    try {
      preview.current?.pause()
      const resume =
        pausedSource.current && pausedSource.current === player.current?.src
      if (resume && player.current.src.endsWith('/' + target.id))
        pausedSource.current = null
      else resumePlayer()
      const success = await commit(target, original.version, saved, resume)
      if (!success)
        warn(
          t(
            'The file changed or is in use. No playlist changes were made. Reopen this menu to retry.',
            'File berubah atau sedang dipakai. Playlist tidak diubah. Buka ulang menu ini untuk mencoba lagi.',
          ),
        )
    } finally {
      wait('')
    }
  }
  const heading = remove
    ? t('Delete song?', 'Hapus lagu?')
    : saved
      ? t('Replace recording?', 'Ganti rekaman?')
      : t('Refind this song', 'Cari ulang lagu ini')
  const canClose = busy !== 'trash' ? close : () => {}
  return (
    <Modal fixedHeader title={heading} close={canClose}>
      <div className={hasResults ? 'careBody refindMatches' : 'careBody'}>
        <Summary
          song={
            hasResults
              ? {
                  ...target,
                  title: result.title || title,
                  artist: result.artist || artist,
                  album: '',
                }
              : target
          }
          Art={Art}
        />
        {remove || saved ? (
          <div className="careConfirm">
            <small>{original?.path || target.name}</small>
            {saved && (
              <>
                <b>{t('Preview new recording', 'Dengarkan rekaman baru')}</b>
                <Summary song={saved.next} Art={Art} />
                <audio
                  ref={preview}
                  controls
                  preload="metadata"
                  onPlay={pausePlayer}
                  src={saved.next.src}
                />
              </>
            )}
            <p>
              {remove
                ? t(
                    'Move this audio file to the Recycle Bin? It will also be removed from playlists, favorites and the queue.',
                    'Pindahkan file audio ke Recycle Bin? Lagu juga akan dihapus dari playlist, favorit, dan antrean.',
                  )
                : t(
                    'The new recording is in your download folder. Replace moves the old file to the Recycle Bin and keeps its playlist positions and favorites. Keep both leaves the original and playlists unchanged.',
                    'Rekaman baru tersimpan di folder unduhan. Ganti memindahkan file lama ke Recycle Bin dan mempertahankan posisi playlist serta favorit. Pilih Simpan keduanya agar file lama dan playlist tetap utuh.',
                  )}
            </p>
          </div>
        ) : (
          <>
            {!hasResults && (
              <form
                className="refindForm"
                onSubmit={(e) => {
                  e.preventDefault()
                  search()
                }}
              >
                <label>
                  {t('Title', 'Judul')}
                  <input
                    maxLength={180}
                    disabled={!!busy}
                    required
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value)
                      reset()
                    }}
                  />
                </label>
                <label>
                  {t('Artist', 'Artis')}
                  <input
                    maxLength={180}
                    disabled={!!busy}
                    value={artist}
                    onChange={(e) => {
                      setArtist(e.target.value)
                      reset()
                    }}
                  />
                </label>
                <label>
                  {t('Track link (optional)', 'Tautan lagu (opsional)')}
                  <input
                    placeholder="https://…"
                    disabled={!!busy}
                    type="url"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value)
                      reset()
                    }}
                  />
                </label>
                <small>
                  {t(
                    'Spotify and Apple Music links search for matching recordings. You can also use a direct YouTube, SoundCloud, Bandcamp or Audius link.',
                    'Tautan Spotify dan Apple Music dipakai untuk mencari rekaman yang cocok. Bisa juga pakai tautan langsung YouTube, SoundCloud, Bandcamp, atau Audius.',
                  )}
                </small>
                <div className="careActions">
                  <button
                    className="pill"
                    type="button"
                    disabled={!!busy}
                    onClick={() => search(true)}
                  >
                    <FileAudio size={16} />
                    {t('Local file', 'File lokal')}
                  </button>
                  <button
                    className="pill primary"
                    disabled={!!busy || !title.trim()}
                  >
                    <Search size={16} />
                    {url.trim()
                      ? t('Check link', 'Cek tautan')
                      : t('Find recordings', 'Cari rekaman')}
                  </button>
                </div>
              </form>
            )}
            {hasResults && (
              <>
                <div className="refindHeading">
                  <b id="refindHeading">
                    {t('Recordings', 'Rekaman')}{' '}
                    <span>{result.candidates.length}</span>
                  </b>
                  <button type="button" disabled={!!busy} onClick={reset}>
                    <PenLine size={15} />
                    {t('Edit search', 'Ubah pencarian')}
                  </button>
                </div>
                <div
                  className="refindResults"
                  role="radiogroup"
                  aria-labelledby="refindHeading"
                >
                  {result.candidates.map((v, i) => (
                    <div key={v.url} data-active={pick === i}>
                      <label>
                        <input
                          type="radio"
                          name="recording"
                          checked={pick === i}
                          disabled={!!busy}
                          onChange={() => select(i)}
                        />
                        <span>
                          <b title={v.title} dir="auto">
                            {v.title}
                          </b>
                          <small title={v.channel}>
                            {[v.source || 'YouTube', v.channel]
                              .filter(Boolean)
                              .join(' · ')}
                          </small>
                        </span>
                      </label>
                      {v.versionMismatch && (
                        <small className="refindMismatch">
                          {t('Different version', 'Versi berbeda')}
                        </small>
                      )}
                      {!!v.duration && (
                        <small className="refindTime">{time(v.duration)}</small>
                      )}
                      {v.url.startsWith('https:') && (
                        <button
                          className="icon"
                          title={t('Open source', 'Buka sumber')}
                          onClick={() =>
                            call('openReview', { key: result.key, index: i })
                          }
                        >
                          <ArrowUpRight size={17} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {error && (
          <p className="careError" role="alert">
            {error}
          </p>
        )}
        {busy && (
          <small role="status">
            {busy === 'refind'
              ? t('Checking sources…', 'Memeriksa sumber…')
              : busy === 'refindSave'
                ? t(
                    'Saving and checking the audio…',
                    'Menyimpan dan memeriksa audio…',
                  )
                : t('Updating library…', 'Memperbarui koleksi…')}
          </small>
        )}
        {remove || saved ? (
          <div className="careActions">
            <button className="pill" disabled={!!busy} onClick={close}>
              {saved ? t('Keep both', 'Simpan keduanya') : t('Cancel', 'Batal')}
            </button>
            <button
              className="pill recycleSong"
              disabled={!original || !!busy}
              onClick={confirm}
            >
              <Trash2 size={16} />
              {saved
                ? t('Replace', 'Ganti')
                : t('Move to Recycle Bin', 'Pindahkan ke Recycle Bin')}
            </button>
          </div>
        ) : (
          hasResults && (
            <div className="careActions">
              <small>
                {t(
                  'Only save audio you have permission to download.',
                  'Simpan hanya audio yang boleh diunduh.',
                )}
              </small>
              <button
                className="pill primary"
                disabled={pick == null || !!busy || !original}
                onClick={() =>
                  perform('refindSave', { key: result.key, index: pick })
                }
              >
                <Download size={16} />
                {t('Save & preview', 'Simpan & dengarkan')}
              </button>
            </div>
          )
        )}
      </div>
    </Modal>
  )
}
