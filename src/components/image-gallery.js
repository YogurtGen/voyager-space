import {Vector4 as hn, WebGLRenderer as op,WebGLRenderTarget as gi,LinearFilter as Pn,RGBAFormat as Gi,Scene as Ku,OrthographicCamera as nc,Vector2 as ze,Color as ct,PlaneGeometry as Hs, ShaderMaterial as Li,Mesh as Ui,TextureLoader as Jh} from "three"
/*! MIT · Copyright (c) UI HUB (@Jainil) · Adapted from the public preview https://cdn.21st.dev/Jainil/image-gallery/default/bundle.1796757652185-fb8b2a99-3601-449d-85b6-38d109474874.html · see THIRD_PARTY.md */
import * as ge from "react";import * as Wt from "react/jsx-runtime";const l=fn=>fn;
const   Qd = [
    { name: "BLACK", rgb: [0.055, 0.055, 0.065] },
    { name: "RED", rgb: [0.085, 0.05, 0.06] },
    { name: "GREEN", rgb: [0.059, 0.055, 0.078] },
    { name: "YELLOW", rgb: [0.08, 0.075, 0.05] },
    { name: "BLUE", rgb: [0.05, 0.06, 0.09] },
  ],
  _p = 0.174,
  nR = 0.0046,
  Ta = _p + nR,
  Yv = 3,
  Pu = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
function iR() {
  const o = 2 + Math.floor(Math.random() * 2),
    t = 3 + Math.floor(Math.random() * 2);
  let i = "";
  for (let r = 0; r < o; r++) i += Pu[Math.floor(Math.random() * Pu.length)];
  i += " ";
  for (let r = 0; r < t; r++) i += Pu[Math.floor(Math.random() * Pu.length)];
  return i;
}
l(iR, "randomCode");
function Jd(o, t) {
  let i = ((o % t) + t) % t;
  return (i > t * 0.5 && (i -= t), i);
}
l(Jd, "wrapX");
function Kv(o, t, i) {
  const r = Math.max(0, Math.min(1, (i - o) / (t - o)));
  return r * r * (3 - 2 * r);
}
l(Kv, "smoothstep");
function Qv(o, t, i) {
  const r = 0.13 * t,
    u = r / 0.68,
    f = 0.024 * t,
    h = 0.024 * t,
    m = o % 5,
    g = Math.floor(o / 5);
  return {
    x: 0.5 * t + (m - 2) * (r + f),
    y: 0.5 * i + (g - 0.5) * (u + h),
    w: r,
    h: u,
  };
}
l(Qv, "getGridRect");
function Xo(o, t, i, r, u, f, h, m) {
  const g = h < 760,
    p = g ? 0.26 : 0.217,
    _ = g ? 0.6 : 0.659,
    M = g ? 1.6 : 1,
    v = _p * h,
    R = (0.5 + o) * h + (t - 0.5) * v * r,
    N = (R - 0.5 * h) / h,
    S = m * (p - 0.03 * Kv(0.3, 0.45, Math.abs(N) * M)),
    y = m * (_ - 0.135 * Kv(0.12, 0.39, Math.abs(o) * M)),
    U = 0.5 * (S + y),
    V = (y - S) * r,
    O = U + (0.5 - i) * V,
    I = f.x + (t - 0.5) * f.w * r,
    F = f.y + (0.5 - i) * f.h * r;
  return { x: R + (I - R) * u, y: O + (F - O) * u };
}
l(Xo, "cardPt");
const aR = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`,
  rR = `
  uniform vec3 uBase;
  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    float dist = clamp(length(vUv - 0.5) * 2.0, 0.0, 1.0);
    vec3 col = uBase * (1.0 + 0.25 * (1.0 - dist));
    float grain = (hash12(gl_FragCoord.xy) - 0.5) * 0.012;
    col += grain + vec3(.015,.047,.108) + vec3(.018,.065,.13) * pow(1.0-vUv.y,2.);
    vec2 cell = gl_FragCoord.xy/48.0;
    float star = hash12(floor(cell));
    float d = length(fract(cell) - vec2(fract(star*12.2),fract(star*7.6)));
    col += vec3(.89,.95,1.) * smoothstep(.5,.98,star) * (1.-smoothstep(.005,.032,d));
    gl_FragColor = vec4(col, 1.0);
  }
