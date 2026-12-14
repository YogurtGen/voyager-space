/*! MIT · Copyright (c) ReactHive · Adapted from the public preview https://cdn.21st.dev/reacthive/warp-grid/default/bundle.1796283115537-c55a1b17-b567-4aac-9416-06cd949847f0.html · see THIRD_PARTY.md */
import * as Ht from "react";import * as Z from "react/jsx-runtime";const i=fn=>fn;
const df = i((A, w, Y) => Math.min(Y, Math.max(w, A)), "clamp"),
  nv = "cubic-bezier(0.19, 1, 0.22, 1)",
  iv = `#version 300 es
in vec2 a_uv;
uniform vec4 u_rect;   // the card's box in CSS pixels, on screen
uniform vec2 u_view;   // the canvas in CSS pixels
uniform float u_bend;  // 0 at rest, about 1 at a brisk scroll
uniform float u_grow;  // the card's reveal, 0 just arrived to 1 fully in
out vec2 v_uv;

void main() {
  vec2 size = u_rect.zw;
  vec2 mid = u_rect.xy + size * 0.5;
  float cx = u_view.x * 0.5;
  // The reveal: an arriving card is smaller and turned so its outer bottom corner sits lower; it grows and straightens
  // as it comes in. Both pivot on the card's inner bottom corner, so the inner and bottom edges barely move, the outer
  // and top edges do, and the turn swings the inner top corner away from the middle, opening the gap between columns.
  float g = u_grow * u_grow * (3.0 - 2.0 * u_grow);
  // A single column (a card most of the screen wide) has no inner side: it grows from its bottom middle, straight,
  // and from a gentler size, so one wide card doesn't read as a different layout.
  float solo = step(u_view.x * 0.7, size.x);
  float scale = mix(mix(0.71, 0.82, solo), 1.0, g);
  float side = mid.x < cx ? -1.0 : 1.0;
  float a = (1.0 - g) * 0.055 * side * (1.0 - solo);
  vec2 pivot = vec2(-side * 0.5 * (1.0 - solo), 0.5) * size;
  vec2 local = ((a_uv - 0.5) * size - pivot) * scale;
  local = pivot + vec2(local.x * cos(a) - local.y * sin(a), local.x * sin(a) + local.y * cos(a));
  vec2 p = mid + local;
  // The flare, over the whole screen while it scrolls.
  float yc = clamp((p.y - u_view.y * 0.5) / (u_view.y * 0.5), -1.4, 1.4);
  p.x = cx + (p.x - cx) * (1.0 + u_bend * 0.05 * yc * yc);
  vec2 clip = p / u_view * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  v_uv = a_uv;
}`,
  cv = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_image;
uniform vec2 u_image_size;
uniform vec4 u_rect;
uniform float u_radius;
uniform float u_hover;
uniform float u_grow;
uniform vec2 u_view;
out vec4 color;

