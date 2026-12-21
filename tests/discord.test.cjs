const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const {
  discordPresence,
  activity,
  decoder,
  packet,
  publicImage,
} = require('../src/discord.cjs')

const song = {
  type: 'song',
  title: 'Test track',
  artist: 'Voyager',
  position: 35,
  duration: 200,
  speed: 1,
}
const url = 'https://i.scdn.co/image/123'
test('Listening metadata contains no local paths and adjusts the progress bar after a seek or speed change', () => {
  assert.deepEqual(
    activity(
      { ...song, src: 'file:///library/song.mp3', cover: 'private' },
      1000000,
    ),
    {
      type: 2,
      details: 'Test track',
      state: 'Voyager',
      timestamps: { start: 965, end: 1165 },
    },
  )
  assert.deepEqual(
    activity({ ...song, position: 60, speed: 0.5 }, 1000000).timestamps,
    { start: 880, end: 1280 },
  )
  assert.equal(activity({ ...song, duration: NaN }).timestamps, undefined)
  assert.equal(activity({ ...song, title: 'C:\\Music\\track.mp3' }), null)
  for (const type of ['photo', 'video', 'vault'])
    assert.equal(activity({ ...song, type }), null)
  for (const u of [
    'file:///local',
    '/cover/xyz',
    'https://scdn.co.invalid/t',
    'https://name@i.scdn.co/art',
    'http://localhost',
  ])
    assert.equal(publicImage(u), undefined)
  assert.equal(publicImage(url + '?secret=x#test'), url)
})
test('IPC receives fragmented packets and multiple frames together', () => {
  const frames = []
  const read = decoder((...args) => frames.push(args))
  const bytes = Buffer.concat([
    packet(3, { test: '月' }),
    packet(1, { evt: 'READY' }),
  ])
  for (const part of [
    bytes.subarray(0, 6),
    bytes.subarray(6, 12),
    bytes.subarray(12),
  ])
    read(part)
  assert.deepEqual(frames, [
    [3, { test: '月' }],
    [1, { evt: 'READY' }],
  ])
  assert.throws(() => read(Buffer.alloc(8, 255)))
})

function fake(t, lookup) {
  const sent = [],
    statuses = [],
    clients = []
  function connect(path) {
    assert.match(path, /discord-ipc-\d$/)
    const c = new EventEmitter()
    c.write = c.end = decoder((op, data) => sent.push([op, data]))
    c.unref = () => {}
    c.destroy = () => {
      c.destroyed = true
      c.emit('close')
    }
    clients.push(c)
    return c
  }
  const rpc = discordPresence((s) => statuses.push(s), { connect, lookup })
  t.after(rpc.close)
  function ready() {
    const c = clients.at(-1)
    c.emit('connect')
    c.emit('data', packet(1, { evt: 'READY' }))
    return c
  }
  return { rpc, sent, statuses, clients, ready }
}
test('uses the public Voyager ID, handles ping and clears on stop even with pending changes', (t) => {
  const { rpc, sent, ready, statuses } = fake(t)
  rpc.update({ ...song, image: url })
  const c = ready()
  assert.deepEqual(sent[0], [0, { v: 1, client_id: '1584383854301683744' }])
  const body = sent[1][1]
  assert.equal(body.cmd, 'SET_ACTIVITY')
  assert.equal(body.args.activity.assets.large_image, url)
  c.emit('data', packet(1, { nonce: body.nonce, cmd: 'SET_ACTIVITY' }))
  assert.equal(statuses.at(-1), 'active')
  c.emit('data', packet(3, { n: 2 }))
  assert.deepEqual(sent.at(-1), [4, { n: 2 }])
  rpc.update({ ...song, position: 80 })
  rpc.close()
  assert.equal(sent.at(-1)[1].args.activity, null)
  assert.equal(statuses.at(-1), 'idle')
})
test('reopens after going offline then pausing, and only searches for covers when opted in', async (t) => {
  let signal
  const { rpc, clients, ready, statuses } = fake(t, async (_, s) => {
    signal = s
    return { albumImage: url }
  })
  rpc.update(song)
  for (let n = 0; n < 10; n++) clients.at(-1).destroy()
  assert.equal(statuses.at(-1), 'offline')
  rpc.close()
  rpc.update(song)
  assert.equal(clients.length, 11)
  ready()
  assert.equal(signal, undefined)
  rpc.update({ ...song, lookup: true })
  rpc.close()
  assert.equal(signal.aborted, true)
})

