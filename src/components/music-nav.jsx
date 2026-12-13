import { useState, useRef, useEffect } from 'react'
import { ChevronDown } from 'lucide-react'
export function MusicNav({
  tab,
  group,
  compact,
  switchTab,
  t,
  listTabs,
  view,
  navigatorRef,
  enter,
}) {
  const [open, setOpen] = useState(false)
  const root = useRef()
  useEffect(() => {
    if (!open) return
    const outside = (e) => {
      if (!root.current.contains(e.target)) setOpen(false)
    }
    const key = (e) => {
      if (e.key === 'Escape' && !e.isComposing) {
        e.preventDefault()
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  const go = (v) => {
    setOpen(false)
    switchTab(v)
  }
  function jump(item, i) {
    setOpen(false)
    if (
      !group &&
      !compact &&
      navigatorRef.current &&
      (tab === 'song' || (tab === 'playlist' && i < 250))
    )
      navigatorRef.current(i)
    else enter(item)
  }
  return (
    <nav ref={root} className="musicNav" aria-label={t('Music', 'Musik')}>
      <b>voyager</b>
      {['song', 'album', 'playlist'].map((id) => (
        <button
          key={id}
          aria-current={id === tab ? 'page' : undefined}
          onClick={() => go(id)}
        >
          {listTabs[id]}
        </button>
      ))}
      <div className="catalogue">
        <button
          className="openCatalogue"
          onClick={() => go('catalogue')}
          aria-current={tab === 'catalogue' ? 'page' : undefined}
        >
          {t('Catalogue', 'Katalog')}
        </button>
        <button
          aria-label={t('Quick navigation', 'Navigasi cepat')}
          aria-expanded={open}
          aria-current={
            ['artist', 'genre', 'fav'].includes(tab) ? 'page' : undefined
          }
          onClick={() => setOpen(!open)}
        >
          <ChevronDown size={12} />
        </button>
        {open && (
          <div className="catList">
            <div>
              {['artist', 'genre', 'fav'].map((id) => (
                <button key={id} onClick={() => go(id)}>
                  {listTabs[id]}
                </button>
              ))}
            </div>
            {view.map((item, i) => (
              <button key={i} onClick={() => jump(item, i)}>
                <small>{String(i + 1).padStart(2, '0')}</small>
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </nav>
  )
}
