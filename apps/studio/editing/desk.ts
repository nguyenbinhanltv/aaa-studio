// A session owns only a trial and its local Undo stack. Commit creates a new immutable row.
import { firstTick, lastTick, tickAt, validEdit, type MotionEdit } from "../../../packages/animation/edit";
import type { Human } from "../../../packages/animation/human";
import { FPS } from "../../../packages/animation/text";
import { hands } from "../arenas/hands";
import { SaidError, t } from "../lang";
import type { Judged } from "../motions/judged";
import { trial } from "../motions/trying";
import { canEditHere, editRow } from "../project/edits";
import { onlyLook } from "../project/shared";
import { toast } from "../toast";
import { h, keepFocus, tabbables } from "../ui/dom";
import { dragging, giveUp } from "../ui/gesture";
import { history } from "../ui/history";
import { change, nextId, type Action } from "./actions";
import { checks, measure } from "./check";
import { cmd, limbs, note, row } from "./fields";
import { cueReview } from "./cues";
import { keepStep } from "./keep";
import { exchange } from "./exchange";
import { localFile, motionFiles } from "./files";
import { inspector } from "./inspector";
import { drawLanes } from "./lanes";
import type { EditHost } from "./open";
import { blank, isEnd, Pose, type Stand, type Tool } from "./pose";
import { authorized, permitted, type Proposal } from "./proposal";
import { posture } from "./posture";
import { facts } from "./report";
import { reference } from "./reference";
import { handles, type Gestures } from "./viewport";

