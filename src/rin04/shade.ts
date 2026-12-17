// Rin04 shading: the approved M08A.1 / M09 look. Port of Codex's preview reader
// (work/rin04-m09/preview/rig.ts) without the per-frame post-skin corrections,
// plus the game's hit flash and rim. faceGLSL is compiled from the blend's own
// face node tree (work/rin-kit04/game/facecheck.py), identical to Codex's.
import * as T from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

const vertexShader = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
attribute vec3 _restmm,_portrait,_silk,_ruby,_cascade;
varying vec3 vRest,vProj,vN,vV,s,r,h;
varying vec2 vUv;
void main(){
 #include <beginnormal_vertex>
 #include <morphnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <defaultnormal_vertex>
 #include <begin_vertex>
 #include <morphtarget_vertex>
 #include <skinning_vertex>
 #include <project_vertex>
 vRest=_restmm;vProj=_portrait;vN=transformedNormal;vV=-mvPosition.xyz;
 vUv=uv;s=_silk;r=_ruby;h=_cascade;
}`;

function frag(ink: string) {
  return `
vec2 flip(vec2 v){return vec2(v.x,1.-v.y);}
varying vec3 vRest,vProj,vN,vV,s,r,h;
varying vec2 vUv;
uniform sampler2D body,head,z,pigmentMap,surface,cascade,ruby,silk,cz,rz,sz;
uniform float hair,veil,flash,rimGain;
uniform vec3 rimColor;
uniform bool facial;
${ink.replace(/texture2D\(stroke,vec2\(([^)]+)\)\)/g, "textureLod(stroke,flip(vec2($1)),clamp(log2(max(length(fwidth(vec2($1)))*245.,1.)),0.,3.5))")}
float coverage(vec3 p,sampler2D depthMap,float upper,float span){
 if(p.z<=0.||any(lessThan(p.xy,vec2(0.)))||any(greaterThan(p.xy,vec2(1.))))return 0.;
 return clamp((upper-abs(texture2D(depthMap,flip(p.xy)).r-p.z))/span,0.,1.);
}
vec3 layer(vec3 c,vec3 p,sampler2D plate,sampler2D depthMap){
 vec4 t=texture2D(plate,flip(p.xy));
 return mix(c,t.rgb,t.a*coverage(p,depthMap,.005,.004));
}
void main(){
 float nl=dot(normalize(vN),vec3(-.56,.60,.57));
 vec3 ramp=mix(vec3(.66,.52,.62),vec3(.79,.66,.73),clamp(nl/.18,0.,1.));
 ramp=mix(ramp,vec3(.94,.89,.87),clamp((nl-.18)/.07,0.,1.));
 ramp=mix(ramp,vec3(1.12,1.06,1.),clamp((nl-.25)/.65,0.,1.));
 vec4 photo=texture2D(head,flip(vProj.xy));
 float a=photo.a*coverage(vProj,z,.013,.011);
 vec3 c=mix(texture2D(body,vUv).rgb,photo.rgb,a);
 if(!facial){
 c=layer(c,s,silk,sz);c=layer(c,r,ruby,rz);c=layer(c,h,cascade,cz);
 }
 c*=mix(vec3(1.),ramp,.61);
 vec3 ctrl=texture2D(surface,vUv).rgb;
 c=mix(c,texture2D(pigmentMap,vUv).rgb,hair*(facial?.18:.44)+veil*.52);
 c=mix(c,vec3(.92,.494,.151),ctrl.g*veil);
 c=mix(c,vec3(1.,.927,.79),ctrl.r*(hair*(facial?.69:.91)+veil));
 if(facial&&abs(vRest.x-1.5)<65.&&vRest.z>1580.&&vRest.z<1710.&&vRest.y< -49.)c=face(c,vRest,a);
 c*=.933033;
 // game: hit flash and coloured rim (src/actors.ts tone)
 float fr=pow(1.-abs(dot(normalize(vN),normalize(vV))),3.);
 c+=rimColor*fr*rimGain;
 c=mix(c,vec3(1.),flash*.55);
 gl_FragColor=vec4(c,1.-veil*.63*ctrl.b);
 #include <colorspace_fragment>
}`;
}

export type Rin04Meta = {
  version: number;
  fps: number;
  faceGLSL: string;
  maps: Record<string, number>;
  clips: { name: string; count: number; param: number }[];
  facial: number[];
  skinParts: number[];
};

export async function shadeRin04(gltf: GLTF, tone: { flash: { value: number }; rim: { value: T.Color } }) {
  const meta = gltf.scene.userData.rin04 as Rin04Meta;
  const param = new Float32Array(44);
  const maps: Record<string, { value: T.Texture }> = {};
  await Promise.all(
    Object.entries(meta.maps).map(async ([k, i]) => {
      const t: T.Texture = await gltf.parser.getDependency("texture", i);
      t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
      t.flipY = false;
      t.colorSpace = ["body", "skin", "head", "pigmentMap", "silk", "ruby", "cascade"].includes(k)
        ? T.SRGBColorSpace
        : T.NoColorSpace;
      if (k.endsWith("z")) t.minFilter = T.LinearFilter;
      if (k === "stroke") t.anisotropy = 8;
      t.needsUpdate = true;
      maps[k] = { value: t };
    }),
  );
  const fragmentShader = frag(meta.faceGLSL);
  const shared = { flash: tone.flash, rimColor: tone.rim, rimGain: { value: 1 }, param: { value: param } };
  const materials: T.ShaderMaterial[] = [];
  const cache = new Map<string, T.ShaderMaterial>();
  gltf.scene.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    o.frustumCulled = false;
    o.castShadow = true;
    const u = o.userData.part !== undefined ? o.userData : o.parent!.userData;
    const p = Number(u.part);
    if (!p) return; // the W04 keeps its PBR material
    const facial = meta.facial.includes(p),
      skin = meta.skinParts.includes(p);
    const key = [facial, skin, u.hair, u.veil].join();
    let mat = cache.get(key);
    if (!mat) {
      mat = new T.ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: T.DoubleSide,
        transparent: !!u.veil,
        depthWrite: !u.veil,
        uniforms: {
          ...maps,
          body: skin ? maps.skin : maps.body,
          ...shared,
          hair: { value: u.hair },
          veil: { value: u.veil },
          facial: { value: facial },
        },
      });
      Object.assign(mat.defaultAttributeValues, {
        _restmm: [0, 0, 0],
        _portrait: [0, 0, 0],
        _ruby: [0, 0, 0],
        _silk: [0, 0, 0],
        _cascade: [0, 0, 0],
      });
      cache.set(key, mat);
      materials.push(mat);
    }
    o.material = mat;
  });
  return { meta, param, materials };
}
