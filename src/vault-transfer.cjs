const fs = require('node:fs/promises')
const path = require('node:path')

// One writer at a time: each verified file commits its own encrypted index.
async function transferVideos({ vault, jobs, mode, recycle, progress }) {
  if (!vault.key) throw Error('locked')
  const session = vault.session
  const moved = [],
    failed = [],
    kept = []
  let completed = 0,
    previous = -1
  function check() {
    if (vault.session !== session || !vault.key) throw Error('locked')
  }
  for (const [i, job] of jobs.entries()) {
    check()
    const notify = (p) => {
      const percent = Math.floor((100 * i + p) / jobs.length)
      if (percent === previous) return
      previous = percent
      progress(percent)
    }
    notify(0)
    try {
      if (mode === 'restore') {
        // Vault.restore opens with wx+. Never overwrite an existing export.
        await vault.restore(job.id, job.destination, notify)
        completed++
      } else {
        const stat = await fs.lstat(job.file)
        if (!stat.isFile() || !job.mime) throw Error('file')
        check()
        await vault.add(job.file, job.mime, notify)
        check()
        if (mode === 'move') {
          try {
            const now = await fs.lstat(job.file)
            check()
            if (
              !now.isFile() ||
              now.dev !== stat.dev ||
              now.ino !== stat.ino ||
              now.mtimeMs !== stat.mtimeMs ||
              now.size !== stat.size
            )
              throw Error('changed')
            await recycle(job.file)
            moved.push(job.id)
          } catch {
            kept.push(path.basename(job.file))
            continue
          }
        }
        completed++
      }
    } catch (error) {
      check()
      failed.push({
        id: job.id,
        name: job.name,
        exists: error.code === 'EEXIST',
      })
    }
  }
  check()
  progress(100)
  return {
    files: vault.files,
    moved,
    failed,
    kept,
    completed,
    restored: mode === 'restore' && completed > 0,
  }
}
module.exports = { transferVideos }
