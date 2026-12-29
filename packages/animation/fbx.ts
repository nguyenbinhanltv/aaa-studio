// An FBX with a person in it, binary or text: the model as three.js reads it, stood upright, and its clips. The clips are made here,
// for three's own reader pairs the keys of the three angles of a joint by their number and not by their time: right for a file with a
// key on every frame, wrong for one that Blender or Maya made smaller, where each angle has keys of its own.
import * as T from "three";
import { Unzlib, unzlibSync } from "three/addons/libs/fflate.module.js";
import { isBinary, records, START, type FbxRecord } from "../avatar/fbx-records.mjs";
import { parseFBX } from "../avatar/fbx.mjs";
import { Broken, TooBig, TooLong } from "./glb";

/** A line of the file with what stands in it. An id is a text here: it may have 19 digits. */
interface Entry {
  name: string;
  values(): (string | number | readonly number[])[];
  inside(): Iterable<Entry>;
}
/** The entries of a name that lie in these. */
const of = (list: readonly Entry[], name: string) => list.flatMap((entry) => [...entry.inside()].filter((x) => x.name === name));
interface Curve {
  /** A lower bound on the number of distinct times, even for a file whose keys go backwards. */
  minimum: number;
  times: readonly number[];
  values: readonly number[];
}
type Axes<A> = [x: A, y: A, z: A];

export function openFbx(bytes: Uint8Array): { root: T.Object3D; clips: T.AnimationClip[] } {
  // A picture may be named by a path of the computer the file was made on: nothing is asked for it.
  const manager = new T.LoadingManager();
  manager.setURLModifier(() => "data:,");
  const binary = isBinary(bytes),
    /** One curve can hang on many joints, and one wide turn can ask for many keys. So everything in the file is read once, and what
     *  is made of it counts. */
    spend = purse(KEYS, () => new TooLong("curves")),
    model = parseFBX(bytes, manager, { skipTextures: true, skipClips: true, before: binary ? weigh : undefined }),
    file = binary ? ofBinary(bytes, spend) : ofText(new TextDecoder().decode(bytes), spend),
    says = numbersOf(of([file], "GlobalSettings")),
    axis = says.get("UpAxis"),
    // Not the root itself, whose own place says nothing of what is in it. The size and the way it looks are found on the skeleton.
    raised = new T.Object3D().add(model);
  if (axis === 0 || axis === 2) raised.quaternion.setFromUnitVectors(new T.Vector3().setComponent(axis, says.get("UpAxisSign") === -1 ? -1 : 1), new T.Vector3(0, 1, 0));
  return { root: new T.Object3D().add(raised), clips: clipsOf(file, model, spend) };
}

