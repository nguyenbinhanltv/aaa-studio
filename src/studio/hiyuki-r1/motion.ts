import * as T from "three";
import type { Id, Trace } from "../../../tools/hiyuki-student10/stages.mjs";

type Header = { name: string; id: Id; frames: number; hits: number[]; channels: [string, number][] };

export async function motion() {
  const response = await fetch(new URL("./motion.bin.gz", import.meta.url));
  if (!response.ok) throw Error("R1 motion " + response.status);
  const bytes = await response.arrayBuffer();
  const data = new Uint8Array(bytes)[0] === 31
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
    : bytes;
  let offset = new DataView(data).getUint32(0, true);
  const headers: Header[] = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, offset - 4)));
  const read = (n: number) => {
    const values = new Float32Array(data, offset, n);
    offset += 4 * n;
    return values;
  };
  const v = () => new T.Vector3().fromArray(read(3));
  const moves = headers.map(({ name, id, frames, hits, channels }) => {
    const times = Float32Array.from({ length: frames + 1 }, (_, i) => i / 60);
    const tracks = channels.map(([key, n]) => {
      const Track = key.endsWith(".quaternion") ? T.QuaternionKeyframeTrack
        : key.endsWith(".position") ? T.VectorKeyframeTrack : T.NumberKeyframeTrack;
      return new Track(key, n < times.length ? times.subarray(0, 1) : times, read(n));
    });
    const clip = new T.AnimationClip(name, frames / 60, tracks);
    const trace: Trace[] = Array.from({ length: frames }, () => ({ root: v(), g: v(), tip: v(), head: v() }));
    return { id, clip, trace, hits };
  });
  if (offset !== data.byteLength || moves.length !== 3) throw Error("Incomplete R1 motion");
  return moves;
}