`,
  sR = `
  uniform float uX;
  uniform vec2 uRes;
  uniform float uS;
  uniform float uGrid;
  uniform vec4 uGR;
  uniform float uTopBase;
  uniform float uBotBase;
  uniform float uDistMul;

  varying vec2 vUv;
  varying vec2 vSize;

  void main() {
    float cardW = ${_p.toFixed(4)} * uRes.x;
    float cx = (0.5 + uX) * uRes.x;
    float sx = cx + (uv.x - 0.5) * cardW * uS;
    float dxn = (sx - 0.5 * uRes.x) / uRes.x;

    float topY = uRes.y * (uTopBase - 0.03 * smoothstep(0.30, 0.45, abs(dxn) * uDistMul));
    float botY = uRes.y * (uBotBase - 0.135 * smoothstep(0.12, 0.39, abs(uX) * uDistMul));

    float cy = 0.5 * (topY + botY);
    float cardH = (botY - topY) * uS;
    float sy = cy + (0.5 - uv.y) * cardH;

    float gx = uGR.x + (uv.x - 0.5) * uGR.z * uS;
    float gy = uGR.y + (0.5 - uv.y) * uGR.w * uS;

    float px = mix(sx, gx, uGrid);
    float py = mix(sy, gy, uGrid);

    vUv = uv;
    vSize = vec2(
      mix(cardW, uGR.z, uGrid) * uS,
      mix(botY - topY, uGR.w, uGrid) * uS
    );

    float ndcX = (px / uRes.x) * 2.0 - 1.0;
    float ndcY = 1.0 - (py / uRes.y) * 2.0;
    gl_Position = vec4(ndcX, ndcY, 0.0, 1.0);
  }
`,
  oR = `
  uniform sampler2D uTex;
  uniform float uLoaded;
  uniform float uImgAspect;
  uniform float uRev;
  uniform float uSeed;
  uniform float uHover;
  uniform float uAlpha;

  varying vec2 vUv;
  varying vec2 vSize;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  vec2 coverUv(vec2 uv, float cardAsp, float imgAsp) {
    if (imgAsp <= 0.0) return uv;
    if (cardAsp > imgAsp) {
      float sc = imgAsp / cardAsp;
      return vec2(uv.x, (uv.y - 0.5) * sc + 0.5);
    } else {
      float sc = cardAsp / imgAsp;
      return vec2((uv.x - 0.5) * sc + 0.5, uv.y);
    }
  }

  void main() {
    vec2 p = (vUv - 0.5) * vSize;
    vec2 halfSize = 0.5 * vSize;
    float r = 0.048 * vSize.x;
    vec2 q = abs(p) - (halfSize - r);
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    float alpha = (1.0 - smoothstep(-0.8, 0.8, d)) * uAlpha;
    if (alpha <= 0.001) discard;

    float cardAsp = vSize.x / max(vSize.y, 1.0);
    vec2 sampleUv = coverUv(vUv, cardAsp, uImgAspect);

    vec2 grid = vec2(5.0, 7.0);
    vec2 cell = floor(clamp(vUv, 0.0, 0.999) * grid);
    vec2 cellCenterUv = coverUv((cell + 0.5) / grid, cardAsp, uImgAspect);

    vec3 texCol = uLoaded > 0.0 ? texture2D(uTex, sampleUv).rgb : vec3(0.05);
    vec3 cellCol = uLoaded > 0.0 ? texture2D(uTex, cellCenterUv).rgb : vec3(0.05);

    float thresh = hash(cell + uSeed) * 0.92 + 0.04;
    vec3 col;
    if (thresh > uRev) {
      col = vec3(0.043, 0.043, 0.058);
    } else {
      float distOpen = uRev - thresh;
      float pixMask = step(distOpen, 0.12) * (1.0 - smoothstep(0.88, 1.0, uRev));
      vec3 pixCol = mix(texCol, cellCol * 0.8, 0.85);
      col = mix(texCol, pixCol, pixMask);
    }

    col *= 1.0 + 0.08 * uHover;
    gl_FragColor = vec4(mix(vec3(0.035,0.08,0.15), col, uLoaded), alpha);
  }