// ---- The clips --------------------------------------------------------------------------------------------------------
const AXES = ["d|X", "d|Y", "d|Z"];
const LANES: Record<string, { property: string; rest: "translation" | "rotation" | "scale" }> = {
  "Lcl Translation": { property: "position", rest: "translation" },
  "Lcl Rotation": { property: "quaternion", rest: "rotation" },
  "Lcl Scaling": { property: "scale", rest: "scale" },
};
function clipsOf(file: Entry, model: T.Object3D, spend: Spend): T.AnimationClip[] {
  const objects = of([file], "Objects"),
    /** By what each of them hangs on. */
    under = new Map<string, { child: string; as: string }[]>(),
    on = new Map<string, { parent: string; as: string }[]>(),
    nodes = new Map<string, T.Object3D>();
  const put = <V>(map: Map<string, V[]>, key: string, value: V) => void (map.get(key)?.push(value) ?? map.set(key, [value]));
  for (const link of of(of([file], "Connections"), "C")) {
    const [, child, parent, as] = link.values().map(String);
    put(under, parent, { child, as });
    put(on, child, { parent, as });
  }
  model.traverse((o) => {
    // FBXLoader gives a joint shared by several skins an identity child per extra binding,
    // with the very same FBX id. Animate their common parent, never one of those leaves.
    if ("ID" in o && !(o.parent && "ID" in o.parent && o.parent.ID === o.ID)) nodes.set(String(o.ID), o);
  });
  const called = (name: string) => new Map(of(objects, name).map((entry) => [String(entry.values()[0]), entry])),
    curves = called("AnimationCurve"),
    lanes = called("AnimationCurveNode"),
    layers = called("AnimationLayer");
  const curve = once((id) => ((entry) => entry && curveOf(entry))(curves.get(id))),
    /** What moves a joint, and which. */
    moving = once((id) => {
      const lane = lanes.get(id),
        to = on.get(id)?.find(({ as }) => as in LANES),
        node = to && nodes.get(String(Number(to.parent)));
      if (!lane || !node) return undefined;
      const has = under.get(id) ?? [],
        axes = AXES.map((axis) => curve(has.find(({ as }) => as === axis)?.child ?? "")) as Axes<Curve | undefined>;
      const minimum = Math.max(...axes.map((c) => c?.minimum ?? 0));
      return { node, axes, minimum, as: LANES[to.as], rest: restOf(lane, node, LANES[to.as].rest) };
    });
  // Count every reference to a layer first. Thousands of clips can share all its lanes,
  // even if no curve in that layer has a key.
  const plan = Array.from(called("AnimationStack"), ([id, stack]) => {
    // What lies in further layers is added to the first by the program that made it; no game file has them.
    const layer = under.get(id)?.find(({ child }) => layers.has(child))?.child,
      parts = under.get(layer ?? "") ?? [];
    spend(parts.length);
    return { stack, parts };
  });
  return plan.map(({ stack, parts }) => {
    // A single long curve can drive thousands of lanes. Charge each lane for its longest axis
    // before allocating a single track. The union and the wide turns pay only the difference.
    for (const { child } of parts) spend((moving(child)?.minimum ?? 0) * MADE);
    const tracks = parts.flatMap(({ child }) => {
      const is = moving(child);
      return is?.minimum ? trackOf(is.node, is.as, is.axes, is.rest, spend, is.minimum) : [];
    });
    // Blender puts the name of the skeleton before the clip's own.
    return new T.AnimationClip(nameOf(stack).split("|").pop(), -1, tracks);
  });
}
/** Read when it is first asked for, and kept. */
function once<V>(read: (id: string) => V): (id: string) => V {
  const had = new Map<string, V>();
  return (id) => {
    if (!had.has(id)) had.set(id, read(id));
    return had.get(id)!;
  };
}
/** "walk\0\x01AnimStack" in a binary file, "AnimStack::walk" in a text. */
const nameOf = (entry: Entry) => String(entry.values()[1] ?? "").split("\0")[0].replace(/^\w+::/, "");
interface Said {
  translation?: number[];
  rotation?: number[];
  scale?: number[];
  preRotation?: number[];
  postRotation?: number[];
  eulerOrder?: T.EulerOrder;
}
const saidOf = (node: T.Object3D) => (node.userData.transformData ?? {}) as Said;
/** What an axis without a curve stays at. */
function restOf(lane: Entry, node: T.Object3D, lies: "translation" | "rotation" | "scale"): number[] {
  const said = numbersOf([lane]),
    own = saidOf(node)[lies] ?? (lies === "scale" ? [1, 1, 1] : [0, 0, 0]);
  return AXES.map((axis, i) => said.get(axis) ?? own[i]);
}
/** The units of time of an FBX in a second. */
const TICKS = 46186158000;
/** Numbers in all curves of a file and keys made of them, where making one takes as long as reading a few: twenty minutes of a
 *  whole person take most of it. */
const KEYS = 2e7;
const MADE = 3;
type Spend = (n: number) => void;
/** Takes from a sum as long as there is any. */
function purse(left: number, empty: () => Error): Spend {
  return (n) => {
    if (!((left -= n) >= 0)) throw empty();
  };
}
function curveOf(entry: Entry): Curve {
  const times = listOf(entry, "KeyTime").map((tick) => tick / TICKS),
    values = listOf(entry, "KeyValueFloat");
  if (times.length !== values.length || !times.every(Number.isFinite) || !values.every(Number.isFinite)) throw new Broken("curve");
  // Of two keys at one time the first counts.
  let high = -Infinity, minimum = 0;
  const later = times.map((time, i) => {
    if (time > high) {
      high = time;
      minimum++;
    }
    return !i || time > times[i - 1];
  });
  return { minimum, times: times.filter((_, i) => later[i]), values: values.filter((_, i) => later[i]) };
}
/** A binary file has the list in the entry itself, a text has it in a line "a" below. */
function listOf(entry: Entry, name: string): readonly number[] {
  const list = of([entry], name),
    [value] = list[0]?.values() ?? [];
  return Array.isArray(value) ? (value as number[]) : of(list, "a").flatMap((a) => a.values().map(Number));
}
/** The properties of an entry that are one number. */
const numbersOf = (list: readonly Entry[]) =>
  new Map(
    of(of(list, "Properties70"), "P").flatMap((p): [string, number][] => {
      const [name, , , , value] = p.values(),
        number = typeof value === "string" && value ? Number(value) : value;
      return typeof number === "number" && Number.isFinite(number) ? [[String(name), number]] : [];
    }),
  );
