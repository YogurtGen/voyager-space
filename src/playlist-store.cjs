const fs = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')

function validate(lists) {
  if (
    !Array.isArray(lists) ||
    lists.some(
      (l) =>
        !l ||
        typeof l.id !== 'string' ||
        !l.id ||
        typeof l.title !== 'string' ||
        !Array.isArray(l.ids) ||
        !l.ids.every((id) => typeof id === 'string'),
    )
  )
    throw Error('Invalid playlists')
  return lists
}

async function read(file) {
  try {
    return validate(JSON.parse(await fs.readFile(file, 'utf8')))
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

async function replace(file, lists) {
  const tmp = file + '.' + randomUUID() + '.tmp'
  try {
    await fs.writeFile(tmp, JSON.stringify(lists), { flag: 'wx', flush: true })
    await fs.rename(tmp, file)
  } finally {
    await fs.unlink(tmp).catch(() => {})
  }
}

// Keep playlists outside Chromium's replaceable Local Storage database.
// Serialize edits, including edits that arrive while a write is in progress.
function playlistStore(profile) {
  const dir = path.join(profile, 'Playlists')
  const current = path.join(dir, 'library.json')
  const previous = path.join(dir, 'previous.json')
  const incoming = path.join(dir, 'restore.json')
  let ready = false,
    pending = Promise.resolve()
  async function load(legacy) {
    ready = false
    let lists,
      repair = false
    try {
      lists = await read(current)
    } catch (error) {
      if (error.code) throw error
      repair = true
    }
    const missing = lists === null || repair
    const saved = lists ?? (await read(previous))
    if (repair && !saved) throw Error('Unreadable playlist library')
    lists = saved ?? validate(legacy)
    const incomingLists = await read(incoming)
    const added = []
    if (incomingLists) {
      const ids = new Set(lists.map((l) => l.id))
      const names = new Set(lists.map((l) => l.title.trim().toLowerCase()))
      for (const list of incomingLists) {
        const name = list.title.trim().toLowerCase()
        if (ids.has(list.id) || names.has(name)) continue
        added.push(list)
        names.add(name)
        ids.add(list.id)
      }
    }
    await fs.mkdir(dir, { recursive: true })
    if (repair)
      await fs.rename(
        current,
        path.join(dir, 'damaged-' + randomUUID() + '.json'),
      )
    if (added.length) {
      if (lists.length) await replace(previous, lists)
      lists = [...lists, ...added]
    }
    if ((missing && (saved || lists.length)) || added.length)
      await replace(current, lists)
    if (incomingLists)
      await fs.rename(
        incoming,
        path.join(dir, 'imported-' + randomUUID() + '.json'),
      )
    ready = true
    return { lists, restored: added.length, repair }
  }
  async function save(lists) {
    if (!ready) throw Error('Playlist storage unavailable')
    validate(lists)
    const old = await read(current)
    if (old) await replace(previous, old)
    await replace(current, lists)
  }
  return {
    run(action, lists) {
      const next = pending.then(() => {
        if (action === 'load') return load(lists)
        if (action === 'save') return save(lists)
        throw Error('Unknown playlist action')
      })
      pending = next.catch(() => {})
      return next
    },
    flush: () => pending,
  }
}
module.exports = { playlistStore }
