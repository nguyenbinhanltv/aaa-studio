import {
  Mesh,
  OctahedronGeometry,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// Studio-only inputs for exports which expect a host scene or an animated weapon.
export function preview(entry, fx, scene) {
  const { id } = entry;
  const eye = new Vector3();
  const pass = id === "impact-frame";
  const weapon = fx.attachWeapon && new Object3D();
  const projectile = entry.category === "projectile" && fx.setDirection;
  const target =
    entry.category === "screen" &&
    new Mesh(
      new OctahedronGeometry(1.1),
      new MeshStandardMaterial({ color: 0x74eaff }),
    );
  if (target) {
    target.position.y = 1.4;
    scene.add(target);
    fx.setTarget?.(target);
  }
  if (!pass) scene.add(fx.group);
  // r180 can reuse the last explicit precision (Thunderstorm uses mediump).
  // Pin defaults so switching effects cannot break shared shader uniforms.
  scene.traverse(({ material }) => {
    if (!material) return;
    for (const m of Array.isArray(material) ? material : [material])
      m.precision ??= "highp";
  });
  if (weapon) {
    scene.add(weapon);
    fx.attachWeapon(weapon, { base: [0.4, 0, 0], tip: [3, 0, 0] });
  }
  let disposed = false,
    prepared = false,
    elapsed = 0,
    composer,
    output,
    launch;
  function reset() {
    elapsed = 0;
    fx.reset();
    if (pass) fx.trigger({ x: 0.5, y: 0.5 });
    if (projectile) {
      launch =
        id === "electric-magic-arrow-strike" ? null : fx.lifecycle?.start || 0;
      fx.group.position.set(-3, 1, 0);
      if (launch !== null) fx.setDirection(new Vector3(1, 0, 0), 0);
    }
    if (fx.setEndpoints && !fx.seek)
      fx.setEndpoints(new Vector3(-3, 1, 0), new Vector3(3, 1, 0));
  }
  if (!fx.seek) reset();
  function advance(seconds, camera) {
    if (seconds < elapsed) reset();
    while (elapsed < seconds) {
      const next = Math.min(seconds, elapsed + 1 / 30);
      if (weapon) {
        weapon.position.set(0, 1.3, 0);
        weapon.rotation.set(0, next * 5, 0.35 * Math.sin(next * 5));
        weapon.updateMatrixWorld(true);
      }
      if (projectile && launch === null && fx.phase === "active") {
        launch = elapsed;
        fx.setDirection(new Vector3(1, 0, 0), 0);
      }
      if (projectile && launch !== null) {
        const u = Math.min(1, Math.max(0, next - launch));
        fx.group.position.x = -3 + 6 * u;
        if (u === 1 && elapsed < launch + 1) fx.hit(new Vector3(3, 1, 0));
      }
      fx.setProgress?.(next / entry.seconds);
      fx.update(next - elapsed, camera);
      elapsed = next;
    }
  }
  return {
    fx,
    entry,
    reset,
    draw(renderer, camera, seconds) {
      if (disposed) throw Error("Disposed " + id);
      if (!prepared) {
        if (id === "interactive-ground-fog") fx.prepare(renderer);
        if (pass) {
          fx.setSubjects(scene, camera, [target]);
          composer = new EffectComposer(renderer);
          composer.addPass(new RenderPass(scene, camera));
          composer.addPass(fx);
          output = new OutputPass();
          composer.addPass(output);
        }
        prepared = true;
      }
      fx.setCameraPosition?.(camera.getWorldPosition(eye));
      if (fx.seekVisual) fx.seekVisual(seconds);
      else if (fx.seek) fx.seek(seconds, camera);
      else advance(seconds, camera);
      if (pass) {
        composer.setSize(
          renderer.domElement.clientWidth,
          renderer.domElement.clientHeight,
        );
        composer.render(0);
      } else if (id !== "dark-annihilation-beam" && fx.render)
        fx.render(renderer, scene, camera);
      else renderer.render(scene, camera);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      fx.group?.removeFromParent();
      weapon?.removeFromParent();
      fx.dispose();
      output?.dispose();
      composer?.dispose();
      if (target) {
        target.removeFromParent();
        target.geometry.dispose();
        target.material.dispose();
      }
    },
  };
}
