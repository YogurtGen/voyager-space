/*! MIT · Copyright (c) ReactHive · Adapted from the public preview https://cdn.21st.dev/reacthive/arc-gallery/default/bundle.1796107945323-c99510ca-5816-42d0-8634-5b473dd51a0d.html · see THIRD_PARTY.md */
import * as Yt from "react";import * as gl from "react/jsx-runtime";const f=fn=>fn;
const df = f((A, G = 0, V = 1) => Math.min(V, Math.max(G, A)), "clamp"),
  uh = `#version 300 es
in vec2 aPos;
uniform vec2 uView;
uniform vec2 uCenter;
uniform vec2 uSize;
uniform float uBend;
uniform float uDist;
uniform float uReveal;
out vec2 vUv;
out float vBack;
void main() {
  // The panel in screen pixels, from the middle of the screen, y down. While it reveals it rises into place.
  vec2 p = uCenter + aPos * uSize + vec2(0.0, (1.0 - uReveal) * uSize.y * 0.22);
  // A swell in the middle of the screen: a soft bump that each panel swells through as it passes the centre and
  // flattens out of as it moves on, while the rest of the strip sinks back a little. At uBend 1 the top of the swell
  // is about 10% bigger and the rest about 92%. uBend follows the speed, so at rest the row is flat.
  float nx = p.x / (uView.x * 0.5);
  float g = exp(-pow(nx / 0.5, 2.0));
  float z = uBend * uDist * (0.2 * g - 0.1);
  float s = uDist / (uDist - z);
  gl_Position = vec4(p.x * s / (uView.x * 0.5), -p.y * s / (uView.y * 0.5), 0.0, 1.0);
  vUv = aPos + 0.5;
  vBack = clamp(-z / (uDist * 0.2), 0.0, 1.0);
}`,
  nh = `#version 300 es
precision highp float;
uniform sampler2D uText;
uniform sampler2D uPhoto;
uniform vec2 uSize;
uniform vec4 uImg;
uniform float uRadius;
uniform float uPhotoAspect;
uniform float uPar;
uniform float uSplit;
uniform float uReveal;
in vec2 vUv;
in float vBack;
out vec4 o;

// The photo, cropped to fill its frame with a little extra room, slid sideways by the parallax.
vec2 photoUv(vec2 local) {
  float rect = uImg.z / uImg.w;
  vec2 fit = rect > uPhotoAspect ? vec2(1.0, uPhotoAspect / rect) : vec2(rect / uPhotoAspect, 1.0);
  fit /= 1.38;
  return (local - 0.5) * fit + 0.5 + vec2(uPar * (1.0 - fit.x) * 0.5, 0.0);
}

void main() {
  // The reveal wipes the panel in from the bottom up, with a soft edge.
  float edge = 1.0 - uReveal * 1.12;
  float shown = smoothstep(edge - 0.06, edge + 0.06, vUv.y);
  if (shown <= 0.0) discard;
  vec2 split = vec2(uSplit, 0.0);

  // The name and caption.
  vec4 tc = texture(uText, vUv);
  vec4 text = vec4(texture(uText, vUv + split).r, tc.g, texture(uText, vUv - split).b, tc.a);
  text.a = max(text.a, max(text.r, text.b));

  // The picture, inside its rounded frame.
  vec2 px = vUv * uSize;
  vec2 hs = uImg.zw * 0.5;
  vec2 q = abs(px - (uImg.xy + hs)) - hs + uRadius;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float inside = 1.0 - smoothstep(-0.75, 0.75, d);
  vec2 local = (px - uImg.xy) / uImg.zw;
  vec2 puv = photoUv(local);
  vec3 photo = vec3(texture(uPhoto, puv + split * 1.4).r, texture(uPhoto, puv).g, texture(uPhoto, puv - split * 1.4).b);

  vec4 col = vec4(photo, 1.0) * inside + text * (1.0 - inside);
  // The far sides of the swell fall a little into shade.
  col.rgb *= 1.0 - vBack * 0.3;
  o = col * shown;
}`;
function fh({
  items: A,
  curve: G = 1,
  split: V = 1,
  parallax: y = 1,
  ratio: j = 1.48,
  accent: C = "#9db4ff",
  ink: tl = "rgba(255,255,255,0.7)",
  titleWeight: hl = 500,
  captionWeight: q = 400,
  cursor: _,
  children: N,
  className: yl = "",
}) {
  const il = Yt.useRef(null),
    Ql = Yt.useRef(null),
    ql = Yt.useRef({ curve: G, split: V, parallax: y });
  return (
    Yt.useEffect(() => {
      ql.current = { curve: G, split: V, parallax: y };
    }),
    Yt.useEffect(() => {
      const J = il.current,
        bl = Ql.current,
        Lt = J.querySelector("[data-cursor]"),
        Jl = matchMedia("(prefers-reduced-motion: reduce)").matches,
        S = bl.getContext("webgl2", { premultipliedAlpha: !0, antialias: !0 });
      if (!S) return;
      const ft = A.length,
        el = f((O, H) => {
          const $ = S.createShader(O);
          return (
            S.shaderSource($, H),
            S.compileShader($),
            S.getShaderParameter($, S.COMPILE_STATUS) ||
              console.warn("ArcGallery shader:", S.getShaderInfoLog($)),
            $
          );
        }, "shader"),
        Il = el(S.VERTEX_SHADER, uh),
        lt = el(S.FRAGMENT_SHADER, nh),
        zl = S.createProgram();
      (S.attachShader(zl, Il), S.attachShader(zl, lt), S.linkProgram(zl));
      const Ll = 48,
        Zt = 6,
        pt = [];
      for (let O = 0; O <= Zt; O++)
        for (let H = 0; H <= Ll; H++) pt.push(H / Ll - 0.5, O / Zt - 0.5);
      const Ol = [];
      for (let O = 0; O < Zt; O++)
        for (let H = 0; H < Ll; H++) {
          const $ = O * (Ll + 1) + H;
          Ol.push($, $ + 1, $ + Ll + 1, $ + 1, $ + Ll + 2, $ + Ll + 1);
        }
      const Xt = S.createVertexArray();
      S.bindVertexArray(Xt);
      const Vt = S.createBuffer();
      (S.bindBuffer(S.ARRAY_BUFFER, Vt),
        S.bufferData(S.ARRAY_BUFFER, new Float32Array(pt), S.STATIC_DRAW));
      const Bl = S.getAttribLocation(zl, "aPos");
      (S.enableVertexAttribArray(Bl),
        S.vertexAttribPointer(Bl, 2, S.FLOAT, !1, 0, 0));
      const b = S.createBuffer();
      (S.bindBuffer(S.ELEMENT_ARRAY_BUFFER, b),
        S.bufferData(
          S.ELEMENT_ARRAY_BUFFER,
          new Uint16Array(Ol),
          S.STATIC_DRAW,
        ));
      const z = f((O) => S.getUniformLocation(zl, O), "u"),
        x = {
          view: z("uView"),
          center: z("uCenter"),
          size: z("uSize"),
          bend: z("uBend"),
          dist: z("uDist"),
          split: z("uSplit"),
          reveal: z("uReveal"),
          text: z("uText"),
          photo: z("uPhoto"),
          img: z("uImg"),
          radius: z("uRadius"),
          aspect: z("uPhotoAspect"),
          par: z("uPar"),
        },
        al = A.map((O) => {
          const H = new Image();
          return (
            (H.crossOrigin = "anonymous"),
            (H.decoding = "async"),
            (O.preview ? O.preview.then(src=>{ if(!D) H.src=src }) : H.src=O.image),
            H
          );
        }),
        o = A.map(() => S.createTexture()),
        M = A.map(() => S.createTexture());
      let D = !1;
      const R = f((O) => {
          const H = al[O];
          D ||
            !H.complete ||
            !H.naturalWidth ||
            (S.bindTexture(S.TEXTURE_2D, M[O]),
            S.pixelStorei(S.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !1),
            S.texImage2D(S.TEXTURE_2D, 0, S.RGBA, S.RGBA, S.UNSIGNED_BYTE, H),
            S.generateMipmap(S.TEXTURE_2D),
            S.texParameteri(
              S.TEXTURE_2D,
              S.TEXTURE_MIN_FILTER,
              S.LINEAR_MIPMAP_LINEAR,
            ),
            S.texParameteri(S.TEXTURE_2D, S.TEXTURE_MAG_FILTER, S.LINEAR),
            S.texParameteri(S.TEXTURE_2D, S.TEXTURE_WRAP_S, S.CLAMP_TO_EDGE),
            S.texParameteri(S.TEXTURE_2D, S.TEXTURE_WRAP_T, S.CLAMP_TO_EDGE));
        }, "upload"),
        Y = getComputedStyle(J).fontFamily;
      let K = 0,
        X = 0,
        El = 1,
        Q = { w: 0, h: 0, img: 0, top: 0, name: 0, cap: 0, wrap: 0 },
        yt = 0;
      const $a = f((O) => {
          if (D) return;
          const H = A[O],
            $ = Math.round(Q.w * El),
            Xl = Math.round(Q.h * El);
          if (!$ || !Xl) return;
          const Ul = document.createElement("canvas");
          ((Ul.width = $), (Ul.height = Xl));
          const xl = Ul.getContext("2d"),
            mt = Q.name * El;
          ((xl.font = `${hl} ${mt}px ${Y}`),
            (xl.fillStyle = C),
            (xl.textBaseline = "top"),
            xl.fillText(H.title, 0, 0));
          const zt = Q.top * El,
            It = Q.img * El;
          if (H.caption) {
            const wt = Q.cap * El;
            ((xl.font = `${q} ${wt}px ${Y}`), (xl.fillStyle = tl));
            let ot = "",
              le = zt + It + wt * 1.1;
            for (const ct of H.caption.split(" ")) {
              const _l = ot ? `${ot} ${ct}` : ct;
              xl.measureText(_l).width > Q.wrap * El && ot
                ? (xl.fillText(ot, 0, le), (ot = ct), (le += wt * 1.35))
                : (ot = _l);
            }
            ot && xl.fillText(ot, 0, le);
          }
          (S.bindTexture(S.TEXTURE_2D, o[O]),
            S.pixelStorei(S.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !0),
            S.texImage2D(S.TEXTURE_2D, 0, S.RGBA, S.RGBA, S.UNSIGNED_BYTE, Ul),
            S.texParameteri(S.TEXTURE_2D, S.TEXTURE_MIN_FILTER, S.LINEAR),
            S.texParameteri(S.TEXTURE_2D, S.TEXTURE_MAG_FILTER, S.LINEAR),
            S.texParameteri(S.TEXTURE_2D, S.TEXTURE_WRAP_S, S.CLAMP_TO_EDGE),
            S.texParameteri(S.TEXTURE_2D, S.TEXTURE_WRAP_T, S.CLAMP_TO_EDGE));
        }, "paint"),
        Ce = f(() => A.forEach((O, H) => $a(H)), "paintAll"),
        sa = f(() => {
          ((K = J.clientWidth),
            (X = J.clientHeight),
            (El = Math.min(2, window.devicePixelRatio || 1)),
            (bl.width = Math.round(K * El)),
            (bl.height = Math.round(X * El)));
          const O = K < 640,
            H = !O && K < 1024 && X > K,
            $ = O
              ? Math.min(K * 0.8, 380)
              : H
                ? Math.min(K * 0.64, 560)
                : Math.min(
                    K * 0.36,
                    600,
                    (X * 0.72) / (0.044 * 1.6 + 1 / j + 0.033 * 5.15),
                  ),
            Xl = Math.max($ * 0.044, 15),
            Ul = Math.max($ * 0.033, 13),
            xl = O ? $ * 0.92 : $ * 0.66,
            mt = Xl * 1.6,
            zt = $ / j;
          ((Q = {
            w: $,
            h: mt + zt + Ul * (1.1 + 1.35 * 3),
            img: zt,
            top: mt,
            name: Xl,
            cap: Ul,
            wrap: xl,
          }),
            (yt = O ? 14 : H ? 18 : 22),
            Ce());
        }, "layout");
      let Qe = 0,
        Le = performance.now(),
        ku = !1;
      const st = { x: 0, v: 0 },
        Yl = { x: 0, v: 0 },
        ll = { off: 0, vel: 0, down: !1, x: 0, t: 0, v: 0, moved: 0, id: -1 };
      let oa = performance.now();
      const nl = { x: 0, y: 0, tx: 0, ty: 0, on: 0, inside: !1 };
      let Gt = -1;
      const ka = [],
        Fa = f((O) => {
          const H = Math.min(0.05, (O - Le) / 1e3);
          Le = O;
          const { curve: $, split: Xl } = ql.current,
            Ul = Q.w + yt;
          ll.down || ((ll.off += ll.vel * H), (ll.vel *= Math.exp(-H * 2.2)));
          const xl = ll.off;
          ku || ((st.x = xl), (ku = !0));
          const mt = Math.ceil(H / 0.008);
          for (let $l = 0; $l < mt; $l++) {
            const Gl = H / mt;
            ((st.v +=
              (34 * (xl - st.x) - 2 * Math.sqrt(34) * 0.95 * st.v) * Gl),
              (st.x += st.v * Gl));
            const Jt = Jl ? 0 : Math.min(1.4, Math.abs(st.v) * 0.55) * $;
            ((Yl.v += (28 * (Jt - Yl.x) - 2 * Math.sqrt(28) * 0.8 * Yl.v) * Gl),
              (Yl.x += Yl.v * Gl));
          }
          const zt = Jl ? 0 : df(st.v * 0.0022, -0.008, 0.008) * Xl;
          (S.viewport(0, 0, bl.width, bl.height),
            S.clearColor(0, 0, 0, 0),
            S.clear(S.COLOR_BUFFER_BIT),
            S.enable(S.BLEND),
            S.blendFunc(S.ONE, S.ONE_MINUS_SRC_ALPHA),
            S.useProgram(zl),
            S.bindVertexArray(Xt),
            S.uniform2f(x.view, K, X),
            S.uniform2f(x.size, Q.w, Q.h),
            S.uniform1f(x.bend, Yl.x),
            S.uniform1f(x.dist, Math.max(900, K * 1.1)),
            S.uniform1f(x.split, zt),
            S.uniform1i(x.text, 0),
            S.uniform1i(x.photo, 1),
            S.uniform4f(x.img, 0, Q.top, Q.w, Q.img),
            S.uniform1f(x.radius, 10));
          const { parallax: It } = ql.current,
            wt = X * 0.075;
          ((Gt = -1), (ka.length = 0));
          let ot = !1;
          const le = Jl ? 99 : (performance.now() - oa) / 1e3,
            ct = Math.floor(st.x),
            _l = Math.ceil((K / 2 + Q.w) / Ul) + 1;
          for (let $l = ct - _l; $l <= ct + _l; $l++) {
            const Gl = (($l % ft) + ft) % ft,
              Jt = ($l - st.x) * Ul;
            if (Math.abs(Jt) > K / 2 + Q.w) continue;
            const lu =
              1 - (1 - df((le - 0.15 - ((Jt + K / 2) / K) * 0.45) / 1.1)) ** 3;
            if (lu <= 0) continue;
            (S.uniform1f(x.reveal, lu),
              S.uniform1f(x.par, Jl ? 0 : df(Jt / (K * 0.5), -1.4, 1.4) * It),
              S.uniform1f(
                x.aspect,
                al[Gl].naturalWidth
                  ? al[Gl].naturalWidth / al[Gl].naturalHeight
                  : j,
              ),
              S.activeTexture(S.TEXTURE1),
              S.bindTexture(S.TEXTURE_2D, M[Gl]),
              S.activeTexture(S.TEXTURE0),
              S.bindTexture(S.TEXTURE_2D, o[Gl]),
              S.uniform2f(x.center, Jt, wt),
              ka.push({ x: Jt, i: Gl }),
              S.drawElements(S.TRIANGLES, Ol.length, S.UNSIGNED_SHORT, 0));
            const ge = wt - Q.h / 2 + Q.top;
            nl.inside &&
              !ll.down &&
              Math.abs(nl.tx - Jt) < Q.w / 2 &&
              nl.ty > ge &&
              nl.ty < ge + Q.img &&
              (Gt = Gl);
          }
          if (Lt) {
            const $l = 1 - Math.exp(-H * 10);
            ((nl.x += (nl.tx - nl.x) * $l), (nl.y += (nl.ty - nl.y) * $l));
            const Gl = Gt >= 0 && !Jl ? 1 : 0;
            ((Math.abs(nl.tx - nl.x) + Math.abs(nl.ty - nl.y) > 0.3 ||
              Math.abs(Gl - nl.on) > 0.001) &&
              (ot = !0),
              (nl.on += (Gl - nl.on) * (1 - Math.exp(-H * 9))),
              (Lt.style.transform = `translate3d(${(K / 2 + nl.x).toFixed(1)}px, ${(X / 2 + nl.y).toFixed(1)}px, 0) translate(-50%, -50%) scale(${nl.on.toFixed(3)})`));
          }
          bl.style.cursor = Gt >= 0 && A[Gt].href ? "pointer" : "";
          const at =
            (Number.isFinite(le) && le < 2) ||
            Math.abs(xl - st.x) > 1e-4 ||
            Math.abs(st.v) > 0.001 ||
            Yl.x > 0.001 ||
            Math.abs(Yl.v) > 0.001 ||
            ll.down ||
            Math.abs(ll.vel) > 0.001 ||
            ot;
          Ia && at ? (Qe = requestAnimationFrame(Fa)) : (Pa = !1);
        }, "frame");
      let Pa = !1,
        Ia = !0;
      const tt = f(() => {
          Pa ||
            !Ia ||
            ((Pa = !0),
            (Le = performance.now()),
            (Qe = requestAnimationFrame(Fa)));
        }, "wake"),
        et = new IntersectionObserver(
          ([O]) => {
            ((Ia = O.isIntersecting), tt());
          },
          { rootMargin: "100px" },
        );
      (et.observe(J), sa());
      const Kt = al.map((O, H) => {
        const $ = f(() => {
          (R(H), tt());
        }, "fn");
        return (O.addEventListener("load", $), $);
      });
      (Promise.all([
        document.fonts.ready,
        ...al.map((O) => O.decode().catch(() => {})),
      ]).then(() => {
        D || (Ce(), A.forEach((O, H) => R(H)), (oa = performance.now()), tt());
      }),
        (oa = 1 / 0));
      let Wl = 0;
      const Fu = new ResizeObserver(() => {
        (clearTimeout(Wl),
          (Wl = window.setTimeout(() => {
            (sa(), tt());
          }, 80)));
      });
      (Fu.observe(J), tt());
      const Pu = f((O) => {
          if (O.pointerType === "touch") return;
          const H = J.getBoundingClientRect();
          ((nl.tx = O.clientX - H.left - H.width / 2),
            (nl.ty = O.clientY - H.top - H.height / 2),
            nl.inside || ((nl.x = nl.tx), (nl.y = nl.ty)),
            (nl.inside = !0),
            tt());
        }, "onMove"),
        Iu = f(() => {
          ((nl.inside = !1), tt());
        }, "onLeave"),
        Ze = f((O) => {
          Jl ||
            O.button !== 0 ||
            ((ll.down = !0),
            (ll.id = O.pointerId),
            (ll.x = O.clientX),
            (ll.t = performance.now()),
            (ll.v = 0),
            (ll.vel = 0),
            (ll.moved = 0),
            tt());
        }, "onDown"),
        Ve = f((O) => {
          if (!ll.down || O.pointerId !== ll.id) return;
          const H = performance.now(),
            $ = O.clientX - ll.x;
          ((ll.moved += Math.abs($)),
            ll.moved > 6 &&
              !J.hasPointerCapture(O.pointerId) &&
              J.setPointerCapture(O.pointerId));
          const Xl = Math.max(1, Q.w + yt);
          ll.off -= $ / Xl;
          const Ul = -$ / Xl / Math.max(0.008, (H - ll.t) / 1e3);
          ((ll.v += (Ul - ll.v) * 0.35), (ll.x = O.clientX), (ll.t = H));
        }, "onDrag"),
        Mt = f((O) => {
          !ll.down ||
            O.pointerId !== ll.id ||
            ((ll.down = !1), (ll.vel = df(ll.v, -6, 6)), tt());
        }, "onUp"),
        Ke = f((O) => {
          if (ll.moved > 6) return;
          let H = Gt;
          if (H < 0) {
            const Xl = J.getBoundingClientRect(),
              Ul = O.clientX - Xl.left - Xl.width / 2,
              xl = O.clientY - Xl.top - Xl.height / 2,
              mt = X * 0.075 - Q.h / 2 + Q.top,
              zt = ka.find(
                (It) =>
                  Math.abs(Ul - It.x) < Q.w / 2 && xl > mt && xl < mt + Q.img,
              );
            zt && (H = zt.i);
          }
          const $ = H >= 0 ? A[H].href : void 0;
          $ && A[H].open();
        }, "onClick"),
        me = f((O) => {
          if (Jl) return;
          O.preventDefault();
          const H = O.deltaMode === 1 ? 16 : O.deltaMode === 2 ? X : 1,
            $ =
              (Math.abs(O.deltaX) > Math.abs(O.deltaY) ? O.deltaX : O.deltaY) *
              H;
          ((ll.vel = 0), (ll.off += ($ / Math.max(1, Q.w + yt)) * 0.9), tt());
        }, "onWheel");
      return (
        J.addEventListener("wheel", me, { passive: !1 }),
        J.addEventListener("pointermove", Pu),
        J.addEventListener("pointerleave", Iu),
        J.addEventListener("pointerdown", Ze),
        J.addEventListener("pointermove", Ve),
        J.addEventListener("pointerup", Mt),
        J.addEventListener("pointercancel", Mt),
        bl.addEventListener("click", Ke),
        () => {
          ((D = !0),
            al.forEach((O, H) => O.removeEventListener("load", Kt[H])),
            cancelAnimationFrame(Qe),
            et.disconnect(),
            clearTimeout(Wl),
            Fu.disconnect(),
            J.removeEventListener("pointermove", Pu),
            J.removeEventListener("pointerleave", Iu),
            J.removeEventListener("wheel", me),
            J.removeEventListener("pointerdown", Ze),
            J.removeEventListener("pointermove", Ve),
            J.removeEventListener("pointerup", Mt),
            J.removeEventListener("pointercancel", Mt),
            bl.removeEventListener("click", Ke),
            o.forEach((O) => S.deleteTexture(O)),
            M.forEach((O) => S.deleteTexture(O)),
            S.deleteBuffer(Vt),
            S.deleteBuffer(b),
            S.deleteVertexArray(Xt),
            S.deleteProgram(zl),
            S.deleteShader(Il),
            S.deleteShader(lt));
        }
      );
    }, [A, C, tl, hl, q, j]),
    gl.jsx("section", {
      className: `relative ${yl}`,
      children: gl.jsxs("div", {
        ref: il,
        className: "relative h-svh touch-pan-y overflow-hidden select-none",
        children: [
          N,
          gl.jsx("canvas", {
            ref: Ql,
            className: "absolute inset-0 h-full w-full",
            "aria-hidden": "true",
          }),
          _ &&
            gl.jsx("div", {
              "data-cursor": !0,
              "aria-hidden": "true",
              className:
                "pointer-events-none absolute top-0 left-0 z-10 will-change-transform",
              style: { transform: "scale(0)" },
              children: _,
            }),
          gl.jsx("ul", {
            className: "sr-only",
            children: A.map((J, bl) =>
              gl.jsx(
                "li",
                {
                  children: J.href
                    ? gl.jsx("a", {
                        href: J.href,onClick:e=>{e.preventDefault();J.open()},
                        children: `${J.title}. ${J.caption ?? ""}`,
                      })
                    : `${J.title}. ${J.caption ?? ""}`,
                },
                bl,
              ),
            ),
          }),
        ],
      }),
    })
  );
}
f(fh, "ArcGallery");
export default fh;
