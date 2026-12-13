import { createElement as h, useLayoutEffect, useRef, memo } from 'react'
import fontUrl from '@fontsource-variable/oswald/files/oswald-latin-wght-normal.woff2'

// SVG textPaths are expensive to repaint under continuously changing perspective.
// Bake the exact local paths and lettering once per mounted disc at 2x resolution.
let font
function embeddedFont() {
  return (font ??= fetch(fontUrl)
    .then((res) => res.blob())
    .then(
      (blob) =>
        new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.onerror = reject
          reader.readAsDataURL(blob)
        }),
    ))
}
export const DiscArt = memo(
  function DiscArt({ children }) {
    const source = useRef(null),
      canvas = useRef(null)
    useLayoutEffect(() => {
      let cancel = false
      const fallback = source.current,
        surface = canvas.current
      const art = [...fallback.querySelectorAll('svg')]
        .map((svg) => new XMLSerializer().serializeToString(svg))
        .join('')
      async function paint() {
        const url = await embeddedFont()
        if (cancel) return
        const xml =
          '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 200 200" font-family="Oswald, Impact, sans-serif"><style>@font-face{font-family:Oswald;font-weight:200 700;src:url(' +
          url +
          ') format("woff2")}</style>' +
          art +
          '</svg>'
        const img = new Image()
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml)
        await img.decode()
        if (cancel) return
        surface.getContext('2d').drawImage(img, 0, 0)
        surface.hidden = false
        fallback.hidden = true
      }
      paint().catch(() => {
        if (!cancel) fallback.hidden = false
      })
      return () => {
        cancel = true
      }
    }, [])
    return h(
      'span',
      { className: 'discArt' },
      h('span', { ref: source }, children),
      h('canvas', { width: 800, height: 800, ref: canvas, hidden: true }),
    )
  },
  (p, n) => p.item === n.item && p.number === n.number,
)
