import { useMemo, useLayoutEffect, useState, useRef } from 'react'
import { CalendarDays, Shuffle, MapPin, ArrowUpRight } from 'lucide-react'
import { Preview } from './previews.jsx'
import './timeline.css'

// Keep the scroll height of the whole collection, mounting only nearby rows.
export function VirtualRows({ sections, video = false, target, render }) {
  const box = useRef(null)
  const [width, resize] = useState(0)
  const [windowRange, range] = useState([0, 0])
  const jumped = useRef(null)
  const geometry = useMemo(() => {
    const columns = video ? 2 : Math.max(2, Math.floor((width + 16) / 202))
    const cardWidth = (width - (columns - 1) * 16) / columns
    const rowHeight = video
      ? Math.ceil(cardWidth / 1.5) + 112
      : Math.ceil(cardWidth) + 83
    const rows = []
    let top = 0,
      focus
    for (const group of sections) {
      if (group.label) {
        rows.push({
          label: group.label,
          count: group.items.length,
          top,
          key: 'h' + group.label,
        })
        top += 65
      }
      for (let i = 0; i < group.items.length; i += columns) {
        const items = group.items.slice(i, i + columns)
        if (target && items.some((v) => v.id === target)) focus = top
        rows.push({ items, top, key: items[0].id })
        top += rowHeight
      }
    }
    return { rows, columns, height: top, focus, rowHeight }
  }, [width, sections, video, target])
  useLayoutEffect(() => {
    const el = box.current,
      host = el.closest('main')
    let frame
    function measure() {
      frame = null
      if (!host.clientHeight) return
      if (el.clientWidth !== width) {
        resize(el.clientWidth)
        return
      }
      const start =
        el.getBoundingClientRect().top -
        host.getBoundingClientRect().top +
        host.scrollTop
      if (
        target &&
        target !== jumped.current &&
        geometry.focus != null &&
        width
      ) {
        host.scrollTop = Math.max(
          0,
          start +
            geometry.focus -
            Math.max(88, (host.clientHeight - geometry.rowHeight) / 2),
        )
        jumped.current = target
      }
      const y = host.scrollTop - start
      const { rows } = geometry
      function find(position) {
        let left = 0,
          right = rows.length
        while (left < right) {
          const mid = (left + right) >> 1
          if (rows[mid].top < position) left = mid + 1
          else right = mid
        }
        return left
      }
      const first = Math.max(0, find(y) - 2),
        end = Math.min(rows.length, find(y + host.clientHeight) + 1)
      range((old) => (old[0] === first && old[1] === end ? old : [first, end]))
    }
    function schedule() {
      frame ??= requestAnimationFrame(measure)
    }
    measure()
    const observer = new ResizeObserver(schedule)
    observer.observe(host)
    observer.observe(el)
    host.addEventListener('scroll', schedule, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      host.removeEventListener('scroll', schedule)
    }
  }, [geometry, width, target])
  return (
    <div
      ref={box}
      className={'libraryWindow ' + (video ? 'clipRows' : 'pictureRows')}
      style={{ height: geometry.height, '--cols': geometry.columns }}
    >
      {width > 0 &&
        geometry.rows.slice(...windowRange).map((row) => (
          <div key={row.key} className="libraryLine" style={{ top: row.top }}>
            {row.label ? (
              <h2>
                {row.label}
                <small>{row.count}</small>
              </h2>
            ) : (
              row.items.map((item) => (
                <div
                  data-media={item.id}
                  className={item.id === target ? 'libraryFocus' : ''}
                  key={item.id}
                >
                  {render(item)}
                </div>
              ))
            )}
          </div>
        ))}
    </div>
  )
}
// Draw the far and near halves separately so the rings pass behind the planet.
function MemoryPlanet() {
  return (
    <svg
      className="memoryPlanet"
      viewBox="-190 -104 380 208"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="saturnLight" cx=".74" cy=".72" r=".8">
          <stop offset=".51" stopColor="#000" />
          <stop offset=".75" stopColor="#151515" />
          <stop offset=".88" stopColor="#656565" />
          <stop offset="1" stopColor="#fafafa" />
        </radialGradient>
        <linearGradient id="ringLight">
          <stop stopColor="#777" />
          <stop offset=".25" stopColor="#fbfbfb" />
          <stop offset=".6" stopColor="#676767" />
          <stop offset=".95" stopColor="#eee" />
          <stop offset="1" stopColor="#888" />
        </linearGradient>
        <g id="saturnRings" fill="none" stroke="url(#ringLight)">
          {[
            82, 88, 91, 94, 97, 102, 108, 111, 115, 122, 126, 136, 148, 167,
          ].map((r, i) => (
            <path
              key={r}
              d={`M${-r} 0a${r} ${r * 0.19} 0 0 0 ${2 * r} 0`}
              strokeWidth={r === 97 ? 2.6 : r === 111 ? 1.6 : 0.75}
              opacity={i > 10 ? 0.32 : 0.84}
            />
          ))}
        </g>
        <path
          id="starGlint"
          d="M0-11Q.8-1 8 0Q.8 1 0 11Q-.8 1-8 0Q-.8-1 0-11"
          fill="white"
        />
      </defs>
      <g transform="rotate(-21)">
        <use href="#saturnRings" transform="scale(1 -1)" />
        <circle
          r="59"
          fill="url(#saturnLight)"
          stroke="#fff"
          strokeOpacity=".25"
        />
        <use href="#saturnRings" />
        <circle
          cx="-109"
          cy="-24"
          r="4"
          fill="url(#saturnLight)"
          stroke="#aaa"
          strokeWidth=".6"
        />
        <circle cx="124" cy="19" r="2" fill="white" />
      </g>
      <use href="#starGlint" x="-58" y="-52" />
      <use href="#starGlint" x="93" y="48" />
      <use href="#starGlint" x="150" y="-61" />
    </svg>
  )
}
// Choose from the whole year without copying or shuffling the library.
function drawIndex(size, excluded, random = Math.random()) {
  let i = Math.floor(random * (size - excluded.length))
  for (const skip of [...excluded].sort((a, b) => a - b)) {
    if (i >= skip) i++
  }
  return i
}

