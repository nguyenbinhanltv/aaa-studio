// How the library's page sorts the shelves. An entry stands in one group, in the order of its shelf; tests/motion-gate.mjs names one that is in
// none or in two.
// words: list

export interface Group {
  id: string;
  name: { en: string; vi: string };
  has: readonly string[];
}
export const GROUPS: Record<"poses" | "base" | "sword", readonly Group[]> = {
  poses: [
    { id: "standing", name: { en: "Standing", vi: "Đứng" }, has: ["akimbo-1", "folded-1", "hands-behind-1", "stretch-1", "bowed-1", "look-back-1"] },
    { id: "low", name: { en: "Sitting and kneeling", vi: "Ngồi và quỳ" }, has: ["chair-1", "chair-2", "chair-3", "floor-1", "hugged-knees-1", "cross-legged-1", "seiza-1", "one-knee-1", "crouch-1"] },
    {
      id: "signs", name: { en: "Greeting, hands and face", vi: "Chào, tay và mặt" },
      has: ["hello-1", "v-sign-1", "salute-1", "welcome-1", "palms-together-1", "heart-1", "thumb-up-1", "point-1", "stop-1", "hands-up-1", "shrug-1", "think-1", "facepalm-1", "cheer-1"],
    },
    { id: "action", name: { en: "Action", vi: "Hành động" }, has: ["fists-1", "punch-1", "kick-1", "cast-1", "sprint-1", "star-jump-1", "landing-1"] },
    { id: "armed", name: { en: "Weapon stances", vi: "Thế cầm vũ khí" }, has: ["sword-stance-1", "sword-high-1", "archer-1"] },
    { id: "props", name: { en: "With a thing", vi: "Với đồ vật" }, has: ["wall-1"] },
  ],
  base: [
    { id: "still", name: { en: "Standing still", vi: "Đứng tại chỗ" }, has: ["stand-1", "ease-1", "guard-1", "weary-1", "hands-back-1", "look-about-1"] },
    {
      id: "going", name: { en: "Walking and running", vi: "Đi và chạy" },
      has: [
        "walk-1", "back-1", "jog-1", "run-1", "tired-1", "proud-1", "side-left-1", "side-right-1", "crouch-walk-1", "sneak-1", "graceful-1", "dash-1",
        "start-1", "halt-1", "turn-left-1", "turn-round-1",
      ],
    },
    { id: "jumping", name: { en: "Jumping and dodging", vi: "Nhảy và né" }, has: ["jump-1", "hop-1", "hop-back-1", "sidestep-1"] },
    {
      id: "down", name: { en: "Down and up", vi: "Ngồi xuống, đứng lên" },
      has: ["sit-down-1", "seated-1", "stand-up-1", "floor-down-1", "floor-seat-1", "floor-up-1", "kneel-down-1", "kneeling-1"],
    },
    {
      id: "people", name: { en: "Among people", vi: "Với người khác" },
      has: ["wave-1", "bow-1", "nod-1", "shake-head-1", "point-out-1", "clap-1", "hooray-1", "talk-1", "talk-2", "listen-1", "shrug-shoulders-1"],
    },
  ],
  sword: [
    { id: "ready", name: { en: "Stance and guard", vi: "Thủ thế và đỡ" }, has: ["sword-ready-1", "sword-guard-1"] },
    { id: "cuts", name: { en: "Cuts and thrusts", vi: "Chém và đâm" }, has: ["sword-slash-1", "sword-backhand-1", "sword-thrust-1", "sword-heavy-1", "sword-whirl-1"] },
    { id: "between", name: { en: "Dodging, being hit, winning", vi: "Né, trúng đòn, thắng trận" }, has: ["sword-dodge-1", "sword-hurt-1", "sword-win-1"] },
  ],
};
