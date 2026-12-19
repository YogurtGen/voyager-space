/*! Cue Interactive Card Sphere · Copyright (c) Alok (@aloksivastava1025) · MIT
 * Adapted for Voyager from the public demo. See THIRD_PARTY.md. */
import { useLayoutEffect, useRef } from 'react'
import {
  css,
  templates,
  buildCards,
  clamp,
  lerp,
  ease,
  vec,
  qmul,
  qaxis,
  qnorm,
  qrot,
  qslerp,
  qbetween,
  distance,
  iconSvg,
} from './cue-layout'
import { preview } from '../previews.jsx'
import './sphere.css'

// Mix all local categories into the sphere. The spin pool itself stays unbounded.
function deal(items) {
  const slots = new Map(),
    deck = []
  for (let i = 0; i < Math.min(items.length, 64); i++) {
    const j = i + Math.floor(Math.random() * (items.length - i))
    deck.push(items[slots.get(j) ?? j])
    slots.set(j, slots.get(i) ?? i)
  }
  return deck
}

function mount(root, callbacks) {
  const cards = buildCards(),
    primary = cards.filter((c) => c.hero)
  const deck = deal(callbacks.current.items)
  const { t } = callbacks.current
  // Procedural SVGs contain only the fixed template data from Cue.
  // User-provided titles and artist names are inserted through textContent.
  for (const [index, card] of cards.entries()) {
    const el = document.createElement('div')
    el.className = 'csph-c csph-' + card.type
    Object.assign(el.style, {
      width: card.w + 'px',
      height: card.h + 'px',
      borderRadius: Math.max(4, card.w * 0.03) + 'px',
    })
    if (card.bg) el.style.background = card.bg
    const pattern = document.createElement('div')
    pattern.className = 'cuePattern'
    pattern.innerHTML = templates[card.type](card.w, card.h, card)
    if (!index) pattern.firstElementChild.textContent = t('Spin.', 'Acak.')
    card.pattern = pattern
    el.appendChild(pattern)
    card.el = el
    card.hv = 1
    el._o = card
    if (index) card.item = deck[(index - 1) % deck.length]
    root.appendChild(el)
  }
  function fill(card, item) {
    card.item = item
    card.task?.abort()
    card.face?.remove()
    card.face = null
    if (!item) return
    const { names, sub, artwork } = callbacks.current
    const face = document.createElement('div')
    face.className = 'cueFace'
    const art = artwork(item)
    if (art || item.type === 'video') {
      const img = document.createElement('img')
      img.decoding = 'async'
      if (item.type === 'photo' || item.type === 'video' || item.cover) {
        const task = (card.task = new AbortController())
        preview(item, task.signal, 400).then((src) => {
          if (src && !task.signal.aborted) img.src = src
        })
      } else img.src = art
      img.draggable = false
      img.alt = ''
      img.onerror = () => img.remove()
      face.append(img)
    }
    const type = document.createElement('span'),
      name = document.createElement('strong'),
      artist = document.createElement('small')
    type.textContent = names[item.type]
    name.textContent = item.title
    artist.textContent = sub(item)
    face.append(type, name, artist)
    card.face = face
    card.el.append(face)
  }
  let wheelDistance = 0,
    wheelUntil = 0,
    result = null
  let active = cards[0],
    focus = active,
    locked = false,
    clickTimer,
    raf = 0,
    last = performance.now()
  // Music uses the same Catalogue route for a spin result and an ordinary card.
  function select(card) {
    active = card
    const item = card.item
    root.dataset.current = item?.id || 'spin'
    root.dataset.result = String(card === result)
    if (item?.type === 'song')
      root.setAttribute('title', t('Play in Catalogue', 'Putar di Katalog'))
    else if (item?.items)
      root.setAttribute('title', t('Open in Catalogue', 'Buka di Katalog'))
    else if (item)
      root.setAttribute('title', t('Open in library', 'Buka di koleksi'))
    else root.removeAttribute('title')
    root.setAttribute(
      'aria-label',
      item
        ? callbacks.current.names[item.type] +
            ' · ' +
            item.title +
            ' · ' +
            t('Enter to open', 'Enter untuk membuka')
        : t('Spin random', 'Putar acak'),
    )
  }
  function activate() {
    if (locked || !settled) return
    if (active.item) callbacks.current.enter(active.item)
    else callbacks.current.spin()
  }
  const named = (fn) => fn
  let width = 0,
    height = 0,
    scale = 1,
    radius = 1,
    stretchX = 1,
    stretchY = 1
  const measure = named(() => {
    const D = root.getBoundingClientRect()
    if (!D.width || !D.height) {
      width = 0
      return
    }
    wake()
    ;((width = D.width),
      (height = D.height),
      (scale = Math.min(width, height * 0.8) / 720),
      (radius = 502 * scale),
      (stretchX = Math.max(1, (width / 2 / (radius * 0.577)) * 0.97)),
      (stretchY = Math.max(1, (height / 2 / (radius * 0.577)) * 0.97)))
  }, 'size')
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(root)
  const front = vec(0, 0, 1)
  let orientation = qbetween(primary[0].p, front),
    velocity = vec(0, 0, 0),
    drag = null,
    snap = null,
    hover = null,
    lastInput = 0,
    settled = !0
  const startSnap = named((D) => {
    const j = Math.hypot(velocity.x, velocity.y, velocity.z),
      fl =
        j > 0
          ? qnorm(qmul(qaxis(velocity, Math.min(2.4, j * 0.3)), orientation))
          : orientation
    let bl = D || primary[0],
      st = -2
    if (!D)
      for (const Zl of primary) {
        if (Zl === active && wheelDistance >= 38) continue
        const Du = qrot(fl, Zl.p).z
        Du > st && ((st = Du), (bl = Zl))
      }
    const W = qnorm(
        qmul(qbetween(qrot(orientation, bl.p), front), orientation),
      ),
      Ol =
        2 *
        Math.acos(
          clamp(
            Math.abs(
              orientation[0] * W[0] +
                orientation[1] * W[1] +
                orientation[2] * W[2] +
                orientation[3] * W[3],
            ),
          ),
        )
    ;((snap = {
      from: orientation,
      to: W,
      t0: performance.now(),
      ms: 420 + Ol * 260,
    }),
      (settled = !1))
    focus = bl
    wheelDistance = 0
    wake()
  }, 'startSnap')
  function draw(dt) {
    const now = performance.now()
    if (!drag && !snap && !settled) {
      const speed = Math.hypot(velocity.x, velocity.y, velocity.z)
      if (speed > 0.02) {
        orientation = qnorm(qmul(qaxis(velocity, speed * dt), orientation))
        const fade = Math.pow(0.88, dt * 30)
        velocity = vec(velocity.x * fade, velocity.y * fade, velocity.z * fade)
      }
      if (
        (speed < 1.1 || callbacks.current.reduced) &&
        now - lastInput > 60 &&
        now > wheelUntil
      )
        startSnap()
    }
    if (snap) {
      const f = callbacks.current.reduced ? 1 : clamp((now - snap.t0) / snap.ms)
      orientation = qslerp(snap.from, snap.to, ease(f))
      if (locked && f < 1) {
        // One complete turn, easing out into the chosen card's exact orientation.
        orientation = qnorm(
          qmul(
            qaxis(vec(0.26, 1, 0), Math.PI * 2 * (1 - (1 - f) ** 2.6)),
            orientation,
          ),
        )
      }
      if (f >= 1) {
        snap = null
        velocity = vec(0, 0, 0)
        settled = true
        select(focus)
        if (locked) {
          locked = false
          result = active
          select(active)
          callbacks.current.onFinish()
        }
      }
    }
    const j = width / 2,
      fl = height / 2,
      D = dt
    let animating = !settled && !drag
    for (const W of cards) {
      const Ol = W.el,
        Zl = qrot(orientation, W.p),
        Du = distance - Zl.z,
        tt = 1 / Du,
        Ga = j + Zl.x * radius * tt * stretchX,
        $u = fl - Zl.y * radius * tt * stretchY,
        ku = clamp((Zl.z - 0.2) / 0.55),
        Wu = W.hero
          ? lerp(0.5, 1, ku * ku * (3 - 2 * ku))
          : W === focus
            ? lerp(0.5, 412 / W.w, clamp((Zl.z - 0.8) / 0.18))
            : 0.5,
        Xa = tt * scale * Wu,
        Qe = Math.atan2(Zl.x, Math.max(0.2, Zl.z)) * 57.3 * 0.35,
        ac = Math.atan2(Zl.y, Math.max(0.2, Zl.z)) * 57.3 * 0.35
      W.hv = lerp(W.hv ?? 1, W === hover ? 1.04 : 1, 1 - Math.pow(0.001, D))
      const je = W.w * Xa * W.hv,
        au = W.h * Xa * W.hv
      if (
        Ga + je < -40 ||
        Ga - je > width + 40 ||
        $u + au < -40 ||
        $u - au > height + 40
      ) {
        Ol.style.display !== 'none' && (Ol.style.display = 'none')
        continue
      }
      if (
        (Ol.style.display === 'none' && (Ol.style.display = ''),
        (Ol.style.transform = `translate(${Ga}px,${$u}px) scale(${Xa * W.hv}) perspective(${W.w * 2.6}px) rotateX(${ac}deg) rotateY(${Qe}deg) rotate(${W.rz}deg) translate(${-W.w / 2}px,${-W.h / 2}px)`),
        (Ol.style.zIndex = String(Math.round((3 - Du) * 1e3))),
        (Ol.style.opacity = String(
          W.hero ? clamp((Zl.z + 0.9) / 0.3) : clamp((Zl.z + 0.8) / 0.35),
        )),
        W.morph)
      ) {
        const Ll =
          Zl.z > 0.97
            ? 'flower'
            : Zl.z > 0.6
              ? W.ic === 'flower'
                ? 'flower'
                : 'x'
              : 'search'
        W.ic !== Ll &&
          ((W.ic = Ll), (W.pattern.innerHTML = iconSvg(Ll, W.w * 0.72)))
      }
      if (W.item) {
        const amount = clamp((Zl.z - 0.8) / 0.08)
        if (amount > 0 && !W.face) fill(W, W.item)
        if (W.face) {
          W.face.style.opacity = String(amount)
          W.pattern.style.visibility = amount > 0.4 ? 'hidden' : ''
        }
      }
      if (Math.abs(W.hv - (W === hover ? 1.04 : 1)) > 0.0003) animating = true
    }
    if (animating) wake()
  }
  function wake() {
    if (raf) return
    raf = requestAnimationFrame((now) => {
      raf = 0
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      if (width && height) draw(dt)
    })
  }
  function spin(item) {
    if (!item) return
    clearTimeout(clickTimer)
    locked = true
    result = null
    root.dataset.result = 'false'
    root.removeAttribute('title')
    drag = null
    hover = null
    root.classList.remove('grabbing')
    let card = primary.find((c) => c.item?.id === item.id)
    if (!card) {
      card = primary
        .slice(1)
        .reduce((a, b) =>
          qrot(orientation, a.p).z < qrot(orientation, b.p).z ? a : b,
        )
      fill(card, item)
    }
    startSnap(card)
    snap.ms = 1360
    wake()
  }
  const samples = [],
    turn = named((D, j) => {
      const fl = Math.hypot(D / stretchX, j / stretchY) / (radius * 0.5)
      fl > 0 &&
        (orientation = qnorm(
          qmul(qaxis(vec(j / stretchY, D / stretchX, 0), fl), orientation),
        ))
    }, 'turn'),
    flick = named((D, j) => {
      const fl = 1 / (radius * 0.5)
      velocity = vec((j / stretchY) * fl, (D / stretchX) * fl, 0)
    }, 'flick'),
    cardAt = named((D) => {
      var j, fl
      return (
        ((fl =
          (j = D == null ? void 0 : D.closest) == null
            ? void 0
            : j.call(D, '.csph-c')) == null
          ? void 0
          : fl._o) ?? null
      )
    }, 'cardAt'),
    toggleTheme = named(() => {
      var j, fl
      clearTimeout(clickTimer)
      const D = root.classList.toggle('dark')
      ;(fl = (j = callbacks.current).onThemeChange) == null ||
        fl.call(j, D ? 'dark' : 'light')
    }, 'toggle'),
    onDown = named((D) => {
      if (D.button !== 0 || !D.isPrimary) return
      clearTimeout(clickTimer)
      wheelUntil = wheelDistance = 0
      root.focus({ preventScroll: true })
      ;(root.setPointerCapture(D.pointerId),
        (drag = {
          x: D.clientX,
          y: D.clientY,
          moved: 0,
          card: cardAt(D.target),
        }),
        (snap = null),
        (velocity = vec(0, 0, 0)),
        (settled = !1),
        (samples.length = 0),
        root.classList.add('grabbing'))
    }, 'onDown'),
    onMove = named((D) => {
      if (!drag) {
        hover = cardAt(D.target)
        return
      }
      const j = D.clientX - drag.x,
        fl = D.clientY - drag.y
      ;((drag.x = D.clientX),
        (drag.y = D.clientY),
        (drag.moved += Math.abs(j) + Math.abs(fl)),
        turn(j, fl))
      const bl = performance.now()
      for (
        samples.push([bl, j, fl]);
        samples.length && bl - samples[0][0] > 90;
      )
        samples.shift()
    }, 'onMove'),
    onUp = named((D) => {
      if (!drag) return
      root.classList.remove('grabbing')
      const j = drag.moved,
        selected = drag.card
      if (((drag = null), (lastInput = performance.now()), j < 6)) {
        if (
          D.type !== 'pointercancel' &&
          selected?.face &&
          ['photo', 'video'].includes(selected.item?.type) &&
          +selected.face.style.opacity > 0.4
        ) {
          callbacks.current.enter(selected.item)
          return
        }
        if (
          D.type !== 'pointercancel' &&
          selected === active &&
          qrot(orientation, active.p).z > 0.997
        ) {
          settled = true
          clickTimer = setTimeout(activate, 250)
        } else startSnap(selected)
        return
      }
      const fl =
        samples.length > 1
          ? Math.max(
              0.016,
              (samples[samples.length - 1][0] - samples[0][0]) / 1e3,
            )
          : 0.016
      flick(
        samples.reduce((bl, st) => bl + st[1], 0) / fl,
        samples.reduce((bl, st) => bl + st[2], 0) / fl,
      )
    }, 'onUp'),
    onLeave = named(() => {
      drag || (hover = null)
    }, 'onLeave'),
    onWheel = named((event) => {
      if (event.ctrlKey || drag) return
      event.preventDefault()
      clearTimeout(clickTimer)
      snap = null
      settled = false
      const units = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? 120 : 1
      const x = -(event.shiftKey ? event.deltaY : event.deltaX) * units
      const y = event.shiftKey ? 0 : -event.deltaY * units
      const limit = Math.min(1, 125 / (Math.hypot(x, y) || 1))
      const dx = x * limit,
        dy = y * limit
      wheelDistance += Math.hypot(dx, dy)
      turn(dx * 0.5, dy * 0.5)
      const add = (speed, step) =>
        clamp((speed * step < 0 ? 0 : speed) + step, -9, 9)
      velocity = vec(
        add(velocity.x, (dy * 6) / (stretchY * radius * 0.5)),
        add(velocity.y, (dx * 6) / (stretchX * radius * 0.5)),
        0,
      )
      lastInput = performance.now()
      wheelUntil = lastInput + (callbacks.current.reduced ? 60 : 235)
    }, 'onWheel'),
    onKey = named((D) => {
      if (D.key.startsWith('Arrow')) wheelDistance = 90
      if (D.key === 'Enter') {
        D.preventDefault()
        activate()
        return
      }
      const j = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[D.key]
      ;(j &&
        (D.preventDefault(),
        (snap = null),
        (settled = !1),
        flick(-j[0] * 1500 * scale, -j[1] * 1500 * scale),
        (lastInput = performance.now())),
        (D.key === 't' || D.key === 'T') && toggleTheme())
    }, 'onKey')
  const listeners = {
    pointerdown: onDown,
    pointermove: onMove,
    pointerup: onUp,
    pointercancel: onUp,
    lostpointercapture: () => {
      if (drag) {
        drag = null
        root.classList.remove('grabbing')
        startSnap()
      }
    },
    pointerleave: onLeave,
    wheel: onWheel,
    keydown: onKey,
    dblclick: toggleTheme,
  }
  const abort = new AbortController()
  for (const [name, fn] of Object.entries(listeners))
    root.addEventListener(
      name,
      (e) => {
        if (locked) {
          if (
            name !== 'wheel' &&
            name !== 'pointerdown' &&
            !(name === 'keydown' && e.key.startsWith('Arrow'))
          )
            return
          locked = false
          callbacks.current.onFinish()
        }
        fn(e)
        wake()
      },
      { signal: abort.signal, passive: false },
    )
  select(active)
  wake()
  return {
    spin,
    sync(items) {
      const current = new Map(items.map((item) => [item.id, item]))
      const next = deal(items)
      for (let i = 1; i < cards.length; i++) {
        const c = cards[i]
        const item = current.get(c.item?.id)
        if (
          item &&
          (c === active || c === focus || deck.length >= cards.length) &&
          item === c.item
        )
          continue
        const updated =
          item && (c === active || c === focus || deck.length >= cards.length)
            ? item
            : next[(i - 1) % next.length]
        if (c.face) fill(c, updated)
        else c.item = updated
      }
      select(active)
      wake()
    },
    dispose() {
      clearTimeout(clickTimer)
      for (const card of cards) card.task?.abort()
      abort.abort()
      cancelAnimationFrame(raf)
      observer.disconnect()
      root.replaceChildren()
    },
  }
}