/** Between two keys further apart than this, a wide turn goes the way its angles say, and not the short way round. */
const APART = 0.06;
const WIDE = 30;
function trackOf(node: T.Object3D, { property }: (typeof LANES)[string], axes: Axes<Curve | undefined>, rest: number[], spend: Spend, prepaid: number): T.KeyframeTrack {
  let times = [...new Set(axes.flatMap((curve) => curve?.times ?? []))].sort((a, b) => a - b);
  spend((times.length - prepaid) * MADE);
  const reads = axes.map((curve, c) => (curve?.times.length ? reader(curve) : () => rest[c])),
    at = (time: number) => reads.map((read) => read(time));
  if (property !== "quaternion") return new T.VectorKeyframeTrack(`${node.uuid}.${property}`, times, times.flatMap(at));
  times = times.flatMap((time, i) => {
    const gap = time - times[i - 1];
    if (!(gap > APART)) return [time];
    const was = at(times[i - 1]),
      wide = Math.max(...at(time).map((angle, c) => Math.abs(angle - was[c]))),
      steps = wide > WIDE ? Math.min(Math.ceil(wide / WIDE), Math.ceil(gap / (APART / 3))) : 1;
    spend((steps - 1) * MADE);
    return Array.from({ length: steps }, (_, step) => time - gap * (1 - (step + 1) / steps));
  });
  const { preRotation, postRotation, eulerOrder = "ZYX" } = saidOf(node),
    turn = ([x, y, z]: number[], order: T.EulerOrder) => new T.Quaternion().setFromEuler(new T.Euler(x * T.MathUtils.DEG2RAD, y * T.MathUtils.DEG2RAD, z * T.MathUtils.DEG2RAD, order)),
    before = turn(preRotation ?? [0, 0, 0], "ZYX"),
    after = turn(postRotation ?? [0, 0, 0], "ZYX").invert(),
    last = new T.Quaternion();
  const values = times.flatMap((time) => {
    const q = before.clone().multiply(turn(at(time), eulerOrder)).multiply(after);
    if (q.dot(last) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    return last.copy(q).toArray();
  });
  return new T.QuaternionKeyframeTrack(`${node.uuid}.quaternion`, times, values);
}
/** The curve at a time that never goes back. */
function reader({ times, values }: Curve) {
  let i = 0;
  return (time: number) => {
    if (time < times[i]) i = 0;
    while (i < times.length - 1 && times[i + 1] <= time) i++;
    if (time <= times[i] || i === times.length - 1) return values[i];
    return T.MathUtils.lerp(values[i], values[i + 1], (time - times[i]) / (times[i + 1] - times[i]));
  };
}

// ---- What an FBX is made of -------------------------------------------------------------------------------------------
function ofBinary(bytes: Uint8Array, spend: Spend): Entry {
  const read = (record: FbxRecord): Entry => ({ name: record.name, values: () => valuesOf(bytes, record, spend), inside: () => inside(record.inside, record.end) });
  function* inside(from: number, to: number) {
    for (const record of records(bytes, from, to)) yield read(record);
  }
  return { name: "", values: () => [], inside: () => inside(START, bytes.length) };
}
/** The lists of an FBX by their letter: how wide a number is, and how it is read. */
const LISTS: Record<string, [wide: number, read: (view: DataView, at: number) => number]> = {
  f: [4, (view, at) => view.getFloat32(at, true)],
  d: [8, (view, at) => view.getFloat64(at, true)],
  i: [4, (view, at) => view.getInt32(at, true)],
  l: [8, (view, at) => Number(view.getBigInt64(at, true))],
};
function valuesOf(bytes: Uint8Array, { values, inside }: FbxRecord, spend: Spend): ReturnType<Entry["values"]> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    out: ReturnType<Entry["values"]> = [];
  for (let at = values; at < inside; ) {
    const kind = String.fromCharCode(bytes[at++]),
      list = LISTS[kind];
    if (kind === "S" || kind === "R") {
      const long = view.getUint32(at, true);
      out.push(kind === "S" ? new TextDecoder().decode(bytes.subarray(at + 4, at + 4 + long)) : "");
      at += 4 + long;
    } else if (kind === "L") (out.push(String(view.getBigInt64(at, true))), (at += 8));
    else if (kind === "D") (out.push(view.getFloat64(at, true)), (at += 8));
    else if (kind === "F") (out.push(view.getFloat32(at, true)), (at += 4));
    else if (kind === "I") (out.push(view.getInt32(at, true)), (at += 4));
    else if (kind === "Y") (out.push(view.getInt16(at, true)), (at += 2));
    else if (kind === "C" || kind === "B") out.push(bytes[at++]);
    else if (list) {
      const [wide, read] = list,
        [count, packed, long] = [0, 4, 8].map((by) => view.getUint32(at + by, true)),
        lies = bytes.subarray(at + 12, at + 12 + long);
      spend(count);
      // No more is unpacked than the list says it has.
      const plain = packed ? unzlibSync(lies, { out: new Uint8Array(count * wide) }) : lies,
        numbers = new DataView(plain.buffer, plain.byteOffset, plain.byteLength);
      if (plain.length < count * wide) throw new Broken("list");
      out.push(Array.from({ length: count }, (_, i) => read(numbers, i * wide)));
      at += 12 + long;
    } else return out;
  }
  return out;
}
/** Numbers in all lists of a file: a character of a million triangles has half of it. */
const NUMBERS = 2 ** 26;
/** How many bytes a value takes by its letter, and a number of a list. */
const VALUES: Record<string, number> = { C: 1, Y: 2, I: 4, F: 4, L: 8, D: 8 };
const WIDTHS: Record<string, number> = { b: 1, c: 1, i: 4, f: 4, l: 8, d: 8 };
/** three.js unpacks every list whole, however much comes out. So the file is walked before, in the same steps: each list has to
 *  hold what it says it has, and all together no more than a page can take. */
