const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs/promises'),
  path = require('node:path')
const { Vault } = require('../src/vault.cjs')
const {
  parseLyrics,
  paperWordTimes,
  candidate,
  demo,
  playlistFile,
  groups,
  songCollection,
} = require('../src/library.cjs')
test('Catalogue puts the selected song first, including tracks without artists', () => {
  const songs = demo.filter((v) => v.type === 'song')
  const chosen = songCollection(songs[4], songs)
  assert.equal(chosen.title, 'Nora North')
  assert.deepEqual(chosen.items, [songs[4], songs[1]])
  const untagged = { id: 'local', title: 'Untitled', type: 'song' }
  assert.deepEqual(songCollection(untagged, songs).items, [untagged])
})
test('LRC preserves multiple timestamps and line offsets', () => {
  assert.deepEqual(
    parseLyrics('[offset:+80]\n[00:10.08][00:12.08]Line\n[ar:test]'),
    [
      { at: 10, text: 'Line' },
      { at: 12, text: 'Line' },
    ],
  )
})
test('Enhanced LRC preserves word times across offsets, syllables and repeated lines', () => {
  const cues = parseLyrics(
    '[offset:+250]\n[00:01.25][00:11.25]<00:01.25>Fol<00:01.50>low <00:02,25>the <00:03.25>stars<00:04.25>',
  )
  assert.deepEqual(cues, [
    { at: 1, text: 'Follow the stars', wordTimes: [1, 2, 3] },
    { at: 11, text: 'Follow the stars', wordTimes: [11, 12, 13] },
  ])
})
test('Paper Style reveals regular LRC words one by one from the line boundary', () => {
  const [line, next] = parseLyrics('[00:02]We go with it\n[00:02.6]Home')
  const times = paperWordTimes(line, next.at)
  assert.equal(times[0], line.at)
  assert.equal(times.length, 4)
  assert(times.every((at, i) => !i || at > times[i - 1]))
  assert(times.at(-1) < next.at)
  assert.deepEqual(paperWordTimes(next), [next.at])
  assert.deepEqual(paperWordTimes(undefined), [])
  assert.deepEqual(
    paperWordTimes({ at: 0, text: 'One two three' }),
    [0, 0.22, 0.44],
  )
})
test('Paper Style keeps exact enhanced timestamps even when seeking backward', () => {
  const [line] = parseLyrics('[00:01]<00:01>Take <00:01.12>me <00:02.30>home')
  const times = paperWordTimes(line, 3)
  assert.deepEqual(times, [1, 1.12, 2.3])
  const countAt = (pos) => times.findLastIndex((at) => at <= pos) + 1
  assert.deepEqual([1, 1.12, 2.3, 1.05].map(countAt), [1, 2, 3, 1])
})
test('Spin avoids five recent cards and handles empty and single pools', () => {
  const recent = []
  assert.equal(candidate([], []), undefined)
  assert.equal(candidate([demo[0]], ['demo0']), demo[0])
  for (let i = 0; i < 250; i++) {
    const item = candidate(demo, recent)
    assert(!recent.slice(-5).includes(item.id))
    recent.push(item.id)
  }
  const pool = [...demo.slice(0, 6), demo[6]]
  assert.equal(candidate(pool, [], () => 0.501).type, 'video')
})
test('Playlists preserve order, repeated tracks and report missing entries', () => {
  const songs = demo.filter((v) => v.type === 'song')
  assert.equal(groups(songs, 'album').length, 3)
  assert.deepEqual(
    playlistFile(
      {
        name: 'Test',
        text: 'title,artist\nSolar Drift,Aster Vale\nMissing,Unknown\nSolar Drift,Aster Vale',
      },
      songs,
    ),
    { title: 'Test', ids: ['demo0', 'demo0'], missing: 1 },
  )
})
test('Vault handles ranged reads, locks, key recovery, and rejects tampered data', async () => {
  const root = await fs.mkdtemp(path.resolve('tests/vault-'))
  const v = new Vault(root)
  const f = path.resolve('assets/pulse.webm')
  const src = await fs.readFile(f)
  const key = (await v.login('create', 'Testing sign in')).code
  const [meta] = await v.add(f, 'video/webm', () => {})
  assert.deepEqual(await fs.readFile(f), src)
  const check = async () =>
    assert.deepEqual(
      Buffer.from(
        await v.response(meta.id, 'bytes=1010000-1200000').arrayBuffer(),
      ),
      src.subarray(1010000, 1200001),
    )
  await check()
  assert(
    !(await fs.readFile(path.join(root, 'vault.json'), 'utf8')).includes(
      'pulse.webm',
    ),
  )
  v.lock()
  assert.equal(v.response(meta.id).status, 403)
  await assert.rejects(v.login('login', 'bad password'))
  const restored = new Vault(root)
  await restored.login('recover', 'New secret 123', key)
  await assert.rejects(v.login('recover', 'Some secret 123', key))
  await new Vault(root).login('login', 'New secret 123')
  const name = path.join(root, meta.id + '.bin'),
    cipher = await fs.readFile(name)
  cipher[29] ^= 1
  await fs.writeFile(name, cipher)
  await assert.rejects(restored.response(meta.id).arrayBuffer())
  const output = path.join(root, 'result.webm')
  await assert.rejects(restored.restore(meta.id, output))
  await assert.rejects(fs.stat(output), { code: 'ENOENT' })
  assert.equal(restored.files.length, 1)
  await fs.unlink(name)
  await fs.unlink(path.join(root, 'vault.json'))
  await fs.rmdir(root)
})
test('Vault verifies exports, refuses overwrite, and resets only encrypted entries', async () => {
  const root = await fs.mkdtemp(path.resolve('tests/vault-'))
  const v = new Vault(root),
    src = path.resolve('assets/pulse.webm')
  const output = path.join(root, 'outside.webm')
  await v.login('create', 'temporary test password')
  const [meta] = await v.add(src, 'video/webm', () => {})
  await fs.writeFile(output, 'existing')
  await assert.rejects(v.restore(meta.id, output), { code: 'EEXIST' })
  assert.equal(await fs.readFile(output, 'utf8'), 'existing')
  await fs.unlink(output)
  assert.deepEqual(await v.restore(meta.id, output), [])
  assert.deepEqual(await fs.readFile(output), await fs.readFile(src))
  await v.add(output, 'video/webm', () => {})
  v.lock()
  await v.reset()
  assert.deepEqual(await fs.readdir(root), ['outside.webm'])
  assert.deepEqual(await fs.readFile(output), await fs.readFile(src))
  await fs.unlink(output)
  await fs.rmdir(root)
})
