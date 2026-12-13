const { watch } = require('node:fs')
const path = require('node:path')

// File events often arrive in bursts, including during copies. Reconcile the
// directory tree after a quiet period, without queueing one scan per event.
function libraryWatch({ reconcile, category, data }) {
  const active = new Map()
  let pending = new Set(),
    running = false,
    closed = false,
    timer,
    retry
  let folders = []
  function schedule(delay = 850) {
    clearTimeout(timer)
    if (!closed) timer = setTimeout(flush, delay)
  }
  async function flush() {
    if (closed) return
    if (running) return schedule()
    running = true
    const changed = pending
    pending = new Set()
    try {
      if (!(await reconcile(changed))) {
        for (const file of changed) pending.add(file)
        schedule()
      }
    } catch {
      schedule(10000)
    } finally {
      running = false
    }
  }
  function sync(roots) {
    if (closed) return
    folders = roots
    const wanted = new Set(roots.map(({ dir }) => dir))
    for (const [dir, watcher] of active) {
      if (!wanted.has(dir)) {
        active.delete(dir)
        watcher.close()
      }
    }
    for (const dir of wanted) {
      if (active.has(dir)) continue
      try {
        const watcher = watch(
          dir,
          { recursive: true, persistent: false },
          (event, name) => {
            if (!name) return schedule()
            const file = path.resolve(dir, name)
            const parts = name.split(/[\\/]/)
            if (
              parts.some(
                (s) =>
                  s.startsWith('.') ||
                  [
                    'node_modules',
                    '$RECYCLE.BIN',
                    'System Volume Information',
                  ].includes(s),
              )
            )
              return
            if (
              file.startsWith(data + path.sep) &&
              !dir.startsWith(data + path.sep)
            )
              return
            const kind = category(path.extname(name).slice(1).toLowerCase())
            if (
              kind &&
              folders.some(
                (root) => root.dir === dir && root.kinds.includes(kind),
              )
            )
              pending.add(file)
            else if (event !== 'rename') return
            schedule()
          },
        )
        active.set(dir, watcher)
        const disconnected = () => {
          if (active.get(dir) !== watcher) return
          active.delete(dir)
          watcher.close()
          retryMissing()
        }
        watcher.on('error', disconnected)
        watcher.on('close', disconnected)
      } catch {
        retryMissing()
      }
    }
  }
  function retryMissing() {
    if (retry || closed) return
    retry = setTimeout(() => {
      retry = null
      sync(folders)
      schedule()
    }, 15000)
  }
  return {
    sync,
    refresh: () => schedule(),
    close() {
      closed = true
      clearTimeout(timer)
      clearTimeout(retry)
      for (const watcher of active.values()) watcher.close()
      active.clear()
    },
  }
}
module.exports = { libraryWatch }
