const fs = require('node:fs/promises')
const { parse } = require('exifr')
const entries = new Map()
const text = (value) =>
  typeof value === 'string' ? value.trim().slice(0, 90) : ''
function photoDetails(tags = {}, mtime = 0) {
  const date = tags?.DateTimeOriginal || tags?.CreateDate
  const captured = date instanceof Date ? date.getTime() : NaN
  const { latitude: lat, longitude: lon } = tags || {}
  const place = [text(tags?.City), text(tags?.Country)]
    .filter(Boolean)
    .join(', ')
  const gps =
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
      ? Math.abs(lat).toFixed(2) +
        '° ' +
        (lat < 0 ? 'S' : 'N') +
        ' · ' +
        Math.abs(lon).toFixed(2) +
        '° ' +
        (lon < 0 ? 'W' : 'E')
      : ''
  return {
    mtime,
    taken: Number.isFinite(captured) ? captured : mtime,
    location: place || gps,
  }
}
async function indexPhoto(file, id) {
  const stat = await fs.stat(file).catch(() => null)
  if (!stat) return {}
  const mtime = stat.mtimeMs
  const cached = entries.get(id)
  if (cached?.mtime === mtime) return cached
  let tags
  if (/\.(?:jpe?g|png|webp|avif)$/i.test(file)) {
    let stream
    try {
      stream = await fs.open(file, 'r')
      const buf = Buffer.allocUnsafe(Math.min(stat.size, 128 * 1024))
      const { bytesRead } = await stream.read(buf, 0, buf.length, 0)
      tags = await parse(buf.subarray(0, bytesRead), {
        exif: ['DateTimeOriginal', 'CreateDate'],
        gps: true,
        iptc: ['City', 'Country'],
        ifd0: false,
        interop: false,
        thumbnail: false,
        translateKeys: true,
      })
    } catch {
    } finally {
      await stream?.close().catch(() => {})
    }
  }
  const details = photoDetails(tags, mtime)
  if (entries.size >= 30000) entries.delete(entries.keys().next().value)
  entries.set(id, details)
  return details
}
module.exports = { photoDetails, indexPhoto }
