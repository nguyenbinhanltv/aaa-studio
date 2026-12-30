// Lazy and temporary. Nothing is added to the VRM or to an artist's files.
import * as T from "three";
import type { VRM } from "@pixiv/three-vrm";
import { correctiveDrivers } from "../../../../packages/animation/corrective";
import { revisionOf } from "../../../../packages/animation/identity";
import { tokenColour } from "../../ui/token-colour";
import { compareShape } from "./shape-report";
import { scanSkin } from "./skin-scan";
import type { Wearer, Worn } from "./part-attachment";
import type { LateState } from "./state";

export function reviewRig(vrm: VRM, bytes: ArrayBuffer, stage: T.Object3D, s: LateState) {
  const names = new Map<T.Object3D, string>();
  for (const [name, b] of Object.entries(vrm.humanoid.humanBones)) if (b) names.set(b.node, name);
  const shapes: { mesh: string; morph: string }[] = [];
  function protectedChannel(mesh: T.Mesh, index: number) {
    return !!vrm.expressionManager?.expressions.some((expr) => expr.binds.some((bind) => {
      const slot = bind as { index?: number; primitives?: T.Mesh[] };
      return slot.index === index && slot.primitives?.includes(mesh);
    }));
  }
  vrm.scene.traverse((m) => {
    const mesh = m as T.Mesh;
    if (!mesh.isMesh || !mesh.name) return;
    for (const [morph, i] of Object.entries(mesh.morphTargetDictionary ?? {})) {
      if (!protectedChannel(mesh, i) && shapes.length < 256) shapes.push({ mesh: mesh.name, morph });
    }
  });
  let revision: string | undefined;
  const rig = () => revision ??= revisionOf(new Uint8Array(bytes));
  let worn: Worn | undefined, ended = false;
  const wearer: Wearer = {
    vrm, parent: stage, revision: rig,
    wear(next) {
      worn?.dispose();
      worn = ended ? undefined : next;
      if (ended) next?.dispose();
    },
  };
  const dots: T.Points<T.BufferGeometry, T.PointsMaterial>[] = [];
  const clear = () => {
    for (const item of dots.splice(0)) {
      item.removeFromParent();
      item.geometry.dispose();
      item.material.dispose();
    }
    if (s.skinReport.peek()) s.skinReport.set(null);
  };
  let drivers: ReturnType<typeof correctiveDrivers>;
  let delay = 0;
  let scanned = false;
  const projection = new T.Matrix4(), view = new T.Matrix4();
  function refresh() { clear(); delay = 0.15; scanned = false; }
  function reset() {
    drivers?.reset();
    drivers = undefined;
    s.driving.set(false);
    refresh();
  }
  function highlight(xyz: number[], front: boolean) {
    if (!xyz.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    geometry.applyMatrix4(stage.matrixWorld.clone().invert());
    const material = new T.PointsMaterial({
      sizeAttenuation: false, size: front ? 5 : 2, transparent: true,
      opacity: front ? 0.9 : 0.35, depthWrite: false, depthTest: false,
      color: tokenColour(front ? "--st-ink-print" : "--st-ink-line"),
    });
    const item = new T.Points(geometry, material);
    item.userData.aid = true;
    item.renderOrder = front ? 92 : 91;
    stage.add(item);
    dots.push(item);
  }
  return {
    refresh, wearer,
    template: () => ({
      version: 1, rig: rig(), mode: "runtime", available: shapes.map(p => ({ ...p })),
      targets: shapes.length ? [{ ...shapes[0], bone: "leftLowerLeg", start: 40, full: 110, gain: 1 }] : [],
    }),
    current: () => drivers?.map(),
    compare(camera: T.Camera) { return drivers && compareShape(drivers, camera); },
    before(plain: boolean) {
      if (!drivers) return false;
      drivers.pause(plain);
      refresh();
      return true;
    },
    drive(data: unknown) {
      if (data === null) { reset(); return true; }
      if (drivers) return false;
      const next = correctiveDrivers(vrm.scene, (b) => vrm.humanoid.getNormalizedBoneNode(b as never), rig(), data, protectedChannel);
      if (!next) return false;
      drivers = next;
      s.driving.set(true);
      refresh();
      return true;
    },
    tick(dt: number, moving: boolean, camera: T.Camera | null) {
      worn?.tick(dt);
      if (drivers && !drivers.apply()) reset();
      if (!s.inspectSkin.peek()) {
        if (scanned) refresh();
        return;
      }
      if (moving) { if (scanned) refresh(); return; }
      if (!camera) return;
      // The depth buffer and visible counts belong to a specific view. Wait for orbit, zoom and
      // projection changes to settle before building another one, even if the pose is unchanged.
      camera.updateWorldMatrix(true, false);
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (projection.elements.some((value, i) => Math.abs(value - view.elements[i]) > 1e-5)) {
        view.copy(projection);
        if (scanned) refresh();
        delay = 0.15;
      }
      if (scanned || (delay -= dt) > 0) return;
      scanned = true;
      try {
        const { report, visible, other } = scanSkin(vrm.scene, camera, names);
        highlight(other, false);
        highlight(visible, true);
        s.skinReport.set(report);
      } catch {
        clear();
        s.skinReport.set({ vertices: 0, meshes: 0, issues: [], limited: true });
      }
    },
    dispose() { ended = true; wearer.wear(); reset(); },
  };
}
