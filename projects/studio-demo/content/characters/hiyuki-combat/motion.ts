import * as T from "three";
import { kit } from "../../effects/hiyuki-combat/kit.mjs";
import type { Edge } from "../../effects/hiyuki-combat/contact.mjs";

// projects/studio-demo/pipelines/hiyuki-combat/studio.mjs writes a padded channel directory, then float32 samples.
// Each track shares a time array with the rest of its take. Constant tracks have one key.
export async function motion() {
  const response = await fetch(new URL("./motion.bin.gz", import.meta.url));
  if (!response.ok) throw Error("Combat " + response.status);
  const bytes = await response.arrayBuffer();
  const data = new Uint8Array(bytes)[0] === 31
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
    : bytes;
  return decodeMotion(data);
}

export function decodeMotion(data: ArrayBuffer) {
  let offset = new DataView(data).getUint32(0, true);
  const directory: Record<string, [string, number][]> = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, offset - 4)));
  const clips: Record<string, T.AnimationClip> = {};
  const travel: Record<string, Float32Array> = {};
  const traces: Record<string, Edge[]> = {};
  function take(n: number) {
    const samples = new Float32Array(data, offset, n);
    offset += n * 4;
    return samples;
  }
  for (const [id, channels] of Object.entries(directory)) {
    const n = kit[id].n;
    const times = Float32Array.from({ length: n + 1 }, (_, i) => i / 60);
    const tracks = channels.map(([name, count]) => {
      const Track = name.endsWith(".quaternion") ? T.QuaternionKeyframeTrack :
        name.endsWith(".position") ? T.VectorKeyframeTrack : T.NumberKeyframeTrack;
      return new Track(name, count < times.length ? times.subarray(0, 1) : times, take(count));
    });
    clips[id] = new T.AnimationClip("HYK_" + id, n / 60, tracks);
    traces[id] = Array.from(times, () => ({ base: take(3), mid: take(3), tip: take(3) }));
    travel[id] = take(n + 1);
  }
  if (offset !== data.byteLength || Object.keys(kit).some(id => !clips[id])) throw Error("Combat incomplete");
  return { clips, traces, travel };
}
