// Optional and tab-local. No URLs, exception text, names, file bytes, project id or account data in a report.
import { localTool, teamEditing } from "./authoring";
import { activeProject } from "./storage";

type Op = "draft" | "project" | "export";
type Parity = { compared: number; maxDelta: number; timeDelta: number };
const opted = typeof location !== "undefined" && new URLSearchParams(location.search).get("motionStats") === "1";
export const collecting = () => opted && (localTool("motionStats") || teamEditing());
const fresh = () => ({
  draft: { done: 0, failed: 0 }, project: { done: 0, failed: 0 }, export: { done: 0, failed: 0 },
  refused: 0, slowFrames: 0, sampled: 0, gaps: 0, missing: 0, drift: 0, skipped: 0,
  parity: [] as Parity[], events: [] as { op: Op; ok: boolean; ms: number }[],
});
let record = fresh(), scope = "", previous = 0;
const windows: number[] = [];
export function clearStats() {
  record = fresh();
  windows.length = previous = 0;
  scope = activeProject();
}
function current() {
  if (scope !== activeProject()) clearStats();
  return record;
}
export function motionFrame(active: boolean) {
  if (!opted || !active || document.hidden) { previous = 0; return; }
  const data = current(), now = performance.now();
  if (previous) {
    const dt = now - previous;
    if (dt > 1000) data.gaps++;
    else if (dt > 0) {
      data.sampled++;
      if (dt > 1000 / 30) data.slowFrames++;
      windows[(data.sampled - 1) % 900] = dt;
    }
  }
  previous = now;
}
export function observe(op: Op) {
  if (!collecting()) return;
  const data = current(), start = performance.now();
  return (ok: boolean, detail?: { refused?: number; skipped?: number; parity?: Parity | null }) => {
    if (record !== data || scope !== activeProject()) return;
    data[op][ok ? "done" : "failed"]++;
    data.refused += detail?.refused ?? 0;
    data.events.push({ op, ok, ms: Math.round(performance.now() - start) });
    if (data.events.length > 64) data.events.shift();
    if (op === "export" && ok) {
      const parity = detail?.parity;
      data.skipped += detail?.skipped ?? 0;
      if (!parity) { data.missing++; return; }
      if (parity.maxDelta > 0 || parity.timeDelta > 0.0001) data.drift++;
      data.parity.push(parity);
      if (data.parity.length > 16) data.parity.shift();
    }
  };
}
export function motionStats() {
  if (!collecting()) return;
  const data = current();
  const sorted = [...windows].sort((a, b) => a - b);
  const quantile = (f: number) => sorted.length ? +sorted[Math.ceil(f * sorted.length) - 1].toFixed(2) : null;
  return { version: 1, mode: teamEditing() ? "team" : "local", p50Ms: quantile(0.5), p95Ms: quantile(0.95),
    window: sorted.length, ...structuredClone(data) };
}
