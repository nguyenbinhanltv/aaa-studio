// A program can offer only bounded, typed changes. Interpret the same actions as the human inspector
// on a detached pose, then solve and present the entire proposal as one trial.
import { ENDS, lastTick, validEdit, type MotionEdit, type Point } from "../../../packages/animation/edit";
import { fitPose } from "../../../packages/animation/fit";
import { isJson } from "../../../packages/animation/glb";
import { HUMANS } from "../../../packages/animation/human";
import { revisionOf } from "../../../packages/animation/identity";
import { readSkeletons } from "../../../packages/animation/landmarks";
import { agentWorks, openToAgents } from "../agent/state";
import { t } from "../lang";
import { agentWork } from "../project/session";
import { activeProject } from "../project/storage";
import { change } from "./actions";
import type { EditHost } from "./open";
import { blank, Pose, type Stand } from "./pose";
import { allowedSource, versionOf } from "./report";

export interface Proposal {
  draft: MotionEdit;
  request: string;
  frame: number;
  message: string;
  stop: AbortSignal;
}

type Code = "invalid" | "range" | "missing_bone" | "stale" | "permission" | "busy" | "too_large" | "cancelled" | "reused";
class Rejected extends Error {
  constructor(readonly code: Code) { super(code); }
}
function requireThat(ok: unknown, code: Code = "invalid"): asserts ok {
  if (!ok) throw new Rejected(code);
}
const shape = (s: Record<string, unknown>, keys: string) => requireThat(Object.keys(s).every((k) => keys.split(" ").includes(k)));
const vector = (v: unknown, bound: number): Point => {
  requireThat(Array.isArray(v) && v.length === 3 && v.every((x) => Number.isFinite(x) && Math.abs(x) <= bound), "range");
  return v.slice() as Point;
};
const frame = (v: unknown, last: number) => {
  requireThat(typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= last, "range");
  return v;
};
const limit = 3600;
export function permitted(edit: MotionEdit) {
  return openToAgents.peek() && allowedSource(edit.item, edit.source.clip) &&
    (edit.poseSources ?? []).every((o) => allowedSource(edit.item, o.clip)) &&
    edit.layers.every((l) => !l.from || allowedSource(edit.item, l.from.clip));
}
export async function authorized(edit: MotionEdit) {
  return permitted(edit) && (await agentWork().catch(() => undefined))?.may === "edit" && permitted(edit);
}

