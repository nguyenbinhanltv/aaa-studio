// Studio v3 W5, U4.7: every sound of the Thư viện SFX, read from the project's sound registry
// (projects/studio-demo/content/audio/registry.ts): its procedural slots and extras (synthesized by sfxSynth.ts and mixed
// with the Foley bank as the engine bakes them), its recorded files, the cue tables it joins in (HIYUKI's katana cues,
// characters/hiyuki-katana/sfx-cues.ts), plus the 53 regions of the Foley bank (foley-index.json over foley-bank.wav)
// as the samples other sounds mix in. A row's typed fields (its level, a cue's frame, who plays it) reach the Studio as
// they are; nothing is parsed back out of a display label. Nothing is written anywhere: a sound is rendered into memory
// when it is heard or measured.
import { say } from "../../../../packages/project-api/words";
import { CUE_TABLES, EXTRA_ROWS, RECORDED_ROWS, SLOT_ROWS, type ExtraSound, type SfxSlot } from "../../content/audio/registry";
import { synthExtra, synthSfx } from "../../content/audio/sfxSynth";
import { mixFoley, type Bank } from "../../runtime/audio/recordings";
import { render, SR, type Pcm } from "../../../../packages/audio/dsp";
import regions from "../../content/audio/foley-index.json";
import type { Cue } from "../../content/characters/hiyuki-katana/sfx-cues";
import type { FighterData } from "../../../../packages/project-api/practice";

import type { Sound, Param } from "../../../../packages/project-api/audio";
/** The library's sources (sounds.ts maps them onto the Studio's contract). */
type Source = "slot" | "extra" | "foley" | "cue" | "recorded";
/** The cue tables, loaded (their recipes render the cues). */
export type CueTables = { owner: string; group: string; gain: number; cues: readonly Cue[] }[];
export const loadCueTables = (): Promise<CueTables> =>
  Promise.all(CUE_TABLES.map(async (t) => ({ owner: t.owner, group: t.group, ...(await t.load()) })));
export const sources = (tables: CueTables): Record<Source, string> => ({
  slot: say("Synthesised slots", "Khe âm tổng hợp"),
  extra: say("Synthesised extras", "Âm phụ tổng hợp"),
  foley: say("Foley store", "Kho foley"),
  cue: "Cue " + tables.map((t) => `${t.owner} · ${t.group}`).join(", "),
  recorded: say("Recordings", "Âm thu sẵn"),
});

const FAMILIES: Record<string, string> = {
  wind: say("Wind", "Gió"),
  blade: say("Blade", "Lưỡi kiếm"),
  edge: say("Metal edge", "Cạnh kim loại"),
  ice: say("Ice", "Băng"),
  boot: say("Boot", "Giày"),
  foot: say("Foot", "Bàn chân"),
  punch: say("Punch", "Đấm"),
  tap: say("Tap", "Gõ"),
  rock: say("Rock", "Đá"),
  cloth: say("Cloth", "Vải"),
  draw: say("Draw", "Rút kiếm"),
  jump: say("Jump", "Nhảy"),
  buckle: say("Buckle", "Khóa cài"),
};

const index = regions as Record<string, number[]>;
const ms = (n: number) => `${Math.round(n * 1000)} ms`;
const num = (n: number, d = 2) => (Number.isInteger(n) ? String(n) : n.toFixed(d));

function slots(): Sound[] {
  return SLOT_ROWS.map((spec) => {
    const params: Param[] = [
      [say("Channel", "Kênh"), spec.bus === "loop" ? say("loop", "lặp") : "sfx"],
      [say("Volume", "Âm lượng"), num(spec.gain)],
      [say("Pitch spread", "Dao động cao độ"), "±" + Math.round(spec.pitchSpread * 100) + " %"],
      [say("Volume spread", "Dao động âm lượng"), "±" + Math.round(spec.gainSpread * 100) + " %"],
      [say("Variants", "Biến thể"), String(spec.variants)],
      [say("Voices at once", "Số tiếng cùng lúc"), String(spec.maxVoices)],
      [say("Cooldown", "Hồi"), spec.cooldownMs + " ms"],
    ];
    if (spec.duckDb !== undefined) params.push([say("Ducking", "Nén nền"), say(`${spec.duckDb} dB, release ${ms(spec.duckReleaseSec ?? 0.3)}`, `${spec.duckDb} dB, nhả ${ms(spec.duckReleaseSec ?? 0.3)}`)]);
    if (spec.loop) params.push([say("Loop", "Lặp"), say("yes", "có")]);
    return {
      id: "slot:" + spec.key,
      key: spec.key,
      short: spec.key.replace(/^sfx_/, ""),
      source: "slot",
      group: spec.group,
      label: spec.label,
      variants: spec.variants,
      params,
      gain: spec.gain,
    };
  });
}

const extras = (): Sound[] =>
  EXTRA_ROWS.map((r) => ({
    id: "extra:" + r.key,
    key: r.key,
    source: "extra" as const,
    group: r.group,
    label: r.label,
    variants: 1,
    params: [[say("Foley mix", "Trộn foley"), r.foley ? say("yes", "có") : say("no", "không")]],
  }));

