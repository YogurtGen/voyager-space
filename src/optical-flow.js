// The two channels in each pyramid level carry luma at t=0 and t=1.
// Estimate motion at the midpoint, so the same field can render every
// intermediate timestamp without running another search or reading back pixels.
export function flowSize(width, height, economy) {
  const edge = economy ? 384 : 640
  const scale = Math.min(1, edge / Math.max(width, height))
  return [width, height].map(
    (n) => 16 * Math.max(1, Math.round((n * scale) / 16)),
  )
}

const luma = `
uniform sampler2D img, prev;
uniform vec2 px;
vec2 pairAt(vec2 p) {
  const vec3 weights=vec3(.299,.587,.114);
  return vec2(dot(texture2D(img,p).rgb,weights), dot(texture2D(prev,p).rgb,weights));
}
void main(){
  vec2 p=v*.5+.5, d=px*.25;
  gl_FragColor=vec4(.25*(pairAt(p-d)+pairAt(p+d)+pairAt(p+vec2(d.x,-d.y))+pairAt(p+vec2(-d.x,d.y))),0.,1.);
}`

const shrink = `
uniform sampler2D img;
void main(){gl_FragColor=texture2D(img,v*.5+.5);}`

// Coarse-to-fine symmetric block flow. Penalize large corrections to the
// coarser estimate, particularly in featureless regions. Subpixel refinement
// uses the local spatial/temporal gradients (Lucas-Kanade).
const estimate = `
uniform sampler2D img, prior;
uniform vec2 px;
uniform float level;
vec2 at(vec2 p, vec2 d){
  return vec2(texture2D(img,p-d).r,texture2D(img,p+d).g);
}
float cost(vec2 p, vec2 motion){
  vec2 d=.5*px*motion;
  float err=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 c=at(p+vec2(float(x),float(y))*px*1.5,d);
    err+=abs(c.r-c.g);
  }
  return err/9.;
}
void main(){
  vec2 p=v*.5+.5;
  vec2 base=level==4.?vec2(0.):(texture2D(prior,p).rg*255.-128.)/(4.*level);
  float still=cost(p,vec2(0.));
  float best=still+.001*length(base);
  vec2 flow=vec2(0.);
  if(still>.002 || dot(base,base)>.01){
    // 9x9 plus eight longer axial vectors for fast pans. The denser
    // subsequent levels only need a 5x5 and a 3x3 neighborhood.
    for(int i=0;i<89;i++){
      if(level<4. && i>=25)break;
      if(level==1. && i>=9)break;
      float row=level==4.?9.:level==2.?5.:3.;
      vec2 stepBy=vec2(mod(float(i),row),floor(float(i)/row))-floor(.5*row);
      if(i>=81){
        float k=float(i-81);
        float reach=(5.+floor(k*.25))*(mod(k,2.)==0.?1.:-1.);
        stepBy=mod(k,4.)<2.?vec2(reach,0.):vec2(0.,reach);
      }
      vec2 candidate=base+stepBy;
      float score=cost(p,candidate)+.001*length(stepBy);
      if(score<best){best=score;flow=candidate;}
    }
  }
  if(level==1. && best>.002){
    vec2 d=flow*px*.5;
    vec3 m=vec3(.002,0.,.002);
    vec2 b=vec2(0.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 q=p+vec2(float(x),float(y))*px*1.5;
      vec2 t=at(q,d);
      vec2 grad=vec2(
        dot(at(q+vec2(px.x,0.),d)-at(q-vec2(px.x,0.),d),vec2(.25)),
        dot(at(q+vec2(0.,px.y),d)-at(q-vec2(0.,px.y),d),vec2(.25))
      );
      m+=vec3(grad.x*grad.x,grad.x*grad.y,grad.y*grad.y);
      b+=grad*(t.x-t.y);
    }
    vec2 delta=mat2(m.z,-m.y,-m.y,m.x)*b/(m.x*m.z-m.y*m.y);
    vec2 refined=flow+clamp(delta,vec2(-.75),vec2(.75));
    float score=cost(p,refined);
    if(score<best){best=score;flow=refined;}
  }
  // Signed quarter-pixel motion in RG, compensated and raw error in BA.
  gl_FragColor=vec4((128.+4.*level*flow)/255.,best,still);
}`

// Use patch residuals from across the picture to reject hard cuts.
const cut = `
uniform sampler2D img;
void main(){
  float mismatch=0.;
  for(int y=0;y<8;y++)for(int x=0;x<8;x++){
    vec2 err=texture2D(img,(vec2(float(x),float(y))+.5)/8.).ba;
    mismatch+=smoothstep(.04,.16,err.x)*smoothstep(.05,.18,err.y);
  }
  gl_FragColor=vec4(mismatch/64.);
}`

