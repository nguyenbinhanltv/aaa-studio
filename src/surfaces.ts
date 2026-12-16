import * as T from "three";
import { noise } from "./world";
export function shade(
  group: T.Object3D,
) {
  const flash = { value: 0 },
    rim = { value: new T.Color(0) },
    flow = { value: new T.Vector4() },
    // Construct only: x = dissolve 0..1, y = how hard the core and cracks burn
    // (1 = normal), z = phase-two cracks 0..1.
    aura = { value: new T.Vector3(0, 1, 0) };
  const deformation = `
 float hand=smoothstep(.33,.46,abs(position.x))*(1.-smoothstep(.08,.22,position.y));
 transformed.y+=hand*(position.x<0.?flow.y:flow.z);
 transformed.x+=hand*sign(position.x)*flow.w;
 // Dissolving: every shard drifts up and outward at its own pace.
 float tear=fract(sin(dot(position.xy,vec2(12.9898,78.233)))*43758.5453);
 transformed.y+=aura.x*aura.x*(.1+.55*tear);
 transformed.xz*=1.+aura.x*aura.x*.3*tear;`;
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.castShadow = true;
    o.frustumCulled = false;
    const m = new T.MeshStandardMaterial({
      map: o.material.map,
      roughness: 0.72,
    });
    function deform(s: T.WebGLProgramParametersWithUniforms) {
      s.uniforms.flow = flow;
      s.uniforms.aura = aura;
      s.vertexShader =
        "uniform vec4 flow;uniform vec3 aura;varying vec3 bindPoint;\n" +
        s.vertexShader.replace(
          "#include <skinning_vertex>",
          "#include <skinning_vertex>\n bindPoint=position;" +
            deformation,
        );
    }
    if (deformation) {
      const depth = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
      });
      depth.customProgramCacheKey = () => "tacetDepth";
      depth.onBeforeCompile = deform;
      o.customDepthMaterial = depth;
    }
    m.customProgramCacheKey = () => "tacet";
    m.onBeforeCompile = (s) => {
      deform(s);
      Object.assign(s.uniforms, { flash, rimFlash: rim });
      s.fragmentShader =
        "varying vec3 bindPoint;uniform vec4 flow; uniform float flash; uniform vec3 rimFlash,aura;\n" +
        noise +
        "\n" +
        s.fragmentShader
          .replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
 float veil=fb(bindPoint.xy*4.3+bindPoint.z*2.7)*.62+(bindPoint.y*.5+.5)*.38;
 float gone=aura.x*1.16-.08;
 if(veil<gone)discard;
 vec3 base=diffuseColor.rgb;
 float trim=smoothstep(.032,.17,base.r-base.b)*smoothstep(.025,.15,base.g);
 roughnessFactor=.58-.32*trim;`,
          )
          .replace(
            "#include <opaque_fragment>",
            `
 vec3 V=normalize(vViewPosition);
 vec3 sunDir=normalize(mat3(viewMatrix)*vec3(-3.,12.,-19.));
 float edge=1.-clamp(dot(normal,V),0.,1.);
 float rim=smoothstep(.44,.88,edge)*smoothstep(-.33,.56,dot(normal,sunDir));
 vec3 lit=outgoingLight;
 vec2 q=bindPoint.xy+bindPoint.z*vec2(.39,.63);
 float grain=noise2(q*vec2(48.,670.));
 float wear=fb(q*23.);
 float lightness=dot(base,vec3(.3,.59,.11));
 float metal=max(trim,smoothstep(.35,.72,lightness)*.57);
 vec3 dark=vec3(.009,.016,.034)+vec3(.16,.19,.26)*lightness*(.49+wear);
 vec3 gold=vec3(.91,.45,.104)*(.36+.31*grain+lightness*.69);
 lit=mix(dark,gold,metal)*(.62+.62*smoothstep(-.12,.04,normal.y))+.19*lit;
 lit+=vec3(1.36,.86,.38)*rim+vec3(.32,.54,.77)*pow(edge,4.);
 float line=abs(fb(q*9.+vec2(wear*.68,0.))-.51);
 // Phase two opens the cracks wider, turns them crimson and quickens the pulse.
 float ember=(1.-smoothstep(.003,.017+.014*aura.z,line))*smoothstep(.47-.13*aura.z,.68-.07*aura.z,wear)*(1.-metal);
 float core=1.-smoothstep(.065,.121+.05*aura.z,length(bindPoint.xy-vec2(0.,.54)));
 lit+=mix(vec3(2.8,.89,.09),vec3(3.5,.3,.13),aura.z)*(core*.9+ember*.74)*(.76+.24*sin(flow.x*(4.+6.*aura.z)))*aura.y;
 lit+=vec3(5.,1.7,.32)*(1.-smoothstep(0.,.075,veil-gone))*step(.004,aura.x);
 // Hit rim-flash: hot fresnel edge plus a faint body lift, held through hitstop.
 outgoingLight=lit+vec3(1.48,.48,.21)*flash+rimFlash*(.16+2.6*pow(edge,1.6));
 #include <opaque_fragment>`,
          );
    };
    o.material = m;
  });
  return { flash, flow, rim, aura };
}
export function contact(parent: T.Group, r: number, opacity: number) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { strength: { value: opacity } },
    vertexShader:
      "varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 st;uniform float strength;void main(){vec2 p=st*2.-1.;gl_FragColor=vec4(.002,.004,.011,strength*pow(max(0.,1.-dot(p,p)),3.));}",
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(r * 2, r * 1.55), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.017;
  parent.add(mesh);
  return mesh;
}