const invalid = () => new SaidError(t("Check the values, frame range and source motion. No changes were made."));
function report(e: unknown) {
  toast(e instanceof SaidError ? e.message : invalid().message, { error: true });
  return false;
}
type Snapshot = { edit: MotionEdit; at: number; layer: number };
export function desk(host: EditHost, stand: Stand, panel: HTMLElement, lanes: HTMLElement) {
  const before = host.now(), item = host.item(), tl = host.tl()!;
  const readout = note("");
  const fields = h("div", { class: "flex min-w-0 flex-col gap-2" });
  const past: Snapshot[] = [], future: Snapshot[] = [];
  let pose: Pose, overlay: ReturnType<typeof handles> | undefined;
  let stopped = false, busy = false, reading = false, shown = -1, scanning = 0;
  let judged: readonly Judged[] | undefined;
  let candidate: { previous: Snapshot; bind: boolean; tool: Tool } | undefined;
  let offer: Proposal | undefined, verifying: Promise<boolean> | undefined, recheck = 0;
  const viaAgent = () => !!offer && !offer.stop.aborted && permitted(offer.draft);
  const discard = () => { if (offer && !stopped) host.finished(true); };
  function verify(): Promise<boolean> {
    if (verifying) return verifying;
    const current = offer;
    if (!current || stopped || !viaAgent()) return Promise.resolve(false);
    return verifying = authorized(current.draft).then((ok) => {
      if (current !== offer || stopped) return false;
      if (ok && viaAgent() && stand.editCurrent(current.draft)) return true;
      discard();
      return false;
    }).finally(() => { verifying = undefined; });
  }
  let delivery: ReturnType<typeof exchange> | undefined;
  let cues: ReturnType<typeof cueReview>;
  let guide: ReturnType<typeof reference> | undefined;
  let moving: { at: number; run: boolean; selected: Pose["selection"]; pin: string; layer: number; sample?: MotionEdit; op?: string } | undefined;
  const live = () => !stopped && !onlyLook() && canEditHere() && host.active() && host.item() === item && host.stand() === stand && !!stand.ready;
  const valid = () => live() && !hands.who && !busy && trial.peek()?.row.edit === pose.edit && tl.clip === pose.edit.id;
  const at = () => Math.min(lastTick(pose.edit), Math.max(0, tickAt(tl.at().t ?? 0)));
  const snapshot = (): Snapshot => ({ edit: pose.edit, at: at(), layer: pose.layer });

  function loose(value?: Pose["loose"]) {
    pose.loose = value;
    stand.poseEdit(value?.value);
  }

  let readAt = -1;
  function read(i: number) {
    readAt = i;
    const pin = pose.affecting(i);
    const rows = pin && stand.editResult()?.residuals;
    // Readings are appended in frame order. A long take can have four for every frame.
    let r;
    if (rows) {
      let lo = 0, hi = rows.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (rows[mid].frame < i) lo = mid + 1;
        else hi = mid;
      }
      for (let k = lo; k < rows.length && rows[k].frame === i; k++) if (rows[k].id === pin.id) { r = rows[k]; break; }
    }
    const label = t("Frame {n}", { n: i }) + " · " + (r ? measure(r) : isEnd(pose.bone) ? limbs[pose.bone] : pose.bone);
    if (readout.textContent !== label) readout.textContent = label;
  }

  function draw() {
    if (!live() || moving) return;
    const i = shown = at();
    if (pose.tool === "fit") guide ??= reference(host, pose, draw, at);
    guide?.show(pose.tool === "fit");
    const view = offer || candidate ? [row(cmd(t("Original"), "toggle", { value: "ghost" }, pose.ghost)), ...checks(pose, judged, reading, false)] :
      inspector(pose, i, () => pose.tool === "check" ? checks(pose, judged, reading) :
      pose.tool === "cues" ? cues.fields() :
      pose.tool === "file" ? [...motionFiles(pose), ...(delivery ??= exchange(pose, valid, () => tl.still, host, draw)).fields()] : guide!.fields());
    const prior = document.activeElement;
    const keyboard = prior && fields.contains(prior) && prior.matches(":focus-visible");
    const index = keyboard ? tabbables(fields).indexOf(prior as HTMLElement) : -1;
    keepFocus(() => {
      const review = offer ? [note(t("Agent proposal · review before keeping")), note(offer.message),
        row(cmd(t("Accept"), "accept", {}, undefined, reading), cmd(t("Discard"), "reject"))] : candidate ? [
        note(candidate.bind ? t("Check contacts on this rig before accepting.") : t("Preview the correction before continuing.")),
        row(cmd(t("Accept"), "accept", {}, undefined, reading), cmd(t("Discard"), "reject"))] : [];
      fields.replaceChildren(...review, ...(cues.label() && pose.tool !== "cues" ? [note(cues.label())] : []), ...view);
      drawLanes(lanes, pose, gesture);
    });
    if (index >= 0 && !prior?.isConnected && document.activeElement === document.body) {
      const controls = tabbables(fields);
      controls[Math.min(index, controls.length - 1)]?.focus();
    }
    read(i);
    overlay?.draw(i, true);
  }

  // Complete the solve before switching the mixer. A canceled or superseded solve owns no UI and cannot publish.
  async function publish(next: MotionEdit, frame: number, opening = false) {
    if (busy || !live() || hands.who || !validEdit(next)) throw invalid();
    const program = pose.compile(next);
    const was = trial.peek(), name = tl.clip;
    const row = editRow(next);
    busy = true;
    try {
      const made = await stand.prepareEdit(row, () => {
        if (!live() || hands.who || trial.peek() !== was || name !== tl.clip || (offer && !viaAgent()) || (opening && (was || name !== before.clip))) return false;
        trial.set({ item, row, among: [row], before, history: localHistory, cancelDrag: () => !!moving && giveUp() });
        if (!tl.pick(next.id)) {
          trial.set(was);
          return false;
        }
        tl.seek(Math.min(lastTick(next), Math.max(0, frame)) / FPS);
        return true;
      });
      if (!made || stopped || trial.peek()?.row.edit !== next) {
        if (!stopped) throw invalid();
        return false;
      }
      if (pose.edit.clock !== next.clock && lastTick(pose.edit) !== lastTick(next)) {
        pose.start = 0;
        pose.end = lastTick(next);
        pose.selection = null;
      }
      pose.edit = next;
      pose.program = program;
      pose.layer = Math.max(0, Math.min(pose.layer, next.layers.length - 1));
      reading = false;
      scanning++;
      judged = undefined;
      loose();
      return true;
    } finally {
      busy = false;
    }
  }

  function remember(old: Snapshot) {
    past.push(old);
    while (past.length > 40) past.shift();
    future.length = 0;
  }

  async function rejectCandidate() {
    const pending = candidate;
    if (!pending || !valid() || moving) return false;
    try {
      const { edit, at, layer } = pending.previous;
      if (!await publish(edit, at)) return false;
      candidate = undefined;
      pose.layer = layer;
      pose.tool = pending.tool;
      draw();
      return true;
    } catch (e) { return report(e); }
  }

  function localHistory(way: "undo" | "redo", apply: boolean) {
    if (candidate) {
      if (way !== "undo" || !valid() || moving) return false;
      if (apply) void rejectCandidate();
      return true;
    }
    const from = way === "undo" ? past : future;
    const to = way === "undo" ? future : past;
    if (!valid() || offer || !from.length || moving) return false;
    if (apply) {
      const old = snapshot(), step = from.at(-1)!;
      void publish(step.edit, step.at).then((ok) => {
        if (!ok) return;
        from.pop();
        to.push(old);
        pose.layer = step.layer;
        pose.selection = null;
        candidate = undefined;
        draw();
      }).catch(report);
    }
    return true;
  }

  async function apply(next: MotionEdit, old: Snapshot, op: string, i: number) {
    if (op === "rotate" || op === "translate") {
      if (!pose.auto) {
        loose({ frame: i, value: pose.compile(next).pose(i) });
        draw();
        return true;
      }
    }
    if (JSON.stringify(old.edit) === JSON.stringify(next)) {
      draw();
      return true;
    }
    if (!await publish(next, i)) return false;
    const bind = op === "bind" || op === "rebindEdit";
    if (bind || op === "correct") {
      candidate = { previous: old, bind, tool: pose.tool };
      pose.tool = "check";
      pose.pin = "";
      pose.selection = null;
    } else remember(old);
    draw();
    return true;
  }

  const gesture: Gestures = {
    now: at, valid: () => valid() && !candidate && !offer,
    begin() {
      if (!gesture.valid()) return;
      const run = !tl.stopped;
      tl.stop(true);
      moving = { at: at(), run, selected: pose.selection, pin: pose.pin, layer: pose.layer };
    },
    sample(a) {
      if (!moving || !gesture.valid() || moving.at !== at()) return false;
      const i = moving.at;
      pose.selection = moving.selected;
      try {
        const next = change(pose, pose.edit, i, a);
        const frame = pose.compile(next).pose(i);
        stand.poseEdit(frame);
        overlay?.preview(frame, a.pin);
        moving.sample = next;
        moving.op = a.op;
        return true;
      } catch {
        moving.sample = undefined;
        return false;
      }
    },
    finish(accept) {
      const m = moving;
      moving = undefined;
      if (!m || stopped) return;
      overlay?.preview();
      if (accept && gesture.valid() && m.at === at() && m.sample) {
        void apply(m.sample, { edit: pose.edit, at: m.at, layer: m.layer }, m.op!, m.at).catch((e) => {
          if (!stopped) { loose(); draw(); report(e); }
        });
      } else {
        pose.pin = m.pin;
        stand.poseEdit(pose.loose?.value);
        overlay?.draw(at(), true);
        if (m.run && valid() && m.at === at() && tl.stopped) tl.stop(false);
      }
    },
  };

  async function begin(selected?: MotionEdit, proposal?: Proposal) {
    offer = proposal;
    if (offer && (!viaAgent() || offer.draft.item !== item || offer.draft.source.clip !== before.clip)) return false;
    const input = stand.editInput(selected?.source.clip ?? before.clip!);
    if (!input || !live()) throw invalid();
    const name = t("{name} copy", { name: selected?.name ?? tl.current?.label ?? before.clip! }).slice(0, 120);
    const next = offer?.draft ?? (selected ? { ...structuredClone(selected), id: nextId(), name } : blank(input, item, name));
    pose = new Pose(next, input, stand);
    cues = cueReview(pose, host, selected, valid);
    if (!await publish(next, offer?.frame ?? tickAt(before.t ?? 0), true)) return false;
    if (offer) {
      pose.tool = "check";
      offer.stop.addEventListener("abort", discard, { once: true });
      recheck = performance.now() + 1500;
    }
    overlay = handles(host, pose, gesture);
    panel.replaceChildren(readout, fields);
    draw();
    return true;
  }

  async function inspect() {
    if (!valid() || reading) return false;
    const request = ++scanning;
    reading = true;
    pose.tool = "check";
    draw();
    try {
      const found = await stand.judged(pose.edit.id);
      // A long inspection can outlive the caller or its edit permission. Recheck before publishing
      // any measurements and keep Accept disabled until the answer is current.
      if (offer && !await verify()) return false;
      if (request !== scanning || !valid()) return false;
      judged = found;
      return true;
    } catch (e) {
      return report(e);
    } finally {
      if (!stopped && request === scanning) { reading = false; draw(); }
    }
  }

  function seek(i: number, bone?: Human) {
    if (!Number.isInteger(i) || i < 0 || i > lastTick(pose.edit)) throw invalid();
    if (bone && pose.body.at.has(bone)) pose.bone = bone;
    if (pose.loose) loose();
    tl.seek(i / FPS);
  }

  function choose(a: Action, i: number) {
    const { op, id, value, range, bone } = a;
    const v = Number(value);
    switch (op) {
      case "tool":
        if (!["pin", "pose", "mix", "check", "file", "fit", "cues"].includes(String(value))) throw invalid();
        pose.tool = value as Tool;
        if (pose.tool === "pin" && !isEnd(pose.bone)) pose.bone = "leftFoot";
        break;
      case "handle": case "bone": {
        const b = bone ?? value as Human;
        if (value === "fk" || value === "pole") break;
        if (!pose.body.at.has(b)) throw invalid();
        if (pose.loose && b !== pose.bone) loose();
        pose.bone = b;
        pose.pin = "";
        break;
      }
      case "goGrip":
        pose.tool = "mix";
        seek(a.frame!);
        break;
      case "goPin": {
        const pin = pose.edit.pins.find((p) => p.id === id);
        if (!pin) throw invalid();
        pose.tool = "pin";
        pose.pin = pin.id;
        seek(firstTick(pin.start), pin.bone);
        break;
      }
      case "toggle":
        if (value !== "world" && value !== "ghost" && value !== "pole" && value !== "trail" && value !== "auto") throw invalid();
        pose[value] = !pose[value];
        break;
      case "option":
        if (id === "finger" || id === "mask" || id === "face" || id === "take") pose[id] = String(value);
        else if (id === "count" && Number.isInteger(v) && v >= 2 && v <= 36001) pose.count = v;
        else if (id === "rate" && v >= 0.01 && v <= 16) pose.rate = v;
        else if ((id === "length" || id === "blend" || id === "start" || id === "end") && Number.isInteger(v) && v >= (id === "length" ? 1 : 0) && v <= 36000) pose[id] = v;
        else throw invalid();
        break;
      case "select":
        if (!range || !range.every(Number.isInteger) || range[0] < 0 || range[1] > lastTick(pose.edit) || range[0] > range[1]) throw invalid();
        pose.selection = { from: range[0], to: range[1], all: !!value };
        break;
      case "clear": pose.selection = null; break;
      case "copy": {
        const l = pose.edit.layers[pose.layer];
        if (!l) throw invalid();
        pose.copied = structuredClone(pose.keys(l, i));
        if (!pose.copied.length) throw new SaidError(t("Select one or more keys."));
        break;
      }
      case "layerSelect":
        if (!pose.edit.layers[v]) throw invalid();
        pose.layer = v;
        pose.selection = null;
        break;
      case "seek": seek(a.frame!, bone); break;
      default: return false;
    }
    return true;
  }

  async function act(args: unknown) {
    if (!valid() || moving || !args || typeof args !== "object") return false;
    const a = args as Action;
    if (offer) {
      if (a.op === "reject") { discard(); return true; }
      if (a.op === "accept") {
        if (reading || !await verify() || !valid() || !offer) return false;
        // Accept puts all the proposed operations on the draft stack together. Keep still belongs to project history.
        const source = blank(pose.base, item, pose.edit.name);
        source.id = pose.edit.id;
        remember({ edit: source, at: Math.min(lastTick(source), tickAt(before.t ?? 0)), layer: 0 });
        offer.stop.removeEventListener("abort", discard);
        offer = undefined;
        draw();
        return true;
      }
      if (a.op !== "seek" && !(a.op === "toggle" && a.value === "ghost")) return false;
    }
    if (candidate) {
      if (a.op === "reject") return rejectCandidate();
      if (a.op === "accept") {
        if (reading) return false;
        remember(candidate.previous);
        candidate = undefined;
        draw();
        return true;
      }
      if (a.op !== "seek" && !(a.op === "toggle" && a.value === "ghost")) return false;
    }
    const old = snapshot(), previous = { pin: pose.pin, layer: pose.layer, selection: pose.selection, bone: pose.bone, tool: pose.tool };
    try {
      if (choose(a, old.at)) {
        // When a number commits on blur, let the browser finish moving Tab or clicking the next button.
        if (a.op !== "option" || typeof a.value !== "number") draw();
        return true;
      }
      tl.stop(true);
      if (a.op.startsWith("fit") && a.op !== "fitKeys" && guide && pose.tool === "fit") {
        if (a.op === "fitCancel") loose();
        else {
          const fitted = await guide.act(a);
          if (!valid() || old.edit !== pose.edit || pose.tool !== "fit") return false;
          if (fitted && at() === fitted.frame) loose(fitted);
        }
        draw();
        return true;
      }
      if (a.op.startsWith("cue") && pose.tool === "cues") {
        const ok = await cues.act(a);
        if (!valid() || pose.edit !== old.edit) return false;
        draw();
        return ok;
      }
      if (delivery && pose.tool === "file" && a.op.startsWith("exchange")) {
        const edit = await delivery.act(a);
        if (!valid() || pose.edit !== old.edit) return false;
        if (edit) return await apply(edit, old, a.op, old.at);
        draw();
        return true;
      }
      if (pose.tool === "pose" && a.op.startsWith("still")) {
        const edit = await posture(pose, old.at, a);
        if (!valid() || pose.edit !== old.edit || at() !== old.at) return false;
        if (!edit) return true;
        const restart = a.op === "stillPose" || a.op === "stillRest";
        const ok = await apply(edit, old, a.op, restart ? 0 : old.at);
        if (ok && restart) {
          pose.selection = null;
          pose.pin = "";
          draw();
        }
        return ok;
      }
      if (["saveEdit", "openEdit", "bind", "rebindEdit"].includes(a.op)) {
        const edit = await localFile(pose, a.op, a.id);
        if (!valid() || pose.edit !== old.edit) return false;
        return edit ? await apply(edit, old, a.op, old.at) : true;
      }
      if (a.op === "correct" && a.frame !== undefined) seek(a.frame, a.bone);
      const i = at();
      const next = change(pose, pose.edit, a.op === "knot" ? a.frame! : i, a);
      return await apply(next, old, a.op, i);
    } catch (e) {
      Object.assign(pose, previous);
      if (live()) { draw(); report(e); }
      return false;
    }
  }

  function keep() {
    if (!valid() || moving || candidate || offer) return false;
    if (pose.loose) return report(new SaidError(t("Key the changed pose before keeping the clip.")));
    try {
      const { edit } = pose, i = at();
      if (!stand.editCurrent(edit)) throw invalid();
      const { undo, redo } = keepStep(edit, cues.chosen());
      redo();
      history.push({ label: t("Keep {name}", { name: edit.name }), undo, redo });
      host.finished();
      if (host.item() === item && tl.pick(edit.id)) tl.seek(i / FPS);
      return true;
    } catch (e) { return report(e); }
  }

  return {
    begin, act, inspect, live, keep,
    async proposed() {
      if (!offer || !valid() || !await inspect() || !valid() || !viaAgent()) return;
      const solved = stand.editResult();
      if (!solved) return;
      const found = judged?.slice(0, 5).map(({ rule, frame, much, limit, unit }) => ({ rule, frame, much, limit, unit }));
      return { request: offer.request, code: "pending_review", from: pose.base.motion.frames.length,
        diff: offer.message.slice(0, 480), remaining: found, ...facts(pose.base, solved.motion, tl.current ?? {}, solved.residuals) };
    },
    each() {
      if (offer && !viaAgent()) return discard();
      if (offer && performance.now() >= recheck && !verifying) {
        recheck = performance.now() + 2000;
        void verify();
      }
      if (!overlay || !valid()) return;
      const i = at();
      if (pose.loose && (pose.loose.frame !== i || !tl.stopped)) loose();
      if (!moving) {
        if (tl.stopped && !dragging()) {
          if (i !== shown) draw();
          else if (i !== readAt) read(i);
        } else if (i !== readAt) read(i);
      }
      overlay.draw(i);
      guide?.each();
    },
    dispose() {
      stopped = true;
      offer?.stop.removeEventListener("abort", discard);
      scanning++;
      if (moving) giveUp();
      stand.cancelEdit();
      stand.clearBody(false);
      if (pose && stand === host.stand()) stand.poseEdit();
      guide?.drop();
      overlay?.drop();
      panel.replaceChildren();
      lanes.hidden = true;
      lanes.replaceChildren();
    },
  };
}
