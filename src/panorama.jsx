import React, { useEffect, useRef, useState } from 'react'
import { renderVideo } from './frame-renderer.js'
export function Panorama({ source, blend, degrees, t }) {
  const canvas = useRef(),
    params = useRef([0, 0, 75, 1]),
    [fov, lens] = useState(75),
    [sens, sensitivity] = useState(1)
  params.current[2] = fov
  params.current[3] = sens
  useEffect(
    () => renderVideo(canvas.current, source.current, blend, degrees, params),
    [blend, source, degrees],
  )
  return (
    <>
      <canvas
        className="pano"
        ref={canvas}
        onPointerDown={(e) => e.target.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (!e.target.hasPointerCapture(e.pointerId)) return
          const p = params.current
          const gain =
            (0.005 * sens * e.target.clientWidth) /
            e.target.getBoundingClientRect().width
          p[0] -= e.movementX * gain
          p[1] = Math.max(-1.55, Math.min(1.55, p[1] + e.movementY * gain))
        }}
      />
      <div className="panoTools">
        <label>
          {t('Lens', 'Lensa')} {fov}°{' '}
          <input
            type="range"
            min="40"
            max="110"
            value={fov}
            onChange={(e) => lens(+e.target.value)}
          />
        </label>
        <label>
          {t('Sensitivity', 'Sensitivitas')}{' '}
          <input
            type="range"
            min=".25"
            max="3"
            step=".05"
            value={sens}
            onChange={(e) => sensitivity(+e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            params.current = [0, 0, 75, 1]
            lens(75)
            sensitivity(1)
          }}
        >
          {t('Reset', 'Atur ulang')}
        </button>
      </div>
    </>
  )
}
