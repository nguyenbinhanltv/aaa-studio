import * as T from "three";
const vertexShader =
  "varying vec2 p;varying vec3 world; void main(){world=position;p=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const disc = `
varying vec2 p;
uniform float phase,energy,kind,backView;
float line(float d,float w){return 1.-smoothstep(w,w+max(.0016,fwidth(d)),abs(d));}
void main(){
 float r=length(p),a=atan(p.y,p.x),s=a+phase*.46;
 float corona=.53+.12*sin(10.*s+phase)*sin(10.*s+phase);
 float rays=pow(.5+.5*cos(48.*s+3.*sin(s*4.)),9.);
 float b=abs(r-.539);
 vec3 ruby=vec3(1.,.024,.113),gold=vec3(1.,.687,.30);
 float rim=exp(-b*12.)*.6+exp(-b*85.);
 float noise=.62+.21*sin(67.*a+6.*r+phase)+.12*sin(113.*a-33.*r+2.*phase);
 float marks=step(.86,cos(96.*s))*(step(.73,r)-step(.76+.044*step(.64,cos(12.*s)),r));
 float lace=line(r-corona,.0017)+line(r-.737,.002)+line(r-.719,.0007);
 float u=abs(fract((a-phase*.31)*1.909859+.5)-.5);
 float gem=abs(r-.79)*12.+u*10.;
 float diamond=line(gem-1.,.035)+.48*(1.-smoothstep(.26,.37,gem));
 float flare=pow(max(0.,cos(6.*a+phase)),70.)*exp(-abs(r-.705)*13.);
 vec3 col=ruby*(rim+.92*noise*exp(-b*6.)+.67*rays*exp(-b*5.)+diamond+.23*marks);
 col+=gold*(1.12*line(b,.006)+.64*lace+.19*marks+.56*diamond+.83*flare);
 col+=vec3(1.,.67,.54)*exp(-b*220.);
 if(kind<.5)col=gold*(rim*.26+.75*lace+.31*marks+.66*line(b,.005))+ruby*(rim+.46*diamond);
 if(kind>2.5){
  float cres=length(p-vec2(.17,.09));
  col=col*.27+vec3(1.,.08,.17)*(.18+.65*noise)*smoothstep(.48,.57,cres)*(1.-smoothstep(.52,.545,r))+gold*exp(-b*170.);
 }
 if(kind>3.5){
  col=gold*(.85*line(b,.002)+.44*lace)+ruby*(.47*rim+.6*diamond);
  col+=vec3(1.,.55,.32)*pow(max(0.,1.-abs(p.x*p.y)*19.),9.)*(1.-smoothstep(0.,.75,r));
 }
 if(kind>1.5&&kind<3.5){
  float cut=smoothstep(.508,.545,r);
  col=mix(vec3(.037,.014,.055)+ruby*.26*pow(r/.53,10.),col,cut);
  float alpha=(1.-smoothstep(.48,.55,r))+.95*smoothstep(.02,.47,max(col.r,col.g));
  gl_FragColor=vec4(col,energy*mix(min(1.,alpha),.24*cut,backView)*(1.-smoothstep(.9,1.,r)));
 }else gl_FragColor=vec4(col,energy*(1.-smoothstep(.9,1.,r)));
}`;
const sweep = `
varying vec3 world;
varying vec2 p;
uniform float phase,energy,kind,backView;
void main(){
 float u=p.x*.5+.5,v=p.y;
 float wav=.19*sin(u*24.-phase*9.)+.13*sin(42.*u+phase);
 float width=.85*sin(3.14159*u);
 float band=abs(v+wav*.31);
 float tip=smoothstep(.0,.12,u)*(1.-smoothstep(.87,1.,u));
 float h=exp(-band*4.)*(.72+.28*sin(phase*13.+u*20.));
 float cut=1.-smoothstep(width*.24,width*.26+.012,band);
 vec3 col=vec3(.92,.013,.085)*(h+.57*cut+.52*exp(-abs(v-.41-wav*.55)*54.));
 col+=vec3(1.,.55,.18)*exp(-abs(v+width*.21+wav*.09)*87.);
 col+=vec3(1.,.56,.36)*exp(-band*39.);
 float wrap=mix(.09,1.,smoothstep(.20,.63,abs(world.x))); gl_FragColor=vec4(col,wrap*energy*tip*(1.-smoothstep(.7,1.,abs(v))));
}`;
const sat = T.MathUtils.smoothstep;
export function ritual(scene, camera) {
  const group = new T.Group();
  scene.add(group);
  group.visible = false;
  const plane = new T.PlaneGeometry(2, 2);
  function surface(kind, fragmentShader = disc, geometry = plane) {
    const mesh = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        blending: kind === 2 ? T.NormalBlending : T.AdditiveBlending,
        uniforms: {
          backView: { value: 0 },
          phase: { value: 0 },
          energy: { value: 0 },
          kind: { value: kind },
        },
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = kind === 2 ? 1 : 6;
    group.add(mesh);
    return mesh;
  }
  const sun = surface(2),
    ground = surface(0),
    pulse = surface(4),
    palms = [surface(1), surface(1)];
  ground.rotation.x = -Math.PI / 2;
  const bands = [];
  for (let i = 0; i < 3; i++) {
    const geo = new T.PlaneGeometry(2, 2, 96, 1);
    geo.attributes.position.setUsage(T.DynamicDrawUsage);
    bands.push(surface(1, sweep, geo));
  }
  const petals = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    170,
  );
  petals.frustumCulled = false;
  petals.renderOrder = 4;
  group.add(petals);
  const seed = new T.Color();
  for (let i = 0; i < 170; i++)
    petals.setColorAt(i, seed.setHex([0xffbd73, 0xf91646, 0xff3456, 0xfff4bd, 0xb20b39][i % 5]));
  const dummy = new T.Object3D(),
    pos = new T.Vector3(),
    centre = new T.Vector3();
  let hands = [],
    chest;
  function bind(root) {
    hands = ["L", "R"].map((s) => root.getObjectByName("Socket_Hand_" + s));
    chest = root.getObjectByName("Socket_Chest");
  }
  function set(m, t, e, s) {
    m.visible = e > 0.002;
    m.material.uniforms.phase.value = t;
    m.material.uniforms.energy.value = e;
    m.scale.setScalar(s);
  }
  function update(meta, time, fx, hit) {
    group.visible = !!(meta && fx);
    if (!group.visible) return;
    const f = time * 60,
      i = meta.style,
      a = meta.beats[0],
      b = meta.beats[1],
      c = meta.beats[2],
      d = meta.beats[3],
      n = meta.end - 1;
    const charge = sat(f, 1, b),
      fall = 1 - sat(f, d, n - 2),
      power = charge * fall,
      impact = sat(f, c - 2, c + 1) * (1 - sat(f, c + 1, d)),
      p = sat(f, c - 2, d + 5);
    const large = i >= 3,
      sign = i === 1 ? -1 : 1;
    scene.worldToLocal(centre.setFromMatrixPosition(chest.matrixWorld));
    sun.position.set(0, i === 4 ? 1.25 : 1.17, -0.83);
    sun.material.uniforms.kind.value = i === 3 ? 3 : 2;
    // From the chase camera the disc is between the player and the lens.
    // Keep the gilded edge, fade out the opaque centre.
    sun.material.uniforms.backView.value =
      1 - T.MathUtils.smoothstep(camera.matrixWorld.elements[10], -0.08, 0.26);
    set(
      sun,
      time,
      power * (large ? 0.94 : 0),
      (0.53 + 0.73 * charge + 0.09 * impact) * (i === 4 ? 1.02 : i === 3 ? 0.87 : 0.7),
    );
    ground.position.set(0, 0.014, 0);
    set(
      ground,
      -time,
      (i === 2 ? 0.89 : 0.52) * power,
      (0.5 + 0.64 * charge + 0.24 * p) * (large ? 1.41 : i === 2 ? 1.52 : 1.06),
    );
    for (let h = 0; h < 2; h++) {
      const m = palms[h];
      scene.worldToLocal(m.position.setFromMatrixPosition(hands[h].matrixWorld));
      m.quaternion.copy(camera.quaternion);
      set(
        m,
        time * (h === 0 ? 2 : -2),
        (meta.held ? (h === 1 ? 0 : 0.68) : i < 2 && h !== i ? 0.08 : 0.63) *
          sat(f, 0, a + 3) *
          (1 - sat(f, b, d)),
        0.05 + 0.128 * charge + 0.02 * impact,
      );
    }
    if (large || i === 2) {
      pulse.position.set(0, 0.05, 0);
      pulse.rotation.set(-Math.PI / 2, 0, 0);
    } else {
      pulse.position.copy(palms[meta.held ? 0 : i].position);
      pulse.position.x += (meta.held ? 1 : sign) * (0.14 + 0.42 * p);
      pulse.position.z += 0.1;
      pulse.quaternion.copy(camera.quaternion);
    }
    set(
      pulse,
      -time * 3,
      hit ? impact * 0.87 : 0,
      (0.06 + Math.sqrt(p) * 1.18) * (large || i === 2 ? 2.15 : 0.66),
    );
    for (let j = 0; j < bands.length; j++) {
      const m = bands[j],
        buf = m.geometry.attributes.position;
      const v = sat(f, a + j * 3, c + j * 4),
        out = sat(f, c + 2 + j * 3, n - 5),
        e =
          (meta.held && large ? 0.63 : 1) *
          (v - out) *
          (j === 0 ? 0.93 : 0.63) *
          (j > i && i < 2 ? 0 : 1);
      set(m, time, e, 1);
      if (!m.visible) continue;
      const r0 = (0.48 + 0.57 * v + 0.53 * out) * (large ? 1.21 : 0.93);
      for (let k = 0; k <= 96; k++) {
        const u = k / 96,
          ang = sign * (u * (2.2 + v * 2.26) + j * 2.0944 + v * 3.2 + out * 2.3 + i * 0.73);
        const r = r0 * (0.87 + 0.19 * u + 0.04 * Math.cos(ang * 3 + time));
        const x = Math.cos(ang) * r,
          z = Math.sin(ang) * r;
        const y =
          i === 2
            ? 0.08 + 0.87 * (1 - v) + 0.18 * j + 0.09 * Math.sin(ang * 3)
            : i === 3
              ? 1.03 + 0.86 * Math.sin(ang + j * 0.83) + 0.11 * j
              : (large ? 0.83 : 1.1) +
                Math.sin(ang + j * 0.93) * (0.32 + i * 0.045) +
                0.28 * (u - 0.5) +
                0.12 * j -
                0.35 * out;
        const w = (0.026 + 0.119 * Math.sin(u * Math.PI)) * (j === 0 ? 1 : 0.63);
        buf.setXYZ(k, x, y + w, z);
        buf.setXYZ(k + 97, x, y - w, z);
      }
      buf.needsUpdate = true;
    }
    const amount = large ? 170 : 83;
    petals.count = amount;
    petals.material.opacity = fall * sat(f, 0, b);
    for (let k = 0; k < amount; k++) {
      const q = (k * 0.754877666) % 1,
        theta = k * 2.399963229728653 + time * (0.6 + q) * sign;
      const r = 0.36 + 0.7 * q + (0.43 + 0.58 * q) * p;
      pos.set(
        r * Math.cos(theta),
        0.035 + ((k * 0.38751 + time * 0.31) % 1) * (large ? 2.42 : 1.96),
        r * Math.sin(theta),
      );
      dummy.position.copy(pos);
      dummy.rotation.set(theta + q * 4, k * 2 + time * 2, q * 4 + time);
      const scale =
        (0.003 + 0.009 * q) *
        (1 + impact * 0.59) *
        (meta.held && pos.z > 0.1 && pos.y > 1.3 ? sat(Math.abs(pos.x), 0.24, 0.44) : 1);
      dummy.scale.set(scale, scale * 3.15, scale * 0.58);
      dummy.updateMatrix();
      petals.setMatrixAt(k, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  }
  return { bind, update };
}
