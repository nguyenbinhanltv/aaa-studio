// An MP4 file around one H.264 track, for a film of the Studio (record.ts): the frames as the encoder gave them, at an even
// 60 a second, and the index before them, so that a player starts without the whole file. The boxes are those of ISO/IEC
// 14496-12 and -14496-15; nothing here knows the encoder.
import { RATE } from "./codec";

/** Parts of a second the track counts in: 256 a frame, as ffmpeg writes a film of 60. */
const SCALE = RATE * 256;
/** The frames of one chunk: half a second. */
const CHUNK = RATE / 2;

export interface Coded {
  /** The frames in order, each with whether it can be read without the ones before it. */
  frames: { bytes: Uint8Array<ArrayBuffer>; key: boolean }[];
  /** The encoder's own description of the stream (the avcC box). */
  description: Uint8Array;
  /** Of the encoder too: how its numbers become colours. */
  colour: VideoColorSpaceInit;
}

type Part = Uint8Array | number[];
const join = (parts: Part[]) => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) all.set(p, at), (at += p.length);
  return all;
};
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const u16 = (v: number) => [(v >> 8) & 255, v & 255];
const u32 = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const none = (n: number) => new Uint8Array(n);
const box = (type: string, ...parts: Part[]) => {
  const inside = join(parts);
  return join([u32(inside.length + 8), ascii(type), inside]);
};
/** A box that begins with its version (always 0 here) and flags. */
const full = (type: string, flags: number, ...parts: Part[]) => box(type, u32(flags), ...parts);
/** Shown as it is: not turned, not scaled. */
const UPRIGHT = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);

// ITU-T H.273, the numbers of the colr box. What the encoder leaves out is BT.709.
const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6 },
  TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, "iec61966-2-1": 13 },
  MATRIX: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };

/** The file, in parts for a Blob: the frames are not copied. */
export function mp4({ frames, description, colour }: Coded, width: number, height: number): BlobPart[] {
  const length = frames.length * (SCALE / RATE),
    keys = frames.flatMap((f, i) => (f.key ? [i + 1] : []));
  const chunks: number[] = [];
  let bytes = 0;
  frames.forEach((f, i) => {
    if (i % CHUNK === 0) chunks.push(bytes);
    bytes += f.bytes.length;
  });
  const last = frames.length % CHUNK;
  // Chunks of the same number of frames are said once: [first of them, frames in each].
  const runs = last && chunks.length > 1 ? [[1, CHUNK], [chunks.length, last]] : [[1, last || CHUNK]];

  const picture = box(
    "avc1",
    none(6), u16(1), none(16), u16(width), u16(height),
    u32(72 << 16), u32(72 << 16), none(4), u16(1), none(32), u16(24), [255, 255],
    box("avcC", description),
    box("colr", ascii("nclx"), u16(PRIMARIES[colour.primaries ?? ""] ?? 1), u16(TRANSFER[colour.transfer ?? ""] ?? 1), u16(MATRIX[colour.matrix ?? ""] ?? 1), [colour.fullRange ? 128 : 0]),
  );
  /** The index, with the frames beginning at byte `from` of the file. */
  const index = (from: number) =>
    box(
      "moov",
      full("mvhd", 0, none(8), u32(SCALE), u32(length), u32(0x10000), u16(0x100), none(10), UPRIGHT, none(24), u32(2)),
      box(
        "trak",
        full("tkhd", 3, none(8), u32(1), none(4), u32(length), none(16), UPRIGHT, u32(width << 16), u32(height << 16)),
        box(
          "mdia",
          // No language said ("und").
          full("mdhd", 0, none(8), u32(SCALE), u32(length), u16(0x55c4), none(2)),
          full("hdlr", 0, none(4), ascii("vide"), none(12), ascii("AAA Studio\0")),
          box(
            "minf",
            full("vmhd", 1, none(8)),
            box("dinf", full("dref", 0, u32(1), full("url ", 1))),
            box(
              "stbl",
              full("stsd", 0, u32(1), picture),
              full("stts", 0, u32(1), u32(frames.length), u32(SCALE / RATE)),
              full("stss", 0, u32(keys.length), keys.flatMap(u32)),
              full("stsc", 0, u32(runs.length), runs.flatMap(([first, n]) => [...u32(first), ...u32(n), ...u32(1)])),
              full("stsz", 0, u32(0), u32(frames.length), frames.flatMap((f) => u32(f.bytes.length))),
              full("stco", 0, u32(chunks.length), chunks.flatMap((at) => u32(from + at))),
            ),
          ),
        ),
      ),
    );
  const type = box("ftyp", ascii("isom"), u32(0x200), ascii("isomiso2avc1mp41"));
  // The index is as long whatever the numbers in it: once to know where the frames begin, once with that.
  const from = type.length + index(0).length + 8;
  return [type, index(from), join([u32(bytes + 8), ascii("mdat")]), ...frames.map((f) => f.bytes)];
}
