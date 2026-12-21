import * as T from "three";

interface Header {
  parts: { name: string; start: number; end: number; label: string }[];
  hits: number[];
  channels: [string, number][];
  points: number;
}

// One time vector per move. Static channels only store one key. Keep typed views
// on the decompressed buffer and share those keys with the individual chapters.
export async function elements(url: URL) {
  const res = await fetch(url);
  if (!res.ok) throw Error(url.pathname + " " + res.status);
  const raw = await res.arrayBuffer();
  const data = new Uint8Array(raw)[0] === 31
    ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : raw;
  let offset = new DataView(data).getUint32(0, true);
  const { parts, hits, channels, points }: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, offset - 4)));
  const read = (length: number) => {
    const view = new Float32Array(data, offset, length);
    offset += view.byteLength;
    return view;
  };
  const { name, end } = parts[0];
  const times = Float32Array.from({ length: end + 1 }, (_, i) => i / 60);
  const tracks = channels.map(([key, n]) => {
    const Track = key.endsWith(".quaternion") ? T.QuaternionKeyframeTrack
      : key.endsWith(".position") ? T.VectorKeyframeTrack : T.NumberKeyframeTrack;
    return new Track(key, n < times.length ? times.subarray(0, 1) : times, read(n));
  });
  const clip = new T.AnimationClip(name, end / 60, tracks);
  const arc = Array.from(times, () => Array.from({ length: points }, () => Array.from(read(3))));
  if (offset !== data.byteLength) throw Error("Invalid sword track: " + name);
  return { clip, parts, hits, arc };
}
