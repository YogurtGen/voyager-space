const fs = require('node:fs/promises')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { pipeline } = require('node:stream/promises')
const repo = 'YogurtGen/voyager-space'
const versionPattern = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/

function newer(tag, current) {
  const a = versionPattern.exec(tag),
    b = versionPattern.exec(current)
  if (!a || !b) throw Error('version')
  for (let i = 1; i <= 3; i++) if (+a[i] !== +b[i]) return +a[i] > +b[i]
  return false
}

function installerFor(release, current) {
  const tag = release.tag_name
  if (
    release.draft !== false ||
    release.prerelease !== false ||
    !newer(tag, current)
  )
    return null
  const version = tag.replace(/^v/, '')
  const name = 'Voyager-Space-Setup-' + version + '-x64.exe'
  const file = release.assets.find(
    (a) => a.name === name && a.state === 'uploaded',
  )
  if (
    !file ||
    !Number.isSafeInteger(file.size) ||
    file.size < 1 ||
    file.size > 1024 ** 3 ||
    !/^sha256:[a-f0-9]{64}$/.test(file.digest)
  )
    throw Error('asset')
  return {
    version,
    name,
    size: file.size,
    digest: file.digest,
    url:
      'https://github.com/' + repo + '/releases/download/' + tag + '/' + name,
  }
}
async function latest(current) {
  const response = await fetch(
    'https://api.github.com/repos/' + repo + '/releases/latest',
    {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Voyager-Space/' + current,
      },
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
    },
  )
  if (!response.ok) throw Error('network')
  return installerFor(await response.json(), current)
}

async function downloadInstaller(asset, temp, progress) {
  const dir = await fs.mkdtemp(path.join(temp, 'Voyager-setup-'))
  const partial = path.join(dir, 'setup.part')
  const file = path.join(dir, asset.name)
  try {
    const signal = AbortSignal.timeout(15 * 60 * 1000)
    const response = await fetch(asset.url, { signal })
    if (!response.ok || !response.body) throw Error('network')
    const hash = createHash('sha256')
    let size = 0,
      percent = -1
    const handle = await fs.open(partial, 'wx')
    try {
      await pipeline(
        response.body,
        async function* (chunks) {
          for await (const chunk of chunks) {
            size += chunk.length
            if (size > asset.size) throw Error('size')
            hash.update(chunk)
            const next = Math.floor((100 * size) / asset.size)
            if (next !== percent) progress((percent = next))
            yield chunk
          }
        },
        handle.createWriteStream(),
        { signal },
      )
    } finally {
      await handle.close()
    }
    if (size !== asset.size || 'sha256:' + hash.digest('hex') !== asset.digest)
      throw Error('integrity')
    await fs.rename(partial, file)
    return file
  } catch (e) {
    await fs.unlink(partial).catch(() => {})
    await fs.rmdir(dir).catch(() => {})
    throw e
  }
}
module.exports = { latest, installerFor, downloadInstaller }
