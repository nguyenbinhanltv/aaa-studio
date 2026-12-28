// Poses, held with breath. Each is written from what a body does in it; none comes from a picture.
// words: list
import type { Arm, Entry, Leg, Pose, V3 } from "../text";
import { OURS, STAND } from "./stand";

const flip = (v: V3): V3 => [-v[0], v[1], v[2]];
/** The other arm in a mirror. */
const mirror = ({ at, from, elbow, fingers, palm, ...arm }: Arm): Arm => ({
  ...arm,
  at: flip(at),
  from: from === "leftKnee" ? "rightKnee" : from === "rightKnee" ? "leftKnee" : from,
  ...(elbow && { elbow: flip(elbow) }),
  ...(fingers && { fingers: flip(fingers) }),
  ...(palm && { palm: flip(palm) }),
});
/** Both arms alike, by the left one, and both legs. */
const arms = (L: Arm): Pick<Pose, "L" | "R"> => ({ L, R: mirror(L) });
const legs = ({ toe, ankle, knee, yaw, ...leg }: Leg): Pick<Pose, "l" | "r"> => {
  const l: Leg = { ...leg, ...(toe && { toe }), ...(ankle && { ankle }), ...(knee && { knee }), ...(yaw !== undefined && { yaw }) };
  return { l, r: { ...l, ...(toe && { toe: [-toe[0], toe[1]] as const }), ...(ankle && { ankle: flip(ankle) }), ...(knee && { knee: flip(knee) }), ...(yaw !== undefined && { yaw: -yaw }) } };
};

/** A hand on the hip, the elbow out, and one that hangs. */
export const ON_HIP: Arm = { from: "hips", at: [0.21, 0.1, 0], rest: "trunk", elbow: [1, 0.05, -0.35], fingers: [-0.55, -0.35, 0.75], palm: [-0.9, -0.25, -0.35], curl: 0.2 };
const HANGS = STAND.L;

