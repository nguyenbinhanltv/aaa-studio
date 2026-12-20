// Studio v3 W5: every sound of the Thư viện SFX, read from the code that makes them (src/audio/*, read only):
//   the procedural slots (COMBAT_AUDIO_SLOTS, synthesized by src/audio/sfxSynth.ts and mixed with the Foley bank as the
//   engine bakes them), the extra sounds (footsteps, landing, skid, riser), the 53 regions of the Foley bank
//   (src/audio/foley-index.json over foley-bank.wav) and HIYUKI's katana cues (src/studio/hiyuki-katana/sfx-cues.ts).
// Nothing is written anywhere: a sound is rendered into memory when it is heard or measured. Rin's slots (category
// "rin") are skipped by their category, so their removal (round R0) needs no change here; a slot added later is listed
// under its own id until it gets a name.
import { COMBAT_AUDIO_SLOTS, type SfxSlot } from "../../audio/combatAudioSlots";
import { EXTRAS, synthExtra, synthSfx, type ExtraSound } from "../../audio/sfxSynth";
import { mixFoley, type Bank } from "../../audio/recordings";
import { render, SR, type Pcm } from "../../audio/dsp";
import regions from "../../audio/foley-index.json";
import { CUES } from "../hiyuki-katana/sfx-cues";

export type Source = "slot" | "extra" | "foley" | "cue";

/** A read-only parameter of a sound, as its code sets it. */
export type Param = [label: string, value: string];

export interface Sound {
  /** "slot:<id>", "extra:<name>", "foley:<region>", "cue:<id>". */
  id: string;
  /** The name the code knows it by. */
  key: string;
  source: Source;
  /** Its group within the source: a slot's category, a Foley family. */
  group: string;
  label: string;
  /** Takes of it the engine bakes (a slot's variants); 1 for the rest. */
  variants: number;
  params: Param[];
}

export const SOURCES: Record<Source, string> = {
  slot: "Khe âm tổng hợp",
  extra: "Âm phụ tổng hợp",
  foley: "Kho foley",
  cue: "Cue HIYUKI · Kiếm Iai",
};

const SLOT_NAMES: Record<string, string> = {
  sfx_dodge_whoosh: "Gió né",
  sfx_perfect_dodge_slowmo: "Né hoàn hảo (chậm)",
  sfx_parry_clang: "Đỡ đòn (keng)",
  sfx_hit_light: "Trúng nhẹ",
  sfx_hit_heavy: "Trúng nặng",
  sfx_hit_crit_spark: "Chí mạng (tia lửa)",
  sfx_stagger_break: "Phá thế",
  sfx_player_hurt: "Bị thương",
  sfx_quick_swap_burst: "Đổi nhân vật",
  sfx_qing_sheathe_draw: "Rút và tra kiếm",
  sfx_qing_guqin_pluck_single: "Gảy cổ cầm",
  sfx_qing_guqin_chord_gliss: "Hợp âm cổ cầm vuốt",
  sfx_qing_aero_slash: "Chém gió",
  sfx_qing_sword_flight_wind: "Gió kiếm bay",
  sfx_qing_flying_sword_volley: "Loạt kiếm bay",
  sfx_qing_heavens_reckoning: "Heaven's Reckoning",
  sfx_qing_liberation_burst: "Bùng nổ tuyệt kỹ",
  sfx_boss_telegraph_parry: "Báo hiệu: đỡ",
  sfx_boss_telegraph_dodge: "Báo hiệu: né",
  sfx_boss_claw_dash: "Boss lao vuốt",
  sfx_boss_colossal_roar: "Boss gầm",
  sfx_boss_vortex_monolith: "Boss lốc trụ đá",
  sfx_boss_cataclysm_slam: "Boss đập đất",
  sfx_env_tile_shift: "Ô sàn dịch chuyển",
  sfx_env_grapple_hook: "Móc kéo",
  sfx_ui_click_confirm: "Bấm xác nhận",
  sfx_ui_skill_ready: "Kỹ năng sẵn sàng",
  sfx_cutscene_whoosh: "Gió cutscene",
};
const CATEGORIES: Record<string, string> = { core: "Chiến đấu chung", qingxiao: "Qingxiao", boss_env_ui: "Boss, môi trường, giao diện" };
const EXTRA_NAMES: Record<string, string> = { step: "Bước chân 1", stepB: "Bước chân 2", stepC: "Bước chân 3", stepD: "Bước chân 4", land: "Tiếp đất", skid: "Trượt chân", rise: "Âm dâng" };
const FAMILIES: Record<string, string> = {
  wind: "Gió",
  blade: "Lưỡi kiếm",
  edge: "Cạnh kim loại",
  ice: "Băng",
  boot: "Giày",
  foot: "Bàn chân",
  punch: "Đấm",
  tap: "Gõ",
  rock: "Đá",
  cloth: "Vải",
  draw: "Rút kiếm",
  jump: "Nhảy",
  buckle: "Khóa cài",
};

const index = regions as Record<string, number[]>;
const ms = (n: number) => `${Math.round(n * 1000)} ms`;
const num = (n: number, d = 2) => (Number.isInteger(n) ? String(n) : n.toFixed(d));

