/*! MIT · Copyright (c) Kedhareswer Naidu · Adapted from the public preview https://cdn.21st.dev/kedhareswer/disc-cascade-carousel/default/bundle.1791295291105-479bce0f-29d3-4350-bbff-40bfb0c760dc.html · see THIRD_PARTY.md */
import { DiscArt } from './disc-art'
import * as st from 'react'
import * as E from 'react/jsx-runtime'
const c = (fn) => fn
function ku(v, O) {
  return O <= 0 ? 0 : ((v % O) + O) % O
}
c(ku, 'wrapIndex')
function Od(v, O, _) {
  if (O <= 0) return 0
  const d = Math.round(v)
  return _ ? ku(d, O) : Math.min(Math.max(d, 0), O - 1)
}
c(Od, 'indexAt')
function _d(v, O, _, d) {
  const N = v - O
  return d && _ > 0 ? N - _ * Math.round(N / _) : N
}
c(_d, 'offsetOf')
function m1(v, O) {
  return v < 0 ? v / 3 : v > O - 1 ? O - 1 + (v - (O - 1)) / 3 : v
}
c(m1, 'rubber')
function g1(v, O) {
  const _ = Math.min(Math.max(v, 0), 0.9)
  return {
    omega: (2 * Math.PI) / Math.max(O, 0.1),
    slide: 1 - _ / 2,
    tilt: 1 - _,
  }
}
c(g1, 'springOf')
function Dd(v, O, _, d, N, q) {
  const X = Math.max(1, Math.ceil(q / 0.004166666666666667)),
    J = q / X
  for (let U = 0; U < X; U++)
    ((O += (-d * d * (v - _) - 2 * N * d * O) * J), (v += O * J))
  return [v, O]
}
c(Dd, 'springStep')
function b1(v, O, _, d) {
  const N = Math.round(v)
  let q = Math.round(v + O * 0.2)
  return (
    (q = Math.min(Math.max(q, N - 3), N + 3)),
    d ? q : Math.min(Math.max(q, 0), _ - 1)
  )
}
c(b1, 'releaseTarget')
function p1(v, O, _, d) {
  if (!d) return Math.min(Math.max(v, 0), _ - 1)
  const N = Math.round(O)
  let q = v - ku(N, _)
  return ((q -= _ * Math.round(q / _)), N + q)
}
c(p1, 'targetFor')
function S1(v, O, _) {
  const d = Math.min(O, 2.2)
  return {
    x: v * _.spacing,
    y: -v * _.rise,
    z: d * _.depth,
    yaw: _.yaw + O * _.fan,
    roll: O * _.roll,
    zIndex: 100 + Math.round(O * 10),
    opacity: O < -2.5 ? Math.max(0, 1 - (-O - 2.5) / 1.2) : 1,
    hidden: v < -4 || v > 2.8,
  }
}
c(S1, 'poseOf')
function x1(v) {
  let O = v >>> 0
  return () => {
    O = (O + 1831565813) >>> 0
    let _ = O
    return (
      (_ = Math.imul(_ ^ (_ >>> 15), _ | 1)),
      (_ ^= _ + Math.imul(_ ^ (_ >>> 7), _ | 61)),
      ((_ ^ (_ >>> 14)) >>> 0) / 4294967296
    )
  }
}
c(x1, 'rng')
function T1(v) {
  const O = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim())
  if (!O) return '#ffffff'
  const _ = O[1].length === 3 ? O[1].replace(/./g, (q) => q + q) : O[1],
    d = c((q) => {
      const X = parseInt(_.slice(q, q + 2), 16) / 255
      return X <= 0.04045 ? X / 12.92 : Math.pow((X + 0.055) / 1.055, 2.4)
    }, 'lin')
  return 0.2126 * d(0) + 0.7152 * d(2) + 0.0722 * d(4) > 0.36
    ? '#111111'
    : '#ffffff'
}
c(T1, 'inkFor')
function E1(v, O) {
  const _ = []
  let d = ''
  for (const N of v.trim().split(/\s+/))
    N &&
      (d && (d + ' ' + N).length > O
        ? (_.push(d), (d = N))
        : (d = d ? d + ' ' + N : N))
  return (d && _.push(d), _)
}
c(E1, 'wrapLabel')
function Rd(v, O, _) {
  return Math.max(6, Math.min(_, O / (Math.max(v, 1) * 0.56)))
}
c(Rd, 'fitSize')
function Ud(v, O) {
  return Math.max(v, 1) * O * 0.56
}
c(Ud, 'textWidth')
const Nd = [
    'horizon',
    'mosaic',
    'eclipse',
    'sunburst',
    'halftone',
    'rings',
    'stripes',
  ],
  jd = [
    ['#1b1d1f', '#3f6b3a', '#c9d6c4'],
    ['#f2e3c6', '#d2452b', '#2a5d8f'],
    ['#141414', '#e9e4da', '#c8a24a'],
    ['#f0c94c', '#e8572b', '#2b2622'],
    ['#e9e6df', '#1d1d1d', '#d84b3c'],
    ['#2d3f7a', '#e8b4c8', '#f4efe6'],
    ['#d9e3df', '#16443f', '#f08a5d'],
  ],
  A1 =
    '.dcc-root{position:relative;overflow:hidden;width:100%;container-type:inline-size;color:var(--color-foreground,#1a1a1a);user-select:none;-webkit-user-select:none;touch-action:pan-y;outline:none;-webkit-tap-highlight-color:transparent;--dcc-pad:clamp(16px,3.6cqw,44px)}.dcc-root:focus-visible{box-shadow:inset 0 0 0 2px var(--color-primary,#171717)}.dcc-root[data-dragging],.dcc-root[data-dragging] .dcc-slide{cursor:grabbing}.dcc-frame{position:absolute;inset:calc(var(--dcc-pad) * .45);pointer-events:none;z-index:1;border:1px solid color-mix(in oklab,currentColor 14%,transparent)}.dcc-stage{position:absolute;left:50%;top:52%;width:var(--dcc-s);aspect-ratio:1/1;transform:translate(-50%,-50%);perspective:calc(var(--dcc-s) * 3.2)}.dcc-slide{position:absolute;inset:0;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;border-radius:50%;cursor:pointer;will-change:transform;transform-style:preserve-3d;-webkit-tap-highlight-color:transparent;outline:none}.dcc-tilt{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.2,.7,.2,1)}.dcc-slide[data-active] .dcc-tilt{transform:translateZ(var(--dcc-lift,0px)) rotateX(calc(var(--dcc-py,0) * -12deg)) rotateY(calc(var(--dcc-px,0) * 12deg))}.dcc-slide[data-active]:hover{--dcc-lift:calc(var(--dcc-s) * .05)}.dcc-shade{position:absolute;inset:0;border-radius:50%;pointer-events:none;transform:translate3d(0,7%,-18px) scale(.97);background:radial-gradient(circle closest-side,transparent 30%,rgba(0,0,0,.2) 52%,rgba(0,0,0,.1) 80%,transparent 100%)}.dcc-edge,.dcc-disc{position:absolute;inset:0;border-radius:50%;-webkit-mask:radial-gradient(circle closest-side,transparent 16.6%,#000 17.1%);mask:radial-gradient(circle closest-side,transparent 16.6%,#000 17.1%)}.dcc-edge{transform:translateZ(-4px);background:linear-gradient(160deg,#d7d9dc,#8d9196 55%,#c4c7cb)}.dcc-disc{overflow:hidden;background:#cfd2d6;box-shadow:inset 0 0 0 1px rgba(255,255,255,.28),inset 0 0 0 2px rgba(0,0,0,.08)}.dcc-roll,.dcc-idle{position:absolute;inset:0;border-radius:50%}.dcc-roll{will-change:transform}.dcc-root[data-spin] .dcc-idle{animation:dcc-spin var(--dcc-spin) linear infinite;animation-play-state:paused}.dcc-root[data-spin] .dcc-slide[data-active] .dcc-idle{animation-play-state:running}.dcc-root[data-dragging] .dcc-slide .dcc-idle{animation-play-state:paused}@keyframes dcc-spin{to{transform:rotate(1turn)}}.dcc-idle>img{position:absolute;inset:0;width:100%;height:100%;max-width:none;display:block;object-fit:cover}.dcc-idle>svg,.dcc-hub{position:absolute;inset:0;width:100%;height:100%;max-width:none;display:block;overflow:visible}.dcc-hub{pointer-events:none}.dcc-sheen{position:absolute;inset:0;border-radius:50%;pointer-events:none;will-change:transform;opacity:var(--dcc-sheen);background:conic-gradient(from 0deg,transparent 0deg,rgba(255,255,255,.5) 16deg,transparent 38deg,transparent 140deg,rgba(150,215,255,.32) 168deg,rgba(255,170,225,.32) 186deg,rgba(255,236,170,.26) 200deg,transparent 224deg,transparent 360deg),radial-gradient(circle at 32% 24%,rgba(255,255,255,.3),transparent 46%)}.dcc-slide:focus-visible .dcc-disc{box-shadow:inset 0 0 0 3px var(--color-background,#fff),inset 0 0 0 6px var(--color-primary,#171717)}.dcc-nav{position:absolute;top:calc(var(--dcc-pad) * .9);left:50%;transform:translateX(-50%);z-index:5;display:flex;align-items:center;gap:clamp(12px,1.8cqw,22px);font-size:12px;white-space:nowrap}.dcc-brand{font-weight:800;font-size:15px;letter-spacing:-.04em;margin-right:clamp(6px,1.4cqw,18px)}.dcc-link{position:relative;color:inherit;text-decoration:none;opacity:.6;transition:opacity .2s;padding:4px 0}.dcc-link:hover,.dcc-link[aria-current]{opacity:1}.dcc-link[aria-current]::after{content:"";position:absolute;left:50%;bottom:-5px;width:3px;height:3px;margin-left:-1.5px;border-radius:50%;background:currentColor}.dcc-menu{position:relative}.dcc-menubtn{display:inline-flex;align-items:center;gap:4px;margin:0;padding:4px 0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;opacity:.6;transition:opacity .2s}.dcc-menubtn:hover,.dcc-menubtn[aria-expanded=true]{opacity:1}.dcc-menubtn svg{transition:transform .25s}.dcc-menubtn[aria-expanded=true] svg{transform:rotate(180deg)}.dcc-list{position:absolute;top:calc(100% + 10px);left:50%;transform:translateX(-50%);min-width:240px;margin:0;padding:6px;list-style:none;border-radius:10px;background:color-mix(in oklab,var(--color-background,#fff) 86%,transparent);border:1px solid color-mix(in oklab,currentColor 12%,transparent);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 12px 32px -12px rgba(0,0,0,.28);animation:dcc-drop .22s cubic-bezier(.2,.7,.2,1) both}@keyframes dcc-drop{from{opacity:0;transform:translate(-50%,-6px)}}.dcc-opt{display:flex;align-items:baseline;gap:10px;width:100%;margin:0;padding:7px 10px;border:0;border-radius:6px;background:none;color:inherit;font:inherit;font-size:12px;text-align:left;cursor:pointer}.dcc-opt:hover,.dcc-opt:focus-visible{outline:none;background:color-mix(in oklab,currentColor 8%,transparent)}.dcc-opt[aria-current] .dcc-optt{font-weight:600}.dcc-optn{font-size:10px;opacity:.45;font-variant-numeric:tabular-nums}.dcc-opty{margin-left:auto;font-size:10px;opacity:.45}.dcc-head{position:absolute;top:var(--dcc-pad);left:var(--dcc-pad);z-index:4;width:clamp(170px,21cqw,290px);pointer-events:none}.dcc-title{margin:0 0 10px;font-weight:400;font-size:clamp(20px,2.5cqw,34px);line-height:.98;letter-spacing:-.01em;text-transform:uppercase;text-wrap:balance}.dcc-dl{margin:0}.dcc-row{display:flex;justify-content:space-between;gap:12px;padding:5px 0 6px;border-top:1px solid color-mix(in oklab,currentColor 55%,transparent)}.dcc-row dt{font-size:7.5px;line-height:12px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;opacity:.75}.dcc-row dd{margin:0;font-size:10.5px;line-height:13px;text-align:right}.dcc-row dd span{display:block}.dcc-in{animation:dcc-in .8s cubic-bezier(.2,.7,.1,1) both;animation-delay:calc(var(--i,0) * 60ms)}@keyframes dcc-in{from{opacity:0;transform:translateY(12px);filter:blur(5px)}}.dcc-revs{position:absolute;bottom:calc(var(--dcc-pad) * 1.1);left:50%;transform:translateX(-50%);z-index:4;display:flex;gap:clamp(24px,7cqw,96px);pointer-events:none}.dcc-rev{width:clamp(130px,15cqw,200px);text-align:center}.dcc-stars{font-size:8px;letter-spacing:3px;margin-bottom:6px}.dcc-src{font-size:6.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;margin-bottom:4px}.dcc-quote{margin:0;font-size:clamp(13px,1.35cqw,17px);line-height:1.02;text-transform:uppercase;text-wrap:balance}.dcc-ctl{position:absolute;right:var(--dcc-pad);bottom:var(--dcc-pad);z-index:5;display:flex;align-items:center;gap:10px}.dcc-btn{display:grid;place-items:center;width:34px;height:34px;margin:0;padding:0;border-radius:999px;border:1px solid color-mix(in oklab,currentColor 22%,transparent);background:none;color:inherit;cursor:pointer;transition:background .2s,opacity .2s,transform .2s}.dcc-btn:hover:not(:disabled){background:color-mix(in oklab,currentColor 8%,transparent)}.dcc-btn:active:not(:disabled){transform:scale(.9)}.dcc-btn:disabled{opacity:.28;cursor:default}.dcc-btn:focus-visible,.dcc-menubtn:focus-visible,.dcc-link:focus-visible{outline:2px solid currentColor;outline-offset:3px}.dcc-count{font-size:11px;letter-spacing:.08em;font-variant-numeric:tabular-nums;min-width:58px;text-align:center}.dcc-count b{font-weight:600}.dcc-hint{position:absolute;left:var(--dcc-pad);bottom:var(--dcc-pad);z-index:4;font-size:9px;letter-spacing:.18em;text-transform:uppercase;opacity:.45;pointer-events:none;line-height:34px}.dcc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}@container (max-width:720px){.dcc-link{display:none}.dcc-rev+.dcc-rev{display:none}.dcc-hint{display:none}.dcc-head{width:clamp(150px,44cqw,230px);top:calc(var(--dcc-pad) * 3.2)}.dcc-row:nth-child(n+3){display:none}}@container (max-width:420px){.dcc-revs{bottom:calc(var(--dcc-pad) * 4.4)}}@media (prefers-reduced-motion:reduce){.dcc-root .dcc-idle{animation:none}.dcc-in,.dcc-list{animation:none}.dcc-tilt,.dcc-btn,.dcc-link,.dcc-menubtn svg{transition:none}}'
