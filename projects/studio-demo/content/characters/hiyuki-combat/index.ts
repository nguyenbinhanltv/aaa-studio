import { say } from "../../../../../packages/project-api/words";
import * as T from "three";
import { kit, score, request, dodges } from "../../effects/hiyuki-combat/kit.mjs";
import { effects } from "../../effects/hiyuki-combat/effects.mjs";
import { stage } from "./stage";
import { motion } from "./motion";
import { rig, markers } from "./rig";
import { fitGrip } from "../hiyuki-katana/fit";
import { fitRelease } from "./release";
import { bindFlashes, reducedFlash } from "../hiyuki-katana/flash";
import { combatSound } from "./sound";
import type { katanaSfx } from "../hiyuki-katana/sfx";
import { catalog, targets, mark, root, MANUAL, type Step, type Take } from "./score";
import type { Clip } from "../../../../../packages/project-api/scene";

/** The controls the kit reads. The project's Studio integration builds them (studio/hiyuki/hiyuki-combat.ts); a test can pass plain values. */
export type CombatControls = {
  tools: NonNullable<Clip["tools"]>;
  mode: { value: string };
  view: { value: string };
  fx: { checked: boolean };
  inspect: { checked: boolean };
  show(id: string, manual: boolean, text: string): void;
};
export type CombatPanel = (refresh: (reset: boolean) => void, queue: (to: string) => void) => CombatControls;

