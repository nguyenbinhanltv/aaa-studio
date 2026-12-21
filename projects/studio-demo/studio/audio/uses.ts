// Studio v3 W5: which moves call which sound, read from the code that plays them (playSlot, sound(), the HIYUKI cue
// table). Keyed by the sound's own name as a string, so a slot that goes (Rin's, in round R0) needs no change here:
// a row whose slot is not in the catalogue is never shown. tests/studio-sfx.mjs checks that each named file still
// calls the sound it is listed for. Rin's moves are left out on purpose; the old fighter's rows went with her on 2026-12-21
// (the stand-in fighter plays no move), and so did the parry, the perfect dodge and the HUD's skill-ready cue.

/** One place a sound is played: who plays it, the move, and the file that calls it. */
export interface Use {
  who: string;
  move: string;
  file: string;
}

const ALL = "Mọi nhân vật";
const UI = "Giao diện";

const rows: [sound: string, who: string, move: string, file: string][] = [
  ["sfx_dodge_whoosh", "Tạ Hồi Yến", "Lướt né trong Phòng tập", "projects/studio-demo/studio/arena/fight/frame.ts"],
  ["sfx_dodge_whoosh", "Tạ Hồi Yến", "Nhát chém Xuyên Vũ (cao giọng hơn)", "projects/studio-demo/studio/arena/fight/frame.ts"],
  ["sfx_parry_clang", "HIYUKI", "Đỡ đòn trong trận của HIYUKI", "projects/studio-demo/content/characters/hiyuki-combat/sound.ts"],
  ["sfx_hit_light", ALL, "Trúng đòn nhẹ", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_hit_heavy", ALL, "Trúng đòn nặng", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_hit_crit_spark", ALL, "Chí mạng", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_stagger_break", ALL, "Phá thế đối thủ", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_player_hurt", ALL, "Bị trúng đòn", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_boss_telegraph_parry", ALL, "Báo hiệu đòn phải đỡ", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_boss_telegraph_dodge", ALL, "Báo hiệu đòn phải né", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_ui_click_confirm", UI, "Bấm nút có tiếng", "projects/studio-demo/studio/audio/audio-ui.ts"],
];

const bySound = new Map<string, Use[]>();
for (const [sound, who, move, file] of rows) {
  const list = bySound.get(sound) ?? [];
  list.push({ who, move, file });
  bySound.set(sound, list);
}

/** The moves that play a sound, by its name (a slot id, an extra's name). */
export const usesOf = (sound: string): readonly Use[] => bySound.get(sound) ?? [];