function ack(client, sent, error = false) {
  const nonce = sent.at(-1)[1].nonce
  client.emit('data', packet(1, { nonce, evt: error ? 'ERROR' : null }))
}

test('refreshes a silently lost activity and reconnects when the client stops replying', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000000 })
  const { rpc, ready, clients, sent, statuses } = fake(t)
  rpc.update(song)
  const c = ready()
  ack(c, sent)
  t.mock.timers.tick(45000)
  assert.equal(sent.length, 3)
  assert.deepEqual(sent[1][1].args, sent[2][1].args)
  rpc.transition()
  rpc.update({ ...song, title: 'New song' })
  t.mock.timers.tick(12000)
  assert.equal(statuses.at(-1), 'offline')
  t.mock.timers.tick(1500)
  assert.equal(clients.length, 2)
  const restored = ready()
  assert.equal(sent.at(-1)[1].args.activity.details, 'New song')
  ack(restored, sent)
  rpc.close()
  const total = sent.length
  t.mock.timers.tick(90000)
  assert.equal(sent.length, total)
  assert.equal(clients.length, 2)
})

for (const lookup of [false, true]) {
  test(`keeps one connection through repeated skips and track ends (cover lookup ${lookup})`, async (t) => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000000 })
    const { rpc, clients, sent, ready } = fake(t, async () => ({
      albumImage: url,
    }))
    rpc.update({ ...song, lookup })
    const client = ready()
    ack(client, sent)
    for (let i = 1; i <= 100; i++) {
      rpc.transition()
      t.mock.timers.tick(50)
      rpc.transition()
      rpc.update({ ...song, title: 'Track ' + i, lookup })
      await Promise.resolve()
      t.mock.timers.tick(4100)
      const last = sent.at(-1)[1].args.activity
      assert.equal(last.details, 'Track ' + i)
      assert.equal(last.assets?.large_image, lookup ? url : undefined)
      ack(client, sent)
    }
    assert.equal(clients.length, 1)
    assert(!sent.some(([, body]) => body.args?.activity === null))
    rpc.transition()
    t.mock.timers.tick(1501)
    assert.equal(sent.at(-1)[1].args.activity, null)
  })
}

test('a delayed error cannot clear a newer song or remove its cover', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000000 })
  const { rpc, ready, sent } = fake(t)
  rpc.update({ ...song, image: url })
  const client = ready()
  for (let i = 0; i < 15; i++) {
    rpc.transition()
    rpc.update({ ...song, title: 'Next ' + i, image: url })
    t.mock.timers.tick(50)
  }
  ack(client, sent, true)
  t.mock.timers.tick(4100)
  assert.equal(sent.length, 3)
  assert.equal(sent.at(-1)[1].args.activity.details, 'Next 14')
  assert.equal(sent.at(-1)[1].args.activity.assets.large_image, url)
})

test('retries a rejected update without artwork and recovers after a dropped socket', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000000 })
  const { rpc, clients, statuses, ready, sent } = fake(t)
  rpc.update({ ...song, image: url })
  const c = ready()
  ack(c, sent, true)
  t.mock.timers.tick(4100)
  assert.equal(sent.at(-1)[1].args.activity.assets, undefined)
  ack(c, sent, true)
  t.mock.timers.tick(8200)
  assert.equal(sent.length, 4)
  ack(c, sent)
  assert.equal(statuses.at(-1), 'active')
  c.destroy()
  t.mock.timers.tick(1500)
  assert.equal(clients.length, 2)
  const reconnected = ready()
  t.mock.timers.tick(4100)
  assert.equal(sent.at(-1)[1].args.activity.details, song.title)
  ack(reconnected, sent)
  assert.equal(statuses.at(-1), 'active')
})
