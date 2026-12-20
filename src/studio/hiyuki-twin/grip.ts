import * as T from "three";

// Jade's supporting palm guides the scabbard. Leave a path around the
// guard as the blade changes sides. Full-clip frames at 60 Hz and local
// upper-arm rotation in milliradians, about two axes across the humerus.
const guide = [
  [0, 65, 0],
  [33, 65, 0],
  [56, 121, 0],
  [61, 119, 0],
  [74, 0, 0],
  [189, 0, 0],
  [194, 22, -31],
  [200, 0, 0],
  [224, 0, 0],
  [236, -232, 124],
  [247, -232, 124],
  [258, 0, 0],
  [326, 0, 0],
  [332, 21, 0],
  [336, 0, 26],
  [343, 0, 0],
  [398, 0, 0],
  [409, 120, 325],
  [414, 119, 321],
  [425, 0, 0],
  [434, 0, 0],
  [449, -324, 71],
  [455, -242, 132],
  [464, -91, 78],
  [503, -115, 94],
  [526, -103, 86],
  [555, -44, 33],
  [568, 0, 0],
  [654, 0, 0],
  [663, -28, 131],
  [665, -44, 125],
  [675, 0, 0],
  [734, 0, 0],
  [749, 184, -46],
  [752, 182, -45],
  [759, 129, 0],
  [772, 69, 0],
  [992, 65, 0],
];

export function fitJade(clip: T.AnimationClip) {
  const arm = clip.tracks.find(t => t.name === "upper_armL.quaternion")!;
  const axis = new T.Vector3(), delta = new T.Quaternion(), q = new T.Quaternion();
  let next = 1;
  for (let i = 0; i < arm.times.length; i++) {
    const f = arm.times[i] * 60;
    while (next < guide.length - 1 && f > guide[next][0]) next++;
    const [start, a, b] = guide[next - 1], [end, c, d] = guide[next];
    const t = T.MathUtils.smoothstep(f, start, end);
    const x = T.MathUtils.lerp(a, c, t);
    const angle = axis.set(x, -.695 * x, T.MathUtils.lerp(b, d, t)).length() * .001;
    if (!angle) continue;
    delta.setFromAxisAngle(axis.normalize(), angle);
    q.fromArray(arm.values, 4 * i).multiply(delta).normalize().toArray(arm.values, 4 * i);
  }
}

// The free palm crosses the cutting edge at Rose f298–322 and Water
// f278–285. Arc the left arm away before cutting chapters from the take.
// Local axis-angle vectors in radians, no changes to the sword hand.
export function clearBlade(clip: T.AnimationClip, move: "rose" | "water") {
  const track = clip.tracks.find(t => t.name === "upper_armL.quaternion");
  if (!track) return;
  const water = move === "water";
  const start = water ? 260 : 275, end = water ? 309 : 349;
  const axis = water ? new T.Vector3(.04937,-.03141,.24306) : new T.Vector3(-.10313,.17597,.22);
  const angle = axis.length();
  axis.normalize();
  const q = new T.Quaternion(), turn = new T.Quaternion();
  for (let i=0; i<track.times.length; i++) {
    const f = track.times[i] * 60;
    if (f<=start || f>=end) continue;
    const w = T.MathUtils.smoothstep(f,start,start+13) * (1-T.MathUtils.smoothstep(f,end-13,end));
    q.fromArray(track.values,i*4).multiply(turn.setFromAxisAngle(axis,angle*w)).normalize().toArray(track.values,i*4);
  }
}
