// Studio Demo's sound library for the Studio's Thư viện SFX (its audio capability, packages/project-api/audio.ts), read
// from the project's sound registry (content/audio/registry.ts) through catalogue.ts: who plays a sound is its row's
// `uses`, the fighters whose cues name it and this layer's own calls (STUDIO_USES), its level its row's gain, a cue's frame its cue's own. The project keeps what is its own: the Foley bank a
// sound mixes in (runtime/audio/recordings.ts), the regions of that bank as samples, the recorded files (decoded here),
// and the combat mixer the library plays through (so the top bar's #mute silences it).
import { say } from "../../../../packages/project-api/words";
import type { Sound, SoundLibrary } from "../../../../packages/project-api/audio";
import { combatAudio } from "../../runtime/audio/combatAudioEngine";
import { RECORDED_ROWS, rowOf, type SfxSlot } from "../../content/audio/registry";
import { loadBank } from "../../runtime/audio/recordings";
import { catalogue, fighterUses, foleyOf, loadCueTables, renderSound, sources, STUDIO_USES } from "./catalogue";
import type { FighterData } from "../../../../packages/project-api/practice";

/** The recorded files, by their path under content/characters/ (a registry row's `file`). */
const FILES = Object.fromEntries(
  Object.entries(import.meta.glob("../../content/characters/*/*.{wav,ogg,mp3}", { eager: true, query: "?url", import: "default" }) as Record<string, string>).map(
    ([path, url]) => [path.replace("../../content/characters/", ""), url],
  ),
);

/** The fighters' data files, whose cue sounds add uses (as studio/characters.ts finds the fighters). */
const FIGHTERS = fighterUses(
  Object.fromEntries(
    Object.entries(import.meta.glob<FighterData>("../../content/practice/fighters/*/data.ts", { eager: true, import: "data" })).map(([path, d]) => [
      path.replace("../../", "projects/studio-demo/"),
      d,
    ]),
  ),
);

async function decode(file: string) {
  const url = FILES[file];
  if (!url) throw new Error(say(`the file ${file} was not found`, `không thấy tệp ${file}`));
  const response = await fetch(url);
  if (!response.ok) throw new Error(say(`could not load ${file} (${response.status})`, `không tải được ${file} (${response.status})`));
  const b = await combatAudio.context().decodeAudioData(await response.arrayBuffer());
  const l = b.getChannelData(0).slice();
  return { l, r: b.numberOfChannels > 1 ? b.getChannelData(1).slice() : l.slice(), sr: b.sampleRate };
}

export async function soundLibrary(): Promise<SoundLibrary> {
  const tables = await loadCueTables();
  const sounds = catalogue(tables);
  return {
    SOURCES: sources(tables),
    catalogue: () => sounds,
    usesOf: (key) => [...(FIGHTERS.get(key) ?? []), ...(rowOf(key)?.uses ?? []), ...(STUDIO_USES[key] ?? [])],
    samplesOf: (key, variant) => foleyOf(key, variant).map((r) => "foley:" + r),
    async render(s: Sound, variant) {
      if (s.source === "recorded") return decode(RECORDED_ROWS.find((r) => r.key === s.key)!.file);
      // The fight starts without a bank that is late; someone who chose a sound to hear it waits longer for it.
      return renderSound(s, (await loadBank()) ?? (await loadBank(15_000)), tables, variant);
    },
    // Only the combat slots are played by name in a fight; the cues belong to their clip, the samples to other sounds.
    performs: (s) => s.source === "slot",
    async perform(s) {
      await combatAudio.warm();
      return combatAudio.play(s.key as SfxSlot, 1, 1, { ignoreCooldown: true });
    },
    output: {
      get isMuted() {
        return combatAudio.isMuted;
      },
      unlock: () => combatAudio.unlock(),
      subscribe: (cb) => combatAudio.subscribe((mix) => cb(mix)),
      context: () => combatAudio.context(),
      play: (buffer, gain, on) => (on ? combatAudio.playOnFrame(buffer, gain, on.at, on.sound.key) : combatAudio.playBuffer(buffer, 1, gain, 2, "sfx-library")),
    },
  };
}
