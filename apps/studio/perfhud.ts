// Studio v2 A5: the Perf HUD, a strip in the status bar: frames a second, draw calls, triangles, shader programs and
// the estimated GPU memory (perf.memory()). It hears the frames perf.ts samples through the scene's render callback,
// and writes one text node at most four times a second, only when the string changed (rule R2): no element is added
// or removed while it runs. The draw calls and triangles shown are those of one sampled frame, whose number it keeps.
// Its switch is a button in the Hiệu năng drawer's row and the command perf.hud: the status bar keeps no control, so
// F6 still goes round the regions without it (tests/lib/studio-ui-shell.mjs).
import { t } from "./lang";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { pressed } from "./ui/field";
import { effect, type Read } from "./ui/store";
import { int } from "./ui/table";
import type { studioPerf, Memory } from "./perf";

const KEY = "vesper_studio_perfhud_v1";
const EVERY = 250;
// The scene is walked for its memory at most this often: geometries and textures change with an item, not a frame.
const MEMORY_EVERY = 2000;

const mb = (n: number) => (n / 1048576).toFixed(n < 104857600 ? 1 : 0);

/** `rests`: the stage is not drawn, so there is no frame rate to tell (apps/studio/mount/cover.ts). */
export function perfHud(perf: ReturnType<typeof studioPerf>, status: HTMLElement, rests: Read<boolean>) {
  const node = document.createTextNode("");
  const strip = h("span", { data: { hook: "perf-hud" }, class: "pf-hud truncate text-fg tabular-nums", title: t("The numbers of one drawn frame. GPU memory is an estimate: geometry, textures, render targets and the frame buffer added up; use it only to compare before and after.") }, node);
  const toggle = button({ variant: "bare", cmd: "perf.hud", attrs: { class: "pf-hud-btn [&.on]:bg-inset [&.on]:text-fg", title: t("Show or hide the performance strip in the status bar (FPS, draw calls, triangles, shaders, estimated GPU memory)") } }, t("Strip in the status bar"));
  perf.head.append(toggle);
  const root = h("div", { data: { hook: "perf-hud-row" }, class: "pf-hud-row flex min-w-0 items-center gap-2" }, strip);
  status.insertBefore(root, status.querySelector(".sh-keys"));
  let open = false,
    at = 0,
    memAt = -Infinity,
    mem: Memory | null = null,
    writes = 0,
    off: (() => void) | null = null;
  // The numbers the strip shows now, and the frame they came from.
  let shown: { fps: number; calls: number; triangles: number; programs: number; gpuBytes: number; frame: number } | null = null;

  function write(text: string) {
    if (node.data === text) return;
    node.data = text;
    writes++;
  }
  function hear(s: { calls: number; triangles: number; frame: number }) {
    const now = performance.now();
    // A frame drawn for a picture alone says nothing of the speed here.
    if (now - at < EVERY || rests.peek()) return;
    at = now;
    if (!mem || now - memAt >= MEMORY_EVERY) {
      mem = perf.memory();
      memAt = now;
    }
    const l = perf.live();
    shown = { fps: l.fps, calls: s.calls, triangles: s.triangles, programs: mem.programs, gpuBytes: mem.gpuBytes, frame: s.frame };
    const text = t("{fps} FPS · {calls} draw calls · {triangles} triangles · {programs} shaders · GPU ~{gpuBytes} MB estimated", { fps: l.fps, calls: int(s.calls), triangles: int(s.triangles), programs: mem.programs, gpuBytes: mb(mem.gpuBytes) });
    write(text);
  }
  effect(() => {
    if (rests()) write(t("The stage is not drawn here"));
    // Its numbers again with the first frame.
    else at = 0;
  });
  function set(on: boolean) {
    open = on;
    pressed(toggle, on);
    strip.hidden = !on;
    status.classList.toggle("pf-open", on);
    off?.();
    off = on ? perf.listen(hear) : null;
    if (on) {
      at = 0;
      memAt = -Infinity;
    }
    try {
      localStorage.setItem(KEY, on ? "1" : "0");
    } catch {
      // Private mode: the choice lasts this page.
    }
  }
  commands.add({ id: "perf.hud", title: t("Show or hide the FPS and performance strip in the status bar"), group: t("Performance"), run: (on) => set(typeof on === "boolean" ? on : !open) });
  let saved = false;
  try {
    saved = localStorage.getItem(KEY) === "1";
  } catch {
    // As above.
  }
  set(saved);
  return {
    /** For the tests: open or not, the text, the numbers and the frame they are from, text writes so far. */
    state: () => ({ open, text: node.data, shown, writes }),
    /** The strip's element, for a MutationObserver. */
    root,
  };
}
