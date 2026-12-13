/*! MIT · Copyright (c) Aashir Zayd · Adapted from the public preview https://cdn.21st.dev/aashirzayd/card-fan/default/bundle.1795449211646-5b60d2b8-129f-4e63-b949-0d94057e437d.html · see THIRD_PARTY.md */
import * as Rt from 'react'
import * as b from 'react/jsx-runtime'
const i = (fn) => fn
const Uf = (...a) => a.join(' ')

// Fade in position space so a reversal during a drag retraces the same curve.
function fadeBetween(distance, start, end) {
  const t = Math.max(0, Math.min(1, (distance - start) / (end - start)))
  return 1 - t * t * (3 - 2 * t)
}
const Yd = {
  side: 'M6 8 C 18 2, 34 6, 30 18 C 26 28, 12 22, 20 14 C 30 6, 46 20, 52 46',
  up: 'M24 50 C 30 40, 40 38, 36 30 C 32 24, 22 30, 28 22 C 34 12, 30 8, 26 4',
}
function Th({ text: s, place: z, drawKey: v, sc: r }) {
  const A =
      'pointer-events-none absolute z-10 flex select-none items-center whitespace-nowrap',
    U = {
      fontFamily: '"Caveat", "Segoe Print", "Bradley Hand", cursive',
      color: 'var(--ink)',
    },
    j = i(
      (M, w, P, ct) =>
        b.jsxs('svg', {
          width: '58',
          height: '52',
          viewBox: '0 0 64 56',
          className: 'shrink-0 overflow-visible',
          style: { transform: `${w ? 'scaleX(-1) ' : ''}rotate(${P}deg)` },
          'aria-hidden': !0,
          children: [
            b.jsx(
              'path',
              {
                d: M,
                fill: 'none',
                stroke: 'var(--ink)',
                strokeWidth: '1.7',
                strokeLinecap: 'round',
                strokeLinejoin: 'round',
                pathLength: 1,
                style: {
                  strokeDasharray: 1,
                  strokeDashoffset: 1,
                  animation: `${r}-draw .7s ${ct}s cubic-bezier(.6,.1,.3,1) forwards`,
                },
              },
              v,
            ),
            b.jsx(
              'path',
              {
                d: 'M0 0 l-7 -4 M0 0 l-3 -7',
                transform: zh(M),
                fill: 'none',
                stroke: 'var(--ink)',
                strokeWidth: '1.7',
                strokeLinecap: 'round',
                style: {
                  opacity: 0,
                  animation: `${r}-fade .2s ${ct + 0.62}s forwards`,
                },
              },
              v + 'h',
            ),
          ],
        }),
      'arrow',
    ),
    k = i(
      (M) =>
        b.jsx(
          'span',
          {
            className: 'text-[20px] font-semibold leading-none sm:text-[23px]',
            style: {
              ...U,
              opacity: 0,
              animation: `${r}-ink .55s ${M}s cubic-bezier(.2,.8,.2,1) forwards`,
            },
            children: s,
          },
          v + 't',
        ),
      'label',
    )
  if (z === 0)
    return b.jsxs('div', {
      className: Uf(A, 'left-1/2 top-full -translate-x-1/2 flex-col'),
      style: { marginTop: 2 },
      'data-note': !0,
      children: [
        b.jsx('div', {
          style: { marginLeft: 46 },
          children: j(Yd.up, !1, 0, 0.05),
        }),
        b.jsx('div', { className: '-mt-1', children: k(0.45) }),
      ],
    })
  const D = z < 0
  return b.jsxs('div', {
    className: Uf(A, 'bottom-full flex-col'),
    style: D
      ? { left: '-4%', marginBottom: 2, alignItems: 'flex-start' }
      : { right: '-4%', marginBottom: 2, alignItems: 'flex-end' },
    'data-note': !0,
    children: [
      b.jsx('div', {
        style: D ? { marginLeft: -14 } : { marginRight: -14 },
        children: k(0.1),
      }),
      b.jsx('div', {
        style: D ? { marginLeft: 36 } : { marginRight: 36 },
        children: j(Yd.side, !D, D ? 4 : -4, 0.35),
      }),
    ],
  })
}
i(Th, 'Note')
function zh(s) {
  const z = s.match(/-?\d+(\.\d+)?/g).map(Number),
    v = z[z.length - 2],
    r = z[z.length - 1],
    A = z[z.length - 4],
    U = z[z.length - 3],
    j = (Math.atan2(r - U, v - A) * 180) / Math.PI
  return `translate(${v} ${r}) rotate(${j + 45})`
}
i(zh, 'tip')
const Eh = [
    '.2222......2222.',
    '224422....224422',
    '244442....244442',
    '2244223333224422',
    '.22233333333222.',
    '..333333333333..',
    '.33305333305333.',
    '.33300333300333.',
    '1133333443333311',
    '.33333333333333.',
    '1133331331333311',
    '..333331133333..',
    '...3333333333...',
  ],
  Ah = ['#141320', '#8e88a8', '#cfcbe3', '#ecebf7', '#ff8cc0', '#ffffff']