export const warp = `
uniform sampler2D field, scene;
uniform vec2 unit;
vec4 interpolateFrames(vec2 p, float t){
  if(t<=0. || texture2D(scene,vec2(.5)).r>.42) return texture2D(img,p);
  vec2 offset=(texture2D(field,p).rg*255.-128.)*unit;
  vec3 match=texture2D(field,p+(.5-t)*offset).rgb;
  offset=(match.rg*255.-128.)*unit;
  // Reject unreliable motion, including newly revealed backgrounds.
  if(match.b>.105) return t<.5 ? texture2D(img,p) : texture2D(prev,p);
  vec4 a=texture2D(img,p-t*offset);
  vec4 b=texture2D(prev,p+(1.-t)*offset);
  vec3 diff=abs(a.rgb-b.rgb);
  float conflict=smoothstep(.025,.095,max(diff.r,max(diff.g,diff.b)));
  return mix(a,b,mix(t,step(.5,t),conflict));
}`

export function opticalFlow(g, compile) {
  const target = g.createFramebuffer()
  const programs = [luma, shrink, estimate, cut].map(compile)
  const maps = []
  function close() {
    for (const p of programs) if (p) g.deleteProgram(p)
    for (const map of maps) g.deleteTexture(map.texture)
    g.deleteFramebuffer(target)
  }
  if (!programs.every(Boolean) || !target) {
    close()
    return null
  }
  const [pack, reduce, find, detect] = programs.map((p) => {
    const loc = (name) => g.getUniformLocation(p, name)
    g.useProgram(p)
    g.uniform1i(loc('prev'), 1)
    g.uniform1i(loc('prior'), 1)
    return { p, px: loc('px'), level: loc('level') }
  })
  function makeMap() {
    const texture = g.createTexture()
    g.bindTexture(g.TEXTURE_2D, texture)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
    for (const v of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
      g.texParameteri(g.TEXTURE_2D, v, g.CLAMP_TO_EDGE)
    const map = { texture, width: 0, height: 0 }
    maps.push(map)
    return map
  }
  const images = [makeMap(), makeMap(), makeMap()]
  const fields = [makeMap(), makeMap(), makeMap()]
  const scene = makeMap()
  function bind(slot, tex) {
    g.activeTexture(g.TEXTURE0 + slot)
    g.bindTexture(g.TEXTURE_2D, tex)
  }
  function pass(shader, out, w, h, a, b, level) {
    const resize = out.width !== w || out.height !== h
    if (resize) {
      bind(0, out.texture)
      g.texImage2D(
        g.TEXTURE_2D,
        0,
        g.RGBA,
        w,
        h,
        0,
        g.RGBA,
        g.UNSIGNED_BYTE,
        null,
      )
      out.width = w
      out.height = h
    }
    g.framebufferTexture2D(
      g.FRAMEBUFFER,
      g.COLOR_ATTACHMENT0,
      g.TEXTURE_2D,
      out.texture,
      0,
    )
    if (
      resize &&
      g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE
    )
      throw Error('Video motion buffer unavailable')
    bind(0, a)
    bind(1, b || a)
    g.viewport(0, 0, w, h)
    g.useProgram(shader.p)
    const spacing = level ? 4 : 1
    if (shader.px) g.uniform2f(shader.px, 1 / (spacing * w), 1 / (spacing * h))
    if (shader.level) g.uniform1f(shader.level, level)
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
  }
  return {
    close,
    update(first, second, width, height, economy) {
      const [w, h] = flowSize(width, height, economy)
      g.bindFramebuffer(g.FRAMEBUFFER, target)
      try {
        pass(pack, images[0], w, h, first, second)
        for (let i = 1; i <= 2; i++)
          pass(reduce, images[i], w >> i, h >> i, images[i - 1].texture)
        for (let i = 2; i >= 0; i--)
          pass(
            find,
            fields[i],
            w >> (i + 2),
            h >> (i + 2),
            images[i].texture,
            fields[i + 1]?.texture,
            1 << i,
          )
        pass(detect, scene, 1, 1, fields[0].texture)
      } finally {
        g.bindFramebuffer(g.FRAMEBUFFER, null)
        g.viewport(0, 0, g.drawingBufferWidth, g.drawingBufferHeight)
        bind(0, first)
        bind(1, second)
        bind(2, fields[0].texture)
        bind(3, scene.texture)
      }
      return [1 / (4 * w), 1 / (4 * h)]
    },
  }
}
