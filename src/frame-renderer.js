import { readAhead } from './slow-frames.js'
import { panoramaYaw } from './video-zoom.js'

export function renderVideo(c, video, blend, degrees, params) {
  const g = c.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
  })
  if (!g) return
  const p = g.createProgram()
  for (const [type, str] of [
    [
      g.VERTEX_SHADER,
      'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}',
    ],
    [
      g.FRAGMENT_SHADER,
      `precision highp float;uniform vec4 u;uniform sampler2D img,prev;uniform float fade;varying vec2 v;
  void main(){
  ${
    degrees
      ? `vec3 d=normalize(vec3(v.x*u.z*u.w,v.y*u.z,1.));
  float y=d.y*cos(u.y)+d.z*sin(u.y);float z=d.z*cos(u.y)-d.y*sin(u.y);
  float angle=atan(d.x,z)+u.x;
  float tx=${degrees === 180 ? '(.5+angle/3.141593)' : 'fract(.5+angle/6.283185)'};
  if(tx<0.||tx>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec2 uv=vec2(tx,.5-asin(clamp(y,-1.,1.))/3.141593);
  `
      : 'vec2 uv=vec2(.5+.5*v.x,.5-.5*v.y);'
  }
  gl_FragColor=texture2D(img,uv);
  if(fade>0.)gl_FragColor=mix(gl_FragColor,texture2D(prev,uv),fade);}`,
    ],
  ]) {
    const sh = g.createShader(type)
    g.shaderSource(sh, str)
    g.compileShader(sh)
    g.attachShader(p, sh)
    g.deleteShader(sh)
  }
  g.linkProgram(p)
  if (!g.getProgramParameter(p, g.LINK_STATUS)) {
    g.deleteProgram(p)
    return
  }
  g.useProgram(p)
  const b = g.createBuffer(),
    textures = [g.createTexture(), g.createTexture()],
    fade = g.getUniformLocation(p, 'fade'),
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
  g.uniform1i(g.getUniformLocation(p, 'prev'), 1)
  for (const tex of textures) {
    g.bindTexture(g.TEXTURE_2D, tex)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
    for (const v of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
      g.texParameteri(g.TEXTURE_2D, v, g.CLAMP_TO_EDGE)
  }

  let request,
    failed = false,
    lastA,
    lastB,
    shown = false,
    lastDraw = -Infinity
  // Pan freely at display refresh rate but upload native frames only once.
  let nativeDirty = true,
    nativeCallback
  function invalidate() {
    nativeDirty = true
  }
  function nativeFrame() {
    invalidate()
    nativeCallback = video.requestVideoFrameCallback(nativeFrame)
  }
  if (degrees && video.requestVideoFrameCallback) {
    nativeFrame()
    video.addEventListener('seeked', invalidate)
  }
  const reader =
    blend && video.requestVideoFrameCallback && window.VideoFrame
      ? readAhead(video)
      : null
  const upload = (tex, image) => {
    g.bindTexture(g.TEXTURE_2D, tex)
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image)
  }
  function paint(pair) {
    if (!degrees && !pair) {
      if (shown) c.hidden = true
      shown = false
      return
    }
    if (!degrees && pair[0] === pair[1] && lastA === pair[0] && shown) return
    const [earlier, later, mix] = pair || [video, video, 0]
    const scale = Math.min(1, 1920 / video.videoWidth, 1080 / video.videoHeight)
    const w = degrees ? c.clientWidth : Math.round(video.videoWidth * scale)
    const h = degrees ? c.clientHeight : Math.round(video.videoHeight * scale)
    if (!w || !h) return
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
      g.viewport(0, 0, w, h)
    }
    if (degrees) {
      const [, y, f] = params.current,
        aspect = w / h
      params.current[0] = panoramaYaw(params.current[0], degrees, f, aspect)
      g.uniform4f(
        u,
        params.current[0],
        y,
        Math.tan((f * Math.PI) / 360),
        aspect,
      )
    }
    // The next frame normally becomes the previous one. Reuse its texture.
    if (pair && earlier === lastB && earlier !== lastA) {
      textures.reverse()
      lastB = lastA
      lastA = earlier
    }
    g.activeTexture(g.TEXTURE0)
    if (
      earlier !== lastA ||
      (!pair && (nativeDirty || !video.requestVideoFrameCallback))
    )
      upload(textures[0], earlier)
    else g.bindTexture(g.TEXTURE_2D, textures[0])
    lastA = earlier
    nativeDirty = false
    g.activeTexture(g.TEXTURE1)
    if (later === earlier) g.bindTexture(g.TEXTURE_2D, textures[0])
    else if (later !== lastB) {
      upload(textures[1], later)
      lastB = later
    } else g.bindTexture(g.TEXTURE_2D, textures[1])
    g.uniform1f(fade, mix)
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
    if (!shown) {
      c.hidden = false
      shown = true
    }
  }
  function draw(now) {
    request = requestAnimationFrame(draw)
    if (video.readyState < 2 || document.hidden || video.seeking) {
      if (!degrees) {
        c.hidden = true
        shown = false
      }
      return
    }
    // Avoid shading at 144/240 Hz for a 6–30 fps stream.
    if (!degrees && now - lastDraw < 1000 / 75) return
    lastDraw = now
    try {
      paint(failed ? null : reader?.sample())
    } catch {
      failed = true
      reader?.close()
      if (!degrees) c.hidden = true
    }
  }
  request = requestAnimationFrame(draw)
  return () => {
    cancelAnimationFrame(request)
    if (nativeCallback != null) video.cancelVideoFrameCallback(nativeCallback)
    video.removeEventListener('seeked', invalidate)
    reader?.close()
    g.deleteProgram(p)
    g.deleteBuffer(b)
    for (const tex of textures) g.deleteTexture(tex)
  }
}