const POSES_: [id: string, en: string, vi: string, pose: Pose][] = [
  ["akimbo-1", "Hands on hips", "Chống hông", { hips: [0.05, -0.012, 0], pelvis: [0, -8, -5], chest: [-4, 10, 8], head: [2, 6, -4], ...arms(ON_HIP), l: { toe: [0.1, 0.1], yaw: 14 }, r: { toe: [-0.17, 0.17], yaw: -22 } }],
  ["folded-1", "Arms folded", "Khoanh tay", {
    hips: [0, -0.008, 0], pelvis: [0, 4, 0], chest: [-3, 0, 0], head: [6, -4, 0],
    L: { from: "chest", at: [-0.08, -0.05, 0.185], elbow: [0.8, -0.7, 0.05], fingers: [-0.85, 0.3, -0.4], palm: [0.3, -0.1, -0.95], curl: 0.25 },
    R: { from: "chest", at: [0.08, -0.01, 0.2], elbow: [-0.8, -0.7, 0.05], fingers: [0.75, 0.35, -0.55], palm: [-0.5, -0.1, -0.85], rest: "arm", curl: 0.25 },
    l: { toe: [0.13, 0.14], yaw: 14 }, r: { toe: [-0.13, 0.11], yaw: -14 },
  }],
  ["hands-behind-1", "Hands behind the back", "Chắp tay sau lưng", {
    hips: [0, -0.006, 0.01], pelvis: [0, 5, 0], chest: [-5, -3, 0], head: [4, -6, 3],
    L: { from: "hips", at: [0.06, 0.02, -0.17], elbow: [0.7, 0, -0.8], fingers: [-0.8, -0.6, 0], palm: [0.1, 0, -1], curl: 0.3, behind: true },
    R: { from: "hips", at: [-0.05, 0.05, -0.2], elbow: [-0.7, 0, -0.8], fingers: [0.8, -0.6, 0], palm: [-0.1, 0, -1], curl: 0.35, behind: true },
    l: { toe: [0.1, 0.13], yaw: 14 }, r: { toe: [-0.1, 0.11], yaw: -16 },
  }],
  ["shrug-1", "Shrug", "Nhún vai", {
    hips: [0, -0.012, 0], pelvis: [0, 3, 0], chest: [-3, 0, 0], head: [4, 0, 10],
    ...arms({ from: "shoulder", at: [0.42, -0.5, 0.42], elbow: [0.1, -1, -0.35], fingers: [0.8, 0.1, 0.6], palm: [-0.2, 1, 0.1], curl: 0.16, lift: [20, 4] }),
    l: { toe: [0.1, 0.12], yaw: 14 }, r: { toe: [-0.12, 0.09], yaw: -16 },
  }],
  ["think-1", "Hand on the chin", "Chống cằm nghĩ", {
    hips: [0.03, -0.01, 0], pelvis: [0, -6, -3], chest: [4, 4, 4], head: [8, -8, 5],
    L: { from: "chest", at: [-0.07, -0.13, 0.17], elbow: [0.8, -0.6, 0], fingers: [-0.95, 0.1, 0.05], palm: [0.05, 0.75, -0.65], curl: 0.3 },
    R: { from: "head", at: [-0.1, -0.07, 0.13], elbow: [-0.8, -0.8, 0.3], fingers: [0.8, 0.4, -0.2], palm: [0, 0.9, -0.4], rest: "head", curl: 0.35 },
    l: { toe: [0.1, 0.1], yaw: 14 }, r: { toe: [-0.14, 0.16], yaw: -18 },
  }],
  ["wall-1", "Against the wall", "Tựa tường", {
    hips: [0, -0.05, -0.02], pelvis: [-9, 0, 0], chest: [-1, 0, 0], head: [12, 18, 0],
    L: { ...HANGS, at: [0.17, -0.95, 0.16] },
    R: { from: "rightKnee", at: [-0.01, 0.12, -0.12], rest: "leg", elbow: [-0.8, -0.2, -0.6], fingers: [0.2, -0.6, 0.8], palm: [0, -0.8, -0.6], curl: 0.2 },
    l: { toe: [0.1, 0.32], yaw: 10 }, r: { ankle: [-0.09, 0.33, -0.05], lies: true, yaw: -4, pitch: 84, knee: [-0.1, 0.3, 1] }, wall: true,
  }],
  ["stretch-1", "Stretch", "Vươn vai", {
    hips: [0.01, 0.02, 0.02], pelvis: [-4, 0, 0], chest: [-13, 0, -5], head: [-10, 0, -6],
    L: { from: "head", at: [0.05, 0.42, 0.11], elbow: [1, 0.2, 0], fingers: [-0.5, 0.8, 0], palm: [-0.4, 0.4, 0.6], curl: 0.35, lift: [10, 0] },
    R: { from: "head", at: [-0.05, 0.45, 0.14], elbow: [-1, 0.2, 0], fingers: [0.5, 0.8, 0], palm: [0.4, 0.4, 0.6], curl: 0.4, lift: [10, 0] },
    ...legs({ toe: [0.07, 0.12], yaw: 12, pitch: 22 }),
  }],
  ["point-1", "Point ahead", "Chỉ tay", {
    hips: [0.03, -0.02, 0], pelvis: [0, 12, 0], chest: [-2, 20, 0], head: [0, -26, 0],
    L: ON_HIP, R: { from: "shoulder", at: [0.05, 0.02, 0.97], elbow: [-0.6, -0.7, 0], fingers: [0, 0.05, 1], palm: [0.25, -0.95, 0], shape: "point" },
    l: { toe: [0.13, 0.02], yaw: 24 }, r: { toe: [-0.13, 0.26], yaw: -4 },
  }],
  ["hello-1", "Hand up in greeting", "Giơ tay chào", {
    hips: [-0.02, -0.01, 0], pelvis: [0, 0, 3], chest: [-2, 0, -5], head: [0, 4, 8],
    L: HANGS, R: { from: "chest", at: [-0.36, 0.42, 0.14], elbow: [-0.8, -0.6, 0], fingers: [-0.12, 1, 0.05], palm: [0.1, 0, 1], curl: 0.05 },
    l: { toe: [0.09, 0.12], yaw: 12 }, r: { toe: [-0.1, 0.14], yaw: -14 },
  }],
  ["v-sign-1", "V sign", "Giơ hai ngón", {
    hips: [0.035, -0.012, 0], pelvis: [0, -10, -4], chest: [-4, 6, 7], head: [2, 8, 9],
    L: ON_HIP, R: { from: "head", at: [-0.17, 0, 0.13], elbow: [-0.6, -1, 0.1], fingers: [0.1, 1, 0], palm: [0.05, 0, 1], shape: "two" },
    l: { toe: [0.08, 0.1], yaw: 12 }, r: { toe: [-0.13, 0.2], yaw: -20 },
  }],
  ["salute-1", "Salute", "Chào nghiêm", {
    hips: [0, 0, 0], chest: [-3, 0, 0],
    L: { ...HANGS, at: [0.17, -0.97, 0.06], curl: 0.08 }, R: { from: "head", at: [-0.17, 0.09, 0.09], elbow: [-1, -0.2, 0.15], fingers: [0.8, 0.45, 0.1], palm: [0.35, -0.75, 0.3], rest: "head", curl: 0.03 },
    l: { toe: [0.095, 0.12], yaw: 12 }, r: { toe: [-0.095, 0.12], yaw: -12 },
  }],
  ["bowed-1", "Bowed, hands on the thighs", "Cúi người, tay trên đùi", {
    hips: [0, -0.01, -0.12], pelvis: [32, 0, 0], chest: [14, 0, 0], head: [6, 0, 0],
    ...arms({ from: "leftKnee", at: [0.012, 0.22, 0.09], rest: "leg", elbow: [0.7, 0, -0.7], fingers: [-0.22, -1, 0.05], palm: [0, 0, -1], curl: 0.14 }), ...legs({ toe: [0.1, 0.12], yaw: 8 }),
  }],
  ["cheer-1", "Arms up", "Reo mừng", { hips: [0, 0, 0], pelvis: [-3, 0, 0], chest: [-10, 0, 0], head: [-12, 0, 0], ...arms({ from: "chest", at: [0.36, 0.6, 0.06], elbow: [1, 0, 0], fingers: [0.35, 0.95, 0], palm: [-0.6, 0.2, 0.75], curl: 0.95, lift: [6, 0] }), ...legs({ toe: [0.18, 0.12], yaw: 16 }) }],
  ["chair-1", "On a chair, legs crossed", "Ngồi vắt chân", {
    hips: [0, -0.36, -0.42], pelvis: [-5, 0, 0], chest: [6, 0, 0], head: [2, 8, 4],
    L: { from: "leftKnee", at: [0, 0.1, -0.2], rest: "leg", elbow: [0.9, -0.2, -0.4], fingers: [-0.6, -0.1, 0.75], palm: [0, -1, -0.12], curl: 0.2 },
    R: { from: "leftKnee", at: [-0.06, 0.09, -0.06], rest: "leg", elbow: [-0.9, -0.2, -0.4], fingers: [0.75, -0.1, 0.55], palm: [0, -1, -0.12], curl: 0.2 },
    l: { ankle: [-0.18, 0.44, 0.21], yaw: -8, pitch: 18, knee: [0.05, 1, 0.8] }, r: { toe: [-0.1, 0.12], yaw: -8, knee: [-0.05, 0.3, 1] }, sits: true,
  }],
  ["hugged-knees-1", "Hugging the knees", "Bó gối", {
    hips: [0, -0.735, -0.1], pelvis: [-14, 0, 0], chest: [30, 0, 0], head: [-8, 8, 0], down: true,
    L: { from: "rightKnee", at: [0.09, -0.12, 0.13], rest: "leg", elbow: [1, -0.25, -0.1], fingers: [-0.9, -0.15, 0.2], palm: [0, -0.35, -1], curl: 0.3 },
    R: { from: "leftKnee", at: [-0.09, -0.08, 0.15], rest: "leg", elbow: [-1, -0.25, -0.1], fingers: [0.9, -0.2, 0.15], palm: [0, -0.3, -1], curl: 0.3 },
    ...legs({ toe: [0.07, 0.47], yaw: 5, knee: [0.02, 1, 0.35] }),
  }],
  ["seiza-1", "Seiza", "Quỳ ngồi", {
    hips: [0, -0.67, 0], pelvis: [4, 0, 0], chest: [-4, 0, 0], head: [4, 0, 0], down: true,
    ...arms({ from: "leftKnee", at: [0.01, 0.085, -0.17], rest: "leg", elbow: [0.9, -0.2, -0.4], fingers: [-0.3, -0.1, 0.95], palm: [0, -1, -0.1], curl: 0.15 }),
    ...legs({ ankle: [0.085, 0.05, -0.045], lies: true, yaw: 0, pitch: 168, knee: [0.1, 0.1, 1] }),
  }],
  ["cross-legged-1", "Cross-legged", "Ngồi xếp bằng", {
    hips: [0, -0.735, 0], pelvis: [-4, 0, 0], chest: [4, 0, 0], head: [2, 0, 0], down: true,
    ...arms({ from: "leftKnee", at: [-0.06, 0.09, -0.06], rest: "leg", elbow: [0.8, 0, -0.6], fingers: [0.3, -0.25, 0.9], palm: [0, -1, -0.2], curl: 0.2 }),
    l: { ankle: [-0.08, 0.07, 0.39], yaw: -60, pitch: 40, tip: 40, lies: true, knee: [1, 0.12, 0.5] }, r: { ankle: [0.07, 0.07, 0.19], yaw: 60, pitch: 40, tip: 40, lies: true, knee: [-1, 0.12, 0.5] },
  }],
  ["one-knee-1", "On one knee", "Quỳ một gối", {
    hips: [0, -0.42, 0], chest: [4, 0, 0], head: [4, 0, 0], down: true,
    L: { from: "leftKnee", at: [0, 0.09, -0.08], rest: "leg", elbow: [0.8, 0.1, -0.5], fingers: [-0.3, -0.2, 0.9], palm: [0, -1, -0.15], curl: 0.2 },
    R: { from: "chest", at: [0.03, 0.04, 0.17], rest: "trunk", elbow: [-1, -0.2, 0.2], fingers: [0.75, 0.55, 0.1], palm: [0, 0.1, -1], curl: 0.15 },
    l: { toe: [0.12, 0.46], yaw: 4 }, r: { toe: [-0.1, -0.36], yaw: 0, pitch: 62, knee: [-0.05, -0.55, 1] },
  }],
  ["crouch-1", "Squat", "Ngồi xổm", {
    hips: [0, -0.56, -0.1], pelvis: [18, 0, 0], chest: [22, 0, 0], head: [-26, 0, 0],
    ...arms({ from: "leftKnee", at: [0, 0.05, 0.1], elbow: [0.9, 0.1, -0.3], fingers: [-0.4, -0.55, 0.7], palm: [-0.1, -0.85, -0.5], curl: 0.35 }), ...legs({ toe: [0.11, 0.2], yaw: 12, knee: [0.2, 0.6, 1] }),
  }],
  ["landing-1", "Hero's landing", "Tiếp đất", {
    hips: [0.02, -0.6, -0.27], pelvis: [58, 14, 6], chest: [38, 8, -4], head: [-60, -14, 0], down: true,
    L: { from: "floor", at: [0.2, 0.06, 0.07], rest: "floor", elbow: [0.9, 0.35, 0.1], fingers: [0.1, -0.2, 1], palm: [0, -1, 0], curl: 0.2 },
    R: { from: "chest", at: [-0.42, 0.28, -0.34], elbow: [-0.7, 0.2, -0.5], fingers: [-0.7, 0.35, -0.6], palm: [0, -0.9, -0.4], curl: 0.12, behind: true },
    l: { toe: [0.1, -0.47], yaw: 4, pitch: 62, knee: [0.1, -0.7, 1] }, r: { toe: [-0.24, 0.2], yaw: -18, knee: [-0.35, 0.3, 1] },
  }],
  ["sprint-1", "In full run", "Chạy nước rút", {
    hips: [0, 0.03, 0.05], pelvis: [16, 10, 0], chest: [10, -26, 0], head: [-18, 12, 0],
    L: { from: "chest", at: [0.17, 0.08, 0.36], elbow: [0.35, -0.9, -0.1], fingers: [-0.1, 0.92, 0.35], palm: [-1, 0, 0.1], curl: 0.6 },
    R: { from: "chest", at: [-0.27, -0.14, -0.26], elbow: [-0.35, 0.35, -1], fingers: [-0.05, -0.6, 0.75], palm: [1, 0, 0.1], curl: 0.6, behind: true },
    l: { ankle: [0.09, 0.42, -0.5], yaw: 4, pitch: 62, knee: [0.08, -0.2, 1] }, r: { ankle: [-0.09, 0.5, 0.29], yaw: -4, pitch: 14, knee: [-0.05, 0.8, 1] },
  }],
  ["star-jump-1", "Leap", "Bật nhảy", {
    hips: [0, 0.24, 0], pelvis: [4, 0, 0], chest: [-14, 0, 0], head: [-10, 0, 0], ...arms({ from: "chest", at: [0.48, 0.38, -0.04], elbow: [0.6, 0, -1], fingers: [0.8, 0.6, 0], palm: [0, -0.4, 0.9], shape: "spread" }),
    l: { ankle: [0.16, 0.54, -0.5], yaw: 8, pitch: 70, knee: [0.25, -0.2, 1] }, r: { ankle: [-0.12, 0.42, -0.36], yaw: -8, pitch: 60, knee: [-0.2, -0.2, 1] },
  }],
  ["fists-1", "Fists up", "Thủ thế", {
    hips: [0, -0.1, 0], pelvis: [2, -34, 0], chest: [8, 6, 0], head: [2, 26, 0],
    L: { from: "chest", at: [0.21, 0.17, 0.33], elbow: [0.5, -0.85, 0.1], fingers: [-0.05, 0.3, 0.95], palm: [-0.85, -0.5, 0.1], curl: 0.98 },
    R: { from: "chest", at: [0.03, 0.16, 0.2], elbow: [-0.55, -0.85, 0], fingers: [0.1, 0.8, 0.5], palm: [0.85, -0.2, -0.35], curl: 0.98 },
    l: { toe: [0.1, 0.34], yaw: 2 }, r: { toe: [-0.18, -0.2], yaw: -52, pitch: 12, knee: [-0.5, 0, 0.9] },
  }],
  ["sword-stance-1", "Two-handed sword stance", "Thế kiếm hai tay", {
    hips: [0, -0.12, 0], pelvis: [2, 24, 0], chest: [4, -10, 0], head: [2, -14, 0],
    L: { from: "otherHand", at: [0.07, -0.09, -0.05], elbow: [0.8, -0.7, -0.1], fingers: [0, -0.5, 0.87], palm: [-0.95, -0.15, -0.1], curl: 0.92 },
    R: { from: "hips", at: [-0.15, 0.24, 0.33], elbow: [-0.8, -0.7, -0.1], fingers: [0, -0.5, 0.87], palm: [0.95, -0.15, -0.1], curl: 0.92 },
    l: { toe: [0.14, -0.2], yaw: 48, pitch: 6, knee: [0.45, 0, 0.9] }, r: { toe: [-0.1, 0.36], yaw: 0 },
  }],
  ["stop-1", "Stop", "Ra hiệu dừng", {
    hips: [0.02, -0.015, -0.02], pelvis: [0, 10, 0], chest: [-3, 8, 0], head: [2, -14, 0],
    L: HANGS, R: { from: "shoulder", at: [-0.1, 0.05, 0.91], elbow: [-0.6, -0.8, 0], fingers: [0, 0.9, 0.45], palm: [0, -0.45, 0.9], curl: 0.03 },
    l: { toe: [0.12, 0.02], yaw: 22 }, r: { toe: [-0.11, 0.24], yaw: -6 },
  }],
  ["thumb-up-1", "Thumb up", "Giơ ngón cái", {
    hips: [0.04, -0.012, 0], pelvis: [0, -6, -4], chest: [-3, 6, 6], head: [2, 4, 6],
    L: ON_HIP, R: { from: "chest", at: [-0.2, 0.06, 0.3], elbow: [-0.5, -1, -0.2], fingers: [0.35, 0.05, 0.93], palm: [0.93, 0, -0.35], shape: "thumb" },
    l: { toe: [0.1, 0.1], yaw: 14 }, r: { toe: [-0.15, 0.17], yaw: -20 },
  }],
  ["palms-together-1", "Palms together", "Chắp tay trước ngực", {
    hips: [0, -0.006, 0], chest: [1, 0, 0], head: [14, 0, 0],
    ...arms({ from: "chest", at: [0.018, 0.02, 0.2], elbow: [0.95, -0.35, 0], fingers: [0, 0.96, 0.28], palm: [-1, 0, 0], curl: 0.02 }), ...legs({ toe: [0.105, 0.12], yaw: 10 }),
  }],
  ["heart-1", "Hand on the heart", "Đặt tay lên ngực", {
    hips: [0.02, -0.008, 0], pelvis: [0, -4, -2], chest: [-2, 4, 3], head: [8, 2, 4],
    L: HANGS, R: { from: "chest", at: [0, 0.06, 0.17], rest: "trunk", elbow: [-0.95, -0.4, 0.1], fingers: [0.88, 0.35, 0], palm: [0, 0, -1], curl: 0.1 },
    l: { toe: [0.1, 0.12], yaw: 12 }, r: { toe: [-0.11, 0.1], yaw: -15 },
  }],
  ["hands-up-1", "Hands up", "Giơ tay đầu hàng", {
    hips: [0, -0.012, 0], chest: [-3, 0, 0], head: [4, 0, 0], ...arms({ from: "chest", at: [0.32, 0.36, 0.1], elbow: [0.8, -0.6, 0], fingers: [0.06, 1, 0], palm: [0, 0, 1], shape: "spread" }), ...legs({ toe: [0.13, 0.12], yaw: 14 }),
  }],
  ["facepalm-1", "Face in the hand", "Ôm mặt", {
    hips: [0.02, -0.012, -0.01], pelvis: [2, -4, -2], chest: [8, 4, 2], head: [22, -4, 2],
    L: HANGS, R: { from: "head", at: [-0.03, -0.01, 0.17], rest: "head", elbow: [-0.6, -0.9, 0.2], fingers: [0.25, 0.97, 0], palm: [0.1, 0, -1], curl: 0.12 },
    l: { toe: [0.1, 0.12], yaw: 12 }, r: { toe: [-0.12, 0.1], yaw: -16 },
  }],
  ["welcome-1", "Welcome", "Mời vào", {
    hips: [-0.01, -0.012, -0.04], pelvis: [10, 0, 0], chest: [6, 6, 0], head: [-2, 16, 0],
    L: { from: "shoulder", at: [0.74, -0.36, 0.5], elbow: [0.1, -0.9, -0.5], fingers: [0.85, -0.1, 0.5], palm: [-0.1, 1, 0.2], curl: 0.1 },
    R: { from: "chest", at: [-0.03, -0.09, 0.17], rest: "trunk", elbow: [-1, -0.2, 0], fingers: [0.95, 0, 0.1], palm: [0, 0, -1], curl: 0.12 }, ...legs({ toe: [0.095, 0.12], yaw: 12 }),
  }],
  ["look-back-1", "A look back", "Ngoảnh lại", {
    hips: [0, -0.012, 0.02], pelvis: [2, 10, 0], chest: [-2, 22, 0], head: [0, 52, 4],
    L: { ...HANGS, at: [0.26, -0.94, 0.04] }, R: { ...HANGS, at: [-0.24, -0.94, -0.06] }, l: { toe: [0.1, -0.1], yaw: 20, pitch: 24 }, r: { toe: [-0.08, 0.24], yaw: -4 },
  }],
  ["chair-2", "On a chair, hands on the knees", "Ngồi ngay ngắn", {
    hips: [0, -0.38, -0.42], chest: [-2, 0, 0], head: [2, 0, 0],
    ...arms({ from: "leftKnee", at: [0, 0.1, -0.14], rest: "leg", elbow: [0.8, -0.3, -0.5], fingers: [-0.18, -0.1, 0.98], palm: [0, -1, -0.12], curl: 0.15 }), ...legs({ toe: [0.095, 0.1], yaw: 4, knee: [0.03, 0.3, 1] }), sits: true,
  }],
  ["chair-3", "On a chair, leaning forward", "Ngồi chồm tới", {
    hips: [0, -0.38, -0.42], pelvis: [16, 0, 0], chest: [24, 0, 0], head: [-22, 0, 0],
    ...arms({ from: "leftKnee", at: [-0.13, 0.08, 0.07], elbow: [0.7, -0.4, -0.5], fingers: [-0.45, -0.35, 0.8], palm: [-0.75, -0.55, -0.35], curl: 0.4 }), ...legs({ toe: [0.15, 0.08], yaw: 14, knee: [0.12, 0.3, 1] }), sits: true,
  }],
  ["floor-1", "On the floor, one knee up", "Ngồi sàn, dựng một gối", {
    hips: [0, -0.735, 0], pelvis: [-10, 0, 0], chest: [14, 4, 0], head: [2, 10, 0], down: true,
    L: { from: "leftKnee", at: [0.01, 0.1, -0.19], rest: "leg", elbow: [0.9, -0.1, -0.5], fingers: [-0.25, -0.15, 0.95], palm: [0, -1, -0.1], curl: 0.2 },
    R: { from: "rightKnee", at: [0.03, 0.075, 0], elbow: [-0.8, -1, 0], fingers: [0.2, -0.45, 0.87], palm: [0.1, -0.85, -0.5], curl: 0.4 },
    l: { ankle: [0.09, 0.05, 0.74], lies: true, yaw: 10, pitch: -72, knee: [0.05, 1, 0.1] }, r: { toe: [-0.1, 0.46], yaw: -4, knee: [-0.05, 1, 0.35] },
  }],
  ["punch-1", "Punch", "Tung cú đấm", {
    hips: [0, -0.1, 0.06], pelvis: [6, 18, 0], chest: [6, 18, 0], head: [-4, -32, 0],
    L: { from: "chest", at: [-0.01, 0.16, 0.2], elbow: [0.6, -0.85, 0], fingers: [-0.1, 0.85, 0.45], palm: [-0.85, -0.2, -0.4], curl: 0.98 },
    R: { from: "shoulder", at: [-0.42, 0, 0.88], elbow: [-0.5, -0.8, 0], fingers: [0, 0, 1], palm: [0.1, -1, 0], curl: 1 },
    l: { toe: [0.13, 0.32], yaw: 0 }, r: { toe: [-0.13, -0.32], yaw: -24, pitch: 38 },
  }],
  ["kick-1", "Kick", "Tung cú đá", {
    hips: [0.05, -0.02, -0.05], pelvis: [-12, 12, 4], chest: [12, -8, 0], head: [2, -4, 0],
    L: { from: "chest", at: [0.06, 0.1, 0.27], elbow: [0.6, -0.8, 0], fingers: [-0.15, 0.7, 0.7], palm: [-0.85, -0.3, 0], curl: 0.98 },
    R: { from: "chest", at: [-0.27, -0.12, 0.04], elbow: [-0.5, -0.2, -0.9], fingers: [0.05, -0.5, 0.85], palm: [1, 0, 0], curl: 0.98 },
    l: { toe: [0.06, 0.08], yaw: 24 }, r: { ankle: [-0.06, 0.78, 0.68], yaw: -2, pitch: -66, knee: [-0.05, 1, 0.3] },
  }],
  ["cast-1", "Both palms forward", "Tung chưởng", {
    hips: [0, -0.13, 0.05], pelvis: [6, 0, 0], chest: [6, 0, 0], head: [-6, 0, 0],
    ...arms({ from: "shoulder", at: [-0.12, 0, 0.88], elbow: [0.8, -0.6, 0], fingers: [0.25, 0.85, 0.4], palm: [0, -0.4, 0.9], curl: 0.1 }), l: { toe: [0.13, 0.36], yaw: 4 }, r: { toe: [-0.14, -0.3], yaw: -38, pitch: 12 },
  }],
  ["archer-1", "Drawn bow", "Giương cung", {
    hips: [0, -0.03, 0], pelvis: [0, -58, 0], chest: [-2, -20, 0], head: [2, 68, 0],
    L: { from: "shoulder", at: [0.95, 0.04, 0.2], elbow: [0.2, -0.9, 0], fingers: [0, 0, 1], palm: [-1, 0, 0], curl: 0.9 },
    R: { from: "head", at: [-0.1, -0.05, 0.1], elbow: [-0.5, 0.25, -1], fingers: [0.25, 0.05, 0.97], palm: [0.9, -0.3, -0.2], curl: 0.75 },
    l: { toe: [0.03, 0.3], yaw: -40 }, r: { toe: [-0.05, -0.2], yaw: -84 },
  }],
  ["sword-high-1", "Sword overhead", "Vung kiếm quá đầu", {
    hips: [0, -0.1, 0.02], pelvis: [0, -8, 0], chest: [-9, 4, 0], head: [6, 4, 0],
    L: { from: "otherHand", at: [0.07, 0.03, 0.1], elbow: [0.9, 0.1, 0.4], fingers: [0, 1, 0.15], palm: [-0.95, 0, 0.1], curl: 0.92, lift: [8, 0] },
    R: { from: "head", at: [-0.035, 0.3, 0.06], elbow: [-0.9, 0.1, 0.4], fingers: [0, 1, 0.1], palm: [0.95, 0, 0.1], curl: 0.92, lift: [8, 0] },
    l: { toe: [0.11, 0.3], yaw: 0 }, r: { toe: [-0.13, -0.22], yaw: -40, pitch: 8 },
  }],
];

export const POSES: readonly Entry[] = POSES_.map(([id, en, vi, pose], i) => ({ id, name: { en, vi }, order: (i + 1) * 1000, is: { pose }, from: OURS }));
