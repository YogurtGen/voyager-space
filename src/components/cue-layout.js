/*! Cue Interactive Card Sphere · Copyright (c) Alok (@aloksivastava1025) · MIT, see THIRD_PARTY.md
 * Adapted from https://21st.dev/@aloksivastava1025/components/cue-interactive-card-sphere
 * Original seeded Fibonacci distribution, quaternion math and procedural faces. */
const named = (fn) => fn
const lime = '#69baff',
  ink = '#081528',
  charcoal = '#15365f',
  paper = '#f2f2f0',
  silver = '#d9d9d6',
  clamp = named((o, m = 0, _ = 1) => Math.min(_, Math.max(m, o)), 'clamp'),
  lerp = named((o, m, _) => o + (m - o) * _, 'lerp'),
  bezier = named(
    (o, m, _, h) => (H) => {
      let O = H
      for (let G = 0; G < 6; G++) {
        const J =
            3 * o * O * (1 - O) ** 2 + 3 * _ * O * O * (1 - O) + O ** 3 - H,
          R =
            3 * o * (1 - O) ** 2 +
            6 * (_ - o) * O * (1 - O) +
            3 * (1 - _) * O * O
        if (Math.abs(R) < 1e-6) break
        O = clamp(O - J / R)
      }
      return 3 * m * O * (1 - O) ** 2 + 3 * h * O * O * (1 - O) + O ** 3
    },
    'bez',
  ),
  ease = bezier(0.25, 0.75, 0.2, 1),
  vec = named((o, m, _) => ({ x: o, y: m, z: _ }), 'V'),
  norm = named((o) => {
    const m = Math.hypot(o.x, o.y, o.z) || 1
    return vec(o.x / m, o.y / m, o.z / m)
  }, 'norm'),
  dot = named((o, m) => o.x * m.x + o.y * m.y + o.z * m.z, 'dot'),
  cross = named(
    (o, m) =>
      vec(o.y * m.z - o.z * m.y, o.z * m.x - o.x * m.z, o.x * m.y - o.y * m.x),
    'cross',
  ),
  qmul = named(
    (o, m) => [
      o[0] * m[0] - o[1] * m[1] - o[2] * m[2] - o[3] * m[3],
      o[0] * m[1] + o[1] * m[0] + o[2] * m[3] - o[3] * m[2],
      o[0] * m[2] - o[1] * m[3] + o[2] * m[0] + o[3] * m[1],
      o[0] * m[3] + o[1] * m[2] - o[2] * m[1] + o[3] * m[0],
    ],
    'qmul',
  ),
  qaxis = named((o, m) => {
    const _ = Math.sin(m / 2),
      h = norm(o)
    return [Math.cos(m / 2), h.x * _, h.y * _, h.z * _]
  }, 'qaxis'),
  qnorm = named((o) => {
    const m = Math.hypot(o[0], o[1], o[2], o[3])
    return [o[0] / m, o[1] / m, o[2] / m, o[3] / m]
  }, 'qnorm'),
  qrot = named((o, m) => {
    const [_, h, H, O] = o,
      G = _ * m.x + H * m.z - O * m.y,
      J = _ * m.y + O * m.x - h * m.z,
      R = _ * m.z + h * m.y - H * m.x,
      b = -h * m.x - H * m.y - O * m.z
    return vec(
      G * _ + b * -h + J * -O - R * -H,
      J * _ + b * -H + R * -h - G * -O,
      R * _ + b * -O + G * -H - J * -h,
    )
  }, 'qrot'),
  qslerp = named((o, m, _) => {
    let h = o[0] * m[0] + o[1] * m[1] + o[2] * m[2] + o[3] * m[3]
    if ((h < 0 && ((m = [-m[0], -m[1], -m[2], -m[3]]), (h = -h)), h > 0.9995))
      return qnorm([
        lerp(o[0], m[0], _),
        lerp(o[1], m[1], _),
        lerp(o[2], m[2], _),
        lerp(o[3], m[3], _),
      ])
    const H = Math.acos(h),
      O = Math.sin(H),
      G = Math.sin((1 - _) * H) / O,
      J = Math.sin(_ * H) / O
    return [
      o[0] * G + m[0] * J,
      o[1] * G + m[1] * J,
      o[2] * G + m[2] * J,
      o[3] * G + m[3] * J,
    ]
  }, 'qslerp'),
  qbetween = named((o, m) => {
    const _ = clamp(dot(o, m), -1, 1)
    return _ > 0.99999
      ? [1, 0, 0, 0]
      : qaxis(_ < -0.99999 ? vec(0, 1, 0) : cross(o, m), Math.acos(_))
  }, 'qbetween'),
  fib = named((o, m, _ = 0) => {
    const h = 1 - (2 * (m + 0.5)) / o,
      H = Math.sqrt(1 - h * h),
      O = Math.PI * (3 - Math.sqrt(5)) * m + _
    return vec(Math.cos(O) * H, h, Math.sin(O) * H)
  }, 'fib'),
  paths = {
    x: 'M30 30 L48 48 M70 30 L52 48 M30 70 L48 52 M70 70 L52 52 M48 48 H52 M48 52 H52 M48 48 V52 M52 48 V52',
    ring: 'M50 22 A28 28 0 1 1 49.9 22',
    flower:
      'M50 20 A10 10 0 1 1 49.9 20 M50 40 V82 M50 56 L38 46 M50 56 L62 46 M50 70 L40 62 M50 70 L60 62',
    layers:
      'M50 24 L80 40 L50 56 L20 40 Z M20 52 L50 68 L80 52 M20 64 L50 80 L80 64',
    basket:
      'M22 42 H78 L70 78 H30 Z M36 42 L44 24 M64 42 L56 24 M36 56 V66 M50 56 V66 M64 56 V66',
    person: 'M50 22 A12 12 0 1 1 49.9 22 M26 80 C26 58 74 58 74 80',
    search: 'M44 26 A18 18 0 1 1 43.9 26 M57 57 L76 76',
  },
  shapes = {
    circle: '<circle cx="50" cy="50" r="30"/>',
    arch: '<path d="M22 80V48a28 28 0 0 1 56 0v32z"/>',
    quarter: '<path d="M22 78V22a56 56 0 0 1 56 56z"/>',
    halves: '<path d="M20 50a15 15 0 0 1 30 0zM50 50a15 15 0 0 0 30 0z"/>',
    plus: '<path d="M42 20h16v22h22v16H58v22H42V58H20V42h22z"/>',
    stack:
      '<rect x="22" y="22" width="56" height="14" rx="7"/><rect x="22" y="43" width="40" height="14" rx="7"/><rect x="22" y="64" width="50" height="14" rx="7"/>',
  },
  iconSvg = named(
    (o, m) =>
      `<svg viewBox="0 0 100 100" width="${m}" height="${m}"><path d="${paths[o]}" fill="none" stroke="#f2f2f2" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.01 7"/></svg>`,
    'iconSvg',
  ),
  dotCluster = named((o, m, _, h) => {
    let H = h * 9301 + 49297
    const O = named(() => (H = (H * 9301 + 49297) % 233280) / 233280, 'r')
    let G = ''
    for (let J = 0; J < 5; J++)
      for (let R = 0; R < 4; R++) {
        const b = O()
        b < 0.22 ||
          (G += `<circle cx="${16 + R * 23}" cy="${14 + J * 24}" r="${2.5 + b * 8.5}"/>`)
      }
    return `<svg viewBox="0 0 100 124" width="${o * 0.82}" height="${m * 0.82}"><g fill="${_}">${G}</g></svg>`
  }, 'dotCluster'),
  typeStyle =
    'position:absolute;font-family:Inter,system-ui,sans-serif;font-weight:600;line-height:1;letter-spacing:-.04em;color:#0d0d0d',
  templates = {
    lime: named(
      (o) => `<div style="font-size:${o * 0.3}px">Spin.</div>`,
      'lime',
    ),
    icon: named((o, m, _) => iconSvg(_.icon || 'search', o * 0.72), 'icon'),
    chip: named(
      (o) =>
        `<span style="font-size:${o * 0.17}px;padding:${o * 0.07}px ${o * 0.1}px;border-radius:${o * 0.04}px">Spin.</span>`,
      'chip',
    ),
    box: named(
      (o) =>
        `<span style="font-size:${o * 0.2}px;padding:${o * 0.1}px ${o * 0.09}px;border-radius:${o * 0.02}px;box-shadow:0 0 ${o * 0.1}px rgba(255,255,255,.75),0 0 ${o * 0.3}px rgba(255,255,255,.35)">Spin.<svg viewBox="0 0 10 10" width="${o * 0.12}" height="${o * 0.12}" style="margin-left:${o * 0.05}px"><g fill="#bdbdbd">${[
          [2, 2],
          [5, 2],
          [8, 2],
          [2, 5],
          [5, 5],
          [2, 8],
          [5, 8],
          [8, 8],
        ]
          .map(([m, _]) => `<circle cx="${m}" cy="${_}" r=".9"/>`)
          .join('')}</g></svg></span>`,
      'box',
    ),
    dots: named(
      (o, m, _) => dotCluster(o, m, _.col || lime, _.seed || 3),
      'dots',
    ),
    type: named(
      (o) =>
        `<div style="font:600 ${o * 0.46}px/1 Inter,system-ui,sans-serif;letter-spacing:-.06em;color:${ink}">Aa</div><div style="${typeStyle};left:${o * 0.07}px;bottom:${o * 0.07}px;font-size:${o * 0.06}px;font-weight:500;color:#6b6b6b">Inter 600</div><div style="${typeStyle};right:${o * 0.07}px;bottom:${o * 0.07}px;font-size:${o * 0.06}px;font-weight:500;color:#6b6b6b">−6%</div>`,
      'type',
    ),
    shape: named(
      (o, m, _) =>
        `<svg viewBox="0 0 100 100" width="${o * 0.7}" height="${o * 0.7}"><g fill="${_.fg || ink}">${shapes[_.shape || 'circle']}</g></svg>`,
      'shape',
    ),
    target: named(
      (o) =>
        `<svg viewBox="0 0 100 100" width="${o * 0.78}" height="${o * 0.78}"><g fill="none" stroke="${ink}" stroke-width="1.6"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="30"/><circle cx="50" cy="50" r="16"/></g><circle cx="50" cy="50" r="5" fill="${ink}"/><g stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="0.01 4.5"><path d="M50 2V98M2 50H98"/></g></svg>`,
      'target',
    ),
    swatch: named(
      (o, m, _) =>
        `<div style="position:absolute;inset:0;display:grid;grid-template-rows:2fr 1fr 1fr">${(_.cols || [lime, ink, paper]).map((h) => `<div style="background:${h};position:relative"><span style="${typeStyle};left:${o * 0.08}px;bottom:${o * 0.06}px;font-size:${o * 0.075}px;font-weight:500;color:${h === ink ? paper : ink}">${h.toUpperCase()}</span></div>`).join('')}</div>`,
      'swatch',
    ),
    stripe: named(
      (o, m) =>
        `<svg viewBox="0 0 100 120" width="${o}" height="${m}" preserveAspectRatio="none" style="position:absolute;inset:0"><g fill="${ink}">${[0, 1, 2, 3, 4, 5].map((_) => `<rect x="0" y="${12 + _ * 17}" width="100" height="${3 + _ * 1.6}"/>`).join('')}</g></svg>`,
      'stripe',
    ),
    poster: named(
      (
        o,
        m,
      ) => `<div style="width:${o * 0.8}px;height:${m * 0.86}px;border-radius:${o * 0.012}px;background:#fbfbfa;position:relative;overflow:hidden">
      <div style="${typeStyle};left:${o * 0.05}px;top:${o * 0.05}px;font-size:${o * 0.05}px;line-height:1.12;font-weight:500">Voyager<br>Space</div>
      <svg viewBox="0 0 100 100" style="position:absolute;left:14%;top:26%;width:72%;height:auto"><circle cx="50" cy="50" r="38" fill="${ink}"/><path d="M50 12a38 38 0 0 1 0 76z" fill="${lime}"/></svg>
      <div style="${typeStyle};right:${o * 0.05}px;bottom:${o * 0.05}px;font-size:${o * 0.046}px">Spin.</div></div>`,
      'poster',
    ),
    words: named(
      (o) =>
        `<div style="font:700 ${o * 0.15}px/1.02 Inter,system-ui,sans-serif;letter-spacing:-.05em;color:${paper};padding:${o * 0.08}px;align-self:end">Play.<br>Pause.<br><span style="color:${lime}">Spin.</span></div>`,
      'words',
    ),
  },
  heroes = [
    { type: 'lime', w: 412, h: 515, rz: -1.5 },
    { type: 'dots', col: lime, seed: 5, w: 420, h: 528, rz: 0.5 },
    { type: 'type', w: 390, h: 495, rz: -1 },
    { type: 'icon', icon: 'search', morph: !0, w: 415, h: 516, rz: 1 },
    { type: 'target', w: 410, h: 501, rz: -0.5 },
    { type: 'poster', w: 420, h: 525, rz: 1.5 },
    { type: 'box', w: 421, h: 533, rz: -1 },
    { type: 'words', w: 420, h: 525, rz: 0.8 },
  ],
  patterns = [
    'lime',
    'lime',
    'lime',
    'icon',
    'icon',
    'icon',
    'dots',
    'dots',
    'shape',
    'shape',
    'shape',
    'swatch',
    'stripe',
    'type',
    'chip',
    'target',
  ],
  icons = ['layers', 'basket', 'person', 'search', 'ring', 'x', 'flower'],
  distance = 2,
  density = 64
