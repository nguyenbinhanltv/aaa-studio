// Reads the GlobalSettings of a binary FBX (axes and unit), which three's FBXLoader does not expose.
// Only the top-level GlobalSettings > Properties70 > P records are read; everything else is skipped by offset.
// ASCII FBX and unreadable files give {} (the loader's defaults: Y up, Z front, centimetres).

export type FbxSettings = Record<string, number>;

const MAGIC = "Kaydara FBX Binary  \0";

export function fbxSettings(buf: ArrayBuffer): FbxSettings {
  const bytes = new Uint8Array(buf);
  if (bytes.length < 27 || new TextDecoder().decode(bytes.subarray(0, 21)) !== MAGIC) return {};
  const dv = new DataView(buf);
  const version = dv.getUint32(23, true);
  const wide = version >= 7500;
  const text = new TextDecoder();

  const u = (at: number) => (wide ? Number(dv.getBigUint64(at, true)) : dv.getUint32(at, true));
  const head = wide ? 25 : 13;

  // One node record at `at`: its name, where its properties start and end, and where it ends.
  function node(at: number) {
    const end = u(at);
    const count = u(at + (wide ? 8 : 4));
    const listLen = u(at + (wide ? 16 : 8));
    const nameLen = bytes[at + head - 1];
    const name = text.decode(bytes.subarray(at + head, at + head + nameLen));
    const props = at + head + nameLen;
    return { end, count, name, props, children: props + listLen };
  }

  function children(parent: { end: number; children: number }) {
    const out: ReturnType<typeof node>[] = [];
    let at = parent.children;
    while (at + head <= parent.end) {
      const n = node(at);
      if (n.end === 0) break;
      out.push(n);
      at = n.end;
    }
    return out;
  }

  function props(n: { count: number; props: number }) {
    const out: (string | number)[] = [];
    let at = n.props;
    for (let i = 0; i < n.count; i++) {
      const t = String.fromCharCode(bytes[at++]);
      if (t === "S" || t === "R") {
        const len = dv.getUint32(at, true);
        out.push(t === "S" ? text.decode(bytes.subarray(at + 4, at + 4 + len)) : "");
        at += 4 + len;
      } else if (t === "I") {
        out.push(dv.getInt32(at, true));
        at += 4;
      } else if (t === "D") {
        out.push(dv.getFloat64(at, true));
        at += 8;
      } else if (t === "F") {
        out.push(dv.getFloat32(at, true));
        at += 4;
      } else if (t === "L") {
        out.push(Number(dv.getBigInt64(at, true)));
        at += 8;
      } else if (t === "Y") {
        out.push(dv.getInt16(at, true));
        at += 2;
      } else if (t === "C") {
        out.push(bytes[at]);
        at += 1;
      } else if ("fdlib".includes(t)) {
        out.push(NaN);
        at += 12 + dv.getUint32(at + 8, true);
      } else return out;
    }
    return out;
  }

  try {
    let at = 27;
    while (at + head <= bytes.length) {
      const n = node(at);
      if (n.end === 0) break;
      if (n.name === "GlobalSettings") {
        const p70 = children(n).find((c) => c.name === "Properties70");
        const out: FbxSettings = {};
        for (const p of p70 ? children(p70) : []) {
          if (p.name !== "P") continue;
          const v = props(p);
          if (typeof v[0] === "string" && typeof v[4] === "number" && Number.isFinite(v[4])) out[v[0]] = v[4];
        }
        return out;
      }
      at = n.end;
    }
  } catch {
    return {};
  }
  return {};
}