export async function combat(model: T.Object3D, mixer: T.AnimationMixer, blade: T.Object3D,
  body: T.Group, holder: T.Group, at: T.Vector3, steel: ReturnType<typeof katanaSfx>, panel: CombatPanel) {
  const { clips, traces, travel } = await motion();
  const sound = combatSound(model, steel, traces);
  for (const [id, clip] of Object.entries(clips)) {
    fitGrip(clip);
    fitRelease(id, clip);
  }
  const skeleton = rig(model, mixer, clips, blade);
  const ui = panel(reset => {
    if (reset && take) {
      play(take.name);
      ui.tools.revision++;
    }
    else draw();
  }, queue);
  const takes = catalog(ui.tools);
  let take: Take | undefined;
  let parts: Step[] = [];
  let frame = 0, length = 0, still = true, height = 2.6;
  let queued: { to: string; at: number } | undefined;
  let message = "";
  const group = new T.Group();
  group.name = "HIYUKI_Combat_v2";
  const floor = stage();
  group.add(floor.root);
  const fx = effects(group, traces);
  bindFlashes(group);
  const light = group.children.find(o => o instanceof T.PointLight) as T.PointLight | undefined;
  const inspect = markers(model, blade);
  group.add(inspect.dots);
  const focus = new T.Vector3();
  const hips = model.getObjectByName("hips")!;
  const last = () => parts[parts.length - 1];
  const manual = () => take?.name === MANUAL;
  function compile() {
    targets(parts, traces, ui.mode.value);
    length = last().start + last().end;
    mark(take!, parts);
    if (manual()) ui.tools.revision++;
  }
  function stop() {
    if (!take) return;
    sound.stop();
    skeleton.stop();
    group.removeFromParent();
    at.copy(holder.position);
    body.position.setScalar(0);
    queued = take = undefined;
    parts = [];
  }
  function play(name: string) {
    stop();
    take = takes.get(name);
    if (!take) return;
    sound.prepare();
    holder.add(group);
    frame = 0;
    message = "";
    parts = score(ui.mode.value === "miss" ? take.ids.replaceAll("D1 C1", "D1") : take.ids);
    compile();
    draw();
  }
  function queue(to: string) {
    if (!manual()) return;
    const m = last();
    const when = request(m.id, to, Math.floor(frame - m.start + 1e-6), ui.mode.value !== "miss");
    if (when === null) message = say(`Too early or late for ${to}`, `Ngoài cửa ${to}`);
    else if (!queued || dodges.includes(to) || !dodges.includes(queued.to)) {
      queued = { to, at: when };
      message = "";
    }
    advance(frame);
  }
  function append(id: string, end: number) {
    const prev = last();
    prev.end = end;
    const next = score(id)[0];
    next.start = prev.start + end;
    next.x0 = prev.x0 + prev.x;
    next.z0 = prev.z0 + prev.z;
    if (!end) parts.pop();
    parts.push(next);
    // Bound the history of an open-ended drill and rebase its clock and coordinates.
    if (parts.length > 32) {
      parts = parts.slice(-16);
      const { start, x0, z0 } = parts[0];
      for (const p of parts) { p.start -= start; p.x0 -= x0; p.z0 -= z0; }
      frame -= start;
    }
    queued = undefined;
    message = "";
    compile();
  }
  function advance(f: number) {
    frame = f;
    if (queued && frame + 1e-6 >= last().start + queued.at) append(queued.to, queued.at);
    if (manual() && frame >= length) {
      if (last().id === "G") frame = last().start + (frame - length) % kit.G.n;
      else append(last().id === "OUT" ? "IN" : "G", last().n);
    }
    frame = Math.min(frame, length);
    draw();
  }
  function seek(seconds: number) {
    sound.stop();
    const f = Math.max(0, Math.min(seconds * 60, length));
    if (queued && f > frame && f - frame <= 1.000001) return advance(f);
    queued = undefined;
    message = "";
    if (manual() && f < last().start) {
      parts = parts.filter(m => m.start <= f);
      last().end = last().n;
      compile();
    }
    frame = f;
    draw();
  }
  function draw() {
    if (!take) return;
    let i = parts.length - 1;
    while (i && parts[i].start > frame + 1e-6) i--;
    const m = parts[i], f = T.MathUtils.clamp(frame - m.start, 0, m.end);
    const pos = root(m, f, travel[m.id]);
    body.position.set(m.x0, 0, m.z0);
    group.position.setScalar(0);
    if (still) {
      body.position.sub(pos);
      group.position.sub(pos);
    }
    at.copy(holder.position);
    if (!still) at.add(pos);
    skeleton.pose(m, f, parts[i-1]);
    holder.updateMatrixWorld(true);
    const event = m.event, center = event?.at ?? m.hit;
    fx(m, f, event ?? null, m.target ?? null, ui.mode.value, ui.fx.checked);
    if (light && reducedFlash()) light.intensity *= .32;
    inspect.update(ui.inspect.checked, center !== null && Math.abs(f-center) <= 2);
    floor.update(hips, m.target);
    let lift = 0;
    for (const p of parts) {
      if (!p.id.startsWith("J")) continue;
      const k = frame - p.start;
      lift = Math.max(lift, T.MathUtils.smoothstep(k,-14,16) * (1-T.MathUtils.smoothstep(k,p.hit!-4,p.hit!+15)));
    }
    height = 2.62 + lift * .63;
    focus.copy(at);
    focus.y += 1.12 + lift * .32;
    focus.z += ui.mode.value === "none" ? .18 : .52;
    if (ui.view.value === "hands") hips.getWorldPosition(focus).add(new T.Vector3(0,.31,.19));
    const result = event ? ({parry:say("Parry", "Gạt"),block:say("Block", "Đỡ"),hit:say("Hit", "Chạm")}[event.kind] + " " + event.at) :
      m.target ? say("Miss", "Hụt") : m.hit !== null ? say(`Hit ${m.hit}`, `Đòn ${m.hit}`) : "";
    const text = queued ? "→ " + queued.to + " f" + queued.at : message || result;
    ui.show(m.id, manual(), m.id + " f" + Math.floor(f+1e-6) + (text ? " · " + text : ""));
  }
  function shot() {
    const view = ui.view.value;
    const angles: Record<string, number> = {three:-.69, side:-1.57, front:0, left:1.31, back:2.48, high:.13, hands:-.35};
    const angle = view === "film" ? -.84 + .41*Math.sin(frame*.016) + .26*Math.sin(frame*.004) : angles[view];
    const tilt = view === "high" ? 1.27 : view === "film" ? .16+.084*Math.cos(frame*.021) : .205;
    return { point: focus, angle, fullDistance: view !== "hands", tilt: tilt - .06 };
  }
  return {
    takes, play, stop, seek, shot,
    get active() { return !!take; },
    get height() { return height; },
    now() {
      if (!take || frame >= length) return { name: "" };
      return { name: take.name, t: frame / 60, dur: take.dur };
    },
    refresh: draw,
    inPlace(on: boolean) { still = on; draw(); },
    tick(dt: number, rate: number) {
      if (!take || dt <= 0 || frame >= length) return sound.pause();
      const delta = Math.min(dt, .12) * 60;
      const remaining = length - frame;
      advance(frame + delta);
      sound.advance(parts, frame - (manual() ? delta : Math.min(delta, remaining)), frame, rate, shot().angle);
    },
  };
}
