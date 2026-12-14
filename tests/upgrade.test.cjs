const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { createTrail } = require('../src/shuffle.cjs')
const { installerFor, downloadInstaller } = require('../src/updates.cjs')

test('shuffle follows actual play order on back and forward, ignoring removed songs', () => {
  const list = ['a', 'b', 'c', 'd'].map((id) => ({ id }))
  const trail = createTrail()
  let index = 0
  const step = (n) => (index = trail.step(list, index, n, () => 0.5))
  assert.equal(step(-1), 0)
  assert.equal(step(1), 2)
  assert.equal(step(1), 0)
  assert.equal(step(-1), 2)
  assert.equal(step(-1), 0)
  assert.equal(step(1), 2)
  assert.equal(step(1), 0)
  list.splice(2, 1)
  assert.equal(step(-1), 0)
  trail.clear()
  assert.equal(step(-1), 0)
})
const payload = Buffer.from('verified test bytes')
const file = {
  name: 'Voyager-Space-Setup-0.10.0-x64.exe',
  state: 'uploaded',
  size: payload.length,
  digest: 'sha256:' + createHash('sha256').update(payload).digest('hex'),
  browser_download_url: 'https://example.org/',
}
const release = {
  tag_name: 'v0.10.0',
  draft: false,
  prerelease: false,
  assets: [file],
}
test('updates accept only newer stable versions and expected GitHub setup assets', () => {
  assert.equal(
    installerFor(release, '0.9.2').url,
    'https://github.com/YogurtGen/voyager-space/releases/download/v0.10.0/' +
      file.name,
  )
  for (const v of ['0.10.0', '1.0.0'])
    assert.equal(installerFor(release, v), null)
  assert.equal(installerFor({ ...release, prerelease: true }, '0.1.0'), null)
  for (const change of [
    { name: 'wrong.exe' },
    { state: 'open' },
    { size: -5 },
    { digest: null },
  ])
    assert.throws(() =>
      installerFor({ ...release, assets: [{ ...file, ...change }] }, '0.1.0'),
    )
})
test('installer only becomes executable after full length and SHA-256 match', async (t) => {
  const root = await fs.mkdtemp(path.resolve('tests/transfer-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const asset = installerFor(release, '0.1.0')
  let content
  t.mock.method(global, 'fetch', async () => new Response(content))
  for (content of [
    Buffer.alloc(payload.length),
    payload.subarray(1),
    Buffer.alloc(400),
  ]) {
    await assert.rejects(downloadInstaller(asset, root, () => {}))
    assert.deepEqual(await fs.readdir(root), [])
  }
  content = payload
  const saved = await downloadInstaller(asset, root, () => {})
  assert.deepEqual(await fs.readFile(saved), payload)
})
