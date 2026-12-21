const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value))
export const initialZoom = { scale: 1, x: 0, y: 0 }

// Pan in fractions of the viewport so the focal point survives fullscreen.
// The original black bars are the most empty space a drag may expose.
export function zoomAt(view, target, point, bounds, movement = { x: 0, y: 0 }) {
  const scale = Math.max(1, Math.min(8, target))
  const ratio = scale / view.scale
  const result = { scale }
  for (const axis of ['x', 'y']) {
    const limit = (bounds[axis] * (scale - 1)) / 2
    result[axis] = clamp(
      view[axis] * ratio + point[axis] * (1 - ratio) + movement[axis],
      limit,
    )
  }
  return result
}

export function imageBounds(width, height, videoWidth, videoHeight) {
  const aspect = (videoWidth * height) / (videoHeight * width)
  if (!aspect || !Number.isFinite(aspect)) return { x: 1, y: 1 }
  return { x: Math.min(1, aspect), y: Math.min(1, 1 / aspect) }
}

export function panoramaYaw(yaw, degrees, fov, aspect) {
  if (degrees !== 180) return yaw
  const halfView = Math.atan(Math.tan((fov * Math.PI) / 360) * aspect)
  return clamp(yaw, Math.PI / 2 - halfView)
}