function weigh(bytes: Uint8Array): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    step = view.getUint32(23, true) >= 7500 ? 8 : 4,
    number = (at: number) => (step === 8 ? Number(view.getBigUint64(at, true)) : view.getUint32(at, true)),
    spend = purse(NUMBERS, () => new TooBig("lists"));
  /** Where the value ends that begins here. */
  const after = (at: number): number => {
    const kind = String.fromCharCode(view.getUint8(at++));
    if (kind in VALUES) return at + VALUES[kind];
    if (kind === "S" || kind === "R") return at + 4 + view.getUint32(at, true);
    if (!(kind in WIDTHS)) throw new Broken("value");
    const [count, packed, long] = [0, 4, 8].map((by) => view.getUint32(at + by, true)),
      size = count * WIDTHS[kind];
    spend(count);
    at += 12;
    if (!packed) return at + size;
    if (unpacked(bytes.subarray(at, at + long), size) !== size) throw new Broken("list");
    return at + long;
  };
  const walk = (from: number, over: (at: number) => boolean): number => {
    let at = from;
    while (!over(at)) {
      const end = number(at),
        inside = at + step * 3 + 1 + view.getUint8(at + step * 3);
      // An empty record closes a list.
      if (!end) {
        at = inside;
        continue;
      }
      let value = inside;
      for (let left = number(at + step); left > 0; left--) value = after(value);
      if (value !== inside + number(at + step * 2) || end > bytes.length || walk(value, (i) => i >= end) !== end) throw new Broken("record");
      at = end;
    }
    return at;
  };
  // The last 176 bytes are no records, and up to 15 more where the whole file is even: so three.js has it.
  const size = bytes.length;
  walk(START, (at) => (size % 16 ? at + 176 >= size : Math.floor((at + 176) / 16) * 16 >= size));
}
/** How many bytes come out, counted no further than a little over so many. */
function unpacked(packed: Uint8Array, most: number): number {
  const STEP = 4096;
  let out = 0,
    heard = 0;
  const unzip = new Unzlib((part) => {
    if (part.length) heard = 0;
    out += part.length;
  });
  for (let at = 0, last = false; !last && out <= most; at += STEP) {
    // Nothing takes more than 64 KB before something comes out. After that the list has ended and what follows is none of it.
    if ((heard += STEP) > 2 ** 17) throw new Broken("list");
    // The last step is never so short that it cuts the four bytes at the end.
    unzip.push(packed.subarray(at, (last = at + STEP * 2 > packed.length) ? undefined : at + STEP), last);
  }
  return out;
}
/** A text FBX: `Name: value, "value" {`, and a line "}" at the end of what is in it. */
function ofText(text: string, spend: Spend): Entry {
  interface Line extends Entry {
    said: string;
    has: Line[];
  }
  const line = (name: string, said: string): Line => {
      const is: Line = {
        name,
        said,
        has: [],
        inside: () => is.has,
        values: () => Array.from(is.said.matchAll(/"([^"]*)"|[^",\s][^,]*/g), ([word, quoted]) => (spend(1), quoted ?? word)),
      };
      return is;
    },
    file = line("", ""),
    open = [file];
  let last = file;
  for (const raw of text.split("\n")) {
    const row = raw.trim();
    if (!row || row.startsWith(";")) continue;
    if (row === "}") {
      if (open.length > 1) open.pop();
      continue;
    }
    const [, name, said] = /^(\w+):\s*(.*)$/.exec(row) ?? [];
    // A long list goes on in the next line.
    if (name === undefined) {
      last.said += row;
      continue;
    }
    const opens = said.endsWith("{");
    last = line(name, opens ? said.slice(0, -1) : said);
    open[open.length - 1].has.push(last);
    if (opens) open.push(last);
  }
  return file;
}