function slots(): Sound[] {
  const out: Sound[] = [];
  for (const spec of Object.values(COMBAT_AUDIO_SLOTS)) {
    // Rin's own slots are not the Studio's any more (round R0): compared as a string, so the line compiles after.
    if ((spec.category as string) === "rin") continue;
    const params: Param[] = [
      ["Kênh", spec.bus === "loop" ? "lặp" : "sfx"],
      ["Âm lượng", num(spec.gain)],
      ["Dao động cao độ", "±" + Math.round(spec.pitchSpread * 100) + " %"],
      ["Dao động âm lượng", "±" + Math.round(spec.gainSpread * 100) + " %"],
      ["Biến thể", String(spec.variants)],
      ["Số tiếng cùng lúc", String(spec.maxVoices)],
      ["Hồi", spec.cooldownMs + " ms"],
    ];
    if (spec.duckDb !== undefined) params.push(["Nén nền", `${spec.duckDb} dB, nhả ${ms(spec.duckReleaseSec ?? 0.3)}`]);
    if (spec.loop) params.push(["Lặp", "có"]);
    out.push({
      id: "slot:" + spec.id,
      key: spec.id,
      source: "slot",
      group: CATEGORIES[spec.category] ?? spec.category,
      label: SLOT_NAMES[spec.id] ?? spec.id,
      variants: spec.variants,
      params,
    });
  }
  return out;
}

const extras = (): Sound[] =>
  EXTRAS.map((name) => ({
    id: "extra:" + name,
    key: name,
    source: "extra" as const,
    group: name.startsWith("step") ? "Bước chân" : "Âm phụ",
    label: EXTRA_NAMES[name] ?? name,
    variants: 1,
    params: [["Trộn foley", name === "rise" ? "không" : "có"]],
  }));

function foley(): Sound[] {
  return Object.entries(index).map(([name, [offset, length, apex]]) => {
    const family = name.replace(/\d+$/, "");
    const n = name.slice(family.length);
    return {
      id: "foley:" + name,
      key: name,
      source: "foley" as const,
      group: FAMILIES[family] ?? family,
      label: (FAMILIES[family] ?? family) + (n ? " " + n : ""),
      variants: 1,
      params: [
        ["Độ dài", ms(length / SR)],
        ["Vị trí trong kho", `mẫu ${offset}`],
        ["Đỉnh gió", apex ? ms(apex / SR) : "không"],
      ],
    };
  });
}

const cues = (): Sound[] =>
  CUES.map((c) => {
    const params: Param[] = [
      ["Khung trong clip", num(c.f, 1) + " (30 khung/s)"],
      ["Độ dài", ms(c.sec)],
    ];
    if (c.o.loud !== undefined) params.push(["Độ to đặt", `${num(c.o.loud)} dB`]);
    if (c.o.width !== undefined) params.push(["Độ rộng stereo", num(c.o.width)]);
    if (c.o.drive !== undefined) params.push(["Bão hòa", num(c.o.drive)]);
    if (c.followSpeed) params.push(["Theo tốc độ clip", "có"]);
    return {
      id: "cue:" + c.id,
      key: c.id,
      source: "cue" as const,
      group: c.id.endsWith("-air") ? "Gió của nhát chém" : c.id.startsWith("space-cut") || c.id.startsWith("dome-cut") ? "Nhát cắt" : "Cue",
      label: c.id,
      variants: 1,
      params,
    };
  });

/** Every sound, in the order of the sources. */
export function catalogue(): Sound[] {
  return [...slots(), ...extras(), ...foley(), ...cues()];
}

/** The sound rendered into memory, as the Studio plays it: a slot or a cue mixed with the Foley bank like the engine
 *  (src/audio/sfxSynth.ts synthJobs) and the katana's worker do; a region of the bank as it is stored (mono). */
export function renderSound(s: Sound, bank: Bank, variant = 0): Pcm {
  if (s.source === "slot") return mixFoley(synthSfx(s.key as SfxSlot, variant), bank, s.key, variant);
  if (s.source === "extra") {
    const name = s.key as ExtraSound;
    return name === "rise" ? synthExtra(name) : mixFoley(synthExtra(name), bank, name);
  }
  if (s.source === "cue") {
    const c = CUES.find((x) => x.id === s.key)!;
    return mixFoley(render(c.sec, c.make, c.o), bank, c.id);
  }
  if (!bank) throw new Error("kho foley chưa tải được");
  const [offset, length] = index[s.key];
  const l = new Float32Array(length);
  for (let i = 0; i < length; i++) l[i] = bank[offset + i] / 32768;
  return { l, r: l.slice(), sr: SR };
}

/** The regions of the Foley bank a sound mixes in, found by letting src/audio/recordings.ts mix it over a bank that
 *  notes what is read (a short silent take is enough: the regions depend on the sound's name and variant only). */
export function foleyOf(key: string, variant = 0): string[] {
  const names = Object.keys(index);
  const starts = names.map((n) => index[n][0]);
  const hit = new Set<string>();
  let lo = 0,
    hi = -1;
  const reader = new Proxy(new Int16Array(0), {
    get(_t, k) {
      if (typeof k !== "string") return undefined;
      const i = +k;
      if (Number.isInteger(i) && (i < lo || i >= hi)) {
        let a = 0;
        for (let b = names.length - 1; a < b; ) {
          const m = (a + b + 1) >> 1;
          if (starts[m] <= i) a = m;
          else b = m - 1;
        }
        const [offset, length] = index[names[a]];
        lo = offset;
        hi = offset + length;
        if (i < hi) hit.add(names[a]);
      }
      return 0;
    },
  });
  const n = Math.round(SR * 0.2);
  mixFoley({ l: new Float32Array(n), r: new Float32Array(n), sr: SR }, reader, key, variant);
  return names.filter((x) => hit.has(x));
}
