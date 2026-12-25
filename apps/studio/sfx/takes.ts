// The takes of the project's sound library as buffers of its mixer: each is made once.
import type { Sound, SoundLibrary } from "../../../packages/project-api/audio";

const made = new WeakMap<SoundLibrary, Map<string, Promise<AudioBuffer>>>();

export function takeOf(library: SoundLibrary, s: Sound, variant = 0): Promise<AudioBuffer> {
  const takes = made.get(library) ?? new Map<string, Promise<AudioBuffer>>(),
    key = `${s.id}#${variant}`;
  made.set(library, takes);
  let take = takes.get(key);
  if (!take) {
    take = library.render(s, variant).then(({ l, r, sr }) => {
      const b = new AudioBuffer({ numberOfChannels: 2, length: l.length, sampleRate: sr });
      b.copyToChannel(l as Float32Array<ArrayBuffer>, 0);
      b.copyToChannel(r as Float32Array<ArrayBuffer>, 1);
      return b;
    });
    takes.set(key, take);
    // One that failed is asked for again.
    take.catch(() => takes.delete(key));
  }
  return take;
}
