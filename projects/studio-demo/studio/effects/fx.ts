import * as T from "three";
import { noise } from "../arena/world";
import { disturb, leafTexture, petal } from "../arena/grove";
import { theme } from "../../../../packages/renderer/theme";
import { viewSize } from "../../../../packages/core/view-size";
import { $ } from "../../../../packages/core/dom";
const V = T.Vector3;
const vertexShader =
  "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const fragmentShader =
  noise +
  `
varying vec2 v;uniform vec3 tint,edge;uniform float age,kind,ink;
void main(){
 vec2 q=vec2(v.x*32.-age*12.,v.y*3.+age);
 float n=fb(q);
 float f=v.y+.16*(n-.5);
 float d=abs(f-.61);
 float mask=smoothstep(.03,.22,v.y)*(1.-smoothstep(.76,1.,v.y));
 if(kind==0.){
 float strand=fb(vec2(v.x*6.-age*4.,v.y*22.));
 mask*=smoothstep(.0,.31,v.x)*smoothstep(.19,.54,strand+v.x*.29);
 d=abs(v.y-.72-.14*(strand-.5));
 }
 float erosion=smoothstep(age*.91-.14,age*.91+.07,n+.22-d*.43);
 float b=exp(-d*8.);
 // The blade ribbon (kind 0) stays mostly ink with a hot edge; rings keep their fill.
 vec3 c=tint*(kind==0.?b*b*1.5+.03:b*2.+.2)+edge*pow(b,4.)*3.+vec3(3.)*step(d,.031);
 if(kind==2.){float crack=abs(fract(v.x*19.+fb(vec2(v.y*12.,floor(v.x*19.)))*.64)-.5);mask*=1.-smoothstep(.0,.068,crack);}
 // Keep tilted waves from covering the camera when they expand past it.
 float depth=1./gl_FragCoord.w;
 mask*=smoothstep(.65,kind==0.?1.6:3.8,depth);
 if(ink>.5){c=vec3(.014,.001,.019);mask*=kind==0.?.99:.62;}
 gl_FragColor=vec4(c,mask*erosion*(1.-age*age));
}`;
function band() {
  const g = new T.PlaneGeometry(1, 1, 80, 1);
  for (let i = 0; i <= 80; i++) {
    const a = (i * Math.PI) / 40;
    for (let j = 0; j <= 1; j++)
      g.attributes.position.setXYZ(
        i + j * 81,
        Math.sin(a) * (j ? 0.47 : 1),
        0,
        Math.cos(a) * (j ? 0.47 : 1),
      );
  }
  return g;
}
function layers(geom: T.BufferGeometry, scene: T.Scene) {
  const group = new T.Group(),
    age = { value: 0 },
    kind = { value: 1 },
    tint = { value: new T.Color() },
    edge = { value: new T.Color() };
  for (let ink of [1, 0]) {
    const m = new T.Mesh(
      geom,
      new T.ShaderMaterial({
        uniforms: { age, kind, tint, edge, ink: { value: ink } },
        vertexShader,
        fragmentShader,
        side: T.DoubleSide,
        blending: ink ? T.NormalBlending : T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        forceSinglePass: true,
      }),
    );
    m.renderOrder = 3 - ink;
    m.frustumCulled = false;
    group.add(m);
  }
  scene.add(group);
  group.visible = false;
  return { group, age, kind, tint, edge, duration: 1, r: 0 };
}
export function effects(scene: T.Scene, hilt: T.Object3D, tip: T.Object3D) {
  const circle = band(),
    pool = Array.from({ length: 22 }, () => layers(circle, scene));
  // Studio v2 A4: names the Kỹ năng VFX workshop's layers find these by (apps/studio/vfx/layers.ts).
  for (const a of pool) a.group.name = "fx_ring";
  let index = 0;
  function ring(
    pos: T.Vector3,
    r: number,
    duration = 0.5,
    color = theme.core,
    tilt = 0,
    crack = false,
  ) {
    if (!crack && !tilt) disturb(pos, r * 1.4);
    const a = pool[index++ % pool.length];
    a.age.value = 0;
    a.kind.value = crack ? 2 : 1;
    a.tint.value.set(color);
    a.edge.value.set(color === theme.core ? theme.edge : color);
    a.r = r;
    a.duration = duration;
    a.group.position.copy(pos);
    a.group.position.y += 0.04;
    a.group.rotation.set(tilt, Math.random() * 6, 0, "YXZ");
    a.group.visible = true;
  }
  // Time-stamped samples preserve trail length across refresh rates.
  const steps = 64,
    history = 32;
  const trail = layers(new T.PlaneGeometry(1, 1, 1, steps), scene);
  trail.group.name = "fx_trail";
  const geo = (trail.group.children[0] as T.Mesh).geometry,
    buf = geo.attributes.position;
  const times = new Float32Array(history),
    points = Array.from({ length: history * 2 }, () => new V());
  const spline = new V();
  for (let j = 0; j <= steps; j++)
    for (let k = 0; k < 2; k++)
      geo.attributes.uv.setXY(j * 2 + k, 1 - j / steps, k);
  trail.kind.value = 0;
  let prev = false,
    tail = 0;
  function stroke(dt: number, restart: boolean) {
    if (!dt && !restart) return;
    for (let i = history - 1; i > 0; i--) {
      times[i] = times[i - 1] + dt;
      points[2 * i].copy(points[2 * i - 2]);
      points[2 * i + 1].copy(points[2 * i - 1]);
    }
    hilt.getWorldPosition(points[0]);
    tip.getWorldPosition(points[1]);
    if (restart)
      for (let i = 1; i < history; i++) {
        points[2 * i].copy(points[0]);
        points[2 * i + 1].copy(points[1]);
        times[i] = i / 120;
      }
    let seg = 0;
    for (let j = 0; j <= steps; j++) {
      const age = (j * 0.14) / steps;
      while (seg < history - 2 && times[seg + 1] < age) seg++;
      const u = Math.min(
          1,
          (age - times[seg]) / Math.max(0.0001, times[seg + 1] - times[seg]),
        ),
        u2 = u * u,
        u3 = u2 * u;
      for (let k = 0; k < 2; k++) {
        const i = seg * 2 + k;
        spline
          .copy(points[Math.max(k, i - 2)])
          .multiplyScalar(-0.5 * u3 + u2 - 0.5 * u)
          .addScaledVector(points[i], 1.5 * u3 - 2.5 * u2 + 1)
          .addScaledVector(points[i + 2], -1.5 * u3 + 2 * u2 + 0.5 * u)
          .addScaledVector(
            points[Math.min(i + 4, history * 2 - 2 + k)],
            0.5 * u3 - 0.5 * u2,
          );
        buf.setXYZ(j * 2 + k, spline.x, spline.y, spline.z);
      }
    }
    buf.needsUpdate = true;
  }
  const count = 440,
    sparks = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
      count,
    );
  sparks.setColorAt(0, new T.Color(0));
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sparks.instanceColor!.setUsage(T.DynamicDrawUsage);
  const sparkLive = [sparks.instanceMatrix, sparks.instanceColor!]; // vfx-r39
  sparks.frustumCulled = false;
  scene.add(sparks);
  const particles = Array.from({ length: count }, () => ({
      v: new V(),
      p: new V(),
      c: new T.Color(),
      life: 0,
    })),
    obj = new T.Object3D(),
    axis = new V(0, 1, 0);
  let cursor = 0;
  function burst(pos: T.Vector3, n: number, color = theme.core) {
    for (let i = 0; i < n; i++) {
      const a = particles[cursor++ % count];
      a.p.copy(pos);
      a.life = 0.18 + Math.random() * 0.42;
      a.c.set(i % 4 ? color : theme.light).multiplyScalar(2.5); // vfx-r41: x2.5 (was x4)
      a.v.randomDirection().multiplyScalar(2 + Math.random() * 9);
      a.v.y += 2;
    }
  }
  const nodes = Array.from({ length: 32 }, () => {
    const el = document.createElement("div");
    el.className = "number";
    $("hud").append(el);
    return { el, p: new V(), life: 0, x: 0 };
  });
  let digit = 0;
  function number(position: T.Vector3, value: number, type: string) {
    const a = nodes[digit++ % nodes.length];
    a.life = 1;
    a.p.copy(position);
    a.x = (Math.random() - 0.5) * 160;
    a.el.className = "number " + type;
    a.el.textContent = String(value);
  }
  // Ground kick-up: soft camera-facing dust puffs plus tumbling maple leaves.
  // Both are single instanced draws with fixed pools; nothing allocates per frame.
  const dustCount = 72,
    dustFade = new T.InstancedBufferAttribute(new Float32Array(dustCount), 1),
    dustGeo = new T.PlaneGeometry(1, 1);
  dustFade.setUsage(T.DynamicDrawUsage);
  dustGeo.setAttribute("fade", dustFade);
  const dust = new T.InstancedMesh(
    dustGeo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute float fade;varying vec2 v;varying float a,seed;
 void main(){v=uv;a=fade;seed=float(gl_InstanceID)*.37;
 vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 c.xy+=position.xy*length(instanceMatrix[0].xyz);
 gl_Position=projectionMatrix*c;}`,
      fragmentShader:
        noise +
        `varying vec2 v;varying float a,seed;
 void main(){vec2 p=v*2.-1.;float n=fb(v*3.1+seed+a*.8);
 float m=smoothstep(1.,.15,length(p)+.42*(n-.5))*a;
 if(m<.004)discard;
 vec3 c=mix(vec3(.3,.22,.17),vec3(.82,.66,.5),v.y*.6+n*.5);
 gl_FragColor=vec4(c,m*.45);}`,
    }),
    dustCount,
  );
  dust.frustumCulled = false;
  dust.renderOrder = 2;
  dust.count = 0;
  scene.add(dust);
  const puffs = Array.from({ length: dustCount }, () => ({
    p: new V(),
    v: new V(),
    life: 0,
    max: 1,
    size: 1,
  }));
  const leafCount = 96,
    leafMesh = new T.InstancedMesh(
      petal(),
      new T.MeshBasicMaterial({
        map: leafTexture(),
        alphaTest: 0.45,
        side: T.DoubleSide,
      }),
      leafCount,
    );
  leafMesh.setColorAt(0, new T.Color());
  leafMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  leafMesh.frustumCulled = false;
  leafMesh.count = 0;
  scene.add(leafMesh);
  const leaves = Array.from({ length: leafCount }, (_, i) => ({
    p: new V(),
    v: new V(),
    r: new V(),
    spin: new V(),
    life: 0,
    size: 0.07 + 0.025 * (i % 4),
  }));
  const leafTint = [0xde341e, 0xff8c38, 0xb81a14, 0xf2622a].map(
    (c) => new T.Color(c),
  );
  leaves.forEach((_, i) => leafMesh.setColorAt(i, leafTint[i % 4]));
  let puffAt = 0,
    leafAt = 0,
    clock = 0;
  const kickDir = new V();
  // strength ~0.5 (dodge) .. 2 (Liberation slam). dir biases the spray (e.g. opposite a dash).
  function kick(pos: T.Vector3, strength: number, dir?: T.Vector3) {
    const puffsN = Math.round(5 + strength * 7),
      leavesN = Math.round(strength * 11);
    for (let i = 0; i < puffsN; i++) {
      const a = puffs[puffAt++ % dustCount],
        ang = Math.random() * Math.PI * 2;
      kickDir.set(Math.cos(ang), 0, Math.sin(ang));
      if (dir) kickDir.addScaledVector(dir, -1.3).normalize();
      a.p.copy(pos).addScaledVector(kickDir, 0.15 + Math.random() * 0.25);
      a.v
        .copy(kickDir)
        .multiplyScalar((1.4 + Math.random() * 2.2) * (0.6 + strength * 0.5));
      a.v.y = 0.35 + Math.random() * 0.7 * strength;
      a.max = a.life = 0.55 + Math.random() * 0.5 + strength * 0.15;
      a.size = 0.35 + Math.random() * 0.3 + strength * 0.18;
      // Lift the puff centre so the soft quad barely meets the paving.
      a.p.y = 0.1 + a.size * 0.32;
    }
    for (let i = 0; i < leavesN; i++) {
      const a = leaves[leafAt++ % leafCount],
        ang = Math.random() * Math.PI * 2;
      kickDir.set(Math.cos(ang), 0, Math.sin(ang));
      if (dir) kickDir.addScaledVector(dir, -1).normalize();
      a.p.copy(pos).addScaledVector(kickDir, 0.3 + Math.random() * 0.4);
      a.p.y = 0.05;
      a.v
        .copy(kickDir)
        .multiplyScalar((1 + Math.random() * 2.4) * (0.5 + strength * 0.35));
      a.v.y = 1.6 + Math.random() * 2.2 * Math.min(1.6, strength);
      a.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      a.spin.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 14,
      );
      a.life = 1.4 + Math.random() * 1.1;
    }
  }
  const euler = new T.Euler();
  function ground(dt: number) {
    clock += dt;
    let k = 0;
    for (const a of puffs)
      if (a.life > 0) {
        a.life -= dt;
        if (a.life <= 0) continue;
        const t = 1 - a.life / a.max;
        a.v.multiplyScalar(Math.exp(-dt * 3.2));
        a.v.y += 0.25 * dt;
        a.p.addScaledVector(a.v, dt);
        obj.position.copy(a.p);
        obj.quaternion.identity();
        obj.scale.setScalar(a.size * (0.55 + 0.9 * Math.sqrt(t)));
        obj.updateMatrix();
        dust.setMatrixAt(k, obj.matrix);
        dustFade.setX(k++, Math.min(1, t * 7) * (1 - t) * (1 - t));
      }
    dust.count = k;
    if (k) {
      dust.instanceMatrix.needsUpdate = true;
      dustFade.needsUpdate = true;
    }
    k = 0;
    for (let i = 0; i < leafCount; i++) {
      const a = leaves[i];
      if (a.life <= 0) continue;
      a.life -= dt;
      if (a.life <= 0) continue;
      const grounded = a.p.y <= 0.02;
      if (grounded) {
        a.p.y = 0.02;
        a.v.multiplyScalar(Math.exp(-dt * 9));
        a.r.x += (Math.PI / 2 - a.r.x) * Math.min(1, dt * 8);
        a.r.z *= Math.exp(-dt * 8);
      } else {
        a.v.y -= 5.2 * dt;
        a.v.multiplyScalar(Math.exp(-dt * (a.v.y < 0 ? 3.4 : 1.2)));
        a.v.x += Math.sin(clock * 5 + i) * 1.6 * dt;
        a.v.z += Math.cos(clock * 4.3 + i * 1.7) * 1.6 * dt;
        a.r.addScaledVector(a.spin, dt);
      }
      a.p.addScaledVector(a.v, dt);
      obj.position.copy(a.p);
      obj.quaternion.setFromEuler(euler.set(a.r.x, a.r.y, a.r.z));
      obj.scale.setScalar(a.size * Math.min(1, a.life * 2.5));
      obj.updateMatrix();
      leafMesh.setMatrixAt(i, obj.matrix);
      k = i + 1;
    }
    // Dead slots below the high-water mark are scaled to zero, so count can stay sparse.
    for (let i = 0; i < k; i++)
      if (leaves[i].life <= 0) {
        obj.scale.setScalar(0);
        obj.updateMatrix();
        leafMesh.setMatrixAt(i, obj.matrix);
      }
    leafMesh.count = k;
    if (k) leafMesh.instanceMatrix.needsUpdate = true;
  }
  const point = new V();
  function update(dt: number, camera: T.Camera, cut: boolean) {
    ground(dt);
    for (const a of pool)
      if (a.group.visible) {
        const t = (a.age.value += dt / a.duration);
        a.group.visible = t < 1;
        a.group.scale.setScalar(
          a.r * (a.kind.value === 2 ? 1 : 1 - (1 - t) ** 3),
        );
      }
    if (cut || tail > 0) {
      stroke(dt, !prev && cut);
      tail = cut ? 0.2 : tail - dt;
      trail.age.value = 1 - tail / 0.2;
      trail.tint.value.set(theme.core);
      trail.edge.value.set(theme.edge);
    }
    prev = cut;
    trail.group.visible = tail > 0;
    let k = 0;
    for (const a of particles)
      if (a.life > 0) {
        a.life -= dt;
        a.v.y -= 14 * dt;
        a.p.addScaledVector(a.v, dt);
        obj.position.copy(a.p);
        obj.quaternion.setFromUnitVectors(axis, point.copy(a.v).normalize());
        obj.scale
          .set(0.014, 0.19, 0.014)
          .multiplyScalar(Math.max(0, a.life * 2));
        obj.updateMatrix();
        sparks.setMatrixAt(k, obj.matrix);
        sparks.setColorAt(k++, a.c);
      }
    sparks.count = k;
    if (k > 0) // vfx-r39: only the live sparks are uploaded
      for (const a of sparkLive) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, k * a.itemSize);
        a.needsUpdate = true;
      }
    for (const a of nodes)
      if (a.life > 0) {
        a.life -= dt * 1.25;
        if (a.life <= 0) {
          a.el.style.opacity = "0";
          continue;
        }
        point.copy(a.p).project(camera);
        a.el.style.opacity =
          point.z < 1 ? String(Math.min(1, a.life * 3)) : "0";
        // Studio v2 L9: in the picture's px (#hud lies over the canvas).
        const view = viewSize();
        a.el.style.transform =
          "translate(" +
          ((point.x + 1) * view.width * 0.5 + a.x) +
          "px," +
          ((1 - point.y) * view.height * 0.5 - 40 - (1 - a.life) * 90) +
          "px) scale(" +
          (1 + Math.max(0, a.life - 0.8) * 2) +
          ")";
      }
  }
  function clear() {
    for (const a of pool) a.group.visible = false;
    for (const a of particles) a.life = 0;
    for (const a of puffs) a.life = 0;
    for (const a of leaves) a.life = 0;
    dust.count = leafMesh.count = 0;
    for (const a of nodes) {
      a.life = 0;
      a.el.style.opacity = "0";
    }
    tail = 0;
    prev = false;
  }
  function warm(active: boolean) {
    for (const a of pool) a.group.visible = active;
    trail.group.visible = active;
    if (active) {
      const origin = new V(0, 1, 2);
      burst(origin, 128);
      ring(origin, 3, 0.45, theme.core, 0.24);
      kick(origin, 1);
      ground(0.05);
      for (const type of ["", "crit", "heavy", "parry"])
        number(origin, 1234567890, type);
      // Partly faded, so the compositor also builds its translucent-layer pipeline.
      for (const a of nodes) if (a.life > 0) a.life = 0.25;
    } else clear();
  }
  return { ring, burst, kick, number, update, clear, warm };
}
