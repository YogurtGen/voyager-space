import { useState, useEffect } from 'react'
import {
  Download,
  FolderOpen,
  Music2,
  ListMusic,
  LoaderCircle,
  Check,
  Link2,
  Disc3,
  Mic2,
  ArrowRight,
  ExternalLink,
  Cloud,
} from 'lucide-react'
import './online.css'
const api = window.voyager

function explain(code, t) {
  switch (code) {
    case 'cancel':
      return t('Canceled', 'Dibatalkan')
    case 'link':
      return t(
        'Use a supported HTTPS link.',
        'Gunakan tautan HTTPS yang didukung.',
      )
    case 'busy':
      return t(
        'Another request is in progress.',
        'Permintaan lain sedang berjalan.',
      )
    case 'source':
      return t(
        'Matching recordings unavailable. Try another public source link.',
        'Rekaman yang cocok tidak tersedia. Coba tautan sumber publik lain.',
      )
    case 'match':
      return t('No close YouTube match', 'Tidak ada hasil YouTube yang cocok')
    case 'private':
    case 'empty':
      return t(
        'No public tracks or playlists found. Try a direct playlist link.',
        'Lagu atau playlist publik tidak ditemukan. Coba tautan playlist langsung.',
      )
    case 'tools':
      return t('Missing download tools', 'Komponen unduhan tidak ditemukan')
    case 'timeout':
      return t('Request timed out', 'Waktu permintaan habis')
    case 'convert':
      return t('Audio conversion failed', 'Konversi audio gagal')
    default:
      return t(
        'Unavailable. Check your connection, link and destination.',
        'Tidak tersedia. Periksa koneksi, tautan, dan folder tujuan.',
      )
  }
}
function DownloadProgress({ t, status }) {
  const phases = {
    check: t('Checking files', 'Memeriksa file'),
    search: t('Matching audio', 'Mencari rekaman'),
    soundcloud: t('Searching SoundCloud', 'Mencari di SoundCloud'),
    audio: t('Downloading', 'Mengunduh'),
    tags: t('Cover & metadata', 'Sampul & metadata'),
    encode: t('Converting to MP3', 'Mengonversi ke MP3'),
    lyrics: t('Getting lyrics', 'Mengambil lirik'),
  }
  return (
    <div className="downloadProgress">
      <div>
        <b>{status.title}</b>
        <small>
          {status.completed} / {status.total} {t('processed', 'diproses')}
        </small>
      </div>
      <progress
        aria-label={t('Tracks processed', 'Lagu diproses')}
        value={status.completed}
        max={status.total}
      />
      {status.tasks.map((task) => (
        <div key={task.index}>
          <span>{task.title}</span>
          <small>{phases[task.phase]}</small>
        </div>
      ))}
    </div>
  )
}
function Option({ icon: Icon, title, hint, value, change }) {
  return (
    <label className="downloadOption">
      <Icon size={18} />
      <div>
        <b>{title}</b>
        <small>{hint}</small>
      </div>
      <input
        type="checkbox"
        role="switch"
        checked={value}
        onChange={(e) => change(e.target.checked)}
      />
    </label>
  )
}
function reviewTime(seconds) {
  if (!seconds) return ''
  const n = Math.round(seconds)
  return ' · ' + Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
function ReviewList({ rows, t, approve, picks, choose, error }) {
  const count = Object.keys(picks).length
  async function open(key, index) {
    const result = await api
      .online('openReview', { key, index })
      .catch(() => null)
    if (!result?.opened) error([{ reason: 'link' }])
  }
  return (
    <section className="reviewList">
      <b>
        {t('Needs review', 'Perlu ditinjau')} · {rows.length}
      </b>
      <small>
        {t(
          'Open a link to check the recording. Only selected versions will download.',
          'Buka tautan untuk memeriksa rekaman. Hanya versi yang kamu pilih yang akan diunduh.',
        )}
      </small>
      <div>
        {rows.map(({ key, title, artist, duration, candidates }) => (
          <article key={key}>
            <b>
              {title} · {artist}
              {reviewTime(duration)}
            </b>
            {candidates.map((v, index) => (
              <div className="reviewChoice" key={v.url}>
                <label>
                  <input
                    type="checkbox"
                    checked={picks[key] === index}
                    onChange={() => {
                      const next = { ...picks }
                      if (next[key] === index) delete next[key]
                      else next[key] = index
                      choose(next)
                    }}
                  />
                  <span>
                    {v.title}
                    <small>
                      {v.channel}
                      {reviewTime(v.duration)}
                    </small>
                  </span>
                </label>
                <button
                  type="button"
                  title={v.url}
                  onClick={() => open(key, index)}
                >
                  {v.source} <ExternalLink size={14} />
                </button>
              </div>
            ))}
            {!candidates.length && (
              <button className="reviewSearch" onClick={() => open(key, -1)}>
                {t('No match · Search online', 'Belum cocok · Cari online')}{' '}
                <ExternalLink size={14} />
              </button>
            )}
          </article>
        ))}
      </div>
      <section className="reviewActions">
        <button type="button" disabled={!count} onClick={() => choose({})}>
          {t('Clear selection', 'Hapus pilihan')}
        </button>
        <button
          type="button"
          className="pill primary"
          onClick={approve}
          disabled={!count}
        >
          <Download size={16} />
          {t('Download selected', 'Unduh pilihan')} · {count}
        </button>
      </section>
    </section>
  )
}
export function Online({ t, visible, close, Modal, onFinish, busy, setBusy }) {
  const [value, setValue] = useState(''),
    [destination, setDestination] = useState('')
  const [items, setItems] = useState([]),
    [selected, select] = useState([])
  const [lyrics, setLyrics] = useState(true),
    [metadata, setMetadata] = useState(true),
    [soundcloud, setSoundcloud] = useState(false),
    [picks, choose] = useState({}),
    [match, setMatch] = useState(false)
  const [status, setStatus] = useState(null),
    [summary, setSummary] = useState(null),
    [errors, setErrors] = useState([])
  const [stopping, stop] = useState(false)
  useEffect(() => api.ontransfer(setStatus), [])
  useEffect(() => {
    if (visible) api.destination().then(setDestination)
  }, [visible])
  if (!visible) return null
  const lookup = items.some(
    (v) =>
      selected.includes(v.key) && ['Spotify', 'Apple Music'].includes(v.source),
  )
  function reset() {
    setItems([])
    select([])
    setMatch(false)
    setSoundcloud(false)
    choose({})
    setErrors([])
    setSummary(null)
  }
  async function send(action) {
    setBusy(action)
    stop(false)
    setStatus(null)
    setErrors([])
    if (action !== 'approve') setSummary(null)
    const checking = action === 'inspect'
    if (checking) reset()
    try {
      const links = value.trim().split(/\s+/)
      const r = await api.online(
        action,
        checking
          ? { links }
          : {
              keys: selected,
              lyrics,
              match,
              soundcloud,
              lookup: metadata,
              picks: Object.entries(picks).map(([key, index]) => ({
                key: Number(key),
                index,
              })),
            },
      )
      if (r.error) {
        setErrors([{ reason: r.error }])
        return
      }
      setErrors(r.errors)
      if (checking) {
        setItems(r.choices)
        select(r.choices.length === 1 ? [r.choices[0].key] : [])
      } else {
        choose({})
        if (action === 'approve') {
          const combined = {
            ...r,
            sources: [...summary.sources, ...r.sources],
            errors: [...summary.errors, ...r.errors],
            lists: [
              ...new Map(
                [...summary.lists, ...r.lists].map((l) => [l.id, l]),
              ).values(),
            ],
          }
          for (const field of [
            'saved',
            'existing',
            'synced',
            'plain',
            'existingLyrics',
            'missing',
          ])
            combined[field] += summary[field]
          setSummary(combined)
        } else setSummary(r)
        setItems([])
        select([])
        await onFinish(r)
      }
    } catch {
      setErrors([{ reason: 'network' }])
    } finally {
      setBusy('')
      stop(false)
    }
  }
  return (
    <Modal
      title={t('Download music', 'Unduh musik')}
      close={close}
      wide
      fixedHeader
    >
      <div className="online">
        <div className="platforms">
          Spotify · YouTube Music · YouTube · SoundCloud · Apple Music
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send('inspect')
          }}
        >
          <Link2 size={18} />
          <textarea
            autoFocus
            disabled={!!busy}
            aria-label={t('Music links', 'Tautan musik')}
            rows={2}
            maxLength={12000}
            placeholder={t(
              'Paste a song, playlist or public profile link. One per line.',
              'Tempel tautan lagu, playlist, atau profil publik. Satu per baris.',
            )}
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              reset()
            }}
          />
          <button className="pill" disabled={!!busy || !value.trim()}>
            {t('Check links', 'Cek tautan')}
            <ArrowRight />
          </button>
        </form>
        {items.length > 0 && busy !== 'download' && (
          <>
            <div className="choiceTitle">
              <b>
                {selected.length} / {items.length} {t('selected', 'dipilih')}
              </b>
              <button
                disabled={!!busy}
                onClick={() =>
                  select(
                    selected.length === items.length
                      ? []
                      : items.map((v) => v.key),
                  )
                }
              >
                {selected.length === items.length
                  ? t('Clear selection', 'Hapus pilihan')
                  : t('Select all', 'Pilih semua')}
              </button>
            </div>
            <div className="linkChoices">
              {items.map((v) => {
                const single = v.kind === 'track',
                  I = single ? Music2 : ListMusic
                return (
                  <label key={v.key}>
                    <input
                      type="checkbox"
                      checked={selected.includes(v.key)}
                      disabled={!!busy}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...selected, v.key]
                            : selected.filter((n) => n !== v.key),
                        )
                      }
                    />
                    <I size={18} />
                    <div>
                      <b>{v.title}</b>
                      <small>
                        {[
                          v.source,
                          v.artist,
                          !single &&
                            v.count &&
                            v.count + ' ' + t('tracks', 'lagu'),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </div>
                  </label>
                )
              })}
            </div>
            <small>
              {t(
                'Only publicly listed items are shown. For missing playlists, paste their links directly.',
                'Hanya konten yang terlihat publik. Jika ada playlist yang belum muncul, tempel tautannya langsung.',
              )}
            </small>
            {lookup && (
              <div className="downloadOptions matchSources">
                <Option
                  icon={Music2}
                  title="YouTube Music · YouTube"
                  hint={t(
                    'Save official matches and review other versions',
                    'Simpan hasil resmi dan tinjau versi lainnya',
                  )}
                  value={match}
                  change={setMatch}
                />
                <Option
                  icon={Cloud}
                  title="SoundCloud"
                  hint={
                    match
                      ? t(
                          'If YouTube misses a track, suggest alternatives for review',
                          'Jika YouTube gagal, tawarkan versi lain untuk ditinjau',
                        )
                      : t(
                          'Choose recordings manually before downloading',
                          'Pilih rekaman secara manual sebelum mengunduh',
                        )
                  }
                  value={soundcloud}
                  change={setSoundcloud}
                />
              </div>
            )}
          </>
        )}
        {!busy && !summary && (
          <>
            <button
              className="savePath"
              title={destination}
              onClick={async () => setDestination(await api.destination(true))}
            >
              <FolderOpen size={18} />
              <span>
                <strong>{t('Save to', 'Simpan ke')}</strong>
                <small>{destination}</small>
              </span>
              <b>{t('Change', 'Ganti')}</b>
            </button>
            <div className="downloadOptions">
              <Option
                icon={Disc3}
                title={t(
                  'Album, artwork and genre',
                  'Album, sampul, dan genre',
                )}
                hint={t('Look up details on iTunes', 'Cari detail di iTunes')}
                value={metadata}
                change={setMetadata}
              />
              <Option
                icon={Mic2}
                title={t('Include lyrics', 'Sertakan lirik')}
                hint={t(
                  'Synced lyrics from LRCLIB when available',
                  'Lirik sinkron dari LRCLIB jika tersedia',
                )}
                value={lyrics}
                change={setLyrics}
              />
            </div>
            <div className="transferLine">
              <small>
                {t(
                  'Only download audio you have permission to save.',
                  'Unduh hanya audio yang diizinkan untuk kamu simpan.',
                )}
              </small>
              <button
                className="pill primary"
                disabled={!selected.length || (lookup && !match && !soundcloud)}
                onClick={() => send('download')}
              >
                <Download />
                {t('Download MP3', 'Unduh MP3')}
              </button>
            </div>
          </>
        )}
        {busy && (
          <div className="transferLine">
            <LoaderCircle className="progressWheel" size={18} />
            {status?.total ? (
              <DownloadProgress t={t} status={status} />
            ) : (
              <div>
                <b>
                  {busy === 'inspect'
                    ? t('Checking links…', 'Memeriksa tautan…')
                    : status?.title || t('Preparing…', 'Menyiapkan…')}
                </b>
                <small>
                  {t(
                    'You can close this window and keep listening.',
                    'Kamu bisa menutup panel ini sambil mendengarkan musik.',
                  )}
                </small>
              </div>
            )}
            <button
              className="pill"
              disabled={stopping}
              onClick={() => {
                stop(true)
                api.online('cancel')
              }}
            >
              {stopping ? '…' : t('Cancel', 'Batal')}
            </button>
          </div>
        )}
        {summary && !busy && (
          <div className="transferSummary">
            <b>
              {summary.canceled
                ? t('Canceled', 'Dibatalkan')
                : t('Download report', 'Laporan unduhan')}
            </b>
            <div>
              {summary.saved} {t('saved', 'tersimpan')} · {summary.existing}{' '}
              {t('already local', 'sudah ada')} · {summary.lists.length}{' '}
              playlist · {summary.errors.length} {t('failed', 'gagal')}
            </div>
            {summary.review.length > 0 && (
              <ReviewList
                rows={summary.review}
                t={t}
                picks={picks}
                choose={choose}
                error={setErrors}
                approve={() => send('approve')}
              />
            )}
            {lyrics && (
              <small>
                {t('Lyrics', 'Lirik')} · {summary.synced}{' '}
                {t('synced', 'sinkron')} · {summary.plain}{' '}
                {t('plain text', 'teks biasa')} · {summary.existingLyrics}{' '}
                {t('existing', 'sudah ada')} · {summary.missing}{' '}
                {t('unavailable', 'tidak tersedia')}
              </small>
            )}
            <small>{destination}</small>
            {summary.sources.length > 0 && (
              <details>
                <summary>{t('Audio sources', 'Sumber audio')}</summary>
                {summary.sources.map((v, i) => (
                  <div key={i}>
                    {v.title} · {v.url}
                  </div>
                ))}
              </details>
            )}
            <button
              className="pill"
              onClick={() => {
                reset()
                setValue('')
              }}
            >
              <Check />
              {t('New download', 'Unduhan baru')}
            </button>
          </div>
        )}
        {errors.length > 0 && (
          <div role="alert">
            {errors.map((e, i) => (
              <div key={i}>
                {e.title && <b>{e.title} · </b>}
                {explain(e.reason, t)}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}
