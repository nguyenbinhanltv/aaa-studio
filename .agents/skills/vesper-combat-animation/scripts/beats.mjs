import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

const [hero, filter = "*", candidate, ...extra] = process.argv.slice(2);
const rin = hero === "rin";
const read = path => JSON.parse(readFileSync(path, "utf8"));
const phase = n => Number.isFinite(n) && n >= 0 && n <= 1;
const ms = seconds => Math.round(seconds * 1000);

function collect(path) {
  const data = read(path);
  const clips = rin ? data : data.clips;
  const rows = new Map();
  for (const [id, c] of Object.entries(clips)) {
    if (filter !== "*" && filter !== id) continue;
    if (rin ? !c.beats : !c.hitboxWindow?.length) continue;
    const { duration, cancel, power, hitboxWindow, beats } = c;
    if (!Number.isFinite(duration) || duration <= 0) throw Error(id + " invalid duration");
    if (rin) {
      if (!Array.isArray(beats) || beats.length !== 4 ||
          !beats.every((f, i) => Number.isInteger(f) && f >= 0 &&
            f <= duration * 60 + 1e-6 && (!i || f >= beats[i-1])))
        throw Error(id + " invalid beats");
      rows.set(id, { duration, beats });
    } else {
      if (!phase(cancel) || !Number.isFinite(power) || !Array.isArray(hitboxWindow) ||
          !hitboxWindow.every(({start, end}, i) => phase(start) && phase(end) &&
            start <= end && (!i || start >= hitboxWindow[i-1].start)))
        throw Error(id + " invalid cancel, power or hit windows");
      const windows = hitboxWindow.map(({start, end, hitstopMs, heavy, final}) =>
        ({ start, end, hitstopMs, heavy, final }));
      rows.set(id, { duration, cancel, power, windows });
    }
  }
  return rows;
}

function describe(id, c) {
  const { duration, beats, windows, cancel, power } = c;
  const timing = rin
    ? { frames60: beats.join("/"), hitMs: ms(beats[2]/60), cancelMs: ms(beats[3]/60) }
    : { windowsMs: windows.map(w => [ms(w.start*duration), ms(w.end*duration)].join("-")).join(", "),
        cancelMs: ms(cancel*duration), power };
  return { id, durationMs: ms(duration), ...timing };
}

try {
  if (!["rin","xiao"].includes(hero) || extra.length)
    throw Error("Usage: node beats.mjs rin|xiao [clip|*] [candidate.json]");
  const live = collect(rin ? "src/golden/motion.json" : "public/assets/qingxiao/qingxiao-events.json");
  if (!live.size) throw Error("No matching live combat clips for " + filter);
  console.table(Array.from(live, ([id,c]) => describe(id,c)));
  if (candidate) {
    const next = collect(candidate);
    for (const id of new Set([...live.keys(), ...next.keys()])) {
      const a = live.get(id), b = next.get(id);
      if (isDeepStrictEqual(a,b)) continue;
      process.exitCode = 1;
      console.error(id, JSON.stringify({live:a ?? null, candidate:b ?? null}));
    }
    if (!process.exitCode) console.log("Selected timing fields match.");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
