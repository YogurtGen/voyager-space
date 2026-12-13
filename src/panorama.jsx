import React, { useEffect, useRef, useState } from 'react'
export function Panorama({ source, t }) {
  const canvas = useRef(),
    params = useRef([0, 0, 75, 1]),
    [fov, lens] = useState(75),
    [sens, sensitivity] = useState(1)
  params.current[2] = fov
  params.current[3] = sens
  useEffect(() => {
    const c = canvas.current,
      g = c.getContext('webgl')
    if (!g) return
    const p = g.createProgram()
    for (const [type, str] of [
      [
        g.VERTEX_SHADER,
        'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}',
      ],
      [
        g.FRAGMENT_SHADER,
        `precision highp float;uniform vec4 u;uniform sampler2D img;varying vec2 v;
  void main(){vec3 d=normalize(vec3(v.x*u.z*u.w,v.y*u.z,1.));
  float y=d.y*cos(u.y)+d.z*sin(u.y);float z=d.z*cos(u.y)-d.y*sin(u.y);
  vec2 uv=vec2(fract(.5+(atan(d.x,z)+u.x)/6.283185),.5-asin(clamp(y,-1.,1.))/3.141593);
  gl_FragColor=texture2D(img,uv);}`,
      ],
    ]) {
      const sh = g.createShader(type)
      g.shaderSource(sh, str)
      g.compileShader(sh)
      g.attachShader(p, sh)
      g.deleteShader(sh)
    }
    g.linkProgram(p)
    g.useProgram(p)
    const b = g.createBuffer(),
      tex = g.createTexture(),
      u = g.getUniformLocation(p, 'u'),
      a = g.getAttribLocation(p, 'a')
    g.bindBuffer(g.ARRAY_BUFFER, b)
    g.bufferData(
      g.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      g.STATIC_DRAW,
    )
    g.enableVertexAttribArray(a)
    g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0)
    g.bindTexture(g.TEXTURE_2D, tex)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
    for (const v of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
      g.texParameteri(g.TEXTURE_2D, v, g.CLAMP_TO_EDGE)
    let id
    function draw() {
      const m = source.current
      if (m.readyState >= 2) {
        if (c.width !== c.clientWidth || c.height !== c.clientHeight) {
          c.width = c.clientWidth
          c.height = c.clientHeight
          g.viewport(0, 0, c.width, c.height)
        }
        const [x, y, f] = params.current
        g.uniform4f(u, x, y, Math.tan((f * Math.PI) / 360), c.width / c.height)
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, m)
        g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
      }
      id = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(id)
      g.deleteProgram(p)
      g.deleteBuffer(b)
      g.deleteTexture(tex)
    }
  }, [])
  return (
    <>
      <canvas
        className="pano"
        ref={canvas}
        onPointerDown={(e) => e.target.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (!e.target.hasPointerCapture(e.pointerId)) return
          const p = params.current
          p[0] -= e.movementX * 0.005 * sens
          p[1] = Math.max(
            -1.55,
            Math.min(1.55, p[1] + e.movementY * 0.005 * sens),
          )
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
