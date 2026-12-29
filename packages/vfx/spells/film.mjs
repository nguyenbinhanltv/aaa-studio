// The library room shares one WebGL renderer across picks. Placed casts use the scene's own postprocessing.
import { T, plane, value } from './core.mjs'
function quad(frag, uniforms) {
  const mat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: 'varying vec2 U;void main(){U=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'varying vec2 U;\n' + frag,
  })
  const o = new T.Mesh(plane(), mat)
  o.frustumCulled = false
  return o
}
const down = `uniform sampler2D inputMap, stageMap;uniform vec2 d;uniform float gate;
vec3 tap(float i,float j){return texture2D(inputMap,U+vec2(i,j)*d).rgb;}
void main(){
 vec3 col=tap(0.,0.)*.125;
 col+=(tap(-2.,2.)+tap(-2.,-2.)+tap(2.,-2.)+tap(2.,2.))*.03125;
 col+=(tap(0.,2.)+tap(0.,-2.)+tap(2.,0.)+tap(-2.,0.))*.0625;
 col+=(tap(-1.,-1.)+tap(1.,-1.)+tap(-1.,1.)+tap(1.,1.))*.125;
 if(gate>.5){
  col=max(vec3(0.),col-texture2D(stageMap,U).rgb);
  col*=smoothstep(.15,.86,max(col.r,max(col.g,col.b)));
 }
 gl_FragColor=vec4(min(col,vec3(8.)),1.);
}`
const finish = `uniform sampler2D hd,stageMap,g0,g1,g2,g3,g4;
uniform float bloom;
uniform vec2 pixel;
vec3 blur(sampler2D m,vec2 v,vec2 o){
 vec3 a=texture2D(m,v).rgb*4.;
 a+=texture2D(m,v+o).rgb+texture2D(m,v-o).rgb+texture2D(m,v+vec2(o.x,-o.y)).rgb+texture2D(m,v+vec2(-o.x,o.y)).rgb;
 return a*.125;
}
void main(){
 vec2 p=U-.5;float vig=1.-.41*dot(p,p);
 vec3 hdr=texture2D(hd,U).rgb;
 if(bloom>.0){
  vec3 glow=blur(g0,U,pixel*2.)*.135+blur(g1,U,pixel*4.)*.22+blur(g2,U,pixel*8.)*.31+blur(g3,U,pixel*16.)*.42+blur(g4,U,pixel*32.)*.51;
  hdr+=glow*bloom;
 }
 vec3 y=max(vec3(.0),hdr*1.02*vig);
 vec3 t=y*(2.51*y+.105)/(y*(2.43*y+.59)+.16);
 t=mix(t,t/(1.+.085*max(max(t.r,t.g),t.b)),.38);
 t=pow(clamp(t,0.,1.),vec3(.456));
 float dither=fract(52.982*fract(dot(vec2(.06711,.005837),gl_FragCoord.xy)));
 // Keep the shared stage in its own colour space. Grade only the pixels a spell changes.
 vec3 bg=texture2D(stageMap,U).rgb;
 vec3 delta=abs(hdr-bg);
 float mask=smoothstep(.00035,.028,max(delta.r,max(delta.g,delta.b)));
 vec3 base=linearToOutputTexel(vec4(bg,1.)).rgb;
 gl_FragColor=vec4(mix(base,t+(.5-dither)*.008,mask),1.);
}`

export function createFilm(r) {
  const size = new T.Vector2()
  const fp = r.extensions.has('EXT_color_buffer_float')
  function rt(depthBuffer = false) {
    return new T.WebGLRenderTarget(1, 1, { type: fp ? T.HalfFloatType : T.UnsignedByteType, depthBuffer })
  }
  const main = rt(true),
    stage = rt(true),
    blurs = Array.from({ length: 5 }, () => rt()),
    passCam = new T.Camera()
  const dec = quad(down, { inputMap: value(null), stageMap: value(stage.texture), d: value(new T.Vector2()), gate: value(0) })
  const out = quad(finish, {
    hd: value(main.texture),
    stageMap: value(stage.texture),
    bloom: value(fp ? 0.234 : 0),
    pixel: value(new T.Vector2()),
    ...Object.fromEntries(blurs.map((a, i) => ['g' + i, value(a.texture)])),
  })
  return {
    draw(scene, camera, root, glow = true) {
      if (!root?.visible) return r.render(scene, camera)
      const was = r.getRenderTarget()
      out.material.uniforms.bloom.value = fp && glow ? 0.234 : 0
      const { x: w, y: h } = was ? size.set(was.width, was.height) : r.getDrawingBufferSize(size)
      main.setSize(w, h)
      stage.setSize(w, h)
      blurs.forEach((b, j) => b.setSize(Math.ceil(w / (2 << j)), Math.ceil(h / (2 << j))))
      out.material.uniforms.pixel.value.set(1 / w, 1 / h)
      try {
        // Read the backdrop, including the floor, without changing the scene's camera or lights.
        r.setRenderTarget(stage)
        root.visible = false
        try {
          r.render(scene, camera)
        } finally {
          root.visible = true
        }
        r.setRenderTarget(main)
        r.render(scene, camera)
        if (fp && glow) {
          let source = main
          for (const b of blurs) {
            const u = dec.material.uniforms
            u.inputMap.value = source.texture
            u.gate.value = source === main ? 1 : 0
            u.d.value.set(0.89 / source.width, 0.89 / source.height)
            r.setRenderTarget(b)
            r.render(dec, passCam)
            source = b
          }
        }
      } finally {
        r.setRenderTarget(was)
      }
      r.render(out, passCam)
    },
    dispose() {
      for (const rt of [stage, main, ...blurs]) rt.dispose()
      for (const mesh of [dec, out]) {
        mesh.material.dispose()
        mesh.geometry.dispose()
      }
    },
  }
}
