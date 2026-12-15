import * as T from "three";
import { noise } from "./world";
export function shade(
  group: T.Object3D,
  kind: "rin" | "tacet" | "blade" = "rin",
) {
  const flash = { value: 0 },
    rim = { value: new T.Color(0) },
    glow = { value: new T.Color() },
    secondary = { value: Array.from({ length: 4 }, () => new T.Vector3()) },
    flow = { value: new T.Vector4() },
    // Construct only: x = dissolve 0..1, y = how hard the core and cracks burn
    // (1 = normal), z = phase-two cracks 0..1.
    aura = { value: new T.Vector3(0, 1, 0) },
    // Rin only. Her head is one painted surface (no eye or lid geometry), so
    // the shader draws her lids: x = lid 0 open..1 shut, y = focus 0 calm..1
    // intense (narrowed, slanted eyes), z = iris glow.
    face = { value: new T.Vector4() },
    // Vertex positions are quantized: this takes them to her rest pose in metres,
    headRest = { value: new T.Matrix4() },
    // and this turns rest-pose directions on the head into world space.
    headTurn = { value: new T.Matrix3() };
  const deformation =
    kind === "rin"
      ? `
 float cloth=(1.-smoothstep(-.49,.055,position.y))*smoothstep(.12,.235,abs(position.x));
 float hair=smoothstep(.67,.78,position.y)*(1.-smoothstep(.84,.99,position.y))*smoothstep(.016,.115,-position.z+abs(position.x)*.66);
 transformed+=cloth*(position.x<0.?secondary[0]:secondary[1]);
 transformed+=hair*(position.x<0.?secondary[2]:secondary[3]);`
      : kind === "tacet"
        ? `
 float hand=smoothstep(.33,.46,abs(position.x))*(1.-smoothstep(.08,.22,position.y));
 transformed.y+=hand*(position.x<0.?flow.y:flow.z);
 transformed.x+=hand*sign(position.x)*flow.w;
 // Dissolving: every shard drifts up and outward at its own pace.
 float tear=fract(sin(dot(position.xy,vec2(12.9898,78.233)))*43758.5453);
 transformed.y+=aura.x*aura.x*(.1+.55*tear);
 transformed.xz*=1.+aura.x*aura.x*.3*tear;`
        : "";
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.castShadow = true;
    o.frustumCulled = false;
    const m = new T.MeshStandardMaterial({
      map: o.material.map,
      roughness: 0.72,
    });
    function deform(s: T.WebGLProgramParametersWithUniforms) {
      s.uniforms.secondary = secondary;
      s.uniforms.flow = flow;
      s.uniforms.aura = aura;
      s.uniforms.headRest = headRest;
      s.vertexShader =
        "uniform vec3 secondary[4];uniform vec4 flow;uniform vec3 aura;uniform mat4 headRest;varying vec3 bindPoint,restPoint;\n" +
        s.vertexShader.replace(
          "#include <skinning_vertex>",
          "#include <skinning_vertex>\n bindPoint=position;restPoint=(headRest*vec4(position,1.)).xyz;" +
            deformation,
        );
    }
    if (deformation) {
      const depth = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
      });
      depth.customProgramCacheKey = () => kind + "Depth";
      depth.onBeforeCompile = deform;
      o.customDepthMaterial = depth;
    }
    m.customProgramCacheKey = () => kind;
    m.onBeforeCompile = (s) => {
      deform(s);
      Object.assign(s.uniforms, { flash, glow, rimFlash: rim, face, headTurn });
      s.fragmentShader =
        "varying vec3 bindPoint,restPoint;uniform vec4 flow,face;uniform mat3 headTurn; uniform float flash; uniform vec3 glow,rimFlash,aura;\n" +
        noise +
        "\n" +
        s.fragmentShader
          .replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
 ${
   kind === "tacet"
     ? `// Noise dissolve, eaten from the ground up; the burning rim is added below.
 float veil=fb(bindPoint.xy*4.3+bindPoint.z*2.7)*.62+(bindPoint.y*.5+.5)*.38;
 float gone=aura.x*1.16-.08;
 if(veil<gone)discard;`
     : ""
 }
 ${
   kind === "rin"
     ? `// Eyes, mirrored about the face's centre line. The fringe hangs just in
 // front of them, so the lids are confined to the face's own depth.
 vec2 eye=vec2(abs(restPoint.x+.003)-.0455,restPoint.y-1.538);
 float inEye=(1.-smoothstep(.024,.03,abs(eye.x)))*(1.-smoothstep(.015,.019,abs(eye.y)))
  *smoothstep(.018,.024,restPoint.z)*(1.-smoothstep(.0445,.0475,restPoint.z));
 // Focus lowers the lid and tips it down toward the nose.
 float lidY=mix(.021,-.0125,face.x)+face.y*.24*eye.x;
 float lid=smoothstep(lidY-.0011,lidY+.0011,eye.y)*inEye;
 float lash=(1.-smoothstep(.0011,.0027,abs(eye.y-lidY)))*inEye*smoothstep(.03,.14,face.x);
 float iris=inEye*(1.-lid)*smoothstep(.1,.26,diffuseColor.r-diffuseColor.g)*(1.-smoothstep(.3,.5,diffuseColor.g));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.66,.5),lid);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.022,.03),lash);`
     : ""
 }
 vec3 base=diffuseColor.rgb;
 float trim=smoothstep(.032,.17,base.r-base.b)*smoothstep(.025,.15,base.g);
 float silver=smoothstep(.21,.52,base.b);
 roughnessFactor=${kind === "blade" ? ".19" : kind === "tacet" ? ".58-.32*trim" : ".84-.53*trim-.22*silver"};`,
          )
          .replace(
            "#include <opaque_fragment>",
            `
 vec3 V=normalize(vViewPosition);
 vec3 sunDir=normalize(mat3(viewMatrix)*vec3(-3.,12.,-19.));
 float edge=1.-clamp(dot(normal,V),0.,1.);
 float rim=smoothstep(.44,.88,edge)*smoothstep(-.33,.56,dot(normal,sunDir));
 vec3 lit=outgoingLight;
 ${
   kind === "rin"
     ? `
 vec3 keyDir=normalize(mat3(viewMatrix)*vec3(.45,.83,-.28));
 // Face: the generated mesh's normals are lumpy, so skin on the head takes
 // its light from a smooth, front-flattened ellipsoid and shades in one clean step.
 float skin=smoothstep(.2,.36,base.r-base.b)*smoothstep(.5,.75,base.r);
 float faceMask=max(skin,inEye)*smoothstep(1.462,1.48,restPoint.y)*(1.-smoothstep(1.6,1.625,restPoint.y))*smoothstep(-.03,0.,restPoint.z);
 vec3 dome=(restPoint-vec3(-.003,1.56,-.012))*vec3(1.,.7,1.3)+vec3(0.,0.,.03);
 vec3 faceN=normalize(mat3(viewMatrix)*(headTurn*normalize(dome)));
 vec3 shadeN=normalize(mix(normal,faceN,faceMask));
 float key=dot(shadeN,keyDir)+.1*faceMask;
 float lightStep=smoothstep(-.06,.015,key);
 vec3 cel=base*mix(vec3(.58,.439,.50),vec3(1.1,1.02,1.01),lightStep);
 lit=mix(cel,lit,.31*(1.-.75*faceMask))+reflectedLight.directSpecular*.53*(1.-faceMask);
 // Hair: two soft anisotropic bands (Kajiya-Kay) along strands that run down
 // the head, broken up per strand, on top of the cel step.
 float hair=smoothstep(.72,.86,bindPoint.y)*smoothstep(.15,.42,base.b)*(1.-faceMask);
 vec3 strandT=normalize(mat3(viewMatrix)*(headTurn*vec3(0.,1.,0.)));
 vec3 halfV=normalize(keyDir+V);
 float comb=(noise2(bindPoint.xy*vec2(290.,10.))-.5)*.26+.07*sin(bindPoint.x*32.);
 float t1=dot(normalize(strandT+normal*(comb+.1)),halfV);
 float t2=dot(normalize(strandT+normal*(comb-.22)),halfV);
 float facing=smoothstep(.12,.5,dot(normal,V));
 float band=smoothstep(.35,.75,pow(max(0.,1.-t1*t1),38.));
 float sheen=pow(max(0.,1.-t2*t2),9.);
 lit+=hair*facing*(vec3(.5,.45,.38)*band*(.45+.55*lightStep)+base*vec3(.3,.24,.34)*sheen);
 // Rim: a soft warm wrap plus one crisp Fresnel line on the sun side.
 float crisp=smoothstep(.7,.76,edge)*smoothstep(-.2,.3,dot(normal,sunDir));
 lit+=vec3(1.,.59,.27)*(rim*.5+crisp*.42);
 lit+=vec3(2.3,.16,.26)*iris*face.z;
 lit*=1.-.57*smoothstep(.89,.975,edge);
 lit=lit/(1.+.39*lit);`
     : kind === "tacet"
       ? `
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
 `
       : `
 lit+=vec3(1.,.74,.58)*rim+glow*smoothstep(.007,.12,base.r-base.g);
 `
 }
 // Hit rim-flash: hot fresnel edge plus a faint body lift, held through hitstop.
 outgoingLight=lit+vec3(1.48,.48,.21)*flash+rimFlash*(.16+2.6*pow(edge,1.6));
 #include <opaque_fragment>`,
          );
    };
    o.material = m;
  });
  return { flash, glow, flow, rim, aura, secondary, face, headRest, headTurn };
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