export function CardSphere(props) {
  const root = useRef(null),
    callbacks = useRef(props),
    controller = useRef(null)
  callbacks.current = props
  useLayoutEffect(() => {
    if (!props.items.length) return
    controller.current = mount(root.current, callbacks)
    root.current.focus({ preventScroll: true })
    return () => {
      controller.current.dispose()
      controller.current = null
    }
  }, [!!props.items.length, props.poolKey, props.lang])
  const last = useRef(props.items)
  useLayoutEffect(() => {
    if (
      last.current !== props.items &&
      last.current.length &&
      props.items.length
    )
      controller.current?.sync(props.items)
    last.current = props.items
  }, [props.items])
  useLayoutEffect(() => {
    if (props.rolling) controller.current?.spin(props.rolling.item)
  }, [props.rolling, props.poolKey, props.lang])
  const { t } = props
  return (
    <section className="spaceScene">
      <style>{css}</style>
      {props.items.length ? (
        <div
          ref={root}
          className={'csph' + (props.dark ? ' dark' : '')}
          role="application"
          tabIndex={0}
          aria-describedby="cueHelp"
        />
      ) : (
        <button className="pill" onClick={props.choose}>
          {t(
            'No matching media · Add folder',
            'Media tidak ditemukan · Tambah folder',
          )}
        </button>
      )}
      <div id="cueHelp">
        {' '}
        {t(
          'Drag or scroll to rotate · Click the center card to open · T for theme',
          'Seret atau gulir untuk memutar · Klik kartu tengah untuk membuka · T untuk tema',
        )}
      </div>
    </section>
  )
}
