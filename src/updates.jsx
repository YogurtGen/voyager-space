import { useState, useEffect } from 'react'
import { ArrowUpCircle, Download, RefreshCw } from 'lucide-react'
import './updates.css'
const api = window.voyager
const reminder = 'nextUpdateReminder'

export function useUpdates(t, hidden, transfer) {
  const [release, setRelease] = useState({})
  const [checking, setChecking] = useState(false)
  const [visible, show] = useState(false)
  const [until, snooze] = useState(0)
  const [dismiss, hide] = useState(false)
  const [error, fail] = useState('')
  const [percent, progress] = useState(null)
  const downloading = percent !== null
  async function check(manual) {
    setChecking(true)
    const info = await api
      .update('check', manual ? 'manual' : 'startup')
      .catch(() => ({ error: 'check' }))
    setChecking(false)
    setRelease(info)
    fail('')
    let skip = false
    try {
      const saved = JSON.parse(localStorage.getItem(reminder))
      skip = saved?.version === info.version && saved?.until > Date.now()
      snooze(skip && !manual ? saved.until : 0)
    } catch {}
    hide(false)
    show(Boolean(info.version && (manual || !skip)))
  }
  useEffect(() => {
    check(false)
    return api.onupdateProgress(progress)
  }, [])
  useEffect(() => {
    if (!until) return
    const timer = setTimeout(
      () => {
        snooze(0)
        check(false)
      },
      Math.max(0, until - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [until])
  function later(week) {
    if (week) {
      const until = Date.now() + 7 * 86400000
      snooze(until)
      try {
        localStorage.setItem(
          reminder,
          JSON.stringify({ version: release.version, until }),
        )
      } catch {}
    }
    hide(true)
    setTimeout(() => {
      show(false)
      hide(false)
    }, 210)
  }
  async function install() {
    progress(0)
    fail('')
    const result = await api
      .update('install', release.version)
      .catch(() => ({ error: 'install' }))
    if (result.error) {
      progress(null)
      fail(result.error)
    }
  }
  const settings = (
    <div className="row updateSettings">
      <span>
        <b>{t('App updates', 'Pembaruan aplikasi')}</b>
        <small>
          {release.current && 'v' + release.current + ' · '}
          {checking
            ? t('Checking…', 'Memeriksa…')
            : release.error
              ? t('Couldn’t reach GitHub', 'Gagal menghubungi GitHub')
              : release.version
                ? t('Available', 'Tersedia') + ' v' + release.version
                : t('Up to date', 'Versi terbaru')}
        </small>
      </span>
      <button
        className="pill"
        onClick={() => check(true)}
        disabled={checking || downloading}
      >
        <RefreshCw size={15} className={checking ? 'progressWheel' : ''} />
        {t('Check for updates', 'Cek pembaruan')}
      </button>
    </div>
  )
  const notification = visible && !hidden && (
    <aside
      role="region"
      aria-label={t('App update', 'Pembaruan aplikasi')}
      className={'releaseNote' + (dismiss ? ' leaving' : '')}
    >
      <div className="releaseHeading">
        <span>
          <ArrowUpCircle size={24} />
        </span>
        <div>
          <strong>{t('Update available', 'Pembaruan tersedia')}</strong>
          <small>
            Voyager Space {release.version} · {Math.ceil(release.size / 1e6)} MB
          </small>
        </div>
      </div>
      <p role="status">
        {downloading
          ? percent === 100
            ? t('Verifying installer…', 'Memeriksa installer…')
            : t('Downloading… ', 'Mengunduh… ') + percent + '%'
          : transfer || error === 'busy'
            ? t(
                'Finish active transfers before updating.',
                'Selesaikan transfer sebelum memperbarui.',
              )
            : error
              ? t(
                  'Update failed. Check your connection and retry.',
                  'Pembaruan gagal. Cek koneksi dan coba lagi.',
                )
              : t(
                  'Voyager will close when setup opens. Your library and settings stay in place.',
                  'Voyager akan ditutup saat installer terbuka. Koleksi dan pengaturan tetap tersimpan.',
                )}
      </p>
      {downloading ? (
        <progress value={percent} max={100} />
      ) : (
        <div className="releaseActions">
          <button onClick={() => later(false)}>{t('Later', 'Nanti')}</button>
          <button onClick={() => later(true)}>
            {t('Remind me in 7 days', 'Ingatkan 7 hari lagi')}
          </button>
          <button
            disabled={!!transfer}
            className="applyRelease"
            onClick={install}
          >
            <Download size={15} />
            {t('Update', 'Perbarui')}
          </button>
        </div>
      )}
    </aside>
  )
  return { settings, notification }
}
