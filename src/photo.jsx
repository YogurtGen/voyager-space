import React, { useState as S, useEffect as E, useRef as R } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  X,
  Crop,
  Download,
  RotateCcw,
} from 'lucide-react'
const api = window.voyager
async function picture(src, paper = false) {
  const img = new Image()
  img.src = src
  await img.decode()
  const c = document.createElement('canvas')
  const scale = Math.min(1, 5000 / Math.max(img.width, img.height))
  c.width = img.width * scale
  c.height = img.height * scale
  const ctx = c.getContext('2d')
  if (paper) {
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, c.width, c.height)
  }
  ctx.drawImage(img, 0, 0, c.width, c.height)
  return c
}
async function encode(c, type = 'png') {
  const blob = await new Promise((r) => c.toBlob(r, 'image/' + type, 0.94))
  return new Uint8Array(await blob.arrayBuffer())
}
export async function exportPDF(items) {
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  for (const item of items) {
    const photo = await pdf.embedJpg(
      await encode(await picture(item.src, true), 'jpeg'),
    )
    const page = pdf.addPage([595, 842]),
      r = Math.min(565 / photo.width, 812 / photo.height)
    const width = photo.width * r,
      height = photo.height * r
    page.drawImage(photo, {
      x: (595 - width) / 2,
      y: (842 - height) / 2,
      width,
      height,
    })
  }
  return api.save('Voyager', 'pdf', await pdf.save())
}
export async function pdfImages(t) {
  const data = await api.pdf()
  if (!data) return
  const pdfjs = await import('/pdf.min.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    '/pdf.worker.min.mjs',
    location.href,
  ).href
  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    isEvalSupported: false,
  })
  const items = []
  try {
    const doc = await task.promise
    if (doc.numPages > 40) throw Error('40 pages')
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i),
        base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({
        scale: Math.min(2, 2400 / Math.max(base.width, base.height)),
      })
      const c = document.createElement('canvas')
      c.width = viewport.width
      c.height = viewport.height
      await page.render({ canvasContext: c.getContext('2d'), viewport }).promise
      const bytes = await encode(c)
      items.push({
        id: 'pdf' + i,
        type: 'photo',
        title: t('Page ', 'Halaman ') + i,
        bytes,
        src: URL.createObjectURL(new Blob([bytes], { type: 'image/png' })),
      })
      page.cleanup()
    }
    return items
  } finally {
    await task.destroy()
  }
}
export function PhotoEditor({
  details,
  photo,
  t,
  close,
  edit,
  setEdit,
  cyclePhoto,
  toast,
}) {
  const c = R(),
    [src, source] = S(),
    [rot, rotate] = S(0),
    [contrast, change] = S(100),
    [mono, gray] = S(false),
    [box, crop] = S([0, 0, 1, 1]),
    [zoom, setZoom] = S(1),
    start = R()
  const reset = () => {
    crop([0, 0, 1, 1])
    rotate(0)
    change(100)
    gray(false)
    setZoom(1)
  }
  E(() => {
    reset()
    if (edit)
      picture(photo.src)
        .then(source)
        .catch(() => toast(t('Cannot load photo', 'Gagal memuat foto')))
  }, [photo, edit])
  E(() => {
    if (!src || !edit) return
    const out = c.current,
      ctx = out.getContext('2d')
    out.width = rot % 2 ? src.height : src.width
    out.height = rot % 2 ? src.width : src.height
    ctx.translate(out.width / 2, out.height / 2)
    ctx.rotate((rot * Math.PI) / 2)
    ctx.filter = 'contrast(' + contrast + '%) grayscale(' + (mono ? 1 : 0) + ')'
    ctx.drawImage(src, -src.width / 2, -src.height / 2)
  }, [src, rot, contrast, mono, edit])
  const point = (e) => {
    const r = e.target.getBoundingClientRect()
    return [(e.clientX - r.x) / r.width, (e.clientY - r.y) / r.height].map(
      (n) => Math.min(1, Math.max(0, n)),
    )
  }
  const save = async () => {
    const out = document.createElement('canvas'),
      w = c.current.width,
      h = c.current.height
    out.width = Math.max(1, box[2] * w)
    out.height = Math.max(1, box[3] * h)
    out.getContext('2d').drawImage(c.current, -box[0] * w, -box[1] * h)
    try {
      if (await api.save(photo.title + '-edit', 'png', await encode(out)))
        toast(t('Copy saved', 'Salinan disimpan'))
    } catch {
      toast(t('Use a new file name', 'Pilih nama baru'))
    }
  }
  return (
    <div className="photo shade">
      <div className="top">
        <b>{photo.title}</b>
        {photo.id && !edit && (
          <button onClick={() => details(photo)}>
            {t('Edit details', 'Edit detail')}
          </button>
        )}
        <button onClick={close}>
          <X />
        </button>
      </div>
      <div className="photoArea">
        {edit ? (
          <div className="crop">
            <canvas
              ref={c}
              onPointerDown={(e) => {
                start.current = point(e)
                e.target.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                if (!e.target.hasPointerCapture(e.pointerId)) return
                const [x, y] = start.current,
                  [u, v] = point(e)
                if (Math.abs(x - u) > 0.01 && Math.abs(y - v) > 0.01)
                  crop([
                    Math.min(x, u),
                    Math.min(y, v),
                    Math.abs(x - u),
                    Math.abs(y - v),
                  ])
              }}
            />
            <div
              style={{
                left: box[0] * 100 + '%',
                top: box[1] * 100 + '%',
                width: box[2] * 100 + '%',
                height: box[3] * 100 + '%',
              }}
            />
          </div>
        ) : (
          <img
            src={photo.src}
            style={{ transform: 'scale(' + zoom + ')' }}
            onWheel={(e) =>
              setZoom(Math.max(0.2, Math.min(6, zoom - e.deltaY * 0.002)))
            }
          />
        )}
      </div>
      <div className="buttons">
        {edit ? (
          <>
            <small>{t('Drag to crop', 'Seret untuk memotong')}</small>
            <button
              onClick={() => {
                rotate(rot + 1)
                crop([0, 0, 1, 1])
              }}
            >
              <RotateCw />
            </button>
            <button
              className="pill"
              onClick={() => {
                gray(!mono)
                change(mono ? 100 : 163)
              }}
            >
              {t('Paper', 'Kertas')}
            </button>
            <label>
              {t('Contrast', 'Kontras')}{' '}
              <input
                type="range"
                min="40"
                max="250"
                value={contrast}
                onChange={(e) => change(+e.target.value)}
              />
            </label>
            <button onClick={reset}>
              <RotateCcw />
            </button>
            <button className="pill primary" onClick={save}>
              <Download />
              PNG
            </button>
            <button onClick={() => setEdit(false)}>
              {t('Back', 'Kembali')}
            </button>
          </>
        ) : (
          <>
            {!photo.bytes && (
              <button onClick={() => cyclePhoto(-1)}>
                <ChevronLeft />
              </button>
            )}
            <button className="pill" onClick={() => setEdit(true)}>
              <Crop />
              {t('Edit', 'Ubah')}
            </button>
            <button className="pill" onClick={() => setZoom(1)}>
              {Math.round(zoom * 100)}%
            </button>
            {!photo.bytes && (
              <button onClick={() => cyclePhoto(1)}>
                <ChevronRight />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
