import * as T from "three";

// Periodic stone height field. RG store the two slopes, B the mineral mask,
// A the fine grain. All three maps share the same filtered mip chain.
let strata: T.DataTexture | undefined;
export function stoneField() {
  if (strata) return strata;
  const n = 512,
    mask = n - 1,
    count = n * n;
  const heights = new Float32Array(count),
    texels = new Uint8Array(count * 4);
  let seed = 137;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const noise = Float32Array.from({ length: count }, random);
  for (let pitch = 64; pitch >= 1; pitch >>= 1) {
    const weight = Math.pow(pitch, 0.52);
    for (let y = 0; y < n; y++) {
      const row = (y - (y % pitch)) * n,
        next = (row + pitch * n) % count;
      let v = (y % pitch) / pitch;
      v *= v * (3 - 2 * v);
      for (let x = 0; x < n; x++) {
        const a = x - (x % pitch),
          b = (a + pitch) & mask;
        let u = (x % pitch) / pitch;
        u *= u * (3 - 2 * u);
        heights[y * n + x] +=
          weight *
          ((noise[row + a] * (1 - u) + noise[row + b] * u) * (1 - v) +
            (noise[next + a] * (1 - u) + noise[next + b] * u) * v -
            0.5);
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const x = i & mask,
      row = i - x;
    texels[i * 4] =
      128 +
      32 * (heights[row + ((x - 1) & mask)] - heights[row + ((x + 1) & mask)]);
    texels[i * 4 + 1] =
      128 + 32 * (heights[(i - n + count) % count] - heights[(i + n) % count]);
    texels[i * 4 + 2] = T.MathUtils.clamp(128 + heights[i] * 15, 0, 255);
    texels[i * 4 + 3] = noise[i] * 255;
  }
  const t = new T.DataTexture(texels, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipMapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (strata = t);
}
export const mineralGLSL = `
 uniform sampler2D strata;
 vec4 stone(vec2 p){
  vec4 n=texture2D(strata,p*.239);
  vec4 grain=texture2D(strata,p.yx*.87);
  return vec4((n.xy-.5)*.76+(grain.yx-.5)*.39,n.z,grain.a);
 }
 float stroke(float d,float width){
  float w=max(.0004,fwidth(d)*.65);
  return 1.-smoothstep(width-w,width+w,abs(d));
 }
`;
export const stoneNormal = `
 #include <normal_fragment_maps>
 normal=normalize(normal+mat3(viewMatrix)*vec3(rock.x,0.,rock.y)*relief);`;

type Scalar = { value: number };
// One batch of camera-facing quads per map. Time drives both the motion and
// the fade at the wrap seam. No particle matrix or attribute uploads in play.
export function currents(
  root: T.Object3D,
  time: Scalar,
  kind: "shrine" | "chase" | "abyss",
  cool: Scalar = { value: 0 },
  speed: Scalar = { value: 0 },
) {
  const chase = kind === "chase",
    shrine = kind === "shrine";
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: { time, cool, speed },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float time,cool,speed;varying vec2 st;varying vec3 light;
   void main(){
    st=uv*2.-1.;
    float i=float(gl_InstanceID)+1., s=fract(i*.618034), h=fract(i*.31831);
    float a=i*2.401+time*.018;
    float t=fract(i*.1732+time*(.042+.047*s));
    float r=${shrine ? "5.+h*11." : chase ? "3.6+h*19." : "11.+h*22."};
    vec3 p=vec3(cos(a)*r,t*${shrine ? "6.-.4" : "22.-6."},sin(a)*r);
    p.xz+=vec2(sin(time*1.3+i),cos(time*.66+i))*.72;
    ${chase ? "p.z+=cameraPosition.z-16.;" : ""}
    vec4 eye=viewMatrix*vec4(p,1.);
    vec2 scale=vec2(.028,.062)*(.42+1.4*s*s);
    ${chase ? "scale.y*=1.+speed*5.;" : ""}
    float tilt=${chase ? "speed*eye.x*.085" : ".44*sin(time+i)"};
    eye.xy+=mat2(1.,-tilt,tilt,1.)*(position.xy*scale);
    light=mix(vec3(2.5,${shrine ? "1.27,.36" : ".42,.08"}),vec3(.42,1.6,2.),cool)
       *smoothstep(0.,.16,t)*(1.-smoothstep(.74,1.,t))*smoothstep(1.5,5.,-eye.z)*(.65+.35*sin(i+time*3.));
    gl_Position=projectionMatrix*eye;
   }`,
      fragmentShader: `varying vec2 st;varying vec3 light;
   void main(){gl_FragColor=vec4(light*max(0.,1.-dot(st,st)),1.);}`,
    }),
    shrine ? 180 : 460,
  );
  mesh.name = kind + "_currents";
  mesh.frustumCulled = false;
  root.add(mesh);
}

// The same carved basalt columns recede through warm and frost fog.
// Their etchings use object coordinates, so they move with each stone.
export function sentinels(root: T.Object3D, time: Scalar, cool?: Scalar) {
  const n = cool ? 112 : 76,
    batch = new T.InstancedMesh(
      new T.CylinderGeometry(0.86, 1, 1, 6, 1).translate(0, 0.5, 0),
      new T.ShaderMaterial({
        uniforms: { time, cool: cool ?? { value: 0 } },
        vertexShader: `uniform float time;varying vec3 w;varying vec2 st;varying float seed,facet;
 void main(){
 seed=float(gl_InstanceID)*2.39996;
 st=uv;st.x*=6.;
 w=(instanceMatrix*vec4(position,1.)).xyz;
 w.y+=sin(time*.28+seed)*1.05;
 facet=dot(normalize(mat3(instanceMatrix)*normal),normalize(vec3(-.8,.24,.6)));
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`,
        fragmentShader: `uniform float time,cool;varying vec3 w;varying vec2 st;varying float seed,facet;
 void main(){
 float d=length(w-cameraPosition), h=st.y, x=abs(fract(st.x)-.5);
 float haze=clamp(.08+.74*smoothstep(18.,115.,d)+.49*(1.-smoothstep(-24.,6.,w.y)),0.,.94);
 vec3 fog=mix(vec3(.42,.049,.066),vec3(.22,.49,.65),cool);
 vec3 col=mix(vec3(.027,.013,.033),vec3(.018,.057,.102),cool)*(.9+.56*facet);
 float joint=abs(fract(h*7.+.1)-.5);
 float band=abs(abs(h-.89)-.026);
 float sigil=abs(x*.16+abs(h-.69)-.047);
 float lit=step(.23,sin(seed))*(1.-smoothstep(.001,.004,sigil)+.54*(1.-smoothstep(.003,.011,x))*smoothstep(.35,.68,h));
 col+=mix(vec3(1.1,.21,.075),vec3(.39,1.2,1.7),cool)*(.17*smoothstep(.47,.5,x)+.52*(1.-smoothstep(.001,.004,band))+lit*.9);
 col*=.72+.28*smoothstep(.01,.027,joint);
 gl_FragColor=vec4(mix(col,fog,haze),1.);
 }`,
      }),
      n,
    );
  const o = new T.Object3D();
  for (let i = 0; i < n; i++) {
    const u = (i * 0.618034) % 1,
      v = (i * 0.41421) % 1,
      a = i * 2.39996;
    const size = 1.25 + v * v * 5;
    if (cool)
      o.position.set(
        (i % 2 ? 1 : -1) * (12 + u * 56),
        -32 + Math.sin(i * 38) * 16,
        -172 + 1.74 * i,
      );
    else
      o.position.set(
        Math.sin(a) * (33 + u * 78),
        -41,
        Math.cos(a) * (33 + u * 78),
      );
    o.scale.set(size, (cool ? 27 : 39) + v * (cool ? 30 : 41), size);
    // Reserve a window behind Suhsin for the eclipse and attack silhouettes.
    if (!cool && Math.cos(a)<-.90) o.scale.y = 36+u*5;
    o.rotation.set(0.08 * Math.sin(i), a, 0.18 * Math.cos(i * 17));
    o.updateMatrix();
    batch.setMatrixAt(i, o.matrix);
  }
  batch.frustumCulled = false;
  batch.name = "basalt_sentinels";
  root.add(batch);
}
