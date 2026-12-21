// Studio v3 W5: which moves call which sound, read from the code that plays them (playSlot, sound(), the HIYUKI cue
// table). Keyed by the sound's own name as a string, so a slot that goes (Rin's, in round R0) needs no change here:
// a row whose slot is not in the catalogue is never shown. tests/studio-sfx.mjs checks that each named file still
// calls the sound it is listed for. Rin's moves are left out on purpose.

/** One place a sound is played: who plays it, the move, and the file that calls it. */
export interface Use {
  who: string;
  move: string;
  file: string;
}

const QING = "Qingxiao";
const ALL = "Mọi nhân vật";
const FOX = "Boss cáo";
const UI = "Giao diện";

const rows: [sound: string, who: string, move: string, file: string][] = [
  ["sfx_dodge_whoosh", QING, "Lướt kiếm (Shift khi bay)", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_dodge_whoosh", QING, "Né trên mặt đất (Shift)", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_dodge_whoosh", QING, "Nhảy (Space)", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_perfect_dodge_slowmo", ALL, "Né hoàn hảo, thời gian chậm lại", "projects/studio-demo/content/practice/skills.ts"],
  ["sfx_parry_clang", ALL, "Đỡ đòn", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_parry_clang", "HIYUKI", "Đỡ đòn trong trận của HIYUKI", "projects/studio-demo/content/characters/hiyuki-combat/sound.ts"],
  ["sfx_hit_light", ALL, "Trúng đòn nhẹ", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_hit_heavy", ALL, "Trúng đòn nặng", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_hit_crit_spark", ALL, "Chí mạng", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_stagger_break", ALL, "Phá thế đối thủ", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_player_hurt", ALL, "Bị trúng đòn", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_boss_telegraph_parry", ALL, "Báo hiệu đòn phải đỡ", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_boss_telegraph_dodge", ALL, "Báo hiệu đòn phải né", "projects/studio-demo/content/practice/combat.ts"],
  ["sfx_quick_swap_burst", ALL, "Đổi nhân vật", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_sheathe_draw", QING, "Mở đòn khi kiếm còn trong vỏ", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_sheathe_draw", QING, "Tra kiếm vào vỏ", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_guqin_pluck_single", QING, "Mở mỗi đòn (cao độ theo nhịp)", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_guqin_pluck_single", QING, "Mốc gảy đàn của chiêu", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_guqin_pluck_single", QING, "Mỗi lần trúng của tuyệt kỹ R", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_guqin_chord_gliss", QING, "Đòn cuối tuyệt kỹ R và Heaven's Reckoning", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_aero_slash", QING, "Mở mỗi đòn", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_aero_slash", QING, "Nhát chém của chiêu", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_aero_slash", QING, "Lần trúng xen kẽ của tuyệt kỹ R", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_flying_sword_volley", QING, "Loạt kiếm bay", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_liberation_burst", QING, "Tia của tuyệt kỹ R", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_liberation_burst", QING, "Đòn cuối tuyệt kỹ R", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_qing_heavens_reckoning", QING, "Heaven's Reckoning (đáp đất)", "projects/studio-demo/content/practice/team.ts"],
  ["sfx_boss_claw_dash", FOX, "Lao vuốt (hai nhát)", "projects/studio-demo/content/practice/foxboss.ts"],
  ["sfx_boss_vortex_monolith", FOX, "Lốc trụ đá", "projects/studio-demo/content/practice/foxboss.ts"],
  ["sfx_boss_cataclysm_slam", FOX, "Đập đất", "projects/studio-demo/content/practice/foxboss.ts"],
  ["sfx_ui_click_confirm", UI, "Bấm nút có tiếng", "packages/core/audio-ui.ts"],
  ["sfx_ui_skill_ready", UI, "Kỹ năng hồi xong (HUD trận đấu)", "apps/studio/arenas/legacy-game-arena/hud/hud.ts"],
  ["step", QING, "Bước chân theo clip", "projects/studio-demo/content/practice/team.ts"],
];

const bySound = new Map<string, Use[]>();
for (const [sound, who, move, file] of rows) {
  const list = bySound.get(sound) ?? [];
  list.push({ who, move, file });
  bySound.set(sound, list);
}

/** The moves that play a sound, by its name (a slot id, an extra's name). */
export const usesOf = (sound: string): readonly Use[] => bySound.get(sound) ?? [];