void main() {
  // Rounded corners, in pixels of the card.
  // The frame is drawn smaller while the card is arriving, so its corners are measured at that size.
  float g = u_grow * u_grow * (3.0 - 2.0 * u_grow);
  float solo = step(u_view.x * 0.7, u_rect.z);
  float scale = mix(mix(0.71, 0.82, solo), 1.0, g);
  vec2 size = u_rect.zw * scale;
  vec2 q = abs(v_uv - 0.5) * size - (size * 0.5 - u_radius);
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - u_radius;
  float alpha = 1.0 - smoothstep(-0.75, 0.75, dist);
  if (alpha <= 0.0) discard;
  // Cover the card; a hovered picture eases in a touch.
  float box = u_rect.z / u_rect.w;
  float pic = u_image_size.x / u_image_size.y;
  vec2 cover = pic > box ? vec2(box / pic, 1.0) : vec2(1.0, pic / box);
  // The frame is a mask over the picture: while it's small the picture inside is larger, and it settles back as the
  // frame grows, so the card opens onto the picture rather than shrinking it.
  vec2 uv = (v_uv - 0.5) * cover * scale * scale * (1.0 - 0.05 * u_hover) + 0.5;
  color = vec4(texture(u_image, uv).rgb * alpha, alpha);
}`,
  vf = i(
    () =>
      typeof window < "u" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    "reducedMotion",
  );
function fv({ text: A, shown: w }) {
  const Y = Ht.useRef(null),
    v = Ht.useRef(!0);
  return (
    Ht.useEffect(() => {
      const N = Y.current;
      if (!N) return;
      const D = [...N.children];
      if (v.current || vf()) {
        ((v.current = !1),
          D.forEach((F) =>
            Object.assign(F.style, {
              transition: "none",
              transform: w || vf() ? "none" : "translateY(-110%)",
            }),
          ));
        return;
      }
      if (!w) {
        D.forEach((F, U) =>
          Object.assign(F.style, {
            transition: `transform 420ms cubic-bezier(0.55, 0, 0.75, 0) ${U * 10}ms`,
            transform: "translateY(-110%)",
          }),
        );
        return;
      }
      (D.forEach((F) =>
        Object.assign(F.style, {
          transition: "none",
          transform: "translateY(110%)",
        }),
      ),
        N.offsetWidth);
      const J = requestAnimationFrame(() =>
        D.forEach((F, U) =>
          Object.assign(F.style, {
            transition: `transform 900ms ${nv} ${U * 24}ms`,
            transform: "none",
          }),
        ),
      );
      return () => cancelAnimationFrame(J);
    }, [w, A]),
    Z.jsxs("span", {
      className: "relative inline-block overflow-hidden pb-[0.14em] align-top",
      style: { marginBottom: "-0.14em" },
      children: [
        Z.jsx("span", { className: "sr-only", children: A }),
        Z.jsx("span", {
          ref: Y,
          "aria-hidden": "true",
          children: [...A].map((N, D) =>
            Z.jsx(
              "span",
              {
                className: "inline-block whitespace-pre will-change-transform",
                children: N,
              },
              D,
            ),
          ),
        }),
      ],
    })
  );
}
i(fv, "Roll");
function sv({ text: A, shown: w }) {
  const Y = Ht.useRef(null),
    v = Ht.useRef(!0);
  return (
    Ht.useEffect(() => {
      const N = Y.current;
      if (!N) return;
      if (v.current || vf()) {
        ((v.current = !1), (N.textContent = A));
        return;
      }
      const D = "ABCDEFGHJKLMNOPRSTUVWXYZ0123456789+*#&/()",
        J = i(
          (L) =>
            Array.from(
              { length: L },
              () => D[Math.floor(Math.random() * D.length)],
            ).join(""),
          "noise",
        ),
        F = performance.now();
      let U = 0,
        E = 0;
      const x = i((L) => {
        if (L - E > 50)
          if (((E = L), !w))
            N.textContent =
              A.slice(0, 2) +
              J(Math.min(A.length - 2, 3 + Math.floor(Math.random() * 4)));
          else {
            const lt = df(Math.floor((L - F - 60) / 16), 0, A.length);
            if (
              ((N.textContent = A.slice(0, lt) + J(Math.min(4, A.length - lt))),
              lt === A.length)
            )
              return;
          }
        U = requestAnimationFrame(x);
      }, "tick");
      return ((U = requestAnimationFrame(x)), () => cancelAnimationFrame(U));
    }, [w, A]),
    Z.jsx("span", {
      "aria-label": A,
      children: Z.jsx("span", { ref: Y, "aria-hidden": "true", children: A }),
    })
  );
}
i(sv, "Scramble");
function rv({ items: A, warp: w = 1, aspect: Y = 3 / 2, className: v = "" }) {
  const N = Ht.useRef(null),
    D = Ht.useRef(null),
    [J, F] = Ht.useState(!0),
    [U, E] = Ht.useState(!0),
    x = Ht.useRef({ warp: w });
  return (
    Ht.useEffect(() => {
      x.current = { warp: w };
    }),
    Ht.useEffect(() => {
      let active = true
      const images = D.current.querySelectorAll("[data-picture] img")
      A.forEach((item,index)=>item.preview?.then(src=>{
        if(active) images[index].src=src
      }))
      return ()=>{ active=false }
    },[A]),
    Ht.useEffect(() => {
      const L = N.current, scrollHost = L.closest("main"),
        lt = L.getContext("webgl2", {
          antialias: !0,
          alpha: !0,
          premultipliedAlpha: !0,
        });
      if (!lt) {
        F(!1);
        return;
      }
      const z = lt,
        Yt = [],
        It = i((V, yt) => {
          const K = z.createShader(V);
          return (
            z.shaderSource(K, yt),
            z.compileShader(K),
            z.getShaderParameter(K, z.COMPILE_STATUS) ||
              console.warn("WarpGrid shader:", z.getShaderInfoLog(K)),
            Yt.push(K),
            K
          );
        }, "shader"),
        At = z.createProgram();
      if (
        (z.attachShader(At, It(z.VERTEX_SHADER, iv)),
        z.attachShader(At, It(z.FRAGMENT_SHADER, cv)),
        z.linkProgram(At),
        !z.getProgramParameter(At, z.LINK_STATUS))
      ) {
        F(!1);
        return;
      }
      z.useProgram(At);
      const Ol = 24,
        nl = 18,
        Dt = [];
      for (let V = 0; V < nl; V++)
        for (let yt = 0; yt < Ol; yt++) {
          const [K, gt, Ut, Rl] = [
            yt / Ol,
            (yt + 1) / Ol,
            V / nl,
            (V + 1) / nl,
          ];
          Dt.push(K, Ut, gt, Ut, K, Rl, K, Rl, gt, Ut, gt, Rl);
        }
      const Pt = z.createBuffer();
      (z.bindBuffer(z.ARRAY_BUFFER, Pt),
        z.bufferData(z.ARRAY_BUFFER, new Float32Array(Dt), z.STATIC_DRAW));
      const et = z.getAttribLocation(At, "a_uv");
      (z.enableVertexAttribArray(et),
        z.vertexAttribPointer(et, 2, z.FLOAT, !1, 0, 0));
      const $t = Dt.length / 2,
        Mt = Object.fromEntries(
          [
            "u_rect",
            "u_view",
            "u_bend",
            "u_image_size",
            "u_radius",
            "u_hover",
            "u_grow",
          ].map((V) => [V, z.getUniformLocation(At, V)]),
        );
      (z.enable(z.BLEND), z.blendFunc(z.ONE, z.ONE_MINUS_SRC_ALPHA));
      const Ct = [...D.current.querySelectorAll("[data-picture]")],
        ml = [...D.current.querySelectorAll("[data-card]")];
      let jl = !0;
      const yl = [],
        vt = A.map((V, yt) => {
          const K = z.createTexture();
          (z.bindTexture(z.TEXTURE_2D, K),
            z.texImage2D(
              z.TEXTURE_2D,
              0,
              z.RGBA,
              1,
              1,
              0,
              z.RGBA,
              z.UNSIGNED_BYTE,
              new Uint8Array([0, 0, 0, 0]),
            ));
          const gt = {
              tex: K,
              w: 1,
              h: 1,
              ready: !1,
              img: null,
              hover: 0,
              target: 0,
              grow: -1,
              goal: 0,
            },
            Ut = new Image();
          return (
            (Ut.crossOrigin = "anonymous"),
            (Ut.decoding = "async"),
            (Ut.onload = async () => {
              (await Ut.decode().catch(() => {}),
                !(!jl || z.isContextLost()) && ((gt.img = Ut), gl()));
            }),
            (V.preview ? V.preview.then(src=>{ if(jl) Ut.src=src }) : Ut.src = V.src),
            yl.push(Ut),
            gt
          );
        }),
        Gl = ml.map((V, yt) => {
          const K = i(() => {
              ((vt[yt].target = 1), gl());
            }, "enter"),
            gt = i(() => {
              ((vt[yt].target = 0), gl());
            }, "leave");
          return (
            V.addEventListener("pointerenter", K),
            V.addEventListener("pointerleave", gt),
            V.addEventListener("focusin", K),
            V.addEventListener("focusout", gt),
            () => {
              (V.removeEventListener("pointerenter", K),
                V.removeEventListener("pointerleave", gt),
                V.removeEventListener("focusin", K),
                V.removeEventListener("focusout", gt));
            }
          );
        }),
        Xl = i((V) => {
          var Rl, St;
          let yt = -1,
            K = 1 / 0;
          if (
            (vt.forEach((Cl, bt) => {
              if (Cl.ready || !Cl.img || !pt[bt]) return;
              const Kt = pt[bt].y - V,
                De = Kt + pt[bt].h < 0 ? -(Kt + pt[bt].h) : Math.max(0, Kt - M);
              De < M && De < K && ((K = De), (yt = bt));
            }),
            yt < 0)
          )
            return !1;
          const gt = vt[yt],
            Ut = gt.img;
          return (
            z.bindTexture(z.TEXTURE_2D, gt.tex),
            z.texImage2D(z.TEXTURE_2D, 0, z.RGBA, z.RGBA, z.UNSIGNED_BYTE, Ut),
            z.generateMipmap(z.TEXTURE_2D),
            z.texParameteri(
              z.TEXTURE_2D,
              z.TEXTURE_MIN_FILTER,
              z.LINEAR_MIPMAP_LINEAR,
            ),
            z.texParameteri(z.TEXTURE_2D, z.TEXTURE_WRAP_S, z.CLAMP_TO_EDGE),
            z.texParameteri(z.TEXTURE_2D, z.TEXTURE_WRAP_T, z.CLAMP_TO_EDGE),
            Object.assign(gt, {
              w: Ut.naturalWidth,
              h: Ut.naturalHeight,
              ready: !0,
              img: null,
            }),
            (St = (Rl = Ct[yt]) == null ? void 0 : Rl.querySelector("img")) ==
              null || St.style.setProperty("opacity", "0"),
            (j = !0),
            !0
          );
        }, "upload");
      let pt = [],
        b = 0,
        M = 0,
        j = !0;
      const ut = i(() => {
        const V = scrollHost.scrollTop;
        ((pt = Ct.map((K) => {
          const gt = K.getBoundingClientRect();
          return { x: gt.left, y: gt.top + V, w: gt.width, h: gt.height };
        })),
          (b = window.innerWidth),
          (M = window.innerHeight));
        const yt = Math.min(window.devicePixelRatio || 1, 2);
        ((L.width = Math.round(b * yt)),
          (L.height = Math.round(M * yt)),
          z.viewport(0, 0, L.width, L.height),
          (j = !0));
      }, "measure");
      ut();
      const r = new ResizeObserver(() => {
        (ut(), gl());
      });
      (r.observe(D.current), addEventListener("resize", ut));
      const _ = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let R = scrollHost.scrollTop,
        O = NaN,
        q = 0,
        tt = 0,
        X = !0,
        Qt = 0,
        st = performance.now();
      const xl = D.current;
      let ae = !1,
        ue = !0;
      const gl = i(() => {
          ae ||
            !ue ||
            ((ae = !0),
            (R = scrollHost.scrollTop),
            (st = performance.now()),
            (tt = requestAnimationFrame($e)));
        }, "wake"),
        We = new IntersectionObserver(
          ([V]) => {
            ((ue = V.isIntersecting), gl());
          },
          { rootMargin: "100px" },
        );
      (We.observe(xl), scrollHost.addEventListener("scroll", gl, { passive: !0 }));
      const $e = i(() => {
        if (!ue) {
          ae = !1;
          return;
        }
        const V = scrollHost.scrollTop,
          yt = _ ? 0 : df(Math.abs(V - R) / 34, 0, 1.2);
        ((R = V), (q += (yt - q) * 0.12));
        let K = q > 0.001;
        Xl(V) && (K = !0);
        const gt = Math.min(0.05, (performance.now() - st) / 1e3);
        st = performance.now();
        const Ut = 1 - Math.exp(-gt * 5);
        for (const St of vt)
          ((St.hover += (St.target - St.hover) * Ut),
            Math.abs(St.target - St.hover) > 0.002 && (K = !0));
        const Rl = 1 - Math.exp(-gt * 4.5);
        (pt.forEach((St, Cl) => {
          const bt = vt[Cl],
            Kt = St.y - V,
            De = Kt < M && Kt + St.h > 0,
            Ue = _ ? 1 : df(Math.min(M - Kt, Kt + St.h) / (M * 0.55), 0, 1);
          if (!De) {
            ((bt.goal = 0), (bt.grow = _ ? 1 : 0));
            return;
          }
          (bt.grow < 0 && (bt.goal = bt.grow = 1),
            (bt.goal = Math.max(bt.goal, X ? 1 : Ue)),
            (bt.grow += (bt.goal - bt.grow) * Rl),
            Math.abs(bt.goal - bt.grow) > 0.002 && (K = !0));
        }),
          _ ||
            (q > 0.12
              ? ((Qt = 0), X && E((X = !1)))
              : !X &&
                q < 0.04 &&
                (Qt || (Qt = performance.now()),
                performance.now() - Qt > 140 || !K ? E((X = !0)) : (K = !0))),
          (K || j || V !== O) &&
            ((j = !1),
            (O = V),
            z.clearColor(0, 0, 0, 0),
            z.clear(z.COLOR_BUFFER_BIT),
            z.uniform2f(Mt.u_view, b, M),
            z.uniform1f(Mt.u_bend, q * x.current.warp),
            pt.forEach((St, Cl) => {
              const bt = St.y - V;
              if (bt + St.h < -200 || bt > M + 200 || !vt[Cl].ready) return;
              const Kt = vt[Cl];
              (z.bindTexture(z.TEXTURE_2D, Kt.tex),
                z.uniform4f(Mt.u_rect, St.x, bt, St.w, St.h),
                z.uniform2f(Mt.u_image_size, Kt.w, Kt.h),
                z.uniform1f(Mt.u_hover, _ ? 0 : Kt.hover),
                z.uniform1f(Mt.u_grow, Math.max(0, Kt.grow)),
                z.uniform1f(Mt.u_radius, Math.min(16, St.w * 0.03)),
                z.drawArrays(z.TRIANGLES, 0, $t));
            })),
          K ? (tt = requestAnimationFrame($e)) : (ae = !1));
      }, "tick");
      return (
        gl(),
        () => {
          ((jl = !1),
            yl.forEach((V) => (V.onload = null)),
            cancelAnimationFrame(tt),
            We.disconnect(),
            r.disconnect(),
            scrollHost.removeEventListener("scroll", gl),
            removeEventListener("resize", ut),
            Gl.forEach((V) => V()),
            vt.forEach((V) => z.deleteTexture(V.tex)),
            z.deleteBuffer(Pt),
            z.deleteProgram(At),
            Yt.forEach((V) => z.deleteShader(V)),
            Ct.forEach((V) => {
              var yt;
              return (yt = V.querySelector("img")) == null
                ? void 0
                : yt.style.removeProperty("opacity");
            }));
        }
      );
    }, [A]),
    Z.jsxs("div", {
      className: `relative ${v}`,
      children: [
        Z.jsx("canvas", {
          ref: N,
          "aria-hidden": "true",
          className: `pointer-events-none fixed inset-0 z-0 size-full ${J ? "" : "hidden"}`,
        }),
        Z.jsx("ul", {
          ref: D,
          className:
            "relative z-10 grid grid-cols-1 gap-x-[clamp(0.75rem,1.6vw,1.5rem)] gap-y-[clamp(2.5rem,7vw,6rem)] sm:grid-cols-2",
          children: A.map((L, lt) => {
            const z = Z.jsxs(Z.Fragment, {
              children: [
                Z.jsx("div", {
                  "data-picture": !0,
                  className: "relative w-full posterLoad",
                  style: { aspectRatio: Y },
                  children: Z.jsx("img", {
                    src: L.src || undefined,
                    key: L.id,
                    onLoad: (e)=>e.currentTarget.parentElement.classList.add("posterReady"),
                    alt: L.alt,
                    loading: "lazy",
                    decoding: "async",
                    className:
                      "absolute inset-0 size-full rounded-[16px] object-cover transition-opacity duration-300",
                  }),
                }),
                Z.jsxs("p", {
                  className:
                    "relative mt-4 text-[clamp(1.25rem,2vw,1.75rem)] leading-tight font-medium tracking-[-0.02em]",
                  children: [
                    Z.jsx("svg", {
                      "aria-hidden": "true",
                      viewBox: "0 0 20 20",
                      className:
                        "absolute top-1/2 left-0 h-[0.8em] w-[0.8em] -translate-x-2 -translate-y-1/2 opacity-0 transition-[opacity,translate] duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100",
                      children: Z.jsx("path", {
                        d: "M2 10h15M11 4l6 6-6 6",
                        fill: "none",
                        stroke: "currentColor",
                        strokeWidth: "1.8",
                      }),
                    }),
                    Z.jsx("span", {
                      className:
                        "inline-block transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[1.15em] group-focus-visible:translate-x-[1.15em]",
                      children: Z.jsx(fv, { text: L.title, shown: U }),
                    }),
                  ],
                }),
                L.meta &&
                  Z.jsx("p", {
                    className: "mt-1.5 text-[14px] leading-5 opacity-70",
                    children: Z.jsx(sv, { text: L.meta, shown: U }),
                  }),
              ],
            });
            return Z.jsx(
              "li",
              {
                children: L.href
                  ? Z.jsx("a", {
                      "data-card": !0,
                      href: L.href,onClick:e=>{e.preventDefault();L.open()},
                      className:
                        "group block rounded-[16px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current",
                      children: z,
                    })
                  : Z.jsx("div", {
                      "data-card": !0,
                      className: "group",
                      children: z,
                    }),
              },
              L.src + lt,
            );
          }),
        }),
      ],
    })
  );
}
i(rv, "WarpGrid");
export default rv;
