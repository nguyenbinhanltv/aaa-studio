import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

// node beats.mjs <events.json> [clip|*] [candidate.json]: the attack clocks of a combat events file (a "clips" object whose
// entries have duration, cancel, power and hitboxWindow), optionally compared with a candidate file of the same shape.
// No character in the tree has such a file since Qingxiao, whose events this read by default, was removed on 2026-12-21.
const [events, filter = "*", candidate, ...extra] = process.argv.slice(2);
const read = path => JSON.parse(readFileSync(path, "utf8"));
const phase = n => Number.isFinite(n) && n >= 0 && n <= 1;
const ms = seconds => Math.round(seconds * 1000);

function collect(path) {
  const data = read(path);
  const clips = data.clips;
  const rows = new Map();
  for (const [id, c] of Object.entries(clips)) {
    if (filter !== "*" && filter !== id) continue;
    if (!c.hitboxWindow?.length) continue;
    const { duration, cancel, power, hitboxWindow } = c;
    if (!Number.isFinite(duration) || duration <= 0) throw Error(id + " invalid duration");
    if (!phase(cancel) || !Number.isFinite(power) || !Array.isArray(hitboxWindow) ||
        !hitboxWindow.every(({start, end}, i) => phase(start) && phase(end) &&
          start <= end && (!i || start >= hitboxWindow[i-1].start)))
      throw Error(id + " invalid cancel, power or hit windows");
    const windows = hitboxWindow.map(({start, end, hitstopMs, heavy, final}) =>
      ({ start, end, hitstopMs, heavy, final }));
    rows.set(id, { duration, cancel, power, windows });
  }
  return rows;
}

function describe(id, c) {
  const { duration, windows, cancel, power } = c;
  const timing = { windowsMs: windows.map(w => [ms(w.start*duration), ms(w.end*duration)].join("-")).join(", "),
    cancelMs: ms(cancel*duration), power };
  return { id, durationMs: ms(duration), ...timing };
}

try {
  if (!events || extra.length)
    throw Error("Usage: node beats.mjs <events.json> [clip|*] [candidate.json]");
  const live = collect(events);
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
