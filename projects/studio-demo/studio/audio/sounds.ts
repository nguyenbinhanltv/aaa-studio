// Studio Demo's sound library for the Studio's Thư viện SFX (its audio capability, packages/project-api/audio.ts): the
// catalogue (catalogue.ts) and the moves that play each sound (uses.ts), mapped onto the Studio's contract here. The
// project keeps what is its own: the Foley bank a slot or a cue mixes in (runtime/audio/recordings.ts), the regions of
// that bank as samples, the HIYUKI cues' clip and frame, the gain a slot is heard at, and the combat mixer the library
// plays through (so the top bar's #mute silences it).
import type { Sound, SoundLibrary } from "../../../../packages/project-api/audio";
import { combatAudio } from "../../runtime/audio/combatAudioEngine";
import type { SfxSlot } from "../../content/audio/combatAudioSlots";
import { loadBank } from "../../runtime/audio/recordings";
import { catalogue, foleyOf, renderSound, SOURCES } from "./catalogue";
import { usesOf } from "./uses";

/** The katana cues' clip, as the rows "who plays it" and the timeline note name it. */
const CUES = { owner: "HIYUKI", group: "Kiếm Iai" };

function studioSound(s: Sound): Sound {
  if (s.source === "slot") return { ...s, short: s.key.replace(/^sfx_/, ""), gain: Number(s.params.find(([k]) => k === "Âm lượng")?.[1] ?? 1) };
  if (s.source === "foley") return { ...s, sample: true };
  if (s.source === "cue") return { ...s, cue: { ...CUES, frame: s.params[0][1].split(" ")[0] }, gain: 0.9 };
  return s;
}

export function soundLibrary(): SoundLibrary {
  const sounds = catalogue().map(studioSound);
  let bank: ReturnType<typeof loadBank> | undefined;
  return {
    SOURCES,
    catalogue: () => sounds,
    usesOf,
    samplesOf: (key, variant) => foleyOf(key, variant).map((r) => "foley:" + r),
    async render(s, variant) {
      return renderSound(s, await (bank ??= loadBank()), variant);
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
      play: (buffer, gain) => combatAudio.playBuffer(buffer, 1, gain, 2, "sfx-library"),
    },
  };
}
