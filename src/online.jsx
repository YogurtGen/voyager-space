import { useState, useEffect, useRef, useMemo } from 'react'
import { reviewPlan } from './review-plan.cjs'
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
  ArrowLeft,
  ExternalLink,
  Cloud,
  Sparkles,
  ChevronDown,
  Search,
} from 'lucide-react'
import './online.css'
const api = window.voyager

export function explain(code, t) {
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
    case 'singleOnly':
      return t(
        'Playlist unavailable. Only the linked song was found.',
        'Playlist tidak tersedia. Hanya lagu di tautan yang ditemukan.',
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
function recheckLabel(reason, t) {
  switch (reason) {
    case 'empty':
      return t('No recording found', 'Rekaman belum ditemukan')
    case 'ambiguous':
      return t(
        'Two close matches · compare versions',
        'Kandidat hampir sama · bandingkan versinya',
      )
    case 'artist':
      return t('Artist not confirmed', 'Artis belum terkonfirmasi')
    case 'duration':
      return t('Duration differs', 'Durasi berbeda')
    case 'timing':
      return t('Duration unknown', 'Durasi belum diketahui')
    case 'version':
      return t('Different version', 'Versi berbeda')
    case 'title':
      return t('Check the title', 'Periksa judul')
    case 'video':
      return t(
        'Might include video audio',
        'Mungkin ada audio tambahan dari video',
      )
    case 'failed':
      return t('Previous download failed', 'Unduhan sebelumnya gagal')
    case 'better':
      return t(
        'Another version ranks higher',
        'Ada versi lain yang lebih cocok',
      )
    default:
      return t('Check the source', 'Periksa sumber')
  }
}
function ReviewList({
  rows,
  t,
  approve,
  retry,
  picks,
  choose,
  corrections,
  correct,
  error,
  update,
}) {
  const [expanded, expand] = useState({})
  const [pending, wait] = useState(null)
  const [filter, show] = useState('all')
  const [feedback, note] = useState('')
  const [keywords, change] = useState({})
  const [manual, setManual] = useState(null)
  const [url, setUrl] = useState('')
  async function addSource(row, file = false) {
    wait(row.key)
    note('')
    try {
      const r = await api.online('manualSource', {
        key: row.key,
        url: url.trim(),
        file,
      })
      if (r.canceled) return
      if (!r.candidates) throw Error()
      update(row.key, r.candidates)
      choose({ ...picks, [row.key]: r.index })
      correct((old) => ({ ...old, [row.key]: r.index }))
      show('all')
      setManual(null)
      setUrl('')
      note(
        t(
          'Source selected. Check the recording before confirming.',
          'Sumber dipilih. Periksa rekamannya sebelum menyetujui.',
        ),
      )
    } catch {
      note(
        t(
          'Cannot use this source. Try a public track link with downloads enabled or choose a local audio file.',
          'Sumber tidak tersedia. Gunakan tautan lagu publik yang bisa diunduh atau pilih file audio lokal.',
        ),
      )
    } finally {
      wait(null)
    }
  }
  const plan = useMemo(
    () => reviewPlan(rows, picks, corrections),
    [rows, picks, corrections],
  )
  const suggestions = Object.keys(plan.additions).length
  function auto() {
    choose({ ...picks, ...plan.additions })
    show(plan.recheck.length ? 'recheck' : 'selected')
    note(
      t(
        'Selected ' +
          suggestions +
          ' more. You can change or uncheck any pick.',
        suggestions +
          ' lagu tambahan dicentang. Kamu bisa mengganti versi atau membatalkan centangnya.',
      ),
    )
  }
  async function more(row) {
    wait(row.key)
    try {
      const result = await api.online('moreReview', {
        key: row.key,
        query: keywords[row.key],
      })
      if (!result?.candidates) throw Error()
      update(row.key, result.candidates)
      const added = result.candidates.length - row.candidates.length
      note(
        added
          ? '+' + added + t(' options for ', ' pilihan untuk ') + row.title
          : t(
              'No new matches. Try other keywords.',
              'Tidak ada hasil baru. Coba kata kunci lain.',
            ),
      )
    } catch {
      note(t('Search failed. Try again.', 'Pencarian gagal. Coba lagi.'))
    } finally {
      wait(null)
    }
  }
  const count = plan.selected.length
  async function open(key, index) {
    const result = await api
      .online('openReview', { key, index })
      .catch(() => null)
    if (!result?.opened) error([{ reason: 'link' }])
  }
  return (
    <section className="reviewList">
      <header className="reviewHead">
        <b>
          {t('Needs review', 'Perlu ditinjau')} · {rows.length}
        </b>
        <button
          type="button"
          className="pill"
          disabled={!suggestions || !!pending}
          onClick={auto}
        >
          <Sparkles size={16} />
          {t('Auto Review', 'Tinjau otomatis')} · {suggestions}
        </button>
      </header>
      <small aria-live="polite">
        {feedback ||
          t(
            'Auto Review selects the closest recording, including uncertain matches. Check them before downloading.',
            'Tinjau otomatis mencentang rekaman terdekat, termasuk yang meragukan. Periksa sebelum mengunduh.',
          )}
      </small>
      <nav className="reviewTabs">
        {[
          [t('All', 'Semua'), 'all', rows.length],
          [t('Selected', 'Terpilih'), 'selected', count],
          [t('Unchecked', 'Belum dipilih'), 'left', rows.length - count],
          [
            t('Need recheck', 'Perlu dicek ulang'),
            'recheck',
            plan.recheck.length,
          ],
        ].map(([name, id, n]) => (
          <button
            type="button"
            key={id}
            className={id === 'recheck' && n ? 'recheckTab' : undefined}
            aria-pressed={filter === id}
            onClick={() => show(id)}
          >
            {name} · {n}
          </button>
        ))}
        <button
          className="retryTracks"
          type="button"
          disabled={!!pending || count >= rows.length}
          onClick={retry}
        >
          {t('Retry missing tracks', 'Coba lagi lagu yang belum ditemukan')}
        </button>
      </nav>
      <div className="reviewRows" key={filter}>
        {!plan[filter].length && (
          <small className="reviewEmpty">
            {filter === 'recheck'
              ? t(
                  'Nothing needs rechecking.',
                  'Tidak ada yang perlu dicek ulang.',
                )
              : t('No tracks in this tab.', 'Tidak ada lagu di tab ini.')}
          </small>
        )}
        {plan[filter].map(({ row, reason, index: best, confirmed }) => {
          const { key, title, artist, duration, candidates } = row
          const first = picks[key] ?? best ?? 0
          return (
            <article key={key}>
              <b>
                {title} · {artist}
                {reviewTime(duration)}
              </b>
              {reason && (
                <div className="recheckReason">
                  <small>{recheckLabel(reason, t)}</small>
                  {picks[key] != null && (
                    <button
                      type="button"
                      disabled={!!pending}
                      onClick={() => {
                        correct((old) => ({ ...old, [key]: picks[key] }))
                        note(
                          t(
                            'Marked as reviewed. Your selection is unchanged.',
                            'Sudah dicek. Pilihan tetap dicentang.',
                          ),
                        )
                      }}
                    >
                      <Check size={14} />
                      {t('Keep this version', 'Pakai versi ini')}
                    </button>
                  )}
                </div>
              )}
              {candidates.map(
                (v, index) =>
                  (expanded[key] || first === index) && (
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
                            correct((old) => ({
                              ...old,
                              [key]: next[key] ?? null,
                            }))
                            note('')
                          }}
                        />
                        <span>
                          {v.title}
                          {v.manual && <em>{t('Manual', 'Manual')}</em>}
                          {v.isrcMatch && <em>ISRC</em>}
                          {confirmed && index === picks[key] && !v.manual && (
                            <em>{t('Reviewed', 'Sudah dicek')}</em>
                          )}
                          {!reason && !confirmed && index === best && (
                            <em>{t('Suggested', 'Saran')}</em>
                          )}
                          {(v.versionMismatch || v.video) && (
                            <em className="alternate">
                              {v.video
                                ? 'Video'
                                : t('Other version', 'Versi lain')}
                            </em>
                          )}
                          <small>
                            {v.channel}
                            {reviewTime(v.duration)}
                          </small>
                        </span>
                      </label>
                      {v.source === 'File' ? (
                        <small>{t('Local file', 'File lokal')}</small>
                      ) : (
                        <button
                          type="button"
                          title={v.url}
                          disabled={!!pending}
                          onClick={() => open(key, index)}
                        >
                          {v.source} <ExternalLink size={14} />
                        </button>
                      )}
                    </div>
                  ),
              )}
              <div className="reviewMore">
                <button
                  type="button"
                  onClick={() => expand({ ...expanded, [key]: !expanded[key] })}
                  aria-expanded={!!expanded[key]}
                >
                  <ChevronDown size={14} />
                  {expanded[key]
                    ? t('Collapse', 'Tutup')
                    : t('Compare & search', 'Bandingkan & cari')}{' '}
                  · {candidates.length}
                </button>
                <button
                  type="button"
                  disabled={!!pending}
                  aria-expanded={manual === key}
                  onClick={() => {
                    setUrl('')
                    setManual(manual === key ? null : key)
                  }}
                >
                  <Link2 size={14} />
                  {t('Manual source', 'Sumber manual')}
                </button>
                <button
                  type="button"
                  disabled={!!pending}
                  onClick={() => open(key, row.bandcampBrowser ? -2 : -1)}
                >
                  {row.bandcampBrowser
                    ? t('Search Bandcamp', 'Cari di Bandcamp')
                    : t('Search online', 'Cari online')}{' '}
                  <ExternalLink size={13} />
                </button>
              </div>
              {manual === key && (
                <div className="manualSource">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      addSource(row)
                    }}
                  >
                    <input
                      autoFocus
                      type="url"
                      required
                      maxLength={2048}
                      aria-label={t('Track link', 'Tautan lagu')}
                      placeholder={t(
                        'Paste a direct track link',
                        'Tempel tautan lagu langsung',
                      )}
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                    />
                    <button disabled={!!pending || !url.trim()} type="submit">
                      {pending === key ? (
                        <LoaderCircle className="progressWheel" size={16} />
                      ) : (
                        <Check size={15} />
                      )}
                      {t('Check link', 'Cek tautan')}
                    </button>
                  </form>
                  <small>
                    YouTube · YouTube Music · SoundCloud · Bandcamp · Audius
                  </small>
                  <div className="reviewMore">
                    <button
                      disabled={!!pending}
                      onClick={() => addSource(row, true)}
                    >
                      <FolderOpen size={15} />
                      {t('Choose audio file', 'Pilih file audio')}
                    </button>
                    <button disabled={!!pending} onClick={() => open(key, -2)}>
                      {t('Search Bandcamp', 'Cari di Bandcamp')}{' '}
                      <ExternalLink size={13} />
                    </button>
                  </div>
                </div>
              )}
              {expanded[key] && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    more(row)
                  }}
                >
                  <input
                    maxLength={200}
                    aria-label={t(
                      'Search for more versions',
                      'Cari versi lain',
                    )}
                    value={keywords[key] ?? artist + ' ' + title}
                    onChange={(e) =>
                      change({ ...keywords, [key]: e.target.value })
                    }
                  />
                  <button type="submit" disabled={!!pending}>
                    {pending === key ? (
                      <LoaderCircle className="progressWheel" size={15} />
                    ) : (
                      <Search size={15} />
                    )}
                    {t('Find more', 'Cari lagi')}
                  </button>
                </form>
              )}
            </article>
          )
        })}
      </div>
      <section className="reviewActions">
        <button
          type="button"
          disabled={!!pending || (!count && !Object.keys(corrections).length)}
          onClick={() => {
            choose({})
            correct({})
            show('all')
            note('')
          }}
        >
          {t('Clear selection', 'Hapus pilihan')}
        </button>
        <button
          type="button"
          className="pill primary"
          onClick={approve}
          disabled={!count || !!pending}
        >
          <Download size={16} />
          {t('Download selected', 'Unduh pilihan')} · {count}
        </button>
      </section>
    </section>
  )
}
function CollectionNotes({ item, t }) {
  return (
    <>
      {item.mixLimit && item.kind === 'playlist' && (
        <small>
          {t(
            'YouTube Mix · up to ' + item.mixLimit + ' tracks per check',
            'Mix otomatis · hingga ' + item.mixLimit + ' lagu per pengecekan',
          )}
        </small>
      )}
      {!!item.skipped && (
        <small>
          {item.skipped}{' '}
          {t('unavailable tracks skipped', 'lagu tidak tersedia dilewati')}
        </small>
      )}
      {item.truncated && (
        <small>
          {t(
            'Showing the first 2,000 entries',
            'Menampilkan 2.000 entri pertama',
          )}
        </small>
      )}
    </>
  )
}