`,
  lR = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`,
  uR = `
  uniform sampler2D tScene;
  uniform vec2 uRes;
  uniform float uTime;

  varying vec2 vUv;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - (b - r);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 uv = vUv;
    vec2 px = uv * uRes;
    float minDim = min(uRes.x, uRes.y);
    float cornerR = 0.22 * minDim;

    vec2 halfB = 0.5 * uRes;
    vec2 centerP = px - halfB;

    float sd = sdRoundedBox(centerP, halfB, cornerR);
    float d = max(0.0, -sd);

    float rim = 0.17 * minDim * (1.0 + 0.30 * smoothstep(0.25, 0.0, uv.y));
    float t = clamp(1.0 - d / rim, 0.0, 1.0);

    float eps = 1.0;
    float dX = sdRoundedBox(centerP + vec2(eps, 0.0), halfB, cornerR) -
               sdRoundedBox(centerP - vec2(eps, 0.0), halfB, cornerR);
    float dY = sdRoundedBox(centerP + vec2(0.0, eps), halfB, cornerR) -
               sdRoundedBox(centerP - vec2(0.0, eps), halfB, cornerR);
    vec2 n = normalize(vec2(dX, dY) + vec2(1e-6));
    vec2 tang = vec2(-n.y, n.x);

    vec2 disp = n * (t * t * rim * 0.46);
    float spread = t * t * t * 0.003 * minDim;

    vec3 col = vec3(0.0);
    for (int i = -2; i <= 2; i++) {
      vec2 tOff = tang * (float(i) * spread);
      vec2 uvR = clamp((px - disp * 1.06 + tOff) / uRes, 0.001, 0.999);
      vec2 uvG = clamp((px - disp * 1.00 + tOff) / uRes, 0.001, 0.999);
      vec2 uvB = clamp((px - disp * 0.94 + tOff) / uRes, 0.001, 0.999);
      col.r += texture2D(tScene, uvR).r;
      col.g += texture2D(tScene, uvG).g;
      col.b += texture2D(tScene, uvB).b;
    }
    col /= 5.0;

    float ang = atan((px.y - 0.5 * uRes.y) / uRes.y, (px.x - 0.5 * uRes.x) / uRes.x);
    float T = uTime;

    float lr = 0.5 + 0.5 * (0.62 * sin(2.0 * ang + 0.55 * T) + 0.38 * sin(3.0 * ang - 0.41 * T + 1.7));
    float lg = 0.5 + 0.5 * (0.62 * sin(2.0 * ang - 0.47 * T + 2.3) + 0.38 * sin(ang - 0.33 * T + 4.1));
    float lb = 0.5 + 0.5 * (0.62 * sin(ang + 0.38 * T + 4.6) + 0.38 * sin(3.0 * ang + 0.52 * T + 0.9));

    lr = smoothstep(0.32, 0.9, lr);
    lg = smoothstep(0.32, 0.9, lg);
    lb = smoothstep(0.32, 0.9, lb);
    lg *= 1.0 - 0.65 * lr;

    float k = clamp(
      min(
        min(uv.x, 1.0 - uv.x) / 0.12,
        min(uv.y / 0.19, (1.0 - uv.y) / 0.09)
      ),
      0.0,
      1.0
    );
    float mask = pow(1.0 - k, 1.7);

    vec3 L = vec3(lr, lg, lb);
    vec3 light = L + vec3(0.16, 0.15, 0.34);
    float lum = dot(light, vec3(0.299, 0.587, 0.114));
    light = mix(light, vec3(lum), 0.12);

    col += light * mask * 0.34;
    gl_FragColor = vec4(col, 1.0);
  }
`;
function cR({
  experiments: o, onSelect, onTools, tLabel,

  brandName: i = "VEKTOR",
  studioCode: r = "VZX",
  copyrightText: u = "©2026",
  initialPalette: f = "GREEN",
  className: h = "",
}) {
  var Qe;
  const m = o.length * Yv,
    g = m * Ta,
    p = ge.useRef(null),
    _ = ge.useRef(null),
    M = ge.useRef(null),
    v = ge.useRef([]),
    T = Qd.find((Vt) => Vt.name === f) ?? Qd[2],
    [R, N] = ge.useState(0),
    [S, y] = ge.useState(!1),
    [U, V] = ge.useState(!1),
    [O, I] = ge.useState(T.name),
    [F, E] = ge.useState(null),
    [D, tt] = ge.useState(null),
    [q, Z] = ge.useState(!1),
    [it, dt] = ge.useState(() => Array(35).fill(!1)),
    [X, rt] = ge.useState(!1),
    z = ge.useRef(!1),
    H = ge.useRef(!1),
    ot = ge.useRef(!1),
    J = ge.useRef(0),
    w = ge.useRef(0),
    k = ge.useRef([T.rgb[0], T.rgb[1], T.rgb[2]]),
    pt = ge.useRef(null),
    vt = ge.useRef(null),
    K = ge.useRef([]),
    Et = ge.useRef(null),
    yt = ge.useRef(null);
  (ge.useEffect(() => {
    z.current = U;
  }, [U]),
    ge.useEffect(() => {
      H.current = S;
    }, [S]),
    ge.useEffect(() => {
      ot.current = q;
    }, [q]));
  const Ht = ge.useCallback((Vt, Jt = !1) => {
      if (!(!Jt && !z.current))
        try {
          const ce = window.AudioContext || window.webkitAudioContext;
          if (!ce) return;
          pt.current || (pt.current = new ce());
          const ve = pt.current;
          ve.state === "suspended" && ve.resume();
          const Ne = ve.createOscillator(),
            Xe = ve.createGain();
          ((Ne.type = "square"),
            Ne.frequency.setValueAtTime(Vt, ve.currentTime),
            Xe.gain.setValueAtTime(1e-4, ve.currentTime),
            Xe.gain.linearRampToValueAtTime(0.038, ve.currentTime + 0.005),
            Xe.gain.exponentialRampToValueAtTime(1e-4, ve.currentTime + 0.065),
            Ne.connect(Xe),
            Xe.connect(ve.destination),
            Ne.start(ve.currentTime),
            Ne.stop(ve.currentTime + 0.07));
        } catch {}
    }, []),
    At = ge.useCallback((Vt) => {
      (E(Vt),
        vt.current !== null && window.clearTimeout(vt.current),
        (vt.current = window.setTimeout(() => {
          (E(null), (vt.current = null));
        }, 1800)));
    }, []),
    ne = ge.useCallback(
      (Vt) => {
        (K.current.forEach((Jt) => window.clearTimeout(Jt)),
          (K.current = []),
          rt(!1),
          tt(Vt),
          dt(Array(35).fill(!1)),
          Z(!0),
          Ht(440));
        for (let Jt = 0; Jt < 35; Jt++) {
          const ce = 300 + Math.random() * 700,
            ve = window.setTimeout(() => {
              dt((Ne) => {
                const Xe = [...Ne];
                return ((Xe[Jt] = !0), Xe);
              });
            }, ce);
          K.current.push(ve);
        }
      },
      [Ht],
    ),
    Ke = ge.useCallback(() => {
      (K.current.forEach((Vt) => window.clearTimeout(Vt)),
        (K.current = []),
        Z(!1));
    }, []),
    $t = ge.useCallback(() => {
      y((Vt) => {
        var ce, ve;
        const Jt = !Vt;
        return (
          (H.current = Jt),
          Jt && ((ce = yt.current) == null || ce.call(yt)),
          (ve = Et.current) == null || ve.call(Et),
          Jt
        );
      });
    }, []),
    we = ge.useCallback(() => {
      V((Vt) => {
        const Jt = !Vt;
        return ((z.current = Jt), Jt && Ht(660, !0), Jt);
      });
    }, [Ht]),
    Ie = ge.useCallback((Vt) => {
      (I(Vt.name), (k.current = [Vt.rgb[0], Vt.rgb[1], Vt.rgb[2]]));
    }, []),
    _e = ge.useCallback(() => {
      if (H.current || ot.current) return;
      const Vt = 3 + Math.floor(Math.random() * 4);
      ((J.current += Vt * Ta), Ht(220));
    }, [Ht]);
  (ge.useEffect(() => {
    const Vt = M.current;
    Vt && Vt.play().catch(() => {});
  }, []),
    ge.useEffect(() => {
      const Vt = p.current;
      if (!Vt) return;
      let Jt = Vt.clientWidth,
        ce = Vt.clientHeight,
        ve = Math.min(window.devicePixelRatio || 1, 2);
      const Ne = new op({
        canvas: Vt,
        antialias: !0,
        alpha: !1,
        powerPreference: "high-performance",
      });
      (Ne.setPixelRatio(ve), Ne.setSize(Jt, ce, !1), (Ne.autoClear = !0));
      const Xe = new gi(
          Math.max(1, Math.round(Jt * ve)),
          Math.max(1, Math.round(ce * ve)),
          { minFilter: Pn, magFilter: Pn, format: Gi },
        ),
        Y = new Ku(),
        In = new nc(-1, 1, 1, -1, -10, 10),
        Oe = new ze(Jt, ce),
        fe = new ct(...k.current),
        wt = new Hs(2, 2),
        Re = new Li({
          uniforms: { uBase: { value: fe } },
          vertexShader: aR,
          fragmentShader: rR,
          depthTest: !1,
          depthWrite: !1,
        }),
        te = new Ui(wt, Re);
      ((te.renderOrder = 0), (te.frustumCulled = !1), Y.add(te));
      const re = new Jh();
      re.setCrossOrigin("anonymous");
      const L = Array(o.length).fill(null),
        b = Array(o.length).fill(0.68),
        $ = new Hs(1, 1, 48, 1),
        St = [],
        _t = new Array(o.length).fill(o.length);
      for (let Xt = 0; Xt < m; Xt++) {
        const oe = Xt % o.length,
          le = Qv(oe, Jt, ce),
          xe = Jt < 760,
          cn = new Li({
            uniforms: {
              uX: { value: 0 },
              uRes: { value: Oe },
              uS: { value: 1 },
              uGrid: { value: 0 },
              uGR: { value: new hn(le.x, le.y, le.w, le.h) },
              uTopBase: { value: xe ? 0.26 : 0.217 },
              uBotBase: { value: xe ? 0.6 : 0.659 },
              uDistMul: { value: xe ? 1.6 : 1 },
              uTex: { value: null },
              uLoaded: { value: 0 },
              uImgAspect: { value: 0.68 },
              uRev: { value: 0 },
              uSeed: { value: Xt * 1.37 + 0.23 },
              uHover: { value: 0 },
              uAlpha: { value: 1 },
            },
            vertexShader: sR,
            fragmentShader: oR,
            transparent: !0,
            depthTest: !1,
            depthWrite: !1,
          }),
          En = new Ui($, cn);
        ((En.renderOrder = 1), (En.frustumCulled = !1), Y.add(En));
        const vi = Jd(Xt * Ta - w.current, g);
        St.push({
          mesh: En,
          mat: cn,
          expIdx: oe,
          xNorm: vi,
          hoverVal: 0,
          scaleVal: 1,
          alphaVal: 1,
          revVal: 0,
          revStart: 0,
          revActive: !1,
          wasVisible: Math.abs(vi) < 0.62,
          introDone: !1,
          gridRect: le,
        });
      }
      o.forEach((Xt, oe) => {
        re.load(
          Xt.src,
          (le) => {
            if (ri) { le.dispose(); return; }
            ((le.minFilter = Pn),
              (le.magFilter = Pn),
              (le.generateMipmaps = !1),
              (L[oe] = le));
            const xe = le.image;
            xe && xe.width && xe.height && (b[oe] = xe.width / xe.height);
            for (const cn of St)
              cn.expIdx === oe &&
                ((cn.mat.uniforms.uTex.value = le),
                (cn.loadedAt = performance.now()),
                (cn.mat.uniforms.uImgAspect.value = b[oe]));
          },
          void 0,
          () => {},
        );
      });
      const Ct = new Ku(),
        Ot = new Li({
          uniforms: {
            tScene: { value: Xe.texture },
            uRes: { value: Oe },
            uTime: { value: 0 },
          },
          vertexShader: lR,
          fragmentShader: uR,
          depthTest: !1,
          depthWrite: !1,
        }),
        ht = new Ui(wt, Ot);
      ((ht.frustumCulled = !1), Ct.add(ht));
      const mt = l(() => {
        for (let Xt = 0; Xt < o.length; Xt++) {
          let oe = Xt,
            le = 1 / 0;
          for (let xe = 0; xe < Yv; xe++) {
            const cn = xe * o.length + Xt,
              En = Math.abs(Jd(cn * Ta - w.current, g));
            En < le && ((le = En), (oe = cn));
          }
          _t[Xt] = oe;
        }
      }, "selectGridWinners");
      ((yt.current = mt), mt());
      const Lt = l(() => {
        const Xt = performance.now();
        for (let oe = 0; oe < St.length; oe++) {
          const le = St[oe];
          ((le.introDone = !0),
            (le.revVal = 0),
            (le.revStart = Xt + Math.random() * 120),
            (le.revActive = !0));
        }
      }, "triggerGridReveal");
      Et.current = Lt;
      let B = 0,
        gt = -1,
        ft = 0,
        Ut = 0,
        Rt = !1,
        Dt = 0,
        Kt = 0,
        he = 0,
        bt = 0;
      const Gt = l((Xt, oe) => {oe-=Vt.getBoundingClientRect().top;
          for (let le = 0; le < St.length; le++) {
            const xe = St[le];
            if (xe.alphaVal < 0.25) continue;
            const cn = Xo(xe.xNorm, 0, 1, xe.scaleVal, B, xe.gridRect, Jt, ce),
              En = Xo(xe.xNorm, 1, 1, xe.scaleVal, B, xe.gridRect, Jt, ce),
              vi = Xo(xe.xNorm, 0, 0, xe.scaleVal, B, xe.gridRect, Jt, ce);
            if (Xt < cn.x || Xt > En.x) continue;
            const Ni = (Xt - cn.x) / Math.max(1, En.x - cn.x),
              si = cn.y + (En.y - cn.y) * Ni;
            if (oe >= si && oe <= vi.y) return le;
          }
          return -1;
        }, "pickCard"),
        jt = l(() => {
          ((Jt = Vt.clientWidth),
            (ce = Vt.clientHeight),
            (ve = Math.min(window.devicePixelRatio || 1, 2)),
            Ne.setPixelRatio(ve),
            Ne.setSize(Jt, ce, !1),
            Xe.setSize(
              Math.max(1, Math.round(Jt * ve)),
              Math.max(1, Math.round(ce * ve)),
            ),
            Oe.set(Jt, ce));
          const Xt = Jt < 760;
          for (let oe = 0; oe < St.length; oe++) {
            const le = St[oe],
              xe = Qv(le.expIdx, Jt, ce);
            ((le.gridRect = xe),
              le.mat.uniforms.uGR.value.set(xe.x, xe.y, xe.w, xe.h),
              (le.mat.uniforms.uTopBase.value = Xt ? 0.26 : 0.217),
              (le.mat.uniforms.uBotBase.value = Xt ? 0.6 : 0.659),
              (le.mat.uniforms.uDistMul.value = Xt ? 1.6 : 1));
          }
        }, "onResize"),
        It = l((Xt) => {
          if (ot.current || H.current) return;
          Xt.preventDefault();
          const oe =
              Math.abs(Xt.deltaY) >= Math.abs(Xt.deltaX)
                ? Xt.deltaY
                : Xt.deltaX,
            le = Jt < 760 ? 2 : 1;
          J.current += oe * 42e-5 * le;
        }, "onWheel"),
        Ce = l((Xt) => {
          if (ot.current) return;
          ((Rt = !0),
            (Dt = Xt.clientX),
            (Kt = Xt.clientY),
            (he = J.current),
            (bt = 0));
          const oe = M.current;
          oe && oe.paused && oe.play().catch(() => {});
        }, "onPointerDown"),
        un = l((Xt) => {
          if (ot.current) {
            ((gt = -1), (Vt.style.cursor = "default"));
            return;
          }
          if (Rt && !H.current) {
            const oe = Xt.clientX - Dt,
              le = Xt.clientY - Kt;
            ((bt = Math.max(bt, Math.hypot(oe, le))),
              (J.current = he - (oe / Math.max(1, Jt)) * 1.1));
          }
          ((gt = Gt(Xt.clientX, Xt.clientY)),
            (Vt.style.cursor = gt !== -1 ? "pointer" : "default"));
        }, "onPointerMove"),
        ii = l((Xt) => {
          if (Rt && ((Rt = !1), !ot.current && bt < 6)) {
            const oe = Gt(Xt.clientX, Xt.clientY);
            oe !== -1 && o[St[oe].expIdx].open();
          }
        }, "onPointerUp"),
        Ua = l(() => {
          ((Rt = !1), (gt = -1), (Vt.style.cursor = "default"));
        }, "onPointerLeave"),
        _i = l((Xt) => {
          if (Xt.key === "Escape" && ot.current) {
            Ke();
            return;
          }
          ot.current ||
            H.current ||
            (Xt.key === "ArrowRight" || Xt.key === "ArrowDown"
              ? (Xt.preventDefault(),
                (J.current = Math.round(J.current / Ta + 1) * Ta))
              : (Xt.key === "ArrowLeft" || Xt.key === "ArrowUp") &&
                (Xt.preventDefault(),
                (J.current = Math.round(J.current / Ta - 1) * Ta)));
        }, "onKeyDown"),
        La = l((Xt) => {
          Xt.preventDefault();
        }, "onContextLost");
      (window.addEventListener("resize", jt),
        Vt.addEventListener("wheel", It, { passive: !1 }),
        Vt.addEventListener("pointerdown", Ce),
        window.addEventListener("pointermove", un),
        window.addEventListener("pointerup", ii),
        Vt.addEventListener("pointerleave", Ua),
        window.addEventListener("keydown", _i),
        Vt.addEventListener("webglcontextlost", La));
      let ai = 0,
        ri = !1,
        wn = performance.now(),
        Kn = wn;
      const rn = l((Xt) => {
          if (ri) return;
          const oe = Math.min((Xt - Kn) / 1e3, 0.05);
          Kn = Xt;
          const le = (Xt - wn) / 1e3,
            xe = k.current;
          ((fe.x += (xe[0] - fe.x) * 0.05),
            (fe.y += (xe[1] - fe.y) * 0.05),
            (fe.z += (xe[2] - fe.z) * 0.05));
          const cn = 1 - Math.pow(1 - 0.12, oe * 30);
          w.current += (J.current - w.current) * cn;
          const En = H.current ? 1 : 0;
          B += (En - B) * (1 - Math.pow(0.88, oe * 60));
          let vi = 0,
            Ni = 1 / 0;
          for (let A = 0; A < St.length; A++) {
            const P = St[A],
              st = Jd(A * Ta - w.current, g);
            P.xNorm = st;
            const j = Math.abs(st);
            j < Ni && ((Ni = j), (vi = A));
            const nt = gt === A ? 1 : 0;
            ((P.hoverVal += (nt - P.hoverVal) * Math.min(1, oe * 14)),
              (P.scaleVal = 1 + 0.015 * P.hoverVal));
            const Pt = _t[P.expIdx] === A,
              Bt = H.current ? (Pt ? 1 : 0) : Pt ? 1 : 1 - B;
            P.alphaVal += (Bt - P.alphaVal) * Math.min(1, oe * 12);
            const Nt = j < 0.62;
            if (P.introDone) {
              if (
                (Nt && !P.wasVisible
                  ? ((P.wasVisible = !0),
                    (P.revVal = 0),
                    (P.revStart = Xt + Math.random() * 120),
                    (P.revActive = !0))
                  : !Nt &&
                    P.wasVisible &&
                    !H.current &&
                    ((P.wasVisible = !1), (P.revActive = !1), (P.revVal = 0)),
                P.revActive)
              ) {
                const Qt = (Xt - P.revStart) / 750;
                Qt >= 1
                  ? ((P.revVal = 1), (P.revActive = !1))
                  : Qt > 0
                    ? (P.revVal = Qt)
                    : (P.revVal = 0);
              }
            } else if (Nt) {
              const Qt = Math.max(0, Math.min(1, (le - 0.2 - j * 0.8) / 0.9));
              ((P.revVal = Qt),
                Qt >= 1 && ((P.introDone = !0), (P.wasVisible = !0)));
            } else ((P.introDone = !0), (P.wasVisible = !1), (P.revVal = 0));
            const Ft = P.mat.uniforms;
            if(P.loadedAt) Ft.uLoaded.value=Math.min(1,(performance.now()-P.loadedAt)/240);
            ((Ft.uX.value = st),
              (Ft.uS.value = P.scaleVal),
              (Ft.uGrid.value = B),
              (Ft.uRev.value = P.revVal),
              (Ft.uHover.value = P.hoverVal),
              (Ft.uAlpha.value = P.alphaVal));
            const kt = v.current[A];
            if (kt) {
              const Qt = Xo(st, 0, 1, P.scaleVal, B, P.gridRect, Jt, ce),
                pe = Xo(st, 1, 1, P.scaleVal, B, P.gridRect, Jt, ce);
              if (pe.x > -80 && Qt.x < Jt + 80 && P.alphaVal > 0.04) {
                const ie =
                  (Math.atan2(pe.y - Qt.y, pe.x - Qt.x) * 180) / Math.PI;
                ((kt.style.transform = `translate3d(${(Qt.x + 2).toFixed(2)}px, ${(Qt.y - 0.006 * ce).toFixed(2)}px, 0) translateY(-100%) rotate(${ie.toFixed(3)}deg)`),
                  (kt.style.opacity = String(P.alphaVal)));
              } else kt.style.opacity = "0";
            }
          }
          const si = St[vi].expIdx;
          si !== ft && ((ft = si), N(si), Ht(1400));
          const Qn = Math.abs(J.current - w.current);
          _.current &&
            (Qn > 0.004
              ? (Ut % 3 === 0 && (_.current.textContent = iR()), Ut++)
              : ((_.current.textContent = o[si].label), (Ut = 0)));
          const Oi = M.current;
          if (Oi && !Oi.paused) {
            const A = Math.min(4, 1 + Qn * 9);
            Math.abs(Oi.playbackRate - A) > 0.05 && (Oi.playbackRate = A);
          }
          (Ne.setRenderTarget(Xe),
            Ne.clear(),
            Ne.render(Y, In),
            (Ot.uniforms.uTime.value = le),
            Ne.setRenderTarget(null),
            Ne.render(Ct, In),
            (ai = requestAnimationFrame(rn)));
        }, "tick"),
        Na = l(() => {
          ri ||
            ((wn = performance.now()),
            (Kn = wn),
            (ai = requestAnimationFrame(rn)));
        }, "startLoop");
      return (
        document.fonts && document.fonts.ready
          ? document.fonts.ready.then(Na)
          : Na(),
        () => {
          ((ri = !0),
            cancelAnimationFrame(ai),
            window.removeEventListener("resize", jt),
            Vt.removeEventListener("wheel", It),
            Vt.removeEventListener("pointerdown", Ce),
            window.removeEventListener("pointermove", un),
            window.removeEventListener("pointerup", ii),
            Vt.removeEventListener("pointerleave", Ua),
            window.removeEventListener("keydown", _i),
            Vt.removeEventListener("webglcontextlost", La));
          for (const Xt of St) Xt.mat.dispose();
          for (const Xt of L) Xt && Xt.dispose();
          ($.dispose(),
            wt.dispose(),
            Re.dispose(),
            Ot.dispose(),
            Xe.dispose(),
            Ne.dispose());
        }
      );
    }, [Ke, o, ne, Ht, g, m]));
  const ke = D !== null ? o[D] : null,
    ln = Math.max(1, o.length - 1);
  return Wt.jsxs("div", {
    className: `vektor-stage ${h}`,
    children: [
      Wt.jsx("canvas", {
        ref: p,
        className: "gl-canvas",
        "aria-label": `${i} LAB experiments gallery`,
      }),
      Wt.jsx("div", {
        className: "card-labels-layer",
        "aria-hidden": "true",
        children: Array.from({ length: m }).map((Vt, Jt) =>
          Wt.jsx(
            "div",
            {
              ref: l((ce) => {
                v.current[Jt] = ce;
              }, "ref"),
              className: "card-label",
              style: { opacity: 0 },
              children: o[Jt % o.length].label,
            },
            Jt,
          ),
        ),
      }),
      Wt.jsxs("section", {
        children: [
          Wt.jsx("div", {
            className: "nav-item nav-lab-exp ui-small",
            children: Wt.jsx("button", {
              type: "button",
              className: "ui-link",
              onClick: l(
                () => At(`LAB.EXP — ${o.length} EXPERIMENTS`),
                "onClick",
              ),
              children: tLabel("PHOTOS","FOTO"),
            }),
          }),
          Wt.jsx("div", {
            className: "nav-item nav-list-grid ui-small",
            children: Wt.jsx("button", {
              type: "button",
              className: "ui-link",
              onClick: $t,
              children: tLabel("LIST/GRID","DAFTAR/KISI"),
            }),
          }),
          Wt.jsxs("button", {
            type: "button",
            className: "nav-item nav-logo",
            "aria-label": `${i} LAB Home`,
            onClick: l(() => {
              (S && $t(), (J.current = 0));
            }, "onClick"),
            children: [
              Wt.jsxs("svg", {
                className: "nav-logo-svg",
                viewBox: "0 0 40 46",
                fill: "none",
                xmlns: "http://www.w3.org/2000/svg",
                "aria-hidden": "true",
                children: [
                  Wt.jsx("line", {
                    x1: "20",
                    y1: "3",
                    x2: "20",
                    y2: "33",
                    stroke: "#e7e4ee",
                    strokeWidth: "1.6",
                  }),
                  Wt.jsx("line", {
                    x1: "12",
                    y1: "9",
                    x2: "28",
                    y2: "9",
                    stroke: "#e7e4ee",
                    strokeWidth: "1.6",
                  }),
                  Wt.jsx("circle", {
                    cx: "20",
                    cy: "21",
                    r: "7",
                    stroke: "#e7e4ee",
                    strokeWidth: "1.6",
                  }),
                  Wt.jsx("circle", {
                    cx: "20",
                    cy: "21",
                    r: "2.4",
                    fill: "#e7e4ee",
                  }),
                  Wt.jsx("line", {
                    x1: "6",
                    y1: "21",
                    x2: "10.5",
                    y2: "21",
                    stroke: "#e7e4ee",
                    strokeWidth: "1.6",
                  }),
                  Wt.jsx("line", {
                    x1: "29.5",
                    y1: "21",
                    x2: "34",
                    y2: "21",
                    stroke: "#e7e4ee",
                    strokeWidth: "1.6",
                  }),
                  Wt.jsx("line", {
                    x1: "20",
                    y1: "33",
                    x2: "13.5",
                    y2: "43",
                    stroke: "#e7e4ee",
                    strokeWidth: "1.6",
                  }),
                  Wt.jsx("line", {
                    x1: "20",
                    y1: "33",
                    x2: "26.5",
                    y2: "43",
                    stroke: "#e7e4ee",
                    strokeWidth: "1.6",
                  }),
                ],
              }),
              Wt.jsx("span", { className: "nav-logo-text", children: r }),
            ],
          }),
          Wt.jsx("div", {
            className: "nav-item nav-about ui-small",
            children: Wt.jsx("button", {
              type: "button",
              className: "ui-link",
              onClick: l(
                () => onTools("pdf"),
                "onClick",
              ),
              children: "PDF",
            }),
          }),
          Wt.jsx("div", {
            className: "nav-item nav-talk ui-small",
            children: Wt.jsx("button", {
              type: "button",
              className: "ui-link",
              onClick: l(() => onTools("folder"), "onClick"),
              children: tLabel("ADD FOLDER","TAMBAH FOLDER"),
            }),
          }),
        ],
      }),
      Wt.jsx("div", {
        ref: _,
        className: `stage-title ${S ? "is-grid-hidden" : ""}`,
        "aria-live": "polite",
        children: ((Qe = o[0]) == null ? void 0 : Qe.label) ?? "",
      }),
      Wt.jsx("div", {
        className: `stage-rule ${S ? "is-grid-hidden" : ""}`,
        "aria-hidden": "true",
        children: Wt.jsx("div", {
          className: "stage-rule-tick",
          style: { left: `${(R / ln) * 100}%` },
        }),
      }),
      Wt.jsxs("section", {
        children: [
          Wt.jsx("div", {
            className: "footer-item footer-sfx ui-small",
            children: Wt.jsxs("button", {
              type: "button",
              className: "ui-link",
              onClick: we,
              "aria-pressed": U,
              children: [
                Wt.jsxs("svg", {
                  width: "12",
                  height: "12",
                  viewBox: "0 0 16 16",
                  fill: "none",
                  xmlns: "http://www.w3.org/2000/svg",
                  "aria-hidden": "true",
                  style: {
                    display: "inline-block",
                    verticalAlign: "middle",
                    marginRight: "5px",
                  },
                  children: [
                    Wt.jsx("path", {
                      d: "M2.5 6H5.5L9.5 2.8V13.2L5.5 10H2.5V6Z",
                      stroke: "#e7e4ee",
                      strokeWidth: "1.2",
                      strokeLinejoin: "round",
                    }),
                    U &&
                      Wt.jsxs(Wt.Fragment, {
                        children: [
                          Wt.jsx("path", {
                            d: "M11.5 5.8C12.2 6.5 12.6 7.2 12.6 8C12.6 8.8 12.2 9.5 11.5 10.2",
                            stroke: "#e7e4ee",
                            strokeWidth: "1.2",
                            strokeLinecap: "round",
                          }),
                          Wt.jsx("path", {
                            d: "M13.3 4.1C14.4 5.2 15 6.5 15 8C15 9.5 14.4 10.8 13.3 11.9",
                            stroke: "#e7e4ee",
                            strokeWidth: "1.2",
                            strokeLinecap: "round",
                          }),
                        ],
                      }),
                  ],
                }),
                Wt.jsx("span", { children: "SFX" }),
              ],
            }),
          }),
          Wt.jsx("div", {
            className: "footer-item footer-hub ui-small",
            children: "PHOTO GALLERY",
          }),
          Wt.jsx("div", {
            className: "footer-item footer-vektor ui-small",
            children: i,
          }),
          Wt.jsx("div", {
            className: "footer-item footer-copy ui-small",
            children: u,
          }),
          Wt.jsx("div", {
            className: "footer-palette",
            role: "group",
            "aria-label": "Background palette",
            children: Qd.map((Vt) => {
              const Jt = O === Vt.name;
              return Wt.jsx(
                "button",
                {
                  type: "button",
                  className: `palette-btn ${Jt ? "is-active" : ""}`,
                  onClick: l(() => Ie(Vt), "onClick"),
                  "aria-pressed": Jt,
                  children: Jt ? `▪ ${Vt.name}` : Vt.name,
                },
                Vt.name,
              );
            }),
          }),
        ],
      }),
      Wt.jsx("div", {
        className: `toast-banner ui-small ${F ? "is-visible" : ""}`,
        role: "status",
        "aria-live": "polite",
        children: F || "",
      }), Wt.jsx("button",{className:"stage-cross",onClick:_e,children:"✦"})]});}
export default cR;
