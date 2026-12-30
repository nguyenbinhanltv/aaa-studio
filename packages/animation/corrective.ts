// Opt-in rig-room experiment. Only a morph the artist supplied for this exact model can move.
// A preview owns its channels exclusively and restores them on release. A baked channel never gets a driver.
import * as T from "three";

export interface Driver {
  mesh: string;
  morph: string;
  bone: string;
  start: number;
  full: number;
  gain: number;
}
const allowed = /^(left|right)(LowerArm|UpperArm|LowerLeg|Shoulder)$/;
const between = (value: number, lo: number, hi: number) => Number.isFinite(value) && value >= lo && value <= hi;

export function correctiveDrivers(
  root: T.Object3D,
  joint: (name: string) => T.Object3D | null,
  revision: string,
  input: unknown,
  protectedChannel: (mesh: T.Mesh, index: number) => boolean = () => false,
) {
  const map = input as { version: number; rig: string; mode: string; targets: Driver[] };
  if (map?.version !== 1 || map.rig !== revision || map.mode !== "runtime" || !Array.isArray(map.targets) ||
      !map.targets.length || map.targets.length > 32) return;
  const taken = new Set<string>();
  const meshes: T.Mesh[] = [];
  root.traverse((m) => { if ((m as T.Mesh).morphTargetInfluences) meshes.push(m as T.Mesh); });
  const drivers: { mesh: T.Mesh; values: number[]; index: number; node: T.Object3D; rule: Driver; last: number }[] = [];
  for (const d of map.targets) {
    if (!d || typeof d.bone !== "string" || !allowed.test(d.bone) || typeof d.mesh !== "string" || !d.mesh ||
        typeof d.morph !== "string" || !d.morph || !between(d.start, 1, 178) ||
        !between(d.full, d.start + 1, 180) || !between(d.gain, 0.01, 1)) return;
    const node = joint(d.bone), matches = meshes.filter((m) => m.name === d.mesh);
    if (!node || matches.length !== 1) return;
    const mesh = matches[0], index = mesh.morphTargetDictionary?.[d.morph];
    if (index === undefined || !Number.isInteger(index) || index < 0 || mesh.morphTargetInfluences![index] !== 0 ||
        !mesh.geometry.morphAttributes.position?.[index] || protectedChannel(mesh, index)) return;
    const key = mesh.uuid + "/" + index;
    if (taken.has(key)) return;
    taken.add(key);
    drivers.push({ node, mesh, values: mesh.morphTargetInfluences!, index, rule: { ...d }, last: 0 });
  }
  let active = true, paused = false;
  function strength(d: typeof drivers[number]) {
    const degrees = 2 * Math.acos(Math.min(1, Math.abs(d.node.quaternion.w))) * 180 / Math.PI;
    const { start, full, gain } = d.rule;
    return gain * T.MathUtils.smoothstep(degrees, start, full);
  }
  function reset() {
    for (const d of drivers) if (d.values[d.index] === d.last) d.values[d.index] = 0;
    active = false;
  }
  return {
    reset,
    map: () => ({ version: 1, mode: "runtime", rig: revision, targets: drivers.map(d => ({ ...d.rule })) }),
    pause(before: boolean) { paused = before; },
    // Snapshot both sides synchronously. Never overwrite a value another animation now owns.
    pair<R>(read: (meshes: T.Mesh[]) => R) {
      if (!active || drivers.some(d => d.values[d.index] !== d.last)) return;
      const meshes = [...new Set(drivers.map(d => d.mesh))];
      const weights = drivers.map(d => ({ ...d.rule, value: strength(d) }));
      try {
        for (const d of drivers) d.values[d.index] = 0;
        const before = read(meshes);
        drivers.forEach((d, i) => d.values[d.index] = weights[i].value);
        const after = read(meshes);
        return { before, after, weights };
      } finally {
        for (const d of drivers) d.values[d.index] = d.last;
      }
    },
    apply() {
      if (!active || drivers.some((d) => d.values[d.index] !== d.last)) { reset(); return false; }
      for (const d of drivers) {
        d.last = paused ? 0 : strength(d);
        d.values[d.index] = d.last;
      }
      return true;
    },
  };
}
