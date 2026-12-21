const test = require('node:test')
const assert = require('node:assert/strict')
const {
  zoomAt,
  initialZoom,
  imageBounds,
  panoramaYaw,
} = require('../src/video-zoom.js')
const { faceAt, faces, relativePosition } = require('../src/box-audio.js')
const near = (v, target) =>
  assert(Math.abs(v - target) < 1e-6, v + ' != ' + target)

test('zoom anchors at the cursor, clamps panning and resets at 1x', () => {
  const bounds = imageBounds(1600, 900, 1280, 720)
  const point = { x: -0.23, y: 0.31 }
  const first = zoomAt(initialZoom, 2, point, bounds)
  const next = zoomAt(first, 3, point, bounds)
  for (const axis of ['x', 'y'])
    near((point[axis] - next[axis]) / next.scale, point[axis])
  const pan = zoomAt(first, 2, point, bounds, { x: -3, y: 2 })
  near(pan.x, -0.5)
  near(pan.y, 0.5)
  const reset = zoomAt(pan, 0.2, point, bounds)
  near(reset.x, 0)
  near(reset.y, 0)
  near(reset.scale, 1)
  const portrait = imageBounds(1600, 900, 900, 1600)
  const edge = zoomAt(initialZoom, 2, { x: 0.5, y: 0.5 }, portrait)
  near(edge.x, -portrait.x / 2)
  near(edge.y, -0.5)
  near(zoomAt(first, 50, point, bounds).scale, 8)
})

test('180 panorama stops at each side and 360 can turn through the seam', () => {
  const edge =
    Math.PI / 2 - Math.atan((Math.tan((75 * Math.PI) / 360) * 16) / 9)
  near(panoramaYaw(4, 180, 75, 16 / 9), edge)
  near(panoramaYaw(-4, 180, 75, 16 / 9), -edge)
  near(panoramaYaw(4, 360, 75, 16 / 9), 4)
})

test('each box face points at the listener when selected, with sound following the view', () => {
  faces.forEach(([, , a, b, direction], index) => {
    const yaw = (a * Math.PI) / 180,
      pitch = (b * Math.PI) / 180
    assert.equal(faceAt(0, 0, yaw, pitch), index)
    const [x, y, z] = relativePosition(direction, yaw, pitch)
    near(x, 0)
    near(y, 0)
    near(z, -1)
    faces.forEach((face) =>
      near(Math.hypot(...relativePosition(face[4], yaw, pitch)), 1),
    )
  })
  near(relativePosition(faces[0][4], Math.PI / 2, 0)[0], -1)
  assert.equal(faceAt(1.3, 0, 0, 0), 1)
  assert.equal(faceAt(-1.3, 0, 0, 0), 3)
})
