const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { playlistStore } = require('../src/playlist-store.cjs')

async function fixture(t) {
  const profile = await fs.mkdtemp(path.resolve('tests/profile-lists-'))
  const dir = path.join(profile, 'Playlists')
  await fs.mkdir(dir)
  t.after(async () => {
    for (const name of await fs.readdir(dir))
      await fs.unlink(path.join(dir, name))
    await fs.rmdir(dir)
    await fs.rmdir(profile)
  })
  return { dir, profile, run: playlistStore(profile).run }
}
const first = {
  id: 'list1',
  title: 'Voyage',
  ids: ['b', 'a', 'missing'],
  customCover: '/cover/test',
}
const second = { id: 'list2', title: 'Evening', ids: [] }

test('Migrates playlists and keeps order, unavailable tracks and covers without Local Storage', async (t) => {
  const { profile, run } = await fixture(t)
  await run('load', [first])
  const result = await playlistStore(profile).run('load', [])
  assert.deepEqual(result.lists, [first])
  await run('save', [])
  assert.deepEqual(
    (await playlistStore(profile).run('load', [first])).lists,
    [],
  )
})
test('Merges recovery only once and keeps existing names and IDs', async (t) => {
  const { profile, dir, run } = await fixture(t)
  await fs.writeFile(
    path.join(dir, 'restore.json'),
    JSON.stringify([
      { ...first, title: 'Different' },
      { ...first, id: 'other', title: ' Voyage ' },
      second,
    ]),
  )
  const result = await run('load', [first])
  assert.equal(result.restored, 1)
  assert.deepEqual(result.lists, [first, second])
  await run('save', [first])
  assert.deepEqual((await playlistStore(profile).run('load', [])).lists, [
    first,
  ])
})
test('Serializes writes and recovers previous state on damaged JSON', async (t) => {
  const { profile, dir, run } = await fixture(t)
  await run('load', [])
  await Promise.all([
    run('save', [first]),
    run('save', [first, second]),
    run('save', [second]),
  ])
  const file = path.join(dir, 'library.json')
  assert.deepEqual(JSON.parse(await fs.readFile(file)), [second])
  await fs.writeFile(file, '{')
  const result = await playlistStore(profile).run('load', [])
  assert.equal(result.repair, true)
  assert.deepEqual(result.lists, [first, second])
})
test('Refuses to replace the only damaged copy with an empty startup state', async (t) => {
  const { dir, run } = await fixture(t)
  const file = path.join(dir, 'library.json')
  await fs.writeFile(file, '{')
  await assert.rejects(run('load', []))
  await assert.rejects(run('save', []))
  assert.equal(await fs.readFile(file, 'utf8'), '{')
})