function Oh({ size: s = 22 }) {
  return b.jsx('svg', {
    width: s,
    height: (s * 13) / 16,
    viewBox: '0 0 16 13',
    shapeRendering: 'crispEdges',
    'aria-hidden': !0,
    children: Eh.flatMap((z, v) =>
      z
        .split('')
        .map((r, A) =>
          r === '.'
            ? null
            : b.jsx(
                'rect',
                { x: A, y: v, width: '1.02', height: '1.02', fill: Ah[+r] },
                A + '-' + v,
              ),
        ),
    ),
  })
}
i(Oh, 'MouseLogo')
function _h({
  items: s,
  onSelect,
  navigatorRef,
  initialIndex: z,
  autoplay: v = !0,
  interval: r = 3200,
  likes: A = 698,
  showLikes: U = !0,
  showDots: j = !0,
  background: k = 'aurora',

  onChange: w,
  onLike: P,
  className: ct,
  style: Ut,
}) {
  const Z = 'cf' + Rt.useId().replace(/[^a-zA-Z0-9]/g, ''),
    at = s.length,
    At = z ?? Math.floor(at / 2),
    Yt = Rt.useRef(null),
    It = Rt.useRef([]),
    [ht, Gt] = Rt.useState(At),
    [F, Nt] = Rt.useState(900),
    yt = Rt.useRef({
      pos: At,
      vel: 0,
      target: At,
      dragging: !1,
      lastX: 0,
      lastT: 0,
      dragV: 0,
      moved: 0,
      hover: !1,
    }),
    Al = Rt.useRef(At),
    Qt = F < 560,
    rt = Math.round(
      Qt
        ? Math.max(130, Math.min(200, F * 0.46))
        : Math.max(150, Math.min(250, F * 0.215)),
    ),
    nl = Math.round(rt * 1.1),
    sl = Qt ? 66 : 84,
    _t = sl + nl + 150
  Rt.useEffect(() => {
    const q = Yt.current
    if (!q) return
    const C = new ResizeObserver(() => Nt(q.getBoundingClientRect().width))
    return (C.observe(q), () => C.disconnect())
  }, [])
  const x = i((q) => {
      let C = ((q % at) + at) % at
      return (C > at / 2 && (C -= at), C)
    }, 'wrap'),
    // Leave a transparent interval on either side of the wrap point.
    fadeEnd = at <= 2 ? 2.8 : Math.min(2.8, at / 2 - 0.06),
    fadeStart = Math.min(1.68, fadeEnd * 0.62),
    H = Rt.useCallback(
      (q) => {
        const C = Math.abs(q),
          nt = Math.sign(q),
          vt = rt * (Qt ? 0.9 : 0.97),
          Lt = rt * (Qt ? 0.45 : 0.6),
          ut = nt * (C <= 1 ? C * vt : vt + (C - 1) * Lt),
          oe = Math.pow(C, 1.35) * rt * 0.07,
          Xl = nt * Math.min(C, 2.6) * 7.5,
          rl = 1 - Math.min(C, 3) * 0.085,
          dl = Math.max(0, C - 1.05) * 3.2,
          ea = Math.max(0, Math.min(1, (C - 1.08) * 1.25)),
          Pt = fadeBetween(C, fadeStart, fadeEnd)
        return {
          x: ut,
          y: oe,
          rot: Xl,
          scale: rl,
          blur: dl,
          gray: ea,
          op: Pt,
          z: 100 - Math.round(C * 10),
        }
      },
      [rt, Qt, fadeStart, fadeEnd],
    )
  ;(Rt.useLayoutEffect(() => {
    let q = 0,
      C = performance.now()
    const nt = i((vt) => {
      q = requestAnimationFrame(nt)
      const Lt = Math.min(0.033, (vt - C) / 1e3)
      C = vt
      const ut = yt.current
      if (!ut.dragging) {
        let rl = ut.target - ut.pos
        const dl = 190 * rl - 24 * ut.vel
        ;((ut.vel += dl * Lt),
          (ut.pos += ut.vel * Lt),
          (rl = ut.target - ut.pos),
          Math.abs(rl) < 5e-4 &&
            Math.abs(ut.vel) < 0.002 &&
            ((ut.pos = ut.target), (ut.vel = 0)))
      }
      // A pair can slide back and forth without ever wrapping a visible neighbour.
      const pairPosition = at === 2 ? Math.abs(x(ut.pos)) : 0
      for (let rl = 0; rl < at; rl++) {
        const dl = It.current[rl]
        if (!dl) continue
        const ea = at === 2 ? rl - pairPosition : at === 1 ? 0 : x(rl - ut.pos)
        if (Math.abs(ea) >= fadeEnd) {
          if (dl.style.visibility !== 'hidden') {
            dl.style.opacity = '0'
            dl.style.pointerEvents = 'none'
            dl.style.visibility = 'hidden'
          }
          continue
        }
        dl.style.visibility = 'visible'
        const Pt = H(ea)
        ;((dl.style.transform = `translate(-50%,-50%) translate3d(${Pt.x.toFixed(2)}px,${Pt.y.toFixed(2)}px,0) rotate(${Pt.rot.toFixed(3)}deg) scale(${Pt.scale.toFixed(4)})`),
          (dl.style.zIndex = String(Pt.z)),
          (dl.style.opacity = Pt.op.toFixed(3)))
        const de = dl.firstElementChild
        de &&
          (de.style.filter =
            Pt.blur > 0.05 || Pt.gray > 0.02
              ? `blur(${Pt.blur.toFixed(2)}px) grayscale(${Pt.gray.toFixed(2)}) brightness(${(1 - Pt.gray * 0.08).toFixed(3)})`
              : 'none')
        const tl = dl.querySelector('[data-note]')
        if (tl) {
          const place = at === 2 ? rl - Al.current : x(rl - Al.current)
          tl.style.opacity = fadeBetween(
            Math.abs(ea - place),
            0.05,
            0.58,
          ).toFixed(3)
          tl.style.rotate = (-Pt.rot * 0.55).toFixed(2) + 'deg'
        }
        dl.style.pointerEvents = Pt.op < 0.2 ? 'none' : 'auto'
      }
      const oe = ((Math.round(ut.pos) % at) + at) % at
      oe !== Al.current &&
        Math.abs(ut.pos - Math.round(ut.pos)) < 0.25 &&
        ((Al.current = oe), Gt(oe))
    }, 'step')
    nt(performance.now())
    return () => cancelAnimationFrame(q)
  }, [at, H]),
    Rt.useEffect(() => {
      w == null || w(ht, s[ht])
    }, [ht]))
  const R = Rt.useCallback((q) => {
      const C = yt.current
      C.target = Math.round(C.target) + q
    }, []),
    mt = i((q) => {
      const C = yt.current,
        nt = ((Math.round(C.target) % at) + at) % at
      C.target = Math.round(C.target) + x(q - nt)
    }, 'goTo')
  Rt.useLayoutEffect(() => {
    if (!navigatorRef) return
    navigatorRef.current = mt
    return () => {
      navigatorRef.current = null
    }
  }, [navigatorRef, at])
  Rt.useEffect(() => {
    const region = Yt.current?.closest('.fanView')
    if (!region || at < 2) return
    let total = 0,
      last = 0,
      stepAt = -Infinity
    function turnPlaylist(event) {
      if (event.ctrlKey || yt.current.dragging) return
      event.preventDefault()
      const now = performance.now()
      const delta =
        (Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY) *
        (event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? 120 : 1)
      if (now - last > 140 || total * delta < 0) total = 0
      last = now
      if (now - stepAt < 170) return
      total += delta
      if (Math.abs(total) < 32) return
      R(Math.sign(total))
      stepAt = now
      total = 0
    }
    region.addEventListener('wheel', turnPlaylist, { passive: false })
    return () => region.removeEventListener('wheel', turnPlaylist)
  }, [at, R])
  Rt.useEffect(() => {
    var Lt
    if (
      !v ||
      (typeof window < 'u' &&
        ((Lt = window.matchMedia) == null
          ? void 0
          : Lt.call(window, '(prefers-reduced-motion: reduce)').matches))
    )
      return
    let C = !0
    const nt = new IntersectionObserver((ut) => (C = ut[0].isIntersecting))
    Yt.current && nt.observe(Yt.current)
    const vt = setInterval(() => {
      const ut = yt.current
      C && !ut.hover && !ut.dragging && !document.hidden && R(1)
    }, r)
    return () => {
      ;(clearInterval(vt), nt.disconnect())
    }
  }, [v, r, R])
  const d = i((q) => {
      if (q.button !== 0) return
      const C = yt.current
      ;((C.dragging = !0),
        (C.lastX = q.clientX),
        (C.lastT = performance.now()),
        (C.dragV = 0),
        (C.moved = 0),
        q.target.setPointerCapture(q.pointerId))
    }, 'onDown'),
    _ = i((q) => {
      const C = yt.current
      if (!C.dragging) return
      const nt = performance.now(),
        vt = q.clientX - C.lastX,
        Lt = 1 / (rt * 0.97)
      ;((C.pos -= vt * Lt), (C.moved += Math.abs(vt)))
      const ut = (-vt * Lt) / Math.max(0.001, (nt - C.lastT) / 1e3)
      ;((C.dragV = C.dragV * 0.7 + ut * 0.3),
        (C.lastX = q.clientX),
        (C.lastT = nt))
    }, 'onMove'),
    B = i(() => {
      const q = yt.current
      if (!q.dragging) return
      q.dragging = !1
      const C = q.pos + Math.max(-3, Math.min(3, q.dragV * 0.22))
      ;((q.target = Math.round(C)), (q.vel = q.dragV * 0.6))
    }, 'onUp'),
    N = i((q) => {
      if (yt.current.moved <= 6) {
        if (q === ht) onSelect(s[q])
        else mt(q)
      }
    }, 'onCardClick'),
    [Y, tt] = Rt.useState(A),
    [K, ot] = Rt.useState(!1),
    [pt, ul] = Rt.useState([]),
    Yl = i(() => {
      const q = Y + 1
      ;(tt(q), ot(!0))
      const C = Date.now()
      ;(ul((nt) => nt.concat(C)),
        setTimeout(() => ul((nt) => nt.filter((vt) => vt !== C)), 1100),
        P == null || P(q))
    }, 'like'),
    Gl = i((q, C) => {
      if (C !== ht || yt.current.dragging) return
      const nt = q.currentTarget,
        vt = nt.getBoundingClientRect(),
        Lt = (q.clientX - vt.left) / vt.width,
        ut = (q.clientY - vt.top) / vt.height
      ;(nt.style.setProperty('--rx', ((0.5 - ut) * 12).toFixed(2) + 'deg'),
        nt.style.setProperty('--ry', ((Lt - 0.5) * 14).toFixed(2) + 'deg'),
        nt.style.setProperty('--mx', (Lt * 100).toFixed(1) + '%'),
        nt.style.setProperty('--my', (ut * 100).toFixed(1) + '%'),
        nt.style.setProperty('--sh', '1'))
    }, 'tilt'),
    Ql = i((q) => {
      const C = q.currentTarget
      ;(C.style.setProperty('--rx', '0deg'),
        C.style.setProperty('--ry', '0deg'),
        C.style.setProperty('--sh', '0'))
    }, 'untilt'),
    ka = `
.${Z}{--bg:#f6f6f4;--grid:rgba(0,0,0,.055);--bezel:#ffffff;--bezel-bd:rgba(0,0,0,.06);--ink:#2b2b2e;--tx:#18181b;--tx3:rgba(24,24,27,.45);--shadow:0 1px 1px rgba(0,0,0,.04),0 10px 20px -6px rgba(0,0,0,.12),0 30px 60px -20px rgba(0,0,0,.22);--glass:rgba(255,255,255,.7);--glass-bd:rgba(0,0,0,.07);--heart:#ff3d6e;--b1:rgba(79,110,255,.4);--b2:rgba(150,92,255,.38);--b3:rgba(56,189,248,.3);--b4:rgba(236,72,153,.16);--spot:rgba(124,108,255,.22);color:var(--tx)}
.dark .${Z},.${Z}.dark{--bg:#0b0b0d;--grid:rgba(255,255,255,.055);--bezel:#1b1b1f;--bezel-bd:rgba(255,255,255,.08);--ink:#e9e7e2;--tx:#f4f4f5;--tx3:rgba(244,244,245,.45);--shadow:0 1px 0 rgba(255,255,255,.05) inset,0 12px 24px -8px rgba(0,0,0,.6),0 40px 80px -24px rgba(0,0,0,.8);--glass:rgba(24,24,28,.65);--glass-bd:rgba(255,255,255,.09);--heart:#ff5c85;--b1:rgba(59,92,255,.42);--b2:rgba(139,72,255,.40);--b3:rgba(34,160,240,.26);--b4:rgba(236,72,153,.18);--spot:rgba(124,108,255,.3)}
@keyframes ${Z}-draw{to{stroke-dashoffset:0}}
@keyframes ${Z}-fade{to{opacity:1}}
@keyframes ${Z}-ink{from{opacity:0;transform:translateY(4px) rotate(-2deg);filter:blur(3px)}to{opacity:1;transform:none;filter:none}}
@keyframes ${Z}-pop{0%{transform:scale(1)}30%{transform:scale(1.35)}60%{transform:scale(.92)}100%{transform:scale(1)}}
@keyframes ${Z}-burst{0%{transform:translate(-50%,-50%) rotate(var(--a)) translateY(0) scale(.6);opacity:1}100%{transform:translate(-50%,-50%) rotate(var(--a)) translateY(-34px) scale(0);opacity:0}}
@keyframes ${Z}-float{0%{transform:translate(-50%,0) scale(.6);opacity:0}15%{opacity:1}100%{transform:translate(calc(-50% + var(--dx)),-70px) scale(1.1);opacity:0}}
@keyframes ${Z}-drift1{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(6%,-8%) scale(1.12)}}
@keyframes ${Z}-drift2{0%,100%{transform:translate(0,0) scale(1.05)}50%{transform:translate(-7%,6%) scale(.92)}}
@keyframes ${Z}-drift3{0%,100%{transform:translate(0,0)}50%{transform:translate(4%,7%) scale(1.15)}}
@keyframes ${Z}-roll{from{transform:translateY(60%);opacity:0}to{transform:none;opacity:1}}
.${Z} .cf-card{position:absolute;left:50%;top:50%;opacity:0;visibility:hidden;touch-action:pan-y}
.${Z} .cf-tilt{transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.${Z} .cf-sheen{background:radial-gradient(380px circle at var(--mx,50%) var(--my,30%),rgba(255,255,255,.55),transparent 42%);mix-blend-mode:overlay;opacity:var(--sh,0);transition:opacity .3s}
@media (prefers-reduced-motion: reduce){.${Z} *{animation-duration:1ms!important;animation-delay:0ms!important;transition-duration:1ms!important}}
`
  return b.jsxs('div', {
    className: Uf(
      Z,
      'relative w-full select-none overflow-hidden rounded-[28px]',
      ct,
    ),
    style: { background: 'var(--bg)', ...Ut },
    role: 'region',
    'aria-roledescription': 'carousel',
    'aria-label': 'Featured cards',
    tabIndex: 0,
    onKeyDown: i((q) => {
      q.key === 'ArrowRight'
        ? (q.preventDefault(), R(1))
        : q.key === 'ArrowLeft' && (q.preventDefault(), R(-1))
    }, 'onKeyDown'),
    children: [
      b.jsx('style', { children: ka }),
      k === 'aurora' &&
        b.jsxs('div', {
          'aria-hidden': !0,
          className: 'pointer-events-none absolute inset-0 overflow-hidden',
          children: [
            b.jsx('div', {
              className: 'absolute rounded-full',
              style: {
                left: '-8%',
                top: '-30%',
                width: '55%',
                height: '120%',
                background:
                  'radial-gradient(closest-side, var(--b1), transparent)',
                filter: 'blur(30px)',
                animation: `${Z}-drift1 16s ease-in-out infinite`,
              },
            }),
            b.jsx('div', {
              className: 'absolute rounded-full',
              style: {
                right: '-10%',
                top: '-20%',
                width: '58%',
                height: '125%',
                background:
                  'radial-gradient(closest-side, var(--b2), transparent)',
                filter: 'blur(30px)',
                animation: `${Z}-drift2 19s ease-in-out infinite`,
              },
            }),
            b.jsx('div', {
              className: 'absolute rounded-full',
              style: {
                left: '28%',
                bottom: '-55%',
                width: '48%',
                height: '100%',
                background:
                  'radial-gradient(closest-side, var(--b3), transparent)',
                filter: 'blur(36px)',
                animation: `${Z}-drift3 22s ease-in-out infinite`,
              },
            }),
            b.jsx('div', {
              className: 'absolute rounded-full',
              style: {
                right: '18%',
                top: '-45%',
                width: '30%',
                height: '80%',
                background:
                  'radial-gradient(closest-side, var(--b4), transparent)',
                filter: 'blur(40px)',
                animation: `${Z}-drift1 25s ease-in-out infinite reverse`,
              },
            }),
            b.jsx('div', {
              className: 'absolute left-1/2 -translate-x-1/2 rounded-full',
              style: {
                top: sl - nl * 0.15,
                width: rt * 2.6,
                height: nl * 1.3,
                background:
                  'radial-gradient(closest-side, var(--spot), transparent)',
                filter: 'blur(20px)',
              },
            }),
            b.jsx('div', {
              className: 'absolute inset-0 opacity-[.35] mix-blend-overlay',
              style: {
                backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='.5'/></svg>")`,
              },
            }),
          ],
        }),
      b.jsx('div', {
        'aria-hidden': !0,
        className: 'pointer-events-none absolute inset-0',
        style: {
          backgroundImage:
            'linear-gradient(var(--grid) 1px, transparent 1px), linear-gradient(90deg, var(--grid) 1px, transparent 1px)',
          backgroundSize: `${Math.round(rt * 0.26)}px ${Math.round(rt * 0.26)}px`,
          backgroundPosition: 'center center',
          maskImage:
            'radial-gradient(ellipse 75% 70% at 50% 50%, #000 40%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 75% 70% at 50% 50%, #000 40%, transparent 100%)',
        },
      }),
      b.jsx('div', {
        ref: Yt,
        className:
          'fanTrack relative w-full cursor-grab active:cursor-grabbing',
        style: { height: _t },
        onPointerDown: d,
        onPointerMove: _,
        onPointerUp: B,
        onPointerCancel: B,
        onPointerEnter: i(() => (yt.current.hover = !0), 'onPointerEnter'),
        onPointerLeave: i(() => {
          ;((yt.current.hover = !1), B())
        }, 'onPointerLeave'),
        children: b.jsx('div', {
          className: 'absolute inset-x-0',
          style: { top: sl, height: nl },
          children: s.map((q, C) => {
            const nt = at === 2 ? C - ht : Math.round(x(C - ht)),
              vt = Qt ? nt === 0 : Math.abs(nt) <= 1
            return b.jsxs(
              'div',
              {
                ref: i((Lt) => {
                  It.current[C] = Lt
                }, 'ref'),
                className: 'cf-card',
                style: { width: rt, height: nl, top: '50%' },
                onClick: i(() => N(C), 'onClick'),
                'aria-label': q.label ?? q.note,
                'aria-current': C === ht ? 'true' : void 0,
                children: [
                  b.jsx('div', {
                    className:
                      'cf-tilt relative h-full w-full rounded-[24px] p-[7px]',
                    style: {
                      background: 'var(--bezel)',
                      boxShadow: 'var(--shadow), 0 0 0 1px var(--bezel-bd)',
                      borderRadius: Math.round(rt * 0.11),
                    },
                    onPointerMove: i((Lt) => Gl(Lt, C), 'onPointerMove'),
                    onPointerLeave: Ql,
                    children: b.jsxs('div', {
                      className: 'relative h-full w-full overflow-hidden',
                      style: {
                        borderRadius: Math.round(rt * 0.08),
                        background: q.mark ? '#fff' : '#111',
                      },
                      children: [
                        q.image
                          ? b.jsx('img', {
                              src: q.image,
                              alt: q.label ?? q.note,
                              draggable: !1,
                              className:
                                'absolute inset-0 h-full w-full object-cover',
                            })
                          : q.content,
                        b.jsx('div', {
                          className:
                            'cf-sheen pointer-events-none absolute inset-0',
                        }),
                        b.jsx('div', {
                          className: 'pointer-events-none absolute inset-0',
                          style: {
                            boxShadow:
                              'inset 0 0 0 1px rgba(255,255,255,.06), inset 0 -40px 60px -40px rgba(0,0,0,.25)',
                            borderRadius: 'inherit',
                          },
                        }),
                      ],
                    }),
                  }),
                  vt &&
                    b.jsx(Th, {
                      text: q.note,
                      place: nt,
                      drawKey: `${q.id}-${nt}`,
                      sc: Z,
                    }),
                ],
              },
              q.id,
            )
          }),
        }),
      }),
      j &&
        b.jsx('div', {
          className:
            'absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-2.5 py-2 backdrop-blur-md',
          style: {
            background: 'var(--glass)',
            boxShadow: '0 0 0 1px var(--glass-bd)',
          },
          children: s.map((q, C) =>
            b.jsx(
              'button',
              {
                type: 'button',
                'aria-label': `Show ${q.label ?? q.note}`,
                onClick: i(() => mt(C), 'onClick'),
                className:
                  'h-1.5 rounded-full outline-none transition-all duration-300 focus-visible:ring-2',
                style: {
                  width: C === ht ? 18 : 6,
                  background: C === ht ? 'var(--tx)' : 'var(--tx3)',
                  opacity: C === ht ? 1 : 0.5,
                },
              },
              q.id,
            ),
          ),
        }),
      U &&
        b.jsxs('button', {
          type: 'button',
          onClick: Yl,
          'aria-label': `Like · ${Y}`,
          className:
            'group absolute bottom-4 right-4 flex items-center gap-2 rounded-full py-2 pl-2.5 pr-3.5 outline-none backdrop-blur-md transition-transform active:scale-95 focus-visible:ring-2 sm:bottom-5 sm:right-5',
          style: {
            background: 'var(--glass)',
            boxShadow:
              '0 0 0 1px var(--glass-bd), 0 8px 24px -10px rgba(0,0,0,.25)',
          },
          children: [
            b.jsxs('span', {
              className: 'relative grid h-6 w-6 place-items-center',
              children: [
                pt.map((q) =>
                  b.jsxs(
                    Rt.Fragment,
                    {
                      children: [
                        Array.from({ length: 10 }, (C, nt) =>
                          b.jsx(
                            'span',
                            {
                              className:
                                'absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full',
                              style: {
                                background: nt % 2 ? 'var(--heart)' : '#ffb547',
                                '--a': nt * 36 + 'deg',
                                animation: `${Z}-burst .7s cubic-bezier(.2,.8,.2,1) forwards`,
                              },
                            },
                            nt,
                          ),
                        ),
                        [-14, 6, 18].map((C, nt) =>
                          b.jsx(
                            'svg',
                            {
                              width: '12',
                              height: '12',
                              viewBox: '0 0 24 24',
                              className: 'absolute left-1/2 top-0',
                              style: {
                                '--dx': C + 'px',
                                animation: `${Z}-float 1s ${nt * 0.08}s ease-out forwards`,
                                opacity: 0,
                              },
                              children: b.jsx('path', {
                                d: 'M12 21s-7.5-4.6-9.6-9.3C1 8.4 3 5 6.6 5c2.1 0 3.6 1.1 5.4 3 1.8-1.9 3.3-3 5.4-3C21 5 23 8.4 21.6 11.7 19.5 16.4 12 21 12 21z',
                                fill: 'var(--heart)',
                              }),
                            },
                            'h' + nt,
                          ),
                        ),
                      ],
                    },
                    q,
                  ),
                ),
                b.jsx(
                  'svg',
                  {
                    width: '22',
                    height: '22',
                    viewBox: '0 0 24 24',
                    style: {
                      animation: K
                        ? `${Z}-pop .5s cubic-bezier(.2,.8,.2,1)`
                        : void 0,
                    },
                    children: b.jsx('path', {
                      d: 'M12 21s-7.5-4.6-9.6-9.3C1 8.4 3 5 6.6 5c2.1 0 3.6 1.1 5.4 3 1.8-1.9 3.3-3 5.4-3C21 5 23 8.4 21.6 11.7 19.5 16.4 12 21 12 21z',
                      fill: K ? 'var(--heart)' : 'none',
                      stroke: K ? 'var(--heart)' : 'var(--tx)',
                      strokeWidth: '1.9',
                      strokeLinejoin: 'round',
                    }),
                  },
                  Y,
                ),
              ],
            }),
            b.jsx('span', {
              className:
                'relative h-5 overflow-hidden text-[15px] font-semibold tabular-nums leading-5',
              children: b.jsx(
                'span',
                {
                  className: 'block',
                  style: {
                    animation: K
                      ? `${Z}-roll .35s cubic-bezier(.2,.8,.2,1)`
                      : void 0,
                  },
                  children: Y.toLocaleString(),
                },
                Y,
              ),
            }),
          ],
        }),
    ],
  })
}
i(_h, 'CardFan')
export default _h
