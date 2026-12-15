// vfx-r45: the set pieces of Rin's transformation and Skyrend that the shape library has no shape for, after the
// clip the user gave (C:/Users/PC/Videos/1215/1215-1.mp4): the deep-blue void she floats in, a shaft of light from
// above, light swords flying across the storm, the water-glass greatsword forming in her hand, and the lens
// (bloom and a soft edge) while a sequence plays. Every mesh draws with the kit's one glow program (src/dualform.ts,
// modes 0, 6, 7, 9, 10), so nothing new is compiled in the middle of a fight. Wired by tools/patches/wire-vfx-r45.py.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"; // vfx-r56

type Glow = (mode: number, tone?: number, ink?: boolean) => T.ShaderMaterial;
type Add = <O extends T.Object3D>(o: O) => O;

const SWORDS = 4;

export function rinCine(glow: Glow, add: Add) {
  const sphere = new T.SphereGeometry(1, 40, 20),
    disc = new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    tube = new T.CylinderGeometry(1, 0.55, 1, 28, 1, true).translate(0, 0.5, 0), // vfx-r54: wider at her feet (r48 0.32)
    plane = new T.PlaneGeometry(1, 1).translate(0.5, 0, 0),
    octa = new T.OctahedronGeometry(1, 0);

  // The void: a dome round her and a disc over the floor, drawn before every other see-through thing.
  const domeMat = glow(9, 0, true),
    floorMat = glow(10, 0, true);
  const dome = add(new T.Mesh(sphere, domeMat)),
    floor = add(new T.Mesh(disc, floorMat));
  dome.renderOrder = -100;
  floor.renderOrder = -99;
  const room = { left: 0, len: 1, at: new T.Vector3() };

  // The shaft of light from straight above.
  const shaftMat = glow(6);
  const shaft = add(new T.Mesh(tube, shaftMat));
  const beam = { left: 0, len: 1 };

  // Light swords across the sky: each flies from `from` to `to`.
  const swords = Array.from({ length: SWORDS }, () => {
    const m = glow(7);
    return {
      mesh: add(new T.Mesh(plane, m)),
      m,
      from: new T.Vector3(),
      to: new T.Vector3(),
      t: 1,
      life: 1,
      size: 1,
      delay: 0,
    };
  });

  // The water-glass greatsword: grows from hilt to point, then breaks.
  const glassMat = glow(12); // vfx-r56: water-glass (r45 mode 0)
  const glass = add(new T.Mesh<T.BufferGeometry, T.ShaderMaterial>(octa, glassMat));
  // vfx-r56: the modelled greatsword (tools/blender/rin_glass_sword.py); the octahedron until it has loaded.
  let glassModel = false; // vfx-r56
  new GLTFLoader()
    .loadAsync("/assets/vfx/rin_glass_sword.glb")
    .then((g) => {
      g.scene.traverse((o) => {
        if (!glassModel && (o as T.Mesh).isMesh) {
          glass.geometry = (o as T.Mesh).geometry;
          glassModel = true;
        }
      });
    })
    .catch((e) => console.warn("rin_glass_sword.glb:", e));
  const blade = { left: 0, len: 1, hilt: new T.Vector3(), tip: new T.Vector3() };

  // vfx-r50: lightning cards, upright and turned to the lens, two at once.
  const bolts = Array.from({ length: 2 }, (_, i) => {
    const m = glow(11 + i * 0.2);
    return { mesh: add(new T.Mesh(new T.PlaneGeometry(1, 1), m)), m, at: new T.Vector3(), w: 1, h: 1, left: 0, delay: 0 };
  });
  // vfx-r49: starbursts of rays facing the lens (the clip's white stars), two at once.
  const card = new T.PlaneGeometry(1, 1);
  const bursts = Array.from({ length: 2 }, () => {
    const m = glow(8);
    return { mesh: add(new T.Mesh(card, m)), m, at: new T.Vector3(), size: 1, left: 0, len: 1 };
  });

  // The lens while a sequence plays: bloom boost and the soft edge, 0..1.
  const lens = { bloom: 0, soft: 0, left: 0, wantBloom: 0, wantSoft: 0 };

  const x = new T.Vector3(),
    y = new T.Vector3(),
    z = new T.Vector3(),
    mid = new T.Vector3(),
    m4 = new T.Matrix4();

  return {
    /** The void round her for `seconds`. */
    room(at: T.Vector3, seconds: number) {
      room.at.copy(at);
      room.left = room.len = seconds;
    },
    /** The shaft of light over her for `seconds`. */
    shaft(at: T.Vector3, seconds: number) {
      shaft.position.set(at.x, 0, at.z);
      beam.left = beam.len = seconds;
    },
    /** A light sword flying from `from` to `to` over `life` seconds, after `delay`. */
    sword(from: T.Vector3, to: T.Vector3, life: number, size = 1, delay = 0) {
      const s = swords.find((w) => w.t >= 1) ?? swords[0];
      s.from.copy(from);
      s.to.copy(to);
      s.t = 0;
      s.life = life;
      s.size = size;
      s.delay = delay;
    },
    /** A lightning bolt `w` by `h` metres, centred at `at`, flickering for `seconds` after `delay`. */
    bolt(at: T.Vector3, w: number, h: number, seconds: number, delay = 0) {
      const b = bolts.find((q) => q.left <= 0 && q.delay <= 0) ?? bolts[0];
      b.at.copy(at);
      b.w = w;
      b.h = h;
      b.left = seconds;
      b.delay = delay;
    },
    /** A starburst at `at`, `size` metres from its centre to its rays' ends, for `seconds`. */
    burst(at: T.Vector3, size: number, seconds: number) {
      const b = bursts.find((q) => q.left <= 0) ?? bursts[0];
      b.at.copy(at);
      b.size = size;
      b.left = b.len = seconds;
    },
    /** The greatsword forming between `hilt` and `tip` over `seconds`. */
    blade(hilt: T.Vector3, tip: T.Vector3, seconds: number) {
      blade.hilt.copy(hilt);
      blade.tip.copy(tip);
      blade.left = blade.len = seconds;
    },
    /** Bloom and soft edge for `seconds` (a sequence the kit does not step frame by frame). */
    lens(bloom: number, soft: number, seconds: number) {
      lens.wantBloom = bloom;
      lens.wantSoft = soft;
      lens.left = seconds;
    },
    /** This frame's bloom and soft edge, set by a sequence the kit does step (the finale). */
    hold(bloom: number, soft: number) {
      lens.wantBloom = bloom;
      lens.wantSoft = soft;
      lens.left = Math.max(lens.left, 0.05);
    },
    get bloom() {
      return lens.bloom;
    },
    get soft() {
      return lens.soft;
    },
    /** Follow the blade while it forms (her hand moves). */
    track(hilt: T.Vector3, tip: T.Vector3) {
      if (blade.left > 0) {
        blade.hilt.copy(hilt);
        blade.tip.copy(tip);
      }
    },
    update(real: number, camera: T.Camera) {
      // The void: in at once (each use starts on a cut), out over its last 0.12 s.
      if (room.left > 0) {
        room.left -= real;
        const k = Math.min(1, room.left / 0.12);
        dome.visible = floor.visible = k > 0;
        dome.position.copy(room.at).setY(1.2);
        dome.scale.setScalar(7.5);
        floor.position.set(room.at.x, 0.015, room.at.z);
        floor.scale.setScalar(7.4);
        domeMat.uniforms.fade.value = floorMat.uniforms.fade.value = Math.max(0, k);
      } else dome.visible = floor.visible = false;
      // The shaft swells in over 0.15 s and fades over its last third.
      if (beam.left > 0) {
        beam.left -= real;
        const age = beam.len - beam.left;
        shaft.visible = true;
        shaft.scale.set(1.6, 15, 1.6); // vfx-r54 (r48 0.95)
        shaftMat.uniforms.fade.value = Math.min(1, age / 0.15) * Math.min(1, beam.left / (beam.len / 3)) * 0.65; // vfx-r60: the galaxy suit shows through
      } else shaft.visible = false;
      // Swords: point along their flight, broad side to the lens.
      for (const s of swords) {
        if (s.t >= 1) {
          s.mesh.visible = false;
          continue;
        }
        if (s.delay > 0) {
          s.delay -= real;
          s.mesh.visible = false;
          continue;
        }
        s.t = Math.min(1, s.t + real / s.life);
        const e = 1 - (1 - s.t) * (1 - s.t);
        x.subVectors(s.to, s.from);
        const span = x.length();
        x.divideScalar(span || 1);
        mid.copy(s.from).addScaledVector(x, span * e);
        z.subVectors(camera.position, mid).normalize();
        y.crossVectors(z, x).normalize();
        z.crossVectors(x, y);
        m4.makeBasis(x, y, z);
        s.mesh.quaternion.setFromRotationMatrix(m4);
        // The sword sits ahead of its own trail: the hilt end of the quad carries the tail.
        s.mesh.position.copy(mid).addScaledVector(x, -3.4 * s.size);
        s.mesh.scale.set(4.2 * s.size, 0.62 * s.size, 1);
        s.mesh.visible = true;
        s.m.uniforms.fade.value = Math.min(1, s.t / 0.08) * Math.min(1, (1 - s.t) / 0.25);
      }
      // The greatsword of water-glass: grows from the hilt, flares, then thins out.
      if (blade.left > 0) {
        blade.left -= real;
        const age = blade.len - blade.left,
          grow = Math.min(1, age / (blade.len * 0.55));
        x.subVectors(blade.tip, blade.hilt);
        const span = x.length();
        x.divideScalar(span || 1);
        glass.visible = true;
        if (glassModel) { // vfx-r56: rooted in her hand along the blade, broad side to the lens, grown on v
          glass.position.copy(blade.hilt);
          y.setFromMatrixColumn(camera.matrixWorld, 0);
          x.addScaledVector(y, 1.2).normalize(); // vfx-r57: leans to the right of the frame, as the clip
          z.subVectors(camera.position, blade.hilt);
          z.addScaledVector(x, -z.dot(x)).normalize();
          y.crossVectors(x, z).normalize();
          m4.makeBasis(y, x, z);
          glass.quaternion.setFromRotationMatrix(m4);
          glass.scale.setScalar(0.75); // vfx-r58: two thirds of the frame from her hand (1)
          glassMat.uniforms.grow.value = grow;
          glassMat.uniforms.fade.value = Math.min(1, age / 0.08) * Math.min(1, blade.left / 0.18) * 0.8; // vfx-r58 (1.2)
        } else {
        glass.position.copy(blade.hilt).addScaledVector(x, span * grow * 0.5);
        glass.quaternion.setFromUnitVectors(y.set(0, 1, 0), x);
        glass.scale.set(0.11 + 0.05 * grow, Math.max(0.01, span * grow * 0.56), 0.04);
        glassMat.uniforms.grow.value = 1;
        glassMat.uniforms.fade.value = Math.min(1, age / 0.08) * Math.min(1, blade.left / 0.18) * 1.4;
        }
      } else glass.visible = false;
      // vfx-r50: bolts flicker, upright, turned to the lens about their own axis.
      for (const b of bolts) {
        if (b.delay > 0) {
          b.delay -= real;
          b.mesh.visible = false;
          continue;
        }
        if (b.left <= 0) {
          b.mesh.visible = false;
          continue;
        }
        b.left -= real;
        b.mesh.visible = true;
        b.mesh.position.copy(b.at);
        b.mesh.rotation.set(0, Math.atan2(camera.position.x - b.at.x, camera.position.z - b.at.z), 0);
        b.mesh.scale.set(b.w, b.h, 1);
        b.m.uniforms.fade.value = (Math.random() < 0.7 ? 1 : 0.2) * Math.min(1, b.left / 0.15);
      }
      // vfx-r49: bursts open fast, face the lens and fade over their last 60%.
      for (const b of bursts) {
        if (b.left <= 0) {
          b.mesh.visible = false;
          continue;
        }
        b.left -= real;
        const age = b.len - b.left;
        b.mesh.visible = true;
        b.mesh.position.copy(b.at);
        b.mesh.quaternion.copy(camera.quaternion);
        b.mesh.scale.setScalar(b.size * 2 * (0.55 + 0.45 * Math.min(1, age / 0.12)));
        b.m.uniforms.fade.value = Math.min(1, age / 0.04) * Math.max(0, Math.min(1, b.left / (b.len * 0.6)));
      }
      // The lens eases in and out.
      if (lens.left > 0) lens.left -= real;
      const wb = lens.left > 0 ? lens.wantBloom : 0,
        ws = lens.left > 0 ? lens.wantSoft : 0,
        rate = 1 - Math.exp(-real * 10);
      lens.bloom += (wb - lens.bloom) * rate;
      lens.soft += (ws - lens.soft) * rate;
      if (lens.bloom < 0.003) lens.bloom = 0;
      if (lens.soft < 0.003) lens.soft = 0;
    },
    clear() {
      room.left = beam.left = blade.left = lens.left = 0;
      lens.bloom = lens.soft = 0;
      for (const s of swords) s.t = 1;
      dome.visible = floor.visible = shaft.visible = glass.visible = false;
      for (const s of swords) s.mesh.visible = false;
      for (const b of bolts) { // vfx-r50
        b.left = b.delay = 0;
        b.mesh.visible = false;
      }
      for (const b of bursts) { // vfx-r49
        b.left = 0;
        b.mesh.visible = false;
      }
    },
  };
}
export type RinCine = ReturnType<typeof rinCine>;