function MemoryStrip({ pool, t, lang, launch }) {
  const [deck, setDeck] = useState(() => {
    const cards = []
    while (cards.length < Math.min(3, pool.length)) {
      cards.push(drawIndex(pool.length, cards))
    }
    return { cards, turn: 0 }
  })
  const timer = useRef(null)
  const pending = useRef(false)
  useLayoutEffect(() => () => clearTimeout(timer.current), [])
  const memory = pool[deck.cards.at(-1)]
  function shuffle() {
    // Keep at most one extra deal queued when the button is tapped repeatedly.
    if (timer.current) {
      pending.current = true
      return
    }
    const random = Math.random()
    setDeck(({ cards, turn }) => {
      if (cards.length === 2)
        return { cards: [cards[1], cards[0]], turn: turn + 1 }
      const [right, left, front] = cards.slice(-3)
      const fresh =
        pool.length === 3
          ? right
          : drawIndex(pool.length, [right, left, front], random)
      // The next photo is already visible on the left, so it can move to the
      // front immediately. The outgoing right card tucks under the stack.
      return {
        cards:
          fresh === right ? [front, fresh, left] : [right, front, fresh, left],
        turn: turn + 1,
      }
    })
    timer.current = setTimeout(() => {
      timer.current = null
      if (pending.current) {
        pending.current = false
        shuffle()
      } else {
        setDeck((old) =>
          old.cards.length <= 3 ? old : { ...old, cards: old.cards.slice(-3) },
        )
      }
    }, 460)
  }
  const date = memory.taken
    ? new Date(memory.taken).toLocaleDateString(lang, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null
  return (
    <div className="memoryStrip" data-shuffled={deck.turn > 0}>
      <button className="memoryPhoto" onClick={() => launch(memory)}>
        <MemoryPlanet />
        <span className="memoryCaption">
          <small>
            <CalendarDays size={15} />
            {t('MEMORIES', 'KENANGAN')}
          </small>
          <strong key={deck.turn}>{date || memory.title}</strong>
          {memory.location && (
            <span>
              <MapPin size={15} />
              {memory.location}
            </span>
          )}
          <span className="memoryOpen">
            {t('View photo', 'Lihat foto')} <ArrowUpRight size={16} />
          </span>
        </span>
        <span className="memoryStack" aria-hidden="true">
          {deck.cards.map((i) => (
            <span key={pool[i].id}>
              <Preview item={pool[i]} />
            </span>
          ))}
        </span>
      </button>
      {pool.length > 1 && (
        <button
          className="memoryNext"
          aria-label={t('Another memory', 'Kenangan lain')}
          title={t('Another memory', 'Kenangan lain')}
          onClick={shuffle}
        >
          <Shuffle size={18} />
        </button>
      )}
    </div>
  )
}

export function PhotoTimeline({ items, t, render, launch, target }) {
  const [year, setYear] = useState(0)
  const lang = t('en-US', 'id-ID')
  const years = useMemo(
    () => [
      ...new Set(
        items
          .filter((x) => x.taken)
          .map((x) => new Date(x.taken).getFullYear()),
      ),
    ],
    [items],
  )
  const sections = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(lang, {
      month: 'long',
      year: 'numeric',
    })
    const groups = new Map()
    for (const item of items) {
      const d = new Date(item.taken)
      if (
        year &&
        years.includes(year) &&
        (!item.taken || d.getFullYear() !== year)
      )
        continue
      const key = item.taken ? d.getFullYear() * 12 + d.getMonth() : -1
      if (!groups.has(key))
        groups.set(key, {
          label: item.taken ? fmt.format(d) : t('Undated', 'Tanpa tanggal'),
          items: [],
        })
      groups.get(key).items.push(item)
    }
    return [...groups.values()]
  }, [items, lang, year, years])
  const pool = useMemo(() => sections.flatMap((g) => g.items), [sections])
  if (!pool.length) return null
  return (
    <>
      <MemoryStrip
        key={year + ':' + pool.length}
        {...{ pool, t, lang, launch }}
      />
      <div className="memoryYears">
        {[0, ...years].map((y) => (
          <button
            key={y}
            aria-pressed={(years.includes(year) ? year : 0) === y}
            onClick={() => setYear(y)}
          >
            {y || t('All photos', 'Semua foto')}
          </button>
        ))}
      </div>
      <VirtualRows sections={sections} target={target} render={render} />
    </>
  )
}
