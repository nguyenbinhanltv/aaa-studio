import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { sceneLens } from "../core/sceneLens";
import { theme } from "./theme";
import { fixedFrame, viewSize } from "../core/view-size";
import { byId } from "../core/dom";
export const DISTORTION_LAYER = 7;
export function renderer() {
  const canvas = document.querySelector("canvas")!;
  const r = new T.WebGLRenderer({
    canvas,
    antialias: false, // cleanup-r1: no MSAA; the composer's targets + SMAA do the anti-aliasing
    powerPreference: "high-performance",
  });
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1;
  const camera = new T.PerspectiveCamera(50, 1, 0.06, 200),
    scene = new T.Scene();
  // cleanup-r4: hidden direct children (ghost and afterimage pools, off-stage boss sets) skip the
  // per-frame matrix pass; they are updated on the frame they are shown, and with force as before.
  // three's own pass forces every child each frame (updateMatrix marks the scene dirty); this one
  // does the same for shown children and reaches hidden ones only when the caller passes force.
  scene.updateMatrixWorld = function (force?: boolean) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    this.matrixWorld.copy(this.matrix);
    this.matrixWorldNeedsUpdate = false;
    for (const child of this.children) if (force || child.visible) child.updateMatrixWorld(true);
  };
  // A signed, half-resolution vector field. The composer's HDR read buffer
  // supplies scene colour, so there is no second arena render.
  const distortion = new T.Scene();
  const field = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  const savedClear = new T.Color();
  let tintKey: unknown = null; // cleanup-r1: tint key, parse the theme colour only when it changes
  const composer = new EffectComposer(r);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new T.Vector2(640, 360), 0.255, 0.24, 1.77);
  composer.addPass(bloom);
  let lens: ShaderPass | undefined;
  const post = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      field: { value: null },
      refractOn: { value: 0 },
      flash: { value: 0 },
      pulse: { value: 0 },
      ult: { value: 0 },
      kind: { value: 0 },
      aspect: { value: 1 },
      wave: { value: [new T.Vector4(), new T.Vector4()] },
      tint: { value: new T.Color() },
      // Stage screen layer (fight/frame.ts stageScreen): dim, coloured flash, invert, radial blur. All four stay at rest
      // since 2026-12-21: the ultimate that dimmed it went with its fighter.
      sdim: { value: 1 },
      sflash: { value: new T.Vector3() },
      sinv: { value: 0 },
      sblur: { value: 0 },
      sblurAt: { value: new T.Vector2(0.5, 0.5) },
    },
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    // Shockwave refraction, chromatic pulse, grade, eclipse domain and impact flash.
    fragmentShader: `uniform sampler2D tDiffuse,field;uniform float refractOn;uniform vec3 tint;uniform float pulse,ult,flash,kind,aspect,sdim,sinv,sblur;uniform vec3 sflash;uniform vec2 sblurAt;uniform vec4 wave[2];varying vec2 v;
 void main(){vec2 uv=v;
 for(int i=0;i<2;i++){vec4 w=wave[i];if(w.w>.001){vec2 d=uv-w.xy;d.x*=aspect;float l=length(d);
  uv-=d/max(l,1e-4)*exp(-pow((l-w.z)*9.,2.))*w.w*.035*vec2(1./aspect,1.);}}
 if(refractOn>.5)uv=clamp(uv+clamp(texture2D(field,v).xy,vec2(-.035),vec2(.035))*vec2(1./aspect,1.),.001,.999);
 vec2 p=uv-.5;vec2 d=p*dot(p,p)*pulse*.071;vec3 c=texture2D(tDiffuse,uv).rgb;
 if(pulse>.002){c.r=texture2D(tDiffuse,uv+d).r;c.b=texture2D(tDiffuse,uv-d).b;}
 float y=dot(c,vec3(.2126,.7152,.0722));
 c*=mix(vec3(.85,.945,1.11),vec3(1.075,1.02,.935),smoothstep(.07,.93,y));
 c=max(vec3(0.),c-.004)*(1.-dot(p,p)*.79);
 c=mix(c,mix(vec3(y),c,.6)*(vec3(.44,.2,.3)+tint*vec3(.8,.5,.4)),ult);
 if(sblur>.001){vec2 bd=(uv-sblurAt)*sblur*.06;vec3 bs=c;for(int i=1;i<14;i++)bs+=texture2D(tDiffuse,uv-bd*float(i)).rgb;c=bs/14.;}
 c=c*sdim+sflash;if(sinv>.001)c=mix(c,1.-clamp(c,0.,1.),sinv);
 if(flash>.5){float m=1.5/(1.+y*11.);
  if(kind>4.5){vec2 q=vec2((v.x-.5)*aspect,v.y-.5);float sil=step(.36,y);
   // vfx-r34: graphic ink frames converging on her (no scene threshold): radial brush strokes (5, and 9
   // inverted), one white line (6), a brush mass with an X of thin streaks (7).
   vec2 d=q-vec2(-.1,-.14);float an=atan(d.y,d.x),r=length(d);
   if(kind<5.5||(kind>8.5&&kind<9.5)){float sp=kind>8.5?7.:9.55,o=kind>8.5?.5:0.,lane=floor(an*sp+o),h=fract(sin(lane*91.7)*437.6),h2=fract(sin(lane*17.3)*91.1);
    float r0=.04+.22*fract(h*7.3),r1=r0+.25+.75*h,u=clamp((r-r0)/(r1-r0),0.,1.),mid=abs(fract(an*sp+o)-.5)*2.;
    float w=(.15+.75*h2)*pow(sin(3.1416*u),.55)*(.9+.1*sin(an*240.+h*9.)),br=step(mid,w)*step(.3,h);
    c=vec3(kind>8.5?1.-br:br);}
   else if(kind<6.5)c=vec3(1.-smoothstep(.0015,.005,abs(q.x)));
   else if(kind<7.5){float m=step(abs(an-2.3+.16*sin(r*6.))+.05*sin(an*70.+r*30.)+.04*sin(an*190.),.3*smoothstep(.0,.35,r))*step(r,1.25);
    float x1=abs(dot(d,vec2(-.43,.9))),x2=abs(dot(d,vec2(.39,.92)));
    float xl=max(1.-smoothstep(.002+.012*r,.006+.03*r,x1),1.-smoothstep(.002+.008*r,.005+.02*r,x2));c=vec3(max(m,xl));}
   else c=kind>9.5?vec3(.012,.018,.05)+vec3(.05,.1,.25)*exp(-dot(q,q)*40.):vec3(1.);} // vfx-r43: 10 is the black beat
  else if(kind>3.5){float ink=smoothstep(.24,.68,y);float slash=1.-smoothstep(.004,.022,abs((v.x-.5)*aspect*.44-(v.y-.46)));
   vec3 wash=mix(vec3(.012,.048,.068),vec3(.95,.99,.98),ink);
   float rimEdge=abs(ink-smoothstep(.24,.68,dot(texture2D(tDiffuse,uv+vec2(.0035,0.)).rgb,vec3(.2126,.7152,.0722))));
   c=wash+vec3(.16,.96,.88)*(rimEdge*1.5+slash*1.35);}
  else if(kind>1.5){float s=(v.x-.5)*aspect*.62+(v.y-.5),q=step(.2,y);
   c=kind>2.75?vec3(smoothstep(.05,.48,y)*1.3):max(vec3(abs(abs(q-step(0.,s))-step(2.25,kind))),vec3(1.-smoothstep(.003,.014,abs(s))));}
  else c=kind<.5?vec3(m):vec3(m*1.7,m*.1,m*.2)+vec3(1.3)*smoothstep(.55,1.2,y);}
 gl_FragColor=vec4(c,1.);}`,
  });
  post.uniforms.field.value = field.texture;
  composer.addPass(post);
  composer.addPass(new SMAAPass());
  composer.addPass(new OutputPass());
  let scale = 1;
  // Studio v2 L9: the size comes from the size provider (packages/core/view-size.ts: the Studio's viewport cell, else the
  // window). render() applies it before it draws, so the canvas is resized at most once a frame and never while
  // nothing changes; a quality step only marks it. One setDrawingBufferSize sets the pixel ratio and the size together.
  // The 2.1 MP ceiling counts the picture's own pixels. While the Studio's fixed steps run, the fixed 16:9 frame is
  // drawn at its own size, one device px to a px, whatever the cell and the quality step.
  let width = 0,
    height = 0,
    framed = false,
    stale = true;
  function resize() {
    const s = viewSize(),
      f = fixedFrame(),
      w = Math.max(1, f?.width ?? s.width),
      h = Math.max(1, f?.height ?? s.height);
    if (!stale && w === width && h === height && !!f === framed) return;
    stale = false;
    width = w;
    height = h;
    framed = !!f;
    const ratio = f ? 1 : Math.min(devicePixelRatio, 1.5, Math.sqrt(2100000 / (w * h))) * scale;
    r.setDrawingBufferSize(w, h, ratio);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    post.uniforms.aspect.value = camera.aspect;
    field.setSize(Math.ceil(w * ratio * 0.5), Math.ceil(h * ratio * 0.5));
    composer.setSize(w * ratio, h * ratio);
    bloom.setSize(w * ratio * 0.55, h * ratio * 0.55);
  }
  resize();
  let preset=0;
  const qualityButton=byId("mapQuality");
  const glowButton=byId("mapBloom");
  if(qualityButton)qualityButton.onclick=()=>{
    preset=(preset+1)%3;
    qualityButton.textContent=["Auto","Full","75%"][preset];
    scale=preset===2?.75:1;
    stale=true;
  };
  if(glowButton)glowButton.onclick=()=>{
    bloom.enabled=!bloom.enabled;
    glowButton.textContent=bloom.enabled?"Bloom on":"Bloom off";
    glowButton.setAttribute("aria-pressed",String(bloom.enabled));
  };
  function quality(fps: number) {
    if(preset)return;
    const next =
      fps < 49
        ? Math.max(0.64, scale - 0.12)
        : fps > 58
          ? Math.min(1, scale + 0.06)
          : scale;
    if (next !== scale) {
      scale = next;
      stale = true;
    }
  }
  // kind: 0 = inverted monochrome flash, 1 = crimson flash, 2 and 2.5 = a
  // black-and-white frame split along a diagonal and its inverse, 3 = a
  // monochrome wash.
  function render(
    pulse: number,
    ult: number,
    flash = 0,
    kind = 0,
    exposure = 1,
    stage?: { dim: number; flash: [number, number, number]; invert: number; blur: number; at: [number, number] },
  ) {
    resize();
    post.uniforms.sdim.value = stage?.dim ?? 1;
    post.uniforms.sflash.value.set(...(stage?.flash ?? [0, 0, 0]));
    post.uniforms.sinv.value = stage?.invert ?? 0;
    post.uniforms.sblur.value = stage?.blur ?? 0;
    if (stage) post.uniforms.sblurAt.value.set(...stage.at);
    r.toneMappingExposure = exposure;
    post.uniforms.flash.value = flash;
    post.uniforms.kind.value = kind;
    post.uniforms.pulse.value = pulse;
    post.uniforms.ult.value = ult;
    if (tintKey !== theme.core) post.uniforms.tint.value.set((tintKey = theme.core)); // cleanup-r1: tint parse
    const active = distortion.children.some((child) => child.visible);
    post.uniforms.refractOn.value = active ? 1 : 0;
    if (active) {
      const mask = camera.layers.mask,
        alpha = r.getClearAlpha(),
        old = r.getRenderTarget();
      r.getClearColor(savedClear);
      camera.layers.set(DISTORTION_LAYER);
      r.setClearColor(0, 0);
      r.setRenderTarget(field);
      r.render(distortion, camera);
      r.setClearColor(savedClear, alpha);
      r.setRenderTarget(old);
      camera.layers.mask = mask;
    }
    const nextLens = sceneLens.get(scene);
    if (lens !== nextLens) {
      if (lens) composer.removePass(lens);
      lens = nextLens;
      if (lens) composer.insertPass(lens, composer.passes.indexOf(bloom) + 1);
    }
    composer.render();
  }
  async function warmup() {
    // cleanup-r2: compile hidden objects too (VFX pools, trails, speed lines, other characters' effects), so
    // nothing compiles on its first use mid-fight. Lights keep their state: the light count is part of
    // every lit program, and a light shown here would compile programs the game never uses.
    const seen = new Set<T.Object3D>(), flipped: [T.Object3D, boolean][] = [];
    scene.traverseVisible((o) => seen.add(o));
    scene.traverse((o) => {
      if (seen.has(o)) return;
      const want = !(o as T.Light).isLight;
      if (o.visible !== want) flipped.push([o, o.visible]), (o.visible = want);
    });
    // Compile into the composer's target, as the game draws: on the canvas three would build the
    // tone-mapped sRGB variant of every program, which play never uses.
    const target = r.getRenderTarget();
    r.setRenderTarget(composer.readBuffer);
    await r.compileAsync(scene, camera);
    r.setRenderTarget(target);
    for (const [o, v] of flipped) o.visible = v;
    camera.layers.enable(DISTORTION_LAYER);
    await r.compileAsync(distortion, camera);
    camera.layers.disable(DISTORTION_LAYER);
    render(1, 0.4);
    render(0, 0);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  }
  const waves = post.uniforms.wave.value as T.Vector4[];
  return {
    distortion,
    render,
    canvas,
    camera,
    scene,
    quality,
    warmup,
    waves,
    device: r,
    /** Studio v2 G9c: the target the scene pass draws into, for compiling an item loaded in the page (projects/studio-demo/studio/arena/warm.ts). */
    target: () => composer.readBuffer,
  };
}
