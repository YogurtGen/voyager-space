const { parse } = require('yaml')

const stamp = (ms) =>
  String(Math.floor(ms / 60000)).padStart(2, '0') +
  ':' +
  String(Math.floor(ms / 1000) % 60).padStart(2, '0') +
  '.' +
  String(ms % 1000).padStart(3, '0')

// Keep the original line's spaces and punctuation even if the source splits
// syllables or puts spaces on the previous token. Never invent a word time.
function timedText(line, text, limit) {
  if (!Array.isArray(line.words) || !line.words.length) return
  let at = -1,
    offset = 0,
    result = ''
  for (const word of line.words) {
    if (typeof word?.text !== 'string') return
    const part = word.text.trim()
    if (!part) continue
    const ms = word.start_ms
    if (
      !Number.isSafeInteger(ms) ||
      ms < 0 ||
      ms < at ||
      ms > limit ||
      ms < line.start_ms - 250
    )
      return
    at = ms
    while (offset < text.length && /\s/.test(text[offset]))
      result += text[offset++]
    if (!text.startsWith(part, offset)) return
    result += '<' + stamp(ms) + '>' + part
    offset += part.length
  }
  if (offset === text.length) return result
}

function enhancedLrc(record) {
  const raw = record.lyricsfile
  if (
    typeof raw !== 'string' ||
    raw.length > 600000 ||
    record.hasWordSync === false
  )
    return
  let lines
  try {
    lines = parse(raw, {
      maxAliasCount: 0,
      resolveKnownTags: false,
      logLevel: 'silent',
    })?.lines
  } catch {
    return
  }
  if (!Array.isArray(lines) || lines.length > 4000) return
  const limit = (Number(record.duration) || 86400) * 1000 + 1000
  const out = []
  let timed = 0,
    total = 0,
    previous = -1
  for (const line of lines) {
    const ms = line?.start_ms
    if (
      !Number.isSafeInteger(ms) ||
      ms < 0 ||
      ms < previous ||
      ms > limit ||
      typeof line.text !== 'string'
    )
      return
    previous = ms
    const text = line.text.replace(/[\r\n]+/g, ' ').trim()
    const words = text && timedText(line, text, limit)
    if (text) total++
    if (words) timed++
    out.push('[' + stamp(ms) + ']' + (words || text))
  }
  const lrc = out.join('\n')
  if (timed && timed >= total / 2 && lrc.length <= 150000) return lrc
}
module.exports = { enhancedLrc }
