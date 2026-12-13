// The archive never modifies the source. The caller may recycle it after verification.
const fs = require('node:fs/promises'),
  path = require('node:path'),
  crypto = require('node:crypto')
const derive = require('node:util').promisify(crypto.scrypt)
const BLOCK = 1024 * 1024
async function kdf(secret, salt) {
  return derive(secret, salt, 32, {
    N: 65536,
    r: 8,
    p: 1,
    maxmem: 128 * 1024 * 1024,
  })
}
function seal(key, data, context) {
  const iv = crypto.randomBytes(12),
    c = crypto.createCipheriv('aes-256-gcm', key, iv)
  c.setAAD(Buffer.from(context))
  const body = Buffer.concat([c.update(data), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body])
}
function open(key, data, context) {
  const c = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
  c.setAuthTag(data.subarray(12, 28))
  c.setAAD(Buffer.from(context))
  return Buffer.concat([c.update(data.subarray(28)), c.final()])
}
async function wrap(key, secret) {
  const salt = crypto.randomBytes(16)
  return Buffer.concat([
    salt,
    seal(await kdf(secret, salt), key, 'master-key'),
  ]).toString('base64')
}
async function unwrap(encoded, secret) {
  const buf = Buffer.from(encoded, 'base64')
  return open(
    await kdf(secret, buf.subarray(0, 16)),
    buf.subarray(16),
    'master-key',
  )
}
class Vault {
  constructor(dir) {
    this.dir = dir
    this.index = path.join(dir, 'vault.json')
    this.session = 0
    this.lock()
    this.retry = 0
    this.fail = 0
  }
  lock() {
    this.session++
    this.key?.fill(0)
    this.key = null
    this.files = []
  }
  async exists() {
    try {
      await fs.stat(this.index)
      return true
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
      return false
    }
  }
  async persist(key, files, slots, initial = false) {
    const data = JSON.stringify({
      ...slots,
      list: seal(key, Buffer.from(JSON.stringify(files)), 'index').toString(
        'base64',
      ),
    })
    const tmp = this.index + '.tmp'
    await fs.writeFile(tmp, data)
    if (initial && (await this.exists())) throw Error('exists')
    await fs.rename(tmp, this.index)
  }
  async login(mode, pass, recovery) {
    const generation = this.session
    if (Date.now() < this.retry) throw Error('wait')
    let key, slots, files, code
    if (mode === 'create') {
      if (await this.exists()) throw Error('exists')
      await fs.mkdir(this.dir, { recursive: true })
      key = crypto.randomBytes(32)
      files = []
    } else {
      const meta = JSON.parse(await fs.readFile(this.index, 'utf8'))
      try {
        key = await unwrap(
          mode === 'recover' ? meta.recovery : meta.pass,
          mode === 'recover' ? recovery.trim().toLowerCase() : pass,
        )
        files = JSON.parse(
          open(key, Buffer.from(meta.list, 'base64'), 'index').toString(),
        )
        slots = { pass: meta.pass, recovery: meta.recovery }
      } catch (e) {
        this.retry = Date.now() + Math.min(60000, 500 * 2 ** this.fail++)
        throw Error('invalid')
      }
    }
    if (mode === 'create' || mode === 'recover') {
      if (pass.length < 10) throw Error('short')
      code = crypto.randomBytes(20).toString('hex')
      slots = { pass: await wrap(key, pass), recovery: await wrap(key, code) }
      if (generation !== this.session) throw Error('locked')
      await this.persist(key, files, slots, mode === 'create')
    }
    if (generation !== this.session) throw Error('locked')
    this.fail = 0
    this.key = key
    this.files = files
    this.slots = slots
    return { files, code }
  }
  async add(file, mime, progress) {
    if (!this.key) throw Error('locked')
    const generation = this.session,
      id = crypto.randomUUID(),
      src = await fs.open(file, 'r')
    const dest = path.join(this.dir, id + '.bin')
    let target,
      committed = false
    try {
      const { size } = await src.stat()
      if (!size) throw Error('empty')
      target = await fs.open(dest, 'wx+')
      const original = crypto.createHash('sha256')
      for (let pos = 0, i = 0; pos < size; pos += BLOCK, i++) {
        if (generation !== this.session) throw Error('locked')
        const buf = Buffer.alloc(Math.min(size - pos, BLOCK))
        if ((await src.read(buf, 0, buf.length, pos)).bytesRead !== buf.length)
          throw Error('read')
        original.update(buf)
        const chunk = seal(this.key, buf, id + ':' + size + ':' + i)
        if ((await target.write(chunk)).bytesWritten !== chunk.length)
          throw Error('write')
        if (i % 8 === 0) progress(Math.floor((75 * pos) / size))
      }
      await target.sync()
      const verified = crypto.createHash('sha256')
      for (let pos = 0, i = 0; pos < size; pos += BLOCK, i++) {
        const chunk = Buffer.alloc(Math.min(BLOCK, size - pos) + 28)
        if (
          (await target.read(chunk, 0, chunk.length, i * (BLOCK + 28)))
            .bytesRead !== chunk.length
        )
          throw Error('read')
        if (generation !== this.session) throw Error('locked')
        verified.update(open(this.key, chunk, id + ':' + size + ':' + i))
        if (i % 8 === 0) progress(75 + Math.floor((25 * pos) / size))
      }
      if (!verified.digest().equals(original.digest())) throw Error('verify')
      if (generation !== this.session) throw Error('locked')
      const files = [
        ...this.files,
        { id, title: path.basename(file), size, mime },
      ]
      await this.persist(this.key, files, this.slots)
      committed = true
      if (generation === this.session) this.files = files
      return this.files
    } finally {
      await src.close()
      await target?.close()
      if (target && !committed) await fs.unlink(dest).catch(() => {})
    }
  }
  async restore(id, dest, progress = () => {}) {
    const file = this.files.find((f) => f.id === id)
    if (!this.key || !file) throw Error('locked')
    const generation = this.session
    const out = await fs.open(dest, 'wx+')
    let verified = false
    try {
      let size = 0
      const expected = crypto.createHash('sha256')
      for await (const chunk of this.response(id).body) {
        if (generation !== this.session) throw Error('locked')
        if ((await out.write(chunk)).bytesWritten !== chunk.length)
          throw Error('write')
        expected.update(chunk)
        size += chunk.length
        progress(Math.floor((80 * size) / file.size))
      }
      if (size !== file.size) throw Error('size')
      await out.sync()
      const actual = crypto.createHash('sha256')
      for (let pos = 0; pos < size; pos += BLOCK) {
        const buf = Buffer.alloc(Math.min(BLOCK, size - pos))
        if ((await out.read(buf, 0, buf.length, pos)).bytesRead !== buf.length)
          throw Error('read')
        actual.update(buf)
        progress(80 + Math.floor((20 * pos) / size))
      }
      if (!actual.digest().equals(expected.digest())) throw Error('verify')
      if (generation !== this.session) throw Error('locked')
      verified = true
    } finally {
      await out.close()
      if (!verified) await fs.unlink(dest).catch(() => {})
    }
    if (generation !== this.session) throw Error('locked')
    const remaining = this.files.filter((f) => f.id !== id)
    await this.persist(this.key, remaining, this.slots)
    if (generation === this.session) this.files = remaining
    await fs.unlink(path.join(this.dir, id + '.bin'))
    return this.files
  }
  async reset() {
    this.lock()
    const names = await fs.readdir(this.dir)
    for (const name of names) {
      if (
        /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\.bin$/i.test(name) ||
        name === 'vault.json.tmp'
      )
        await fs.unlink(path.join(this.dir, name))
    }
    await fs.unlink(this.index)
    this.retry = this.fail = 0
  }
  response(id, range) {
    const file = this.files.find((f) => f.id === id)
    if (!this.key || !file) return new Response(null, { status: 403 })
    const { size, mime } = file,
      match = /^bytes=(\d+)-(\d*)$/.exec(range || '')
    let start = Number(match?.[1] || 0),
      end = Math.min(size - 1, Number(match?.[2] || size - 1))
    if (start > end) return new Response(null, { status: 416 })
    const headers = {
      'Content-Type': mime,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
    }
    if (match)
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
    const generation = this.session
    let i = Math.floor(start / BLOCK)
    const body = new ReadableStream({
      pull: async (c) => {
        const f = await fs.open(path.join(this.dir, id + '.bin'), 'r')
        try {
          const pos = i * BLOCK,
            buf = Buffer.alloc(Math.min(size - pos, BLOCK) + 28)
          const { bytesRead } = await f.read(
            buf,
            0,
            buf.length,
            i * (BLOCK + 28),
          )
          if (generation !== this.session || bytesRead !== buf.length)
            throw Error('locked')
          const block = open(this.key, buf, id + ':' + size + ':' + i)
          c.enqueue(
            block.subarray(
              Math.max(0, start - pos),
              Math.min(BLOCK, end + 1 - pos),
            ),
          )
          if (++i * BLOCK > end) c.close()
        } finally {
          await f.close()
        }
      },
    })
    return new Response(body, { headers, status: match ? 206 : 200 })
  }
}
module.exports = { Vault }
