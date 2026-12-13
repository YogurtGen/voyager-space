/*! MIT · Copyright (c) ReactHive · Adapted from the public preview https://cdn.21st.dev/reacthive/popup-cards/default/bundle.1796968684612-223ec59f-7097-41a8-9fd8-f983fda21cab.html · see THIRD_PARTY.md */
import * as Mt from "react";import * as el from "react/jsx-runtime";const f=fn=>fn;
const De = f((M, x = 0, B = 1) => Math.min(B, Math.max(x, M)), "clamp");
function ny({
  children: M,
  order: x = "left",
  angle: B = 82,
  stagger: h = 0.16,
  bounce: G = 0.5,
  span: Y = 0.5,
  dim: k = 0.45,
  className: ol = "",
  style: H,
}) {
  const T = Mt.useRef(null),
    p = Mt.useRef({
      order: x,
      angle: B,
      stagger: h,
      bounce: G,
      span: Y,
      dim: k,
    });
  return (
    Mt.useEffect(() => {
      p.current = {
        order: x,
        angle: B,
        stagger: h,
        bounce: G,
        span: Y,
        dim: k,
      };
    }),
    Mt.useEffect(() => {
      const $ = T.current, scrollHost = $.closest("main"),
        ll = document.body.classList.contains("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
      let Al = [],
        Ol = 0,
        Vl = performance.now(),
        hl = { x: -1e4, y: -1e4 };
      const Il = f(() => {
          const rl = [...$.children].filter(
            (O) => O instanceof HTMLElement && !O.hasAttribute("data-still"),
          );
          rl.forEach((O) => (O.style.transform = "none"));
          const vl = $.getBoundingClientRect(),
            Kl = rl.map((O) => O.getBoundingClientRect()),
            { order: lt } = p.current,
            gl = Kl.map(
              (O) => (O.left + O.width / 2 - vl.left) / Math.max(1, vl.width),
            ),
            S = rl.map(
              (O, U) => ((U * 7 + 3) % rl.length) / Math.max(1, rl.length - 1),
            );
          ((Al = rl.map((O, U) => {
            const C = Al.find((z) => z.el === O),
              o =
                lt === "center"
                  ? Math.abs(gl[U] - 0.5) * 2
                  : lt === "random"
                    ? S[U]
                    : gl[U];
            return {
              el: O,
              top: Kl[U].top + scrollHost.scrollTop,
              left: Kl[U].left + window.scrollX,
              w: Kl[U].width,
              h: Kl[U].height,
              delay: o,
              side: gl[U] < 0.5 ? -1 : 1,
              x: (C == null ? void 0 : C.x) ?? (ll ? 1 : 0),
              v: (C == null ? void 0 : C.v) ?? 0,
              lx: (C == null ? void 0 : C.lx) ?? 0,
              ly: (C == null ? void 0 : C.ly) ?? 0,
            };
          })),
            rl.forEach((O) => {
              ((O.style.transformOrigin = "50% 100%"),
                (O.style.willChange = "transform"),
                (O.style.backfaceVisibility = "hidden"));
            }),
            ($.style.perspective = `${Math.max(900, vl.width * 1.2)}px`));
        }, "measure"),
        ot = f((rl) => {
          const vl = Math.min(0.05, (rl - Vl) / 1e3);
          Vl = rl;
          const {
              angle: Kl,
              stagger: lt,
              bounce: gl,
              span: S,
              dim: O,
            } = p.current,
            U = scrollHost.getBoundingClientRect().bottom,
            viewportHeight = scrollHost.clientHeight,
            C = 150,
            o = 2 * Math.sqrt(C) * (1 - gl * 0.62);
          let z = 0,
            D = !1;
          for (const _ of Al) {
            const q = _.top + _.h * 0.3 - scrollHost.scrollTop,
              F = (U - q) / (viewportHeight * S),
              Z = ll ? 1 : De(F * (1 + lt * 2) - _.delay * lt * 2);
            if (ll) _.x = 1;
            else {
              (Math.abs(Z - _.x) > 0.001 || Math.abs(_.v) > 0.001) && (D = !0);
              for (let Oa = 0, Da = Math.ceil(vl / 0.008); Oa < Da; Oa++) {
                const bu = vl / Da;
                ((_.v += (C * (Z - _.x) - o * _.v) * bu), (_.x += _.v * bu));
              }
            }
            const Ul = De(_.x, -0.1, 1.2);
            z += De(Ul) / Math.max(1, Al.length);
            const nl = _.left - window.scrollX,
              dt = _.top - scrollHost.scrollTop,
              Xu =
                Ul > 0.9 &&
                hl.x > nl &&
                hl.x < nl + _.w &&
                hl.y > dt &&
                hl.y < dt + _.h,
              Su = Xu ? ((hl.x - nl) / _.w) * 2 - 1 : 0,
              ju = Xu ? ((hl.y - dt) / _.h) * 2 - 1 : 0;
            Math.abs(Su - _.lx) + Math.abs(ju - _.ly) > 0.001 && (D = !0);
            const Qu = 1 - Math.exp(-vl * 7);
            ((_.lx += (Su - _.lx) * Qu), (_.ly += (ju - _.ly) * Qu));
            const wt = 1 - Ul,
              Cn = Kl * wt - _.ly * 5,
              Vn = _.side * 10 * wt + _.lx * 6,
              rt = _.side * -3 * wt,
              Ln = _.h * 0.35 * De(wt);
            ((_.el.style.transform = `translateY(${Ln.toFixed(1)}px) rotateX(${Cn.toFixed(2)}deg) rotateY(${Vn.toFixed(2)}deg) rotateZ(${rt.toFixed(2)}deg)`),
              (_.el.style.filter =
                O > 0
                  ? `brightness(${(1 - O * (1 - De(Ul))).toFixed(3)})`
                  : ""));
          }
          ($.style.setProperty("--rise", z.toFixed(3)),
            Ll && D && !ll ? (Ol = requestAnimationFrame(ot)) : (zl = !1));
        }, "frame");
      let zl = !1,
        Ll = !0;
      const L = f(() => {
          zl ||
            !Ll ||
            ((zl = !0),
            (Vl = performance.now()),
            (Ol = requestAnimationFrame(ot)));
        }, "wake"),
        Xl = new IntersectionObserver(
          ([rl]) => {
            ((Ll = rl.isIntersecting), L());
          },
          { rootMargin: "200px" },
        );
      (Xl.observe($), scrollHost.addEventListener("scroll", L, { passive: !0 }));
      let ql = 0;
      const jl = new ResizeObserver(() => {
        (clearTimeout(ql),
          (ql = window.setTimeout(() => {
            (Il(), L());
          }, 100)));
      });
      (jl.observe($),
        Il(),
        document.fonts.ready.then(Il),
        window.addEventListener("load", Il),
        L());
      const Pl = f((rl) => {
          ((hl = { x: rl.clientX, y: rl.clientY }), L());
        }, "onMove"),
        Nt = f(() => {
          ((hl = { x: -1e4, y: -1e4 }), L());
        }, "onLeave");
      return (
        $.addEventListener("pointermove", Pl),
        $.addEventListener("pointerleave", Nt),
        () => {
          (cancelAnimationFrame(Ol),
            Xl.disconnect(),
            scrollHost.removeEventListener("scroll", L),
            clearTimeout(ql),
            jl.disconnect(),
            $.removeEventListener("pointermove", Pl),
            $.removeEventListener("pointerleave", Nt),
            window.removeEventListener("load", Il));
        }
      );
    }, []),
    el.jsx("div", {
      ref: T,
      className: ol,
      style: { perspectiveOrigin: "50% -40%", "--rise": 0, ...H },
      children: M,
    })
  );
}
f(ny, "PopupCards");
export default ny;