function TrackPicker({ t, item, initial, apply, back }) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(80)
  const [tracks, setTracks] = useState(item.tracks)
  const [previewCount, showPreviews] = useState(12)
  const nextPage = useRef(0)
  useEffect(() => {
    let closed = false
    async function load() {
      for (
        let start = nextPage.current;
        start < Math.min(previewCount, item.tracks.length);
        start += 12
      ) {
        if (!item.tracks.slice(start, start + 12).some((v) => v.missingTitle))
          continue
        const r = await api.online('previewTitles', { key: item.key, start })
        if (closed || !r.tracks) return
        nextPage.current = start + 12
        setTracks((old) =>
          old.map((v, i) =>
            r.tracks[i - start] ? { ...v, ...r.tracks[i - start] } : v,
          ),
        )
      }
    }
    load().catch(() => {})
    return () => {
      closed = true
    }
  }, [item, previewCount])
  const [chosen, setChosen] = useState(
    () => new Set(initial ?? item.tracks.map((_, i) => i)),
  )
  const needle = query.trim().toLowerCase()
  const matches = tracks
    .map((_, i) => i)
    .filter((i) => {
      const { title, artist } = tracks[i]
      return !needle || (title + ' ' + artist).toLowerCase().includes(needle)
    })
  const linked = item.tracks.findIndex((v) => v.linked)
  const all = matches.length > 0 && matches.every((i) => chosen.has(i))
  function toggle(indices, on) {
    const next = new Set(chosen)
    for (const i of indices) on ? next.add(i) : next.delete(i)
    setChosen(next)
  }
  return (
    <div className="online trackPicker">
      <div className="pickerHead">
        <button
          className="pill"
          onClick={back}
          aria-label={t('Back', 'Kembali')}
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <small>
            {item.source} · {item.tracks.length} {t('tracks', 'lagu')}
          </small>
          <b title={item.title}>{item.title}</b>
          <CollectionNotes item={item} t={t} />
        </div>
      </div>
      <div className="pickerSearch">
        <Search size={17} />
        <input
          autoFocus
          type="search"
          placeholder={t('Search titles or artists', 'Cari judul atau artis')}
          aria-label={t('Search tracks', 'Cari lagu')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setLimit(80)
          }}
        />
      </div>
      <div className="choiceTitle">
        <button
          disabled={!matches.length}
          onClick={() => toggle(matches, !all)}
        >
          {needle
            ? all
              ? t('Clear matches', 'Batal pilih hasil')
              : t('Select matches', 'Pilih semua hasil')
            : all
              ? t('Clear selection', 'Hapus pilihan')
              : t('Select all', 'Pilih semua')}
        </button>
        {linked >= 0 && (
          <button
            onClick={() => {
              setChosen(new Set([linked]))
              setQuery('')
              setLimit(Math.max(80, linked + 1))
            }}
          >
            {t('Linked song only', 'Hanya lagu di tautan')}
          </button>
        )}
      </div>
      <div
        className="linkChoices pickerRows"
        key={needle}
        onScroll={(e) => {
          const el = e.currentTarget
          if (
            el.scrollHeight - el.scrollTop - el.clientHeight < 240 &&
            limit < matches.length
          )
            setLimit(limit + 80)
          if (
            item.source === 'SoundCloud' &&
            el.scrollTop + el.clientHeight > (previewCount - 5) * 48 &&
            previewCount < tracks.length
          )
            showPreviews(
              Math.max(previewCount + 12, Math.ceil(el.scrollTop / 48) + 16),
            )
        }}
      >
        {matches.slice(0, limit).map((i) => {
          const v = tracks[i]
          return (
            <label key={i}>
              <input
                type="checkbox"
                checked={chosen.has(i)}
                onChange={(e) => toggle([i], e.target.checked)}
              />
              <small className="trackIndex">{i + 1}</small>
              <div>
                <b title={v.title}>{v.title}</b>
                {v.artist && <small>{v.artist}</small>}
              </div>
              {v.linked && <Link2 size={16} />}
              <small>{reviewTime(v.duration).replace(' · ', '')}</small>
            </label>
          )
        })}
        {!matches.length && <small>{t('No matches', 'Tidak ada hasil')}</small>}
      </div>
      <div className="transferLine">
        <b>
          {chosen.size} / {item.tracks.length} {t('selected', 'dipilih')}
        </b>
        <button
          className="pill primary"
          disabled={!chosen.size}
          onClick={() => apply([...chosen].sort((a, b) => a - b))}
        >
          <Check size={17} />
          {t('Use selection', 'Gunakan pilihan')}
        </button>
      </div>
    </div>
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
    [corrections, correct] = useState({}),
    [match, setMatch] = useState(false)
  const [status, setStatus] = useState(null),
    [summary, setSummary] = useState(null),
    [errors, setErrors] = useState([])
  const [stopping, stop] = useState(false)
  const [picker, setPicker] = useState(null)
  const [extras, setExtras] = useState({})
  const [selections, setSelections] = useState({})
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
    setPicker(null)
    setSelections({})
    setItems([])
    select([])
    setMatch(false)
    setSoundcloud(false)
    setExtras({})
    choose({})
    correct({})
    setErrors([])
    setSummary(null)
  }
  async function openTracks(item) {
    setBusy('tracks')
    setStatus(null)
    stop(false)
    try {
      const list = await api.online('tracks', { key: item.key })
      if (list.error)
        return setErrors([{ title: item.title, reason: list.error }])
      const details = { ...item, ...list, count: list.tracks.length }
      setItems((old) =>
        old.map((v) =>
          v.key === item.key
            ? {
                ...v,
                count: details.count,
                skipped: list.skipped,
                truncated: list.truncated,
              }
            : v,
        ),
      )
      setPicker(details)
    } catch {
      setErrors([{ title: item.title, reason: 'network' }])
    } finally {
      setBusy('')
    }
  }
  async function send(action) {
    setBusy(action)
    stop(false)
    setStatus(null)
    setErrors([])
    const followup = action === 'approve' || action === 'retry'
    if (!followup) setSummary(null)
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
              selections,
              lyrics,
              match,
              soundcloud,
              ...extras,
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
        if (action !== 'retry') {
          choose({})
          correct({})
        }
        if (followup) {
          const combined = {
            ...r,
            sources: [...summary.sources, ...r.sources],
            errors: r.errors,
            lists: [
              ...new Map(
                [...summary.lists, ...r.lists].map((l) => [l.id, l]),
              ).values(),
            ],
          }
          for (const field of [
            'saved',
            'existing',
            'enhanced',
            'synced',
            'plain',
            'existingLyrics',
            'missing',
          ])
            combined[field] = (combined[field] || 0) + (summary[field] || 0)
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
  if (picker)
    return (
      <Modal
        title={t('Choose tracks', 'Pilih lagu')}
        close={() => setPicker(null)}
        wide
        fixedHeader
      >
        <TrackPicker
          item={picker}
          t={t}
          initial={selections[picker.key]}
          back={() => setPicker(null)}
          apply={(indices) => {
            setSelections({ ...selections, [picker.key]: indices })
            if (!selected.includes(picker.key))
              select([...selected, picker.key])
            setPicker(null)
          }}
        />
      </Modal>
    )
  return (
    <Modal
      title={t('Download music', 'Unduh musik')}
      close={close}
      wide
      fixedHeader
    >
      <div className="online">
        <div className="platforms">
          Spotify · YouTube Music · YouTube · SoundCloud · Apple Music ·
          Bandcamp · Audius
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
              'Paste playlist, SoundCloud set, song or profile links. One per line.',
              'Tempel link playlist, set SoundCloud, lagu, atau profil. Satu per baris.',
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
        {items.length > 0 && !busy && (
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
                  <div className="collectionRow" key={v.key}>
                    <label>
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
                            !single &&
                              (v.kind === 'album' ? 'Album' : 'Playlist'),
                            v.artist,
                            !single &&
                              v.count &&
                              (selections[v.key]
                                ? selections[v.key].length + ' / '
                                : '') +
                                v.count +
                                ' ' +
                                t('tracks', 'lagu'),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                        <CollectionNotes item={v} t={t} />
                      </div>
                    </label>
                    {!single && (
                      <button className="pill" onClick={() => openTracks(v)}>
                        {t('Choose tracks', 'Pilih lagu')}{' '}
                        <ArrowRight size={15} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <small>
              {t(
                'Selected playlists are saved to your library in their original order.',
                'Playlist pilihan disimpan ke koleksi sesuai urutan aslinya.',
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
                <div className="extraSources">
                  {[
                    ['bandcamp', 'Bandcamp'],
                    ['audius', 'Audius'],
                    ['local', t('Local library', 'Koleksi lokal')],
                  ].map(([key, label]) => (
                    <label key={key}>
                      <input
                        type="checkbox"
                        checked={!!extras[key]}
                        onChange={(e) =>
                          setExtras({ ...extras, [key]: e.target.checked })
                        }
                      />
                      {label}
                    </label>
                  ))}
                  <small>
                    {t(
                      'Reuse exact local matches. Review alternate sources before saving.',
                      'Pakai ulang lagu lokal yang cocok. Tinjau sumber alternatif sebelum menyimpan.',
                    )}
                  </small>
                </div>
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
                  'Enhanced LRC first, then line-synced lyrics from LRCLIB',
                  'Utamakan Enhanced LRC, lalu lirik per baris dari LRCLIB',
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
                disabled={
                  !selected.length ||
                  (lookup &&
                    !match &&
                    !soundcloud &&
                    !Object.values(extras).some(Boolean))
                }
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
                    : busy === 'tracks'
                      ? t('Loading tracks…', 'Memuat lagu…')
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
                update={(key, candidates) =>
                  setSummary(
                    (old) =>
                      old && {
                        ...old,
                        review: old.review.map((v) =>
                          v.key === key ? { ...v, candidates } : v,
                        ),
                      },
                  )
                }
                t={t}
                picks={picks}
                choose={choose}
                corrections={corrections}
                correct={correct}
                error={setErrors}
                approve={() => send('approve')}
                retry={() => send('retry')}
              />
            )}
            {lyrics && (
              <small>
                {t('Lyrics', 'Lirik')} · {summary.enhanced || 0}{' '}
                {t('word-synced', 'per kata')} · {summary.synced}{' '}
                {t('line-synced', 'per baris')} · {summary.plain}{' '}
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