function qd({ dir: v }) {
  return E.jsx('svg', {
    width: '14',
    height: '14',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.6',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    style: { maxWidth: 'none' },
    children: E.jsx('path', {
      d: v < 0 ? 'M19 12H5m6-6-6 6 6 6' : 'M5 12h14m-6-6 6 6-6 6',
    }),
  })
}
c(qd, 'Arrow')
function z1() {
  return E.jsx('svg', {
    width: '9',
    height: '9',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '2.4',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    style: { maxWidth: 'none' },
    children: E.jsx('path', { d: 'm6 9 6 6 6-6' }),
  })
}
c(z1, 'Caret')
const oc = c((v) => (v < 10 ? '0' + v : '' + v), 'pad'),
  dc = c((v) => (Array.isArray(v) ? v : [v]), 'lines')
function M1(v, O, _) {
  const d = c(
    (N) =>
      (100 + _ * Math.cos(N)).toFixed(2) +
      ' ' +
      (100 + _ * Math.sin(N)).toFixed(2),
    'p',
  )
  return 'M100 100L' + d(v) + 'A' + _ + ' ' + _ + ' 0 0 1 ' + d(O) + 'Z'
}
c(M1, 'wedge')
function O1({ pattern: v, pal: O, seed: _, uid: d }) {
  const [N, q, X] = O,
    J = x1(_ * 9973 + 17),
    U = [E.jsx('rect', { width: '200', height: '200', fill: N }, 'bg')]
  if (v === 'sunburst') {
    for (let R = 0; R < 28; R += 2)
      U.push(
        E.jsx(
          'path',
          {
            d: M1((R / 28) * Math.PI * 2, ((R + 1) / 28) * Math.PI * 2, 142),
            fill: q,
          },
          'w' + R,
        ),
      )
    ;(U.push(E.jsx('circle', { cx: '100', cy: '100', r: '44', fill: X }, 'c')),
      U.push(
        E.jsx(
          'circle',
          {
            cx: '100',
            cy: '100',
            r: '40.5',
            fill: 'none',
            stroke: N,
            strokeWidth: '1.6',
            strokeDasharray: '2 3.5',
          },
          'c2',
        ),
      ))
  } else if (v === 'rings')
    for (let p = 100, R = 0; p > 36; p -= 7, R++)
      U.push(
        E.jsx(
          'circle',
          { cx: '100', cy: '100', r: p, fill: R % 3 === 2 ? X : R % 2 ? N : q },
          'r' + R,
        ),
      )
  else if (v === 'halftone') {
    const p = 50 + J() * 100,
      R = 30 + J() * 60
    for (let Q = 4; Q < 200; Q += 8)
      for (let C = 4 + ((Q / 8) % 2) * 4; C < 200; C += 8) {
        const vt = Math.hypot(C - p, Q - R),
          yt = Math.max(0, 3.9 - vt / 34)
        yt > 0.3 &&
          U.push(
            E.jsx(
              'circle',
              { cx: C, cy: Q, r: yt.toFixed(2), fill: q },
              C + '-' + Q,
            ),
          )
      }
    U.push(E.jsx('circle', { cx: p, cy: R, r: '16', fill: X }, 's'))
  } else if (v === 'horizon') {
    U.push(
      E.jsxs(
        'linearGradient',
        {
          id: d + 'sky',
          x1: '0',
          y1: '0',
          x2: '0',
          y2: '1',
          children: [
            E.jsx('stop', { offset: '0', stopColor: N }),
            E.jsx('stop', { offset: '.62', stopColor: X }),
          ],
        },
        'g',
      ),
      E.jsx(
        'rect',
        { width: '200', height: '200', fill: 'url(#' + d + 'sky)' },
        'sky',
      ),
      E.jsx(
        'circle',
        {
          cx: 60 + J() * 80,
          cy: '112',
          r: '20',
          fill: '#f6efe0',
          opacity: '.85',
        },
        'sun',
      ),
    )
    let p = -4,
      R = 0
    for (; p < 204;) {
      const Q = 18 + J() * 34,
        C = 7 + J() * 9
      ;(J() > 0.45
        ? U.push(
            E.jsx(
              'ellipse',
              { cx: p, cy: 128 - Q, rx: C, ry: C * 1.1, fill: q },
              't' + R,
            ),
          )
        : U.push(
            E.jsx(
              'path',
              {
                d:
                  'M' +
                  p +
                  ' ' +
                  (130 - Q * 1.35) +
                  'L' +
                  (p + C * 0.55) +
                  ' 130L' +
                  (p - C * 0.55) +
                  ' 130Z',
                fill: q,
              },
              't' + R,
            ),
          ),
        U.push(
          E.jsx(
            'rect',
            { x: p - 0.9, y: 128 - Q, width: '1.8', height: Q, fill: q },
            'k' + R,
          ),
        ),
        (p += C * (0.9 + J() * 0.8)),
        R++)
    }
    U.push(
      E.jsx('rect', { y: '128', width: '200', height: '72', fill: q }, 'm'),
    )
    for (let Q = 0; Q < 40; Q++)
      U.push(
        E.jsx(
          'circle',
          {
            cx: (J() * 200).toFixed(1),
            cy: (132 + J() * 66).toFixed(1),
            r: (0.6 + J() * 1.2).toFixed(2),
            fill: X,
            opacity: '.8',
          },
          'f' + Q,
        ),
      )
  } else if (v === 'stripes') {
    const p = []
    for (let R = -10; R < 20; R++)
      p.push(
        E.jsx(
          'rect',
          {
            x: R * 14,
            y: '-60',
            width: '7',
            height: '320',
            fill: R % 4 === 0 ? X : q,
          },
          's' + R,
        ),
      )
    U.push(
      E.jsx(
        'g',
        {
          transform: 'rotate(' + (20 + J() * 40).toFixed(1) + ' 100 100)',
          children: p,
        },
        'g',
      ),
    )
  } else if (v === 'eclipse') {
    for (let p = 0; p < 70; p++)
      U.push(
        E.jsx(
          'circle',
          {
            cx: (J() * 200).toFixed(1),
            cy: (J() * 200).toFixed(1),
            r: (0.3 + J() * 0.9).toFixed(2),
            fill: q,
            opacity: (0.3 + J() * 0.7).toFixed(2),
          },
          'st' + p,
        ),
      )
    U.push(
      E.jsx(
        'circle',
        {
          cx: '100',
          cy: '100',
          r: '78',
          fill: 'none',
          stroke: X,
          strokeWidth: '1',
          opacity: '.6',
        },
        'halo',
      ),
      E.jsx('circle', { cx: '100', cy: '100', r: '66', fill: q }, 'moon'),
      E.jsx('circle', { cx: 118, cy: 88, r: '62', fill: N }, 'bite'),
      E.jsx(
        'circle',
        {
          cx: '100',
          cy: '100',
          r: '66',
          fill: 'none',
          stroke: X,
          strokeWidth: '1.4',
          strokeDasharray: '1 3',
        },
        'ring',
      ),
    )
  } else {
    const p = [N, q, X]
    for (let R = 0; R < 200; R += 20)
      for (let Q = 0; Q < 200; Q += 20) {
        const C = p[Math.floor(J() * 3)],
          vt = J()
        ;(U.push(
          E.jsx(
            'rect',
            { x: Q, y: R, width: '20', height: '20', fill: C },
            'q' + Q + '-' + R,
          ),
        ),
          vt > 0.7
            ? U.push(
                E.jsx(
                  'circle',
                  {
                    cx: Q + 10,
                    cy: R + 10,
                    r: '7',
                    fill: p[(p.indexOf(C) + 1) % 3],
                  },
                  'o' + Q + '-' + R,
                ),
              )
            : vt > 0.45 &&
              U.push(
                E.jsx(
                  'path',
                  {
                    d: 'M' + Q + ' ' + R + 'h20L' + Q + ' ' + (R + 20),
                    fill: p[(p.indexOf(C) + 2) % 3],
                  },
                  'p' + Q + '-' + R,
                ),
              ))
      }
  }
  return E.jsx(E.Fragment, { children: U })
}
c(O1, 'Art')
function _1({ item: v, i: O, uid: _, mark: d, ink: N, halo: q }) {
  const X = (v.label ?? v.title).toUpperCase(),
    J = (
      v.fine ??
      (v.credits ?? [])
        .map((C) => C.label + ' ' + dc(C.value).join(', '))
        .join('  ·  ')
    ).toUpperCase(),
    U = c(
      (C) => ({
        stroke: q,
        strokeWidth: v.src ? C * 0.4 : C,
        strokeLinejoin: 'round',
        paintOrder: 'stroke',
      }),
      'ring',
    ),
    p = U(2.4),
    R = U(1.2)
  let Q = null
  if (X && (v.labelStyle ?? 'arc') === 'arc') {
    const C = Rd(X.length, 194.35999999999999, 21)
    Q = E.jsx('text', {
      fill: N,
      fontSize: C.toFixed(2),
      fontWeight: '700',
      textAnchor: 'middle',
      textLength: Ud(X.length, C).toFixed(1),
      lengthAdjust: 'spacingAndGlyphs',
      ...p,
      children: E.jsx('textPath', {
        href: '#' + _ + 'top',
        startOffset: '50%',
        children: X,
      }),
    })
  } else if (X) {
    const C = E1(X, 11).slice(0, 3),
      vt = Math.min(
        Rd(Math.max(...C.map((xt) => xt.length)), 112, 20),
        32 / (C.length * 0.98),
      ),
      yt = vt * 0.98,
      qt = 58 - (C.length - 1) * yt
    Q = E.jsx('g', {
      fill: N,
      fontSize: vt.toFixed(2),
      fontWeight: '700',
      ...p,
      children: C.map((xt, rl) => {
        const Ft = qt + rl * yt,
          At = 2 * Math.sqrt(Math.max(0, 86 * 86 - (100 - Ft + vt * 0.35) ** 2))
        return E.jsx(
          'text',
          {
            x: '100',
            y: Ft.toFixed(2),
            textAnchor: 'middle',
            textLength: Math.min(Ud(xt.length, vt), At).toFixed(1),
            lengthAdjust: 'spacingAndGlyphs',
            children: xt,
          },
          rl,
        )
      }),
    })
  }
  return E.jsxs('svg', {
    viewBox: '0 0 200 200',
    'aria-hidden': 'true',
    style: { maxWidth: 'none' },
    children: [
      E.jsxs('defs', {
        children: [
          E.jsx('path', { id: _ + 'top', d: 'M28 100a72 72 0 1 1 144 0' }),
          E.jsx('path', { id: _ + 'bot', d: 'M14 100a86 86 0 0 0 172 0' }),
        ],
      }),
      Q,
      J
        ? E.jsx('text', {
            fill: N,
            fontSize: '5.2',
            letterSpacing: '.7',
            textAnchor: 'middle',
            opacity: '.86',
            ...R,
            children: E.jsx('textPath', {
              href: '#' + _ + 'bot',
              startOffset: '50%',
              children: J.length > 120 ? J.slice(0, 118) + '…' : J,
            }),
          })
        : null,
      d
        ? E.jsx('text', {
            x: '100',
            y: '150',
            fill: N,
            fontSize: '10',
            fontWeight: '800',
            letterSpacing: '-.4',
            textAnchor: 'middle',
            ...R,
            children: d,
          })
        : null,
      v.src
        ? null
        : E.jsx('text', {
            x: '100',
            y: '64',
            fill: N,
            fontSize: '4',
            letterSpacing: '1.2',
            textAnchor: 'middle',
            opacity: '.6',
            transform: 'rotate(180 100 100)',
            children: 'DISC ' + oc(O + 1),
          }),
    ],
  })
}
c(_1, 'Print')
function D1({ uid: v }) {
  return E.jsxs('svg', {
    className: 'dcc-hub',
    viewBox: '0 0 200 200',
    'aria-hidden': 'true',
    children: [
      E.jsx('defs', {
        children: E.jsxs('linearGradient', {
          id: v + 'metal',
          x1: '0',
          y1: '0',
          x2: '1',
          y2: '1',
          children: [
            E.jsx('stop', { offset: '0', stopColor: '#fbfbfc' }),
            E.jsx('stop', { offset: '.45', stopColor: '#a9adb3' }),
            E.jsx('stop', { offset: '.55', stopColor: '#eef0f2' }),
            E.jsx('stop', { offset: '1', stopColor: '#8f949a' }),
          ],
        }),
      }),
      E.jsx('circle', {
        cx: '100',
        cy: '100',
        r: '35.5',
        fill: 'none',
        stroke: 'url(#' + v + 'metal)',
        strokeWidth: '4',
      }),
      E.jsx('circle', {
        cx: '100',
        cy: '100',
        r: '25.5',
        fill: 'rgba(232,235,239,.82)',
        stroke: 'rgba(232,235,239,.82)',
        strokeWidth: '16',
      }),
      E.jsx('circle', {
        cx: '100',
        cy: '100',
        r: '17.6',
        fill: 'none',
        stroke: 'rgba(255,255,255,.95)',
        strokeWidth: '1.4',
      }),
      E.jsx('circle', {
        cx: '100',
        cy: '100',
        r: '22',
        fill: 'none',
        stroke: 'rgba(0,0,0,.12)',
        strokeWidth: '.6',
      }),
      E.jsx('circle', {
        cx: '100',
        cy: '100',
        r: '27',
        fill: 'none',
        stroke: 'rgba(255,255,255,.75)',
        strokeWidth: '1.6',
      }),
      E.jsx('circle', {
        cx: '100',
        cy: '100',
        r: '28.6',
        fill: 'none',
        stroke: 'rgba(0,0,0,.1)',
        strokeWidth: '.6',
      }),
      E.jsx('circle', {
        cx: '100',
        cy: '100',
        r: '33.3',
        fill: 'none',
        stroke: 'rgba(0,0,0,.16)',
        strokeWidth: '.7',
      }),
      E.jsx('circle', {
        cx: '100',
        cy: '100',
        r: '99.3',
        fill: 'none',
        stroke: 'rgba(255,255,255,.4)',
        strokeWidth: '1.2',
      }),
    ],
  })
}
c(D1, 'Hub')
function R1({
  items: v,
  navigatorRef,
  height: O = '100svh',
  discSize: _ = 'clamp(170px, min(50vmin, 38vw), 420px)',
  spacing: d = 1.02,
  rise: N = 0.24,
  depth: q = 0.42,
  yaw: X = 22,
  fan: J = -10,
  tilt: U = -6,
  roll: p = 110,
  spin: R = 24,
  sheen: Q = 0.6,
  bounce: C = 0.22,
  duration: vt = 0.9,
  loop: yt = !1,
  autoplay: qt = 0,
  brand: xt = '',
  nav: rl = [],
  navActive: Ft = 0,
  indexLabel: At = 'Index',
  details: ol = !0,
  reviews: ut = !0,
  controls: It = !0,
  hint: Jt = 'Drag to browse',
  frame: Pt = !0,
  color: pl,
  background:
    fe = 'color-mix(in oklab, var(--color-foreground, #000) 5%, var(--color-background, #fff))',
  serif:
    Sl = '"Instrument Serif", "Bodoni Moda", Didot, "Times New Roman", serif',
  sans: Ht = '"Inter", ui-sans-serif, system-ui, sans-serif',
  display: Zl = '"Oswald", "Bebas Neue", Impact, "Arial Narrow", sans-serif',
  fontHref: xl = null,
  index: zt,
  defaultIndex: x = 2,
  onIndexChange: Y,
  onSelect: w,
  ariaLabel: rt = 'Music catalogue',
  className: r = '',
}) {
  var oe, Iu
  const S = v.length,
    B = Math.min(Math.max(Math.round(zt ?? x), 0), Math.max(S - 1, 0)),
    [j, V] = st.useState(B),
    [at, $] = st.useState(!1),
    [tl, ct] = st.useState(!1),
    [ql, ea] = st.useState(!1),
    [aa, ua] = st.useState(!0),
    [Hl, se] = st.useState(!1),
    ka = 'dcc' + st.useId().replace(/[^a-zA-Z0-9]/g, ''),
    Ll = st.useRef(null),
    nl = st.useRef(null),
    Wu = st.useRef(null),
    na = st.useRef(new Map()),
    H = st.useRef({
      a: B,
      va: 0,
      b: B,
      vb: 0,
      target: B,
      raf: 0,
      last: 0,
      size: 300,
      reduced: !1,
      drag: null,
      clickBlock: !1,
      wheel: 0,
      wheelAt: 0,
      stepAt: 0,
    }).current,
    kt = st.useRef({
      n: S,
      loop: yt,
      spacing: d,
      rise: N,
      depth: q,
      yaw: X,
      fan: J,
      tilt: U,
      roll: p,
      bounce: C,
      duration: vt,
    })
  kt.current = {
    n: S,
    loop: yt,
    spacing: d,
    rise: N,
    depth: q,
    yaw: X,
    fan: J,
    tilt: U,
    roll: p,
    bounce: C,
    duration: vt,
  }
  const qe = st.useRef({ onIndexChange: Y, active: j })
  qe.current = { onIndexChange: Y, active: j }
  const Wa = c((A, D, Z) => {
      const F = kt.current,
        ot = S1(_d(A, D, F.n, F.loop), _d(A, Z, F.n, F.loop), F)
      return {
        transform:
          'translate3d(calc(' +
          ot.x.toFixed(4) +
          ' * var(--dcc-s)), calc(' +
          ot.y.toFixed(4) +
          ' * var(--dcc-s)), calc(' +
          ot.z.toFixed(4) +
          ' * var(--dcc-s))) rotateZ(' +
          F.tilt +
          'deg) rotateY(' +
          ot.yaw.toFixed(3) +
          'deg) rotateX(8deg)',
        roll: ot.roll.toFixed(2) + 'deg',
        glint: (ot.yaw * 3 + ot.x * 40).toFixed(1) + 'deg',
        zIndex: ot.zIndex,
        opacity: ot.opacity,
        hidden: ot.hidden || ot.opacity <= 0,
      }
    }, 'styleFor'),
    $a = c(() => {
      const nextCenter = Od(H.a, kt.current.n, kt.current.loop)
      if (kt.current.n > 11 && H.center !== nextCenter) {
        H.center = nextCenter
        setCenter(nextCenter)
      }
      for (const [A, D] of na.current) {
        if (!D) continue
        const Z = Wa(A, H.a, H.b)
        if (Z.hidden && D.style.visibility === 'hidden') continue
        ;((D.style.transform = Z.transform),
          (D.style.zIndex = '' + Z.zIndex),
          (D.style.opacity = Z.opacity < 1 ? Z.opacity.toFixed(3) : ''),
          (D.style.visibility = Z.hidden ? 'hidden' : ''),
          (D.querySelector('.dcc-roll').style.transform =
            'rotate(' + Z.roll + ')'),
          (D.querySelector('.dcc-sheen').style.transform =
            'rotate(' + Z.glint + ')'))
      }
    }, 'paint'),
    $u = c((A) => {
      const D = Math.min((A - (H.last || A)) / 1e3, 0.05)
      H.last = A
      const Z = kt.current,
        F = g1(Z.bounce, Z.duration)
      if (
        (H.reduced && !H.drag
          ? ((H.a = H.b = H.target), (H.va = H.vb = 0))
          : (H.drag ||
              ([H.a, H.va] = Dd(H.a, H.va, H.target, F.omega, F.slide, D)),
            ([H.b, H.vb] = Dd(H.b, H.vb, H.a, F.omega * 1.05, F.tilt, D))),
        $a(),
        !H.drag &&
          Math.abs(H.a - H.target) < 0.001 &&
          Math.abs(H.va) < 0.01 &&
          Math.abs(H.b - H.a) < 0.001 &&
          Math.abs(H.vb) < 0.01)
      ) {
        ;((H.a = H.b = H.target),
          (H.va = H.vb = 0),
          $a(),
          (H.raf = 0),
          (H.last = 0))
        return
      }
      H.raf = requestAnimationFrame($u)
    }, 'frame_'),
    re = c(() => {
      H.raf || (H.raf = requestAnimationFrame($u))
    }, 'kick'),
    Gt = c((A) => {
      var F, ot
      const D = kt.current
      if (!D.n) return
      H.target = D.loop ? A : Math.min(Math.max(A, 0), D.n - 1)
      const Z = Od(H.target, D.n, D.loop)
      ;(Z !== qe.current.active &&
        (V(Z), (ot = (F = qe.current).onIndexChange) == null || ot.call(F, Z)),
        re())
    }, 'setTarget'),
    ll = c((A) => Gt(p1(A, H.target, kt.current.n, kt.current.loop)), 'goTo'),
    Ut = c((A) => Gt(Math.round(H.target) + A), 'step')
  st.useLayoutEffect(() => {
    if (!navigatorRef) return
    navigatorRef.current = (i) => {
      ct(true)
      ll(i)
    }
    return () => {
      navigatorRef.current = null
    }
  }, [navigatorRef, S])
  const [center, setCenter] = st.useState(B)
  const visible = st.useMemo(() => {
    if (S <= 11) return v.map((_, i) => i)
    return Array.from({ length: 11 }, (_, i) => center + i - 5)
      .map((i) => (yt ? ku(i, S) : i))
      .filter((i) => i >= 0 && i < S)
  }, [v, S, center, yt])
  ;(st.useEffect(() => {
    zt == null ||
      !S ||
      (ku(Math.round(H.target), S) !== ku(zt, S) && ll(ku(zt, S)))
  }, [zt, S]),
    st.useEffect(() => {
      ;(S && !yt && H.target > S - 1 && Gt(S - 1), $a())
    }, [S, yt, d, N, q, X, J, U, p]),
    st.useEffect(() => {
      const A = window.matchMedia('(prefers-reduced-motion: reduce)'),
        D = c(() => {
          H.reduced = A.matches
        }, 'on')
      return (
        D(),
        A.addEventListener('change', D),
        () => A.removeEventListener('change', D)
      )
    }, [H]),
    st.useEffect(() => {
      const A = nl.current
      if (!A) return
      const D = c(() => {
        H.size = A.offsetWidth || 300
      }, 'measure')
      D()
      const Z = new ResizeObserver(D)
      return (Z.observe(A), () => Z.disconnect())
    }, [H]),
    st.useEffect(() => () => cancelAnimationFrame(H.raf), [H]),
    st.useEffect(() => {
      if (
        !xl ||
        Array.from(document.querySelectorAll('link[rel=stylesheet]')).some(
          (Z) => Z.href === xl,
        )
      )
        return
      const D = document.createElement('link')
      ;((D.rel = 'stylesheet'),
        (D.href = xl),
        D.setAttribute('data-disc-cascade-font', ''),
        document.head.appendChild(D))
    }, [xl]),
    st.useEffect(() => {
      const A = Ll.current
      if (!A) return
      const D = c((Z) => {
        if (Z.ctrlKey) return
        const delta =
          Math.abs(Z.deltaX) > Math.abs(Z.deltaY) ? Z.deltaX : Z.deltaY
        Z.preventDefault()
        const F = performance.now()
        ;(F - H.wheelAt > 160 && (H.wheel = 0),
          (H.wheelAt = F),
          (H.wheel +=
            delta * (Z.deltaMode === 1 ? 24 : Z.deltaMode === 2 ? 120 : 1)),
          Math.abs(H.wheel) > 50 &&
            F - H.stepAt > 120 &&
            (Ut(Math.sign(H.wheel)), (H.wheel = 0), (H.stepAt = F)))
      }, 'onWheel')
      return (
        A.addEventListener('wheel', D, { passive: !1 }),
        () => A.removeEventListener('wheel', D)
      )
    }, [H]),
    st.useEffect(() => {
      if (!Hl) return
      const A = c((D) => {
        var Z
        ;((Z = Wu.current) != null && Z.contains(D.target)) || se(!1)
      }, 'onDown')
      return (
        document.addEventListener('pointerdown', A),
        () => document.removeEventListener('pointerdown', A)
      )
    }, [Hl]),
    st.useEffect(() => {
      const A = Ll.current
      if (!A || !qt) return
      const D = new IntersectionObserver(([F]) =>
        ua(F.isIntersecting && !document.hidden),
      )
      D.observe(A)
      const Z = c(() => ua(!document.hidden), 'onVis')
      return (
        document.addEventListener('visibilitychange', Z),
        () => {
          ;(D.disconnect(), document.removeEventListener('visibilitychange', Z))
        }
      )
    }, [qt]))
  const Fu = qt > 0 && S > 1 && !tl && !ql && !at && !Hl && aa
  st.useEffect(() => {
    if (!Fu || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return
    const A = window.setTimeout(() => {
      const D = kt.current
      !D.loop && Math.round(H.target) >= D.n - 1 ? ll(0) : Ut(1)
    }, qt)
    return () => window.clearTimeout(A)
  }, [Fu, j, qt])
  const hc = c((A) => {
      A.button !== 0 ||
        !S ||
        A.target.closest('[data-dcc-ui]') ||
        (H.drag = {
          id: A.pointerId,
          x0: A.clientX,
          pos0: H.a,
          moved: !1,
          samples: [{ t: A.timeStamp, x: A.clientX }],
        })
    }, 'onPointerDown'),
    vc = c((A) => {
      var al, _t, Lt, wl, sa
      if (A.pointerType === 'mouse' && !((al = H.drag) != null && al.moved)) {
        const Kl =
            (_t = nl.current) == null ? void 0 : _t.getBoundingClientRect(),
          Ia = na.current.get(qe.current.active)
        if (Kl && Ia) {
          const Pu = Math.max(
              -1,
              Math.min(1, (A.clientX - (Kl.left + Kl.width / 2)) / Kl.width),
            ),
            Be = Math.max(
              -1,
              Math.min(1, (A.clientY - (Kl.top + Kl.height / 2)) / Kl.height),
            )
          ;(Ia.style.setProperty('--dcc-px', Pu.toFixed(3)),
            Ia.style.setProperty('--dcc-py', Be.toFixed(3)))
        }
      }
      const D = H.drag
      if (!D || D.id !== A.pointerId) return
      const Z = A.clientX - D.x0
      if (!D.moved) {
        if (Math.abs(Z) < 6) return
        ;((D.moved = !0),
          (D.x0 = A.clientX),
          (D.pos0 = H.a),
          (H.va = 0),
          (Lt = Ll.current) == null || Lt.setPointerCapture(A.pointerId),
          $(!0),
          ct(!0))
      }
      const F = kt.current,
        ot = D.pos0 - (A.clientX - D.x0) / (H.size * F.spacing)
      ;((H.a = F.loop ? ot : m1(ot, F.n)),
        D.samples.push({ t: A.timeStamp, x: A.clientX }),
        D.samples.length > 6 && D.samples.shift())
      const Yl = Od(H.a, F.n, F.loop)
      ;(Yl !== qe.current.active &&
        (V(Yl),
        (sa = (wl = qe.current).onIndexChange) == null || sa.call(wl, Yl)),
        re())
    }, 'onPointerMove'),
    He = c((A) => {
      const D = H.drag
      if (!D || D.id !== A.pointerId || ((H.drag = null), !D.moved)) return
      ;($(!1),
        (H.clickBlock = !0),
        window.setTimeout(() => {
          H.clickBlock = !1
        }, 0))
      const Z = D.samples[0],
        F = D.samples[D.samples.length - 1],
        ot = Math.max(F.t - Z.t, 1),
        Yl =
          A.type === 'pointercancel'
            ? 0
            : (-(F.x - Z.x) / ot / (H.size * kt.current.spacing)) * 1e3
      ;((H.va = Yl), Gt(b1(H.a, Yl, kt.current.n, kt.current.loop)))
    }, 'onPointerUp'),
    ca = c(() => {
      var A, D
      for (const slide of na.current.values()) {
        slide.style.removeProperty('--dcc-px')
        slide.style.removeProperty('--dcc-py')
      }
    }, 'onPointerLeave'),
    Vl = c((A) => {
      if (A.key === 'Escape' && Hl) {
        A.preventDefault()
        se(!1)
        return
      }
      if (A.target.closest('[data-dcc-menu]')) return
      let D = !0
      ;(A.key === 'ArrowRight' || A.key === 'ArrowDown'
        ? Ut(1)
        : A.key === 'ArrowLeft' || A.key === 'ArrowUp'
          ? Ut(-1)
          : A.key === 'Home'
            ? ll(0)
            : A.key === 'End'
              ? ll(S - 1)
              : (D = !1),
        D && (A.preventDefault(), ct(!0)))
    }, 'onKeyDown'),
    ia = c((A) => {
      if (H.clickBlock) return
      ct(!0)
      if (w) w(v[A], A)
      else ll(A)
    }, 'onSlideClick'),
    Ye = !yt && j <= 0,
    yc = !yt && j >= S - 1,
    el = v[j],
    Fa = ((el == null ? void 0 : el.reviews) ?? []).slice(0, 2),
    fa =
      (oe = el == null ? void 0 : el.credits) == null
        ? void 0
        : oe.find((A) => /year/i.test(A.label))
  return E.jsxs('div', {
    ref: Ll,
    className: 'dcc-root ' + r,
    style: {
      height: O,
      background: fe,
      color: pl,
      fontFamily: Ht,
      '--dcc-s': _,
      '--dcc-sheen': '' + Q,
      '--dcc-spin': R + 's',
    },
    role: 'region',
    'aria-roledescription': 'carousel',
    'aria-label': rt,
    tabIndex: 0,
    'data-dragging': at ? '' : void 0,
    'data-spin': R > 0 ? '' : void 0,
    onKeyDown: Vl,
    onPointerDown: hc,
    onPointerMove: vc,
    onPointerUp: He,
    onPointerCancel: He,
    onPointerLeave: ca,
    onFocus: c(() => ea(!0), 'onFocus'),
    onBlur: c((A) => {
      A.currentTarget.contains(A.relatedTarget) || ea(!1)
    }, 'onBlur'),
    children: [
      E.jsx('style', { children: A1 }),
      Pt
        ? E.jsx('div', { className: 'dcc-frame', 'aria-hidden': 'true' })
        : null,
      rl.length || (At && S > 1)
        ? E.jsxs('nav', {
            className: 'dcc-nav',
            'data-dcc-ui': '',
            'aria-label': 'Catalogue',
            children: [
              xt
                ? E.jsx('span', { className: 'dcc-brand', children: xt })
                : null,
              rl.map((A, D) =>
                A.href
                  ? E.jsx(
                      'a',
                      {
                        className: 'dcc-link',
                        href: A.href,
                        'aria-current': D === Ft ? 'page' : void 0,
                        children: A.label,
                      },
                      D,
                    )
                  : E.jsx(
                      'button',
                      {
                        className: 'dcc-link',
                        onClick: A.action,
                        'aria-current': D === Ft ? 'true' : void 0,
                        children: A.label,
                      },
                      D,
                    ),
              ),
              At && S > 1
                ? E.jsxs('div', {
                    className: 'dcc-menu',
                    ref: Wu,
                    'data-dcc-menu': '',
                    children: [
                      E.jsxs('button', {
                        type: 'button',
                        className: 'dcc-menubtn',
                        'aria-haspopup': 'true',
                        'aria-expanded': Hl,
                        'aria-controls': ka + 'list',
                        onClick: c(() => se((A) => !A), 'onClick'),
                        children: [At, ' ', E.jsx(z1, {})],
                      }),
                      Hl
                        ? E.jsx('ul', {
                            className: 'dcc-list',
                            id: ka + 'list',
                            style: { fontFamily: Ht },
                            children: v.map((A, D) => {
                              var F
                              const Z =
                                (F = A.credits) == null
                                  ? void 0
                                  : F.find((ot) => /year/i.test(ot.label))
                              return E.jsx(
                                'li',
                                {
                                  children: E.jsxs('button', {
                                    type: 'button',
                                    className: 'dcc-opt',
                                    'aria-current': D === j ? 'true' : void 0,
                                    onClick: c(() => {
                                      ;(ct(!0), se(!1), ll(D))
                                    }, 'onClick'),
                                    children: [
                                      E.jsx('span', {
                                        className: 'dcc-optn',
                                        children: oc(D + 1),
                                      }),
                                      E.jsx('span', {
                                        className: 'dcc-optt',
                                        children: A.title,
                                      }),
                                      Z
                                        ? E.jsx('span', {
                                            className: 'dcc-opty',
                                            children: dc(Z.value)[0],
                                          })
                                        : null,
                                    ],
                                  }),
                                },
                                D,
                              )
                            }),
                          })
                        : null,
                    ],
                  })
                : null,
            ],
          })
        : null,
      ol && el
        ? E.jsxs(
            'div',
            {
              className: 'dcc-head',
              'aria-hidden': 'true',
              children: [
                E.jsx('h2', {
                  className: 'dcc-title dcc-in',
                  style: { fontFamily: Sl },
                  children: el.title,
                }),
                (Iu = el.credits) != null && Iu.length
                  ? E.jsx('dl', {
                      className: 'dcc-dl',
                      children: el.credits.map((A, D) =>
                        E.jsxs(
                          'div',
                          {
                            className: 'dcc-row dcc-in',
                            style: { '--i': D + 1 },
                            children: [
                              E.jsx('dt', { children: A.label }),
                              E.jsx('dd', {
                                children: dc(A.value).map((Z, F) =>
                                  E.jsx('span', { children: Z }, F),
                                ),
                              }),
                            ],
                          },
                          D,
                        ),
                      ),
                    })
                  : null,
              ],
            },
            'h' + j,
          )
        : null,
      E.jsx('div', {
        ref: nl,
        className: 'dcc-stage',
        children: visible.map((D) => {
          const A = v[D],
            Z = Wa(D, H.a, H.b),
            F = D === j,
            ot = A.palette ?? jd[D % jd.length],
            Yl = A.ink ?? (A.src ? '#ffffff' : T1(ot[0])),
            al = ka + 'd' + D
          return E.jsx(
            'button',
            {
              ref: c((_t) => {
                if (_t) na.current.set(D, _t)
                else na.current.delete(D)
              }, 'ref'),
              type: 'button',
              className: 'dcc-slide',
              'data-active': F ? '' : void 0,
              tabIndex: F ? 0 : -1,
              'aria-roledescription': 'slide',
              'aria-label': D + 1 + ' of ' + S + ': ' + A.title,
              'aria-current': F ? 'true' : void 0,
              onClick: c(() => ia(D), 'onClick'),
              style: {
                transform: Z.transform,
                zIndex: Z.zIndex,
                opacity: Z.opacity < 1 ? Z.opacity : void 0,
                visibility: Z.hidden ? 'hidden' : void 0,
              },
              children: E.jsxs('span', {
                className: 'dcc-tilt',
                children: [
                  E.jsx('span', { className: 'dcc-shade' }),
                  E.jsx('span', { className: 'dcc-edge' }),
                  E.jsxs('span', {
                    className: 'dcc-disc',
                    children: [
                      E.jsx('span', {
                        className: 'dcc-roll',
                        style: { transform: 'rotate(' + Z.roll + ')' },
                        children: E.jsxs('span', {
                          className: 'dcc-idle',
                          style: { fontFamily: Zl },
                          children: [
                            A.src
                              ? E.jsx('img', {
                                  src: A.src,
                                  alt: A.alt ?? A.title,
                                  draggable: !1,
                                  loading:
                                    Math.abs(D - B) > 3 ? 'lazy' : void 0,
                                  decoding: 'async',
                                  width: 600,
                                  height: 600,
                                  style: { maxWidth: 'none' },
                                })
                              : null,
                            E.jsxs(DiscArt, {
                              item: A,
                              number: D,
                              children: [
                                A.src
                                  ? null
                                  : E.jsx('svg', {
                                      viewBox: '0 0 200 200',
                                      role: 'img',
                                      'aria-label': A.alt ?? A.title,
                                      style: { maxWidth: 'none' },
                                      children: E.jsx(O1, {
                                        pattern: A.pattern ?? Nd[D % Nd.length],
                                        pal: ot,
                                        seed: D + 1,
                                        uid: al,
                                      }),
                                    }),
                                E.jsx(_1, {
                                  item: A,
                                  i: D,
                                  uid: al,
                                  mark: xt,
                                  ink: Yl,
                                  halo: A.src ? 'rgba(0,0,0,.45)' : ot[0],
                                }),
                              ],
                            }),
                          ],
                        }),
                      }),
                      E.jsx(DiscArt, { children: E.jsx(D1, { uid: al }) }),
                      E.jsx('span', {
                        className: 'dcc-sheen',
                        style: { transform: 'rotate(' + Z.glint + ')' },
                      }),
                    ],
                  }),
                ],
              }),
            },
            D,
          )
        }),
      }),
      ut && Fa.length
        ? E.jsx(
            'div',
            {
              className: 'dcc-revs',
              'aria-hidden': 'true',
              children: Fa.map((A, D) => {
                const Z = Math.max(0, Math.min(5, Math.round(A.stars ?? 5)))
                return E.jsxs(
                  'figure',
                  {
                    className: 'dcc-rev dcc-in',
                    style: { margin: 0, '--i': D + 3 },
                    children: [
                      E.jsx('div', {
                        className: 'dcc-stars',
                        children: '★'.repeat(Z) + '☆'.repeat(5 - Z),
                      }),
                      E.jsx('figcaption', {
                        className: 'dcc-src',
                        children: A.source,
                      }),
                      E.jsx('blockquote', {
                        className: 'dcc-quote',
                        style: { fontFamily: Sl },
                        children: '“' + A.quote + '”',
                      }),
                    ],
                  },
                  D,
                )
              }),
            },
            'r' + j,
          )
        : null,
      Jt
        ? E.jsx('div', {
            className: 'dcc-hint',
            'aria-hidden': 'true',
            children: Jt,
          })
        : null,
      It && S > 1
        ? E.jsxs('div', {
            className: 'dcc-ctl',
            'data-dcc-ui': '',
            children: [
              E.jsx('button', {
                type: 'button',
                className: 'dcc-btn',
                'aria-label': 'Previous track',
                disabled: Ye,
                onClick: c(() => {
                  ;(ct(!0), Ut(-1))
                }, 'onClick'),
                children: E.jsx(qd, { dir: -1 }),
              }),
              E.jsxs('span', {
                className: 'dcc-count',
                'aria-hidden': 'true',
                children: [E.jsx('b', { children: oc(j + 1) }), ' / ', oc(S)],
              }),
              E.jsx('button', {
                type: 'button',
                className: 'dcc-btn',
                'aria-label': 'Next track',
                disabled: yc,
                onClick: c(() => {
                  ;(ct(!0), Ut(1))
                }, 'onClick'),
                children: E.jsx(qd, { dir: 1 }),
              }),
            ],
          })
        : null,
      E.jsx('div', {
        className: 'dcc-sr',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        children: el
          ? 'Track ' +
            (j + 1) +
            ' of ' +
            S +
            ': ' +
            el.title +
            (fa ? ', ' + dc(fa.value)[0] : '')
          : '',
      }),
    ],
  })
}
c(R1, 'DiscCascadeCarousel')
export default R1