function compute(host: EditHost, who: Stand, data: Record<string, unknown>, signal: AbortSignal): Proposal {
  const { request, project, item, clip, revision, changes } = data;
  shape(data, "request project item clip revision changes");
  requireThat(typeof request === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(request));
  requireThat(typeof item === "string" && typeof clip === "string" && item === host.item() &&
    project === activeProject() && clip === host.tl()?.clip && allowedSource(item, clip), "permission");
  requireThat(Array.isArray(changes) && changes.length > 0 && changes.length <= 8, "too_large");
  const input = who.editInput(clip);
  requireThat(input && versionOf(item, input) === revision, "stale");
  requireThat(input.motion.frames.length <= limit + 1, "too_large");
  let draft = blank(input, item, t("Proposed motion"));
  const p = new Pose(draft, input, who), message: string[] = [];
  let first = -1;
  for (const c of changes) {
    requireThat(isJson(c));
    const end = lastTick(draft), i = frame(c.frame, end - 1);
    if (first < 0) first = i;
    const range = (): [number, number] => {
      const to = frame(c.to, end);
      requireThat(i < to, "range");
      return [i, to];
    };
    switch (c.op) {
      case "pin": {
        shape(c, "op frame to bone target floor");
        const bone = ENDS.find((b) => c.bone === b);
        requireThat(bone && p.body.at.has(bone), "missing_bone");
        const [, to] = range();
        p.bone = bone;
        p.length = to - i;
        requireThat(c.floor === undefined || c.floor === true && bone.endsWith("Foot") && c.target === undefined);
        const target = c.target === undefined ? p.target(i).target : vector(c.target, 10);
        if (c.floor) target[1] = 0;
        draft = change(p, draft, i, { op: "pin", point: target });
        message.push(bone + " · F" + i + "–" + (to - 1) + " · " + target.map((x) => x.toFixed(3)).join(", ") + " m");
        break;
      }
      case "offset": {
        shape(c, "op frame to metres fade");
        const r = range(), point = vector(c.metres, 0.5);
        const fade = frame(c.fade ?? 0, Math.floor((r[1] - i) / 2));
        draft = change(p, draft, i, { op: "offset", range: r, point, value: fade });
        message.push(t("Offset") + " · F" + i + "–" + (r[1] - 1) + " · " + point.join(", ") + " m");
        break;
      }
      case "retime": {
        shape(c, "op frame to rate");
        requireThat(typeof c.rate === "number" && c.rate >= 0.25 && c.rate <= 4, "range");
        [p.start, p.end] = range();
        p.rate = c.rate;
        draft = change(p, draft, i, { op: "speed" });
        message.push("F" + i + "–" + p.end + " · " + p.rate + "×");
        break;
      }
      case "layer": {
        shape(c, "op frame to clip mask weight");
        requireThat(typeof c.clip === "string" && allowedSource(item, c.clip), "permission");
        requireThat(typeof c.mask === "string" && ["all", "upper", "lower", "arms", "hands"].includes(c.mask));
        requireThat(typeof c.weight === "number" && c.weight >= 0 && c.weight <= 1, "range");
        p.take = c.clip;
        p.mask = c.mask;
        const [, to] = range();
        requireThat(p.input(c.clip).motion.frames.length <= limit + 1, "too_large");
        p.blend = Math.min(6, Math.floor((to - i) / 2));
        draft = change(p, draft, i, { op: "take" });
        draft = change(p, draft, i, { op: "layer", layer: { end: to / 60, weight: c.weight } });
        message.push(c.clip + " · " + c.mask + " · " + Math.round(100 * c.weight) + "% · F" + i + "–" + (to - 1));
        break;
      }
      case "fit": {
        shape(c, "op frame views");
        requireThat(Array.isArray(c.views) && c.views.length >= 1 && c.views.length <= 2);
        const views = c.views.map((v) => {
          requireThat(isJson(v) && Array.isArray(v.people) && v.people.length === 1);
          shape(v, "version canvas_width canvas_height normalized people");
          requireThat(v.version === undefined || v.version === 1.3);
          requireThat(v.normalized === undefined || typeof v.normalized === "boolean");
          const person = v.people[0];
          requireThat(isJson(person));
          shape(person, "pose_keypoints_2d hand_left_keypoints_2d hand_right_keypoints_2d studio_camera studio_depths");
          // Accept exactly the calibrated landmarks our own OpenPose writer includes. No image or path.
          if (person.studio_camera !== undefined) {
            requireThat(isJson(person.studio_camera));
            shape(person.studio_camera, "yaw scale cx cy");
          }
          if (person.studio_depths !== undefined) {
            requireThat(isJson(person.studio_depths));
            shape(person.studio_depths, HUMANS.join(" "));
            requireThat(Object.values(person.studio_depths).every((z) => typeof z === "number" && Math.abs(z) <= 10), "range");
          }
          return readSkeletons(v, p.body.at.get("head")!.y + 0.16 * p.body.k)[0];
        });
        const fitted = fitPose(p.body, p.frame(i), views);
        p.layer = 0;
        draft = change(p, draft, i, { op: "fitKeys", keys: p.poseKeys(draft, i, [...p.body.at.keys()], fitted.frame) });
        message.push(t("Fit pose") + " · F" + i + " · " + views.length);
        break;
      }
      default: throw new Rejected("invalid");
    }
    requireThat(validEdit(draft) && lastTick(draft) <= limit, "range");
    p.edit = draft;
    p.program = p.compile(draft);
  }
  return { draft, frame: Math.min(first, lastTick(draft)), request, message: message.join(" · "), stop: signal };
}

export function proposals(host: EditHost, show: (offer: Proposal) => Promise<unknown>) {
  const seen = new Map<string, string>();
  let working = false;
  return async (value: unknown) => {
    if (working) return { code: "busy" };
    working = true;
    try {
      requireThat(openToAgents.peek() && agentWorks.peek(), "permission");
      requireThat(isJson(value) && isJson(value.input) && value.stop instanceof AbortSignal);
      const { input, stop } = value;
      const bytes = new TextEncoder().encode(JSON.stringify(input));
      requireThat(bytes.byteLength <= 16384 && typeof input.request === "string", "too_large");
      const key = revisionOf(bytes), known = seen.get(input.request);
      if (known) {
        requireThat(known === key, "reused");
        return { request: input.request, code: "already_reviewed" };
      }
      requireThat(seen.size < 128, "too_large");
      const stand = host.stand();
      requireThat(stand && host.active(), "busy");
      const offer = compute(host, stand, input, stop);
      requireThat(await authorized(offer.draft), "permission");
      requireThat(!stop.aborted && stand === host.stand() && host.tl()?.clip === offer.draft.source.clip, "cancelled");
      const answer = await show(offer);
      requireThat(answer && !stop.aborted, "cancelled");
      seen.set(input.request, key);
      return answer;
    } catch (e) { return { code: e instanceof Rejected ? e.code : "invalid" }; }
    finally { working = false; }
  };
}
