import * as T from "three";

// Only the body primitive of HIYUKI 06c131c7. The separate face, eyes, hair,
// springs and their bind matrices must remain untouched.
export function fitCollar(model: T.Object3D) {
  const mesh = model.getObjectByName("body_00001001");
  if (!(mesh instanceof T.SkinnedMesh)) return;
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const joint = (name: string) => mesh.skeleton.bones.findIndex(b => b.name === name);
  const head = joint("head"), neck = joint("neck"), chest = joint("upperChest");
  if (position.count !== 19416 || Math.min(head, neck, chest) < 0) return;
  const p = new T.Vector3();
  // Complete collar and neck islands, including all UV duplicates. A height
  // cut through the collar left its lower rim bound to the swinging shoulders.
  // Reject a re-export with a different vertex order.
  model.updateMatrixWorld(true);
  const islands = [[12071,12405],[15022,15141]];
  for (const [first,last] of islands) for (let i = first; i <= last; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    if (p.y < 1.35 || p.y > 1.451 || Math.abs(p.x) > .057 || Math.abs(p.z) > .085) return;
  }
  for (const [first,last] of islands) for (let i = first; i <= last; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    const h = T.MathUtils.smoothstep(p.y, 1.386, 1.448);
    const c = .84 * (1 - T.MathUtils.smoothstep(p.y, 1.35, 1.404));
    skinIndex.setXYZW(i, head, neck, chest, 0);
    skinWeight.setXYZW(i, h, 1 - h - c, c, 0);
  }
  skinWeight.needsUpdate = skinIndex.needsUpdate = true;
}

// Post-rotations in local bone space, fitted against the curved handle and
// guard. Proximal, intermediate, distal in radians. The close grip uses the
// 106 mm off-hand spacing of the R1 takes instead of Combat v2's 135 mm.
const spread = {
  right: [[.189,.274,.135],[.129,.183,.073],[.166,.197,.077],[.165,.196,.091]],
  left:  [[.28,.316,.115],[.142,.244,.101],[.253,.288,.092],[.229,.331,.142]],
  close: [[.233,.319,.131],[.149,.237,.094],[.239,.281,.101],[.234,.321,.131]],
};
const oppose = {
  right: [[-.390,-.208,.452],[-.326,.190,-.749],[-.161,.079,-.211]],
  left: [[-.164,.181,-.246],[-.165,.084,.277],[-.128,-.025,.108]],
  close: [[-.184,.212,-.295],[-.175,.096,.309],[-.129,-.027,.115]],
};

export function fitGrip(clip: T.AnimationClip, close = false) {
  const tracks = new Map(clip.tracks.map(t => [t.name, t]));
  for (const side of ["L", "R"]) {
    const curl = tracks.get("index_proximal" + side + ".quaternion");
    if (!curl) continue;
    // Sample the original before modifying any track. Keep the free hand,
    // draw and release keys, including their interpolation, in the source pose.
    const strength = Array.from(curl.times, (_, i) =>
      T.MathUtils.smoothstep(Math.abs(curl.values[i * 4]), .39, .556));
    if (!strength.some(Boolean)) continue;
    const grip = side === "R" ? "right" : close ? "close" : "left";
    const q = new T.Quaternion(), delta = new T.Quaternion(), part = new T.Quaternion();
    for (const [i, digit] of ["index","middle","ring","little","thumb"].entries()) {
      for (const [j, segment] of ["proximal","intermediate","distal"].entries()) {
        const track = tracks.get(digit + "_" + segment + side + ".quaternion");
        const rotation = i === 4 ? oppose[grip][j] : [spread[grip][i][j],0,0];
        if (!track || !rotation) continue;
        const axis = new T.Vector3().fromArray(rotation);
        delta.setFromAxisAngle(axis.clone().normalize(), axis.length());
        for (let k = 0; k < track.times.length; k++) {
          const amount = strength[Math.min(k, strength.length - 1)];
          if (amount) q.fromArray(track.values, k * 4).multiply(part.identity().slerp(delta, amount)).normalize().toArray(track.values, k * 4);
        }
      }
    }
  }
}