const recorded = (): Sound[] =>
  RECORDED_ROWS.map((r) => ({
    id: "recorded:" + r.key,
    key: r.key,
    source: "recorded" as const,
    group: r.group,
    label: r.label,
    variants: 1,
    params: [
      [say("Kind", "Loại"), r.kind === "line" ? say("voice line", "lời thoại") : say("clip music", "nhạc của clip")],
      [say("File", "Tệp"), r.file],
    ],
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
      sample: true,
      params: [
        [say("Length", "Độ dài"), ms(length / SR)],
        [say("Place in the store", "Vị trí trong kho"), say(`sample ${offset}`, `mẫu ${offset}`)],
        [say("Whoosh peak", "Đỉnh gió"), apex ? ms(apex / SR) : say("no", "không")],
      ],
    };
  });
}

const cues = (tables: CueTables): Sound[] =>
  tables.flatMap((t) =>
    t.cues.map((c) => {
      const params: Param[] = [
        [say("Frame in the clip", "Khung trong clip"), num(c.f, 1) + say(" (30 frames/s)", " (30 khung/s)")],
        [say("Length", "Độ dài"), ms(c.sec)],
      ];
      if (c.o.loud !== undefined) params.push([say("Set loudness", "Độ to đặt"), `${num(c.o.loud)} dB`]);
      if (c.o.width !== undefined) params.push([say("Stereo width", "Độ rộng stereo"), num(c.o.width)]);
      if (c.o.drive !== undefined) params.push([say("Saturation", "Bão hòa"), num(c.o.drive)]);
      if (c.followSpeed) params.push([say("Follows the clip's speed", "Theo tốc độ clip"), say("yes", "có")]);
      return {
        id: "cue:" + c.id,
        key: c.id,
        source: "cue" as const,
        group: c.id.endsWith("-air") ? say("The cut's whoosh", "Gió của nhát chém") : c.id.startsWith("space-cut") || c.id.startsWith("dome-cut") ? say("The cut", "Nhát cắt") : "Cue",
        label: c.id,
        variants: 1,
        params,
        cue: { owner: t.owner, group: t.group, frame: num(c.f, 1) },
        gain: t.gain,
      };
    }),
  );

type Use = { who: string; move: string; file: string };
/** The sounds this Studio layer plays itself (the registry, being content, does not name Studio files). */
export const STUDIO_USES: Readonly<Record<string, readonly Use[]>> = {
  sfx_ui_click_confirm: [
    { who: say("Interface", "Giao diện"), move: say("Clicking a button with sound", "Bấm nút có tiếng"), file: "projects/studio-demo/studio/audio/audio-ui.ts" },
    { who: say("Interface", "Giao diện"), move: say("Clicking a button of the Training room panel", "Bấm nút của bảng Phòng tập"), file: "projects/studio-demo/studio/arena/fight/frame.ts" },
  ],
};
/** The uses the fighters' data add (the sounds of their actions and moves), by sound key: `data` by the path of each
 *  fighter's data file. Moves that share one label are one use. */
export function fighterUses(data: Record<string, FighterData>): Map<string, Use[]> {
  const out = new Map<string, Use[]>();
  for (const [file, d] of Object.entries(data))
    for (const { sound: s } of [...Object.values(d.actions), ...Object.values(d.moves)]) {
      if (!s) continue;
      const list = out.get(s.sound) ?? [];
      if (!list.some((u) => u.who === d.name && u.move === s.label)) list.push({ who: d.name, move: s.label, file });
      out.set(s.sound, list);
    }
  return out;
}

/** Every sound, in the order of the sources. */
export function catalogue(tables: CueTables): Sound[] {
  return [...slots(), ...extras(), ...foley(), ...cues(tables), ...recorded()];
}

/** The sound rendered into memory, as the Studio plays it: a slot or a cue mixed with the Foley bank like the engine
 *  (projects/studio-demo/content/audio/sfxSynth.ts synthJobs) and the katana's worker do; a region of the bank as it is
 *  stored (mono). A recorded file is decoded by the caller (sounds.ts). */
export function renderSound(s: Sound, bank: Bank, tables: CueTables, variant = 0): Pcm {
  if (s.source === "slot") return mixFoley(synthSfx(s.key as SfxSlot, variant), bank, s.key, variant);
  if (s.source === "extra") {
    const name = s.key as ExtraSound;
    return mixFoley(synthExtra(name), bank, name);
  }
  if (s.source === "cue") {
    const c = tables.flatMap((t) => t.cues).find((x) => x.id === s.key)!;
    return mixFoley(render(c.sec, c.make, c.o), bank, c.id);
  }
  if (s.source !== "foley") throw new Error(say(`this sound could not be made: ${s.id}`, `không tự tạo được âm này: ${s.id}`));
  if (!bank) throw new Error(say("the foley store has not loaded", "kho foley chưa tải được"));
  const [offset, length] = index[s.key];
  const l = new Float32Array(length);
  for (let i = 0; i < length; i++) l[i] = bank[offset + i] / 32768;
  return { l, r: l.slice(), sr: SR };
}

/** The regions of the Foley bank a sound mixes in, found by letting projects/studio-demo/runtime/audio/recordings.ts mix it over a bank that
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
