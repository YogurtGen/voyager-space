import { useEffect, useState } from 'react'
import { Headphones, Music2 } from 'lucide-react'
import './discord.css'

const api = window.voyager
export function useDiscord(cfg, media, track, song, inVault) {
  const [status, setStatus] = useState('idle')
  const { id, type, title, artist, album, publicCover } = song || {}
  const enabled = Boolean(cfg.discord)
  const lookup = Boolean(cfg.discordArtwork)
  useEffect(() => api.ondiscordStatus(setStatus), [])
  useEffect(() => {
    const el = media.current
    if (!enabled || inVault || type !== 'song' || !el) {
      api.discord(null).catch(() => {})
      return
    }
    // Discord advances the progress bar. Re-anchor on transport events only.
    function sync() {
      // openSource pauses and reuses this element. Events queued for the
      // old source can arrive before the new track's React effect runs.
      if (track.current?.id !== id) return
      const stopped = el.error || (el.paused && !el.ended)
      const changing = el.ended || el.seeking || el.readyState < 3
      api
        .discord(
          stopped
            ? null
            : changing
              ? 'transition'
              : {
                  id,
                  type,
                  title,
                  artist,
                  album,
                  image: publicCover,
                  lookup,
                  position: el.currentTime,
                  duration: el.duration,
                  speed: el.playbackRate,
                },
        )
        .catch(() => setStatus('error'))
    }
    const events = [
      'playing',
      'canplay',
      'seeked',
      'ratechange',
      'durationchange',
      'pause',
      'ended',
      'waiting',
      'error',
      'emptied',
    ]
    for (const event of events) el.addEventListener(event, sync)
    sync()
    return () => {
      for (const event of events) el.removeEventListener(event, sync)
    }
  }, [
    enabled,
    lookup,
    media,
    track,
    id,
    type,
    title,
    artist,
    album,
    publicCover,
    inVault,
  ])
  return status
}

export function DiscordSettings({
  cfg,
  pref,
  t,
  Toggle,
  status,
  song,
  pos,
  dur,
  time,
}) {
  const message = {
    idle: t('Play a song to share it.', 'Putar lagu untuk membagikannya.'),
    connecting: t('Connecting to Discord…', 'Menghubungkan ke Discord…'),
    offline: t(
      'Open Discord desktop. Voyager will retry automatically.',
      'Buka Discord desktop. Voyager akan mencoba lagi secara otomatis.',
    ),
    error: t(
      'Couldn’t update Discord. Voyager will retry automatically.',
      'Gagal memperbarui Discord. Voyager akan mencoba lagi secara otomatis.',
    ),
    invalid: t(
      'Discord did not recognize Voyager Space.',
      'Discord tidak mengenali Voyager Space.',
    ),
    active: t('Connected to Discord', 'Terhubung ke Discord'),
  }
  return (
    <section className="discordSection">
      <Toggle on={cfg.discord} set={(discord) => pref({ discord })}>
        <span>
          Discord Rich Presence
          <small>
            {t(
              'Show the song you’re playing on your Discord profile.',
              'Tampilkan lagu yang diputar di profil Discord.',
            )}
          </small>
        </span>
      </Toggle>
      {cfg.discord && (
        <div className="discordOptions">
          <div className="discordCard">
            <div className="discordLine">
              <Headphones size={15} />
              {t('Listening to Voyager Space', 'Mendengarkan Voyager Space')}
            </div>
            {song && (
              <div className="discordPreview">
                {song.cover && (song.publicCover || cfg.discordArtwork) ? (
                  <img src={song.cover} alt="" />
                ) : (
                  <Music2 size={28} />
                )}
                <div>
                  <b>{song.title}</b>
                  <span>{song.artist}</span>
                  {Number.isFinite(dur) && dur > 0 && (
                    <div className="discordProgress">
                      {time(pos)}
                      <progress max={dur} value={Math.min(pos, dur)} />
                      {time(dur)}
                    </div>
                  )}
                </div>
              </div>
            )}
            <small role="status" data-status={status}>
              {message[status]}
            </small>
          </div>
          <Toggle
            on={cfg.discordArtwork}
            set={(discordArtwork) => pref({ discordArtwork })}
          >
            <span>
              {t('Look up missing covers', 'Cari sampul yang belum tersedia')}
              <small>
                {t(
                  'Send the artist and title to iTunes to find public artwork. Local images stay on your device.',
                  'Kirim artis dan judul ke iTunes untuk mencari sampul publik. Gambar lokal tetap di perangkat.',
                )}
              </small>
            </span>
          </Toggle>
        </div>
      )}
    </section>
  )
}
