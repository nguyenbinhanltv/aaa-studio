// A private review of the current motion and camera. No scene state, geometry or screenshots in the report.
import * as T from "three";
import { contactSight, type Sight } from "../../../packages/animation/contact-sight";
import { FPS } from "../../../packages/animation/text";
import { t } from "../lang";
import { saveJson } from "../ui/download";
import { cmd, note, row } from "./fields";
import type { EditHost } from "./open";
import type { Pose } from "./pose";

interface Mark {
  frame: number;
  name: string;
  chain: string;
  mm: number;
  pixel?: [number, number];
  sight?: Sight;
}

export function clearance(p: Pose, host: EditHost, still: () => boolean, refresh: () => void) {
  let result: { edit: Pose["edit"]; still: boolean; width: number; height: number; count: number; hits: Mark[] } | undefined;
  let scanning = false, request = 0, unavailable = false;
  const current = () => result?.edit === p.edit && result.still === still() ? result : undefined;
  const clear = () => { request++; result = undefined; unavailable = false; };

  async function run(same: () => boolean) {
    clear();
    const token = request, edit = p.edit, inPlace = still();
    const count = p.stand.editResult()?.motion.frames.length;
    if (!count || p.loose || !p.stand.secondary()?.guarded) return;
    const { eye, target, times } = host.eye.seen;
    const { width, height } = host.canvas;
    const camera = new T.PerspectiveCamera(30, width / height, 0.01, 1e6);
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const project = width > 0 && height > 0 && !host.eye.lent && times === 1;
    const checks = () => token === request && still() === inPlace && p.tool === "file" && same();
    scanning = true;
    try {
      refresh();
      const sight = new Map<number, Sight>(), clip = new T.Vector3();
      let test: ReturnType<typeof contactSight> | undefined;
      const inspect = (frame: number, actor: T.Object3D, point: T.Vector3) => {
        const { x, y, z } = clip.copy(point).project(camera);
        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= 1) {
          test ??= contactSight(camera);
          sight.set(frame, test(actor, point));
        }
      };
      const contacts = await p.stand.scanSprings(count, checks, project ? inspect : undefined);
      if (!checks()) return;
      if (!contacts) { unavailable = true; return; }
      const hits: Mark[] = contacts.map(({ frame, name, chain, mm, point }) => {
        const mark: Mark = { frame, name, chain, mm };
        if (project) {
          const { x, y, z } = clip.copy(point).project(camera);
          if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= 1) {
            mark.sight = sight.get(frame) ?? "uncertain";
            mark.pixel = [Math.round((x + 1) * (width - 1) / 2), Math.round((1 - y) * (height - 1) / 2)];
          }
        }
        return mark;
      });
      result = { edit, still: inPlace, count, width, height, hits };
    } finally { scanning = false; }
  }

  function fields() {
    if (scanning) return [cmd(t("Cancel scan"), "exchangeStop")];
    const found = current();
    const out: HTMLElement[] = [row(cmd(t("Scan clearance"), "exchangeScan", {}, undefined, !!p.loose),
      found ? cmd(t("Save report"), "exchangeReport") : null)];
    if (unavailable) out.push(note(t("Use a shorter clip or fewer spring joints.")));
    if (found) {
      out.push(note(t("{n} of {all} frames over 0.5 mm. Deepest point per frame. Pixels use the camera at scan start and may be hidden.",
        { n: found.hits.length, all: found.count })));
      if (found.hits.some(h => h.sight)) out.push(note(t("Sight checks the character at the start camera angle. Cutouts and dense surfaces can be uncertain.")));
      for (const hit of [...found.hits].sort((a, b) => b.mm - a.mm).slice(0, 6)) {
        const view = hit.sight === "clear" ? t("Clear sight") : hit.sight === "covered" ? t("Occluded") : hit.sight && t("Uncertain");
        const label = [hit.frame, hit.name, hit.chain, hit.mm + " mm", view, hit.pixel && hit.pixel.join(", ") + " px"]
          .filter((v) => v !== undefined).join(" · ");
        out.push(cmd(label, "seek", { frame: hit.frame }));
      }
    }
    return out;
  }
  function save() {
    const found = current();
    if (!found) return;
    const { still, count, width, height, hits } = found;
    saveJson(p.edit.id + ".clearance.json", { version: 1, fps: FPS, still, count, width, height, hits });
  }
  return { run, clear, fields, save };
}
