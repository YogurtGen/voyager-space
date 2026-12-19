const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs/promises')
const { Vault } = require('../src/vault.cjs')
const { transferVideos } = require('../src/vault-transfer.cjs')

test('Batch transfer verifies each video, isolates failures and keeps conflicting exports in Vault', async (t) => {
  const dir = await fs.mkdtemp(path.resolve('tests/vault-'))
  t.after(async () => {
    for (const name of await fs.readdir(dir))
      await fs.unlink(path.join(dir, name))
    await fs.rmdir(dir)
  })
  const vault = new Vault(dir)
  await vault.login('create', 'temporary test password')
  const jobs = ['a', 'missing', 'b', 'c'].map((id) => ({
    file: path.join(dir, id + '.webm'),
    name: id + '.webm',
    id,
    mime: 'video/webm',
  }))
  for (const job of jobs)
    if (job.id !== 'missing') await fs.writeFile(job.file, job.id)
  const updates = []
  const result = await transferVideos({
    vault,
    jobs,
    mode: 'move',
    progress: (p) => updates.push(p),
    recycle: async (file) => {
      if (file === jobs[2].file) throw Error('busy')
      await fs.rename(file, file + '.recycled')
    },
  })
  assert.deepEqual(result.moved, ['a', 'c'])
  assert.deepEqual(
    result.failed.map((f) => f.id),
    ['missing'],
  )
  assert.deepEqual(result.kept, ['b.webm'])
  assert.equal(updates.at(-1), 100)
  assert.deepEqual(
    updates,
    [...updates].sort((a, b) => a - b),
  )
  assert.equal(vault.files.length, 3)
  await fs.writeFile(jobs[2].file, 'existing')
  const restore = await transferVideos({
    vault,
    mode: 'restore',
    progress: () => {},
    jobs: vault.files.map((f) => ({
      id: f.id,
      name: f.title,
      destination: path.join(dir, f.title),
    })),
  })
  assert.equal(restore.completed, 2)
  assert.equal(restore.failed[0].exists, true)
  assert.deepEqual(
    restore.files.map((f) => f.title),
    ['b.webm'],
  )
  assert.equal(await fs.readFile(jobs[2].file, 'utf8'), 'existing')
  assert.equal(await fs.readFile(jobs[3].file, 'utf8'), 'c')
  vault.lock()
  await vault.login('login', 'temporary test password')
  assert.deepEqual(
    vault.files.map((f) => f.title),
    ['b.webm'],
  )
  vault.lock()
})

test('Locking the vault stops a batch before it opens another source', async () => {
  let opened = 0
  const vault = {
    key: true,
    session: 1,
    async add() {
      opened++
      this.session++
      this.key = null
    },
  }
  const job = {
    id: 'file',
    file: path.resolve('assets/pulse.webm'),
    mime: 'video/webm',
  }
  await assert.rejects(
    transferVideos({
      vault,
      mode: 'move',
      jobs: [job, job],
      progress: () => {},
      recycle: () => assert.fail(),
    }),
    /locked/,
  )
  assert.equal(opened, 1)
})