function buildCards() {
  let o = 7
  const m = named(() => (o = (o * 16807) % 2147483647) / 2147483647, 'rnd'),
    _ = heroes.map((O, G) => ({ ...O, p: fib(8, G, 1.1), hero: !0 })),
    h = Object.keys(shapes),
    H = []
  for (let O = 0; O < density; O++) {
    const G = fib(density, O, 0.37)
    ;((G.x += (m() - 0.5) * 0.08),
      (G.y += (m() - 0.5) * 0.08),
      (G.z += (m() - 0.5) * 0.08))
    const J = norm(G)
    if (_.some((I) => dot(I.p, J) > 0.9)) continue
    const R = patterns[Math.floor(m() * patterns.length)],
      b = R === 'chip' ? 130 + m() * 60 : 110 + m() * 120,
      q = R === 'chip' ? b * 0.55 : b * (1.05 + m() * 0.3),
      w = {
        type: R,
        w: b,
        h: q,
        p: J,
        icon: icons[Math.floor(m() * icons.length)],
        rz: (m() - 0.5) * 8,
        seed: Math.floor(m() * 999),
      }
    if (R === 'shape') {
      const I = [
        [paper, ink],
        [lime, ink],
        [charcoal, lime],
        [charcoal, paper],
      ][Math.floor(m() * 4)]
      ;((w.bg = I[0]), (w.fg = I[1]), (w.shape = h[Math.floor(m() * h.length)]))
    }
    ;(R === 'dots' && m() < 0.4 && ((w.bg = lime), (w.col = ink)),
      R === 'lime' && ((w.type = 'dots'), (w.bg = lime), (w.col = ink)),
      R === 'stripe' && m() < 0.5 && (w.bg = paper),
      R === 'swatch' &&
        (w.cols = [
          [lime, ink, paper],
          [ink, lime, silver],
          [paper, silver, ink],
        ][Math.floor(m() * 3)]),
      H.push(w))
  }
  return [..._, ...H]
}
named(buildCards, 'buildCards')
const css = `
.csph{position:relative;width:100%;height:100%;min-height:320px;overflow:hidden;background:#fff;contain:strict;user-select:none;-webkit-user-select:none;outline:none;touch-action:none;cursor:grab;transition:background-color 0s}
.csph.dark{background:#111}
.csph.grabbing{cursor:grabbing}
.csph-c{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform,opacity;overflow:hidden;backface-visibility:hidden;box-sizing:border-box}
.csph-lime{background:${lime};display:grid;place-items:center;font:700 1px/1 Inter,system-ui,sans-serif;color:${ink};letter-spacing:-.05em}
.csph-icon,.csph-dots,.csph-words{background:${charcoal};display:grid;place-items:center}
.csph-words{place-items:end start}
.csph-chip{background:#151515;display:grid;place-items:center}
.csph-chip span{background:#f4f4f4;color:#111;font:600 1px/1 Inter,system-ui,sans-serif;letter-spacing:-.03em;display:block}
.csph-box{background:${ink};display:grid;place-items:center}
.csph-box span{background:#fafafa;color:#111;font:600 1px/1 Inter,system-ui,sans-serif;letter-spacing:-.05em;display:flex;align-items:center}
.csph-poster{background:${silver};display:grid;place-items:center}
.csph-type{background:${paper};display:grid;place-items:center}
.csph-shape{display:grid;place-items:center}
.csph-target,.csph-swatch,.csph-stripe{background:${lime};display:grid;place-items:center}
@media (prefers-reduced-motion:reduce){.csph-c{will-change:auto}}
`

export {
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
}
