// An MP4 file around one H.264 track, for a film of the Studio (record.ts): the frames as the encoder gave them, at an even
// 60 a second, and the index before them, so that a player starts without the whole file; and beside it, for a film with
// sound, one track of AAC (sound.ts). The boxes are those of ISO/IEC 14496-1, -12, -14 and -15; nothing here knows the
// encoders.
import { RATE, SOUND, SOUND_RATE } from "./codec";

/** Parts of a second the film counts in: 256 a frame, as ffmpeg writes a film of 60. */
const SCALE = RATE * 256;
/** The frames of one chunk: half a second. */
const CHUNK = RATE / 2;
/** The samples of one frame of AAC. */
const AAC = 1024;

export interface Coded {
  /** The frames in order, each with whether it can be read without the ones before it. */
  frames: { bytes: Uint8Array<ArrayBuffer>; key: boolean }[];
  /** The encoder's own description of the stream (the avcC box). */
  description: Uint8Array;
  /** Of the encoder too: how its numbers become colours. */
  colour: VideoColorSpaceInit;
}

export interface Heard {
  /** The frames in order. */
  frames: Uint8Array<ArrayBuffer>[];
  /** The encoder's own description of the stream (AudioSpecificConfig). */
  description: Uint8Array;
  /** As long as the film, in samples: the last frame may reach over it. */
  samples: number;
  /** The samples the encoder put before it, which are not played. */
  lead: number;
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

/** One track of the file: its frames in chunks of half a second, which stand in turn with the other track's. */
interface Track {
  chunks: Uint8Array<ArrayBuffer>[][];
  /** Parts of a second it counts in, and its length in these. */
  scale: number;
  length: number;
  /** What stands before its beginning, in these parts too: the film starts after it. */
  lead?: number;
  /** Frames of the same length, one after another: [how many, how long]. */
  lasts: [n: number, length: number][];
  /** The frames that can be read without the ones before them, from 1; all of them where nothing is said. */
  keys?: number[];
  /** Its kind of box, what stands in it, and its place in the picture. */
  kind: "vide" | "soun";
  about: Uint8Array;
  entry: Uint8Array;
  size: [width: number, height: number];
}

function pictures({ frames, description, colour }: Coded, width: number, height: number): Track {
  return {
    chunks: Array.from({ length: Math.ceil(frames.length / CHUNK) }, (_, i) => frames.slice(i * CHUNK, (i + 1) * CHUNK).map((f) => f.bytes)),
    scale: SCALE,
    length: frames.length * (SCALE / RATE),
    lasts: [[frames.length, SCALE / RATE]],
    keys: frames.flatMap((f, i) => (f.key ? [i + 1] : [])),
    kind: "vide",
    about: full("vmhd", 1, none(8)),
    entry: box(
      "avc1",
      none(6), u16(1), none(16), u16(width), u16(height),
      u32(72 << 16), u32(72 << 16), none(4), u16(1), none(32), u16(24), [255, 255],
      box("avcC", description),
      box("colr", ascii("nclx"), u16(PRIMARIES[colour.primaries ?? ""] ?? 1), u16(TRANSFER[colour.transfer ?? ""] ?? 1), u16(MATRIX[colour.matrix ?? ""] ?? 1), [colour.fullRange ? 128 : 0]),
    ),
    size: [width, height],
  };
}
function sounds({ frames, description, samples, lead }: Heard): Track {
  // What the encoder adds at the end to fill its frame is not played.
  const long = lead + samples,
    n = Math.min(frames.length, Math.ceil(long / AAC)),
    chunks: Track["chunks"] = [];
  frames.slice(0, n).forEach((f, i) => (chunks[Math.floor((i * AAC) / (SOUND_RATE / 2))] ??= []).push(f));
  /** A descriptor of MPEG-4 systems, each shorter than 128 bytes. */
  const told = (tag: number, ...parts: Part[]) => {
    const inside = join(parts);
    return join([[tag, inside.length], inside]);
  };
  return {
    chunks,
    scale: SOUND_RATE,
    length: long,
    lead,
    lasts: [[n - 1, AAC], [1, long - (n - 1) * AAC]],
    kind: "soun",
    about: full("smhd", 0, none(4)),
    entry: box(
      "mp4a",
      none(6), u16(1), none(8), u16(SOUND.numberOfChannels), u16(16), none(4), u16(SOUND_RATE), none(2),
      // MPEG-4 audio, a stream of sound; at most and on average the bits a second it was given.
      full("esds", 0, told(3, u16(1), [0], told(4, [0x40, 0x15, 0, 0, 0], u32(SOUND.bitrate), u32(SOUND.bitrate), told(5, description)), told(6, [2]))),
    ),
    size: [0, 0],
  };
}

/** The file, in parts for a Blob: the frames are not copied. */
export function mp4(film: Coded, width: number, height: number, heard?: Heard): BlobPart[] {
  const tracks = [pictures(film, width, height), ...(heard ? [sounds(heard)] : [])],
    { length } = tracks[0],
    turns = Math.max(...tracks.map((t) => t.chunks.length)),
    inTurn = Array.from({ length: turns }, (_, i) => tracks.flatMap((t) => (t.chunks[i] ? [t.chunks[i]] : []))).flat(),
    bytesOf = (chunk: Uint8Array[]) => chunk.reduce((n, f) => n + f.length, 0);

  const trak = ({ chunks, scale, length: own, lead, lasts, keys, kind, about, entry, size }: Track, i: number, at: Map<Uint8Array[], number>) => {
    // Chunks of the same number of frames are said once: [first of them, frames in each].
    const runs = chunks.flatMap((c, k) => (k && c.length === chunks[k - 1].length ? [] : [[k + 1, c.length]])),
      frames = chunks.flat();
    return box(
      "trak",
      full("tkhd", 3, none(8), u32(i + 1), none(4), u32(length), none(12), u16(kind === "soun" ? 0x100 : 0), none(2), UPRIGHT, u32(size[0] << 16), u32(size[1] << 16)),
      ...(lead ? [box("edts", full("elst", 0, u32(1), u32(length), u32(lead), u32(0x10000)))] : []),
      box(
        "mdia",
        // No language said ("und").
        full("mdhd", 0, none(8), u32(scale), u32(own), u16(0x55c4), none(2)),
        full("hdlr", 0, none(4), ascii(kind), none(12), ascii("AAA Studio\0")),
        box(
          "minf",
          about,
          box("dinf", full("dref", 0, u32(1), full("url ", 1))),
          box(
            "stbl",
            full("stsd", 0, u32(1), entry),
            full("stts", 0, u32(lasts.length), lasts.flatMap(([n, long]) => [...u32(n), ...u32(long)])),
            ...(keys ? [full("stss", 0, u32(keys.length), keys.flatMap(u32))] : []),
            full("stsc", 0, u32(runs.length), runs.flatMap(([first, n]) => [...u32(first), ...u32(n), ...u32(1)])),
            full("stsz", 0, u32(0), u32(frames.length), frames.flatMap((f) => u32(f.length))),
            full("stco", 0, u32(chunks.length), chunks.flatMap((c) => u32(at.get(c)!))),
          ),
        ),
      ),
    );
  };
  /** The index, with the frames beginning at byte `from` of the file. */
  const index = (from: number) => {
    const at = new Map<Uint8Array[], number>();
    for (const chunk of inTurn) at.set(chunk, from), (from += bytesOf(chunk));
    return box(
      "moov",
      full("mvhd", 0, none(8), u32(SCALE), u32(length), u32(0x10000), u16(0x100), none(10), UPRIGHT, none(24), u32(tracks.length + 1)),
      ...tracks.map((track, i) => trak(track, i, at)),
    );
  };
  const type = box("ftyp", ascii("isom"), u32(0x200), ascii("isomiso2avc1mp41"));
  // The index is as long whatever the numbers in it: once to know where the frames begin, once with that.
  const from = type.length + index(0).length + 8;
  return [type, index(from), join([u32(inTurn.reduce((n, c) => n + bytesOf(c), 0) + 8), ascii("mdat")]), ...inTurn.flat()];
}
