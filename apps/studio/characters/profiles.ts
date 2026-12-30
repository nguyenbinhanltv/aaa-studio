// Live on just the chosen VRM and its current material. Changing a model revision leaves earlier profiles intact.
import type * as T from "three";
import type { VRM } from "@pixiv/three-vrm";
import { t } from "../lang";
import { masks, roles, type Look } from "../project/actor-look";
import { canStyle, changeLook, lookId, looks, onLooks, validLook } from "../project/looks";
import { onlyLook } from "../project/shared";
import { scanMaterials, type MaterialEntry } from "../shaderkeys";
import { button, offWhy } from "../ui/button";
import { commands } from "../ui/commands";
import { h } from "../ui/dom";
import { numberField, pressed } from "../ui/field";
import { history } from "../ui/history";
import { select } from "../ui/select";
import { profileComparison } from "./profile-comparison";
import { eyeProfile } from "./eyelids";
import { accent, supported } from "./stylize";

export interface Actor { vrm: VRM; id: string; revision: string }
const surfaces = {
  skin: t("Skin"), cloth: t("Cloth"), hair: t("Hair"), metal: t("Metal"), eye: t("Iris"),
};
const boundaries = {
  material: t("Whole material"), red: t("Vertex red"), iris: t("Circle in UV0"),
};
const initial = (actor: Actor, material: string): Look => ({
  version: 1, item: actor.id, revision: actor.revision, material,
  role: "cloth", mask: "material", shade: 0, gloss: 0, rim: 0, line: 0, profile: 75, back: 30,
  u: 50, v: 50, radius: 50, blink: 0, gaze: 0,
});

export function profiles(scene: T.Scene, who: () => Actor | null, roots: () => readonly T.Object3D[]) {
  const cache = new WeakMap<T.Material, ReturnType<typeof accent>>();
  const mounted = new Set<ReturnType<typeof accent>>();
  const fields = h("div", { class: "flex min-w-0 flex-col gap-2 pt-2" });
  const name = t("Character material profile");
  const root = h("details", { hidden: true, class: "min-w-0", data: { hook: "actor-profile" } }, h("summary", null, name), fields);
  let editing: MaterialEntry | undefined;
  let working: Look | undefined, previous: Look | undefined, id = "";
  let actor: VRM | undefined, prior: MaterialEntry[] | undefined, original = false, dirty = true;
  let staged = false;
  let kept = looks();
  const buttonFor = (text: string, args: string) => button({ cmd: "shader.profile", args, size: "sm", variant: "outline" }, text);
  const comparison = profileComparison(buttonFor);
  const keep = buttonFor(t("Keep profile"), "save");
  const remove = buttonFor(t("Remove profile"), "remove");
  const plain = buttonFor(t("Original material"), "original");

  function apply(before = false) {
    if (!actor && !dirty && !kept.length && !working) return;
    const owner = who(), vrm = owner?.vrm;
    if (actor !== vrm) {
      if (actor) eyeProfile(actor, []);
      actor = vrm;
      prior = undefined;
      dirty = true;
      if (editing) selectEntry();
    }
    if (!dirty && before === wasBefore) return;
    dirty = false;
    wasBefore = before;
    for (const stop of mounted) stop();
    mounted.clear();
    if (!vrm || !owner) return;
    const active = kept.filter((p) => p.item === owner.id && p.revision === owner.revision && lookId(p) !== id);
    if (working && (staged || previous) && !original && working.item === owner.id && working.revision === owner.revision) active.push(working);
    if (before) active.length = 0;
    const applied: Look[] = [];
    if (active.length) {
      prior ??= scanMaterials(scene, true, roots()).filter((e) => e.ofItem);
      for (const p of active) {
        const entry = prior.find((e) => e.key === p.material);
        if (!entry || !supported(entry.material)) continue;
        for (const m of [entry.material, ...entry.outlines]) {
          if (!supported(m)) continue;
          let set = cache.get(m);
          if (!set) { set = accent(m, vrm); cache.set(m, set); }
          set(p);
          mounted.add(set);
        }
        applied.push(p);
      }
    }
    eyeProfile(vrm, applied);
  }
  let wasBefore = false;
  const can = () => canStyle() && !onlyLook();
  function selectEntry(entry?: MaterialEntry, force = false) {
    const current = entry?.ofItem && supported(entry.material) && can() ? who() : null;
    if (!entry || !current) {
      if (working) dirty = true;
      original = false;
      id = "";
      working = previous = editing = undefined;
      comparison.clear();
      root.hidden = true;
      fields.replaceChildren();
      return;
    }
    const base = initial(current, entry.key), key = lookId(base);
    if (!force && key === id && editing?.material === entry.material) return;
    comparison.clear();
    if (actor !== current.vrm) {
      if (actor) eyeProfile(actor, []);
      actor = current.vrm;
      prior = undefined;
    }
    id = key;
    editing = entry;
    previous = kept.find((p) => lookId(p) === id);
    working = { ...(previous ?? base) };
    staged = false;
    original = false;
    dirty = true;
    root.hidden = false;
    draw();
  }
  const different = () => JSON.stringify(working) !== JSON.stringify(previous);
  function buttons() {
    pressed(plain, original);
    offWhy(keep, !different() && t("This profile is already saved."));
    offWhy(remove, !previous && t("There is no saved profile here."));
  }
  function trial(patch: Partial<Look>) {
    if (!working || !can()) return false;
    const p = { ...working, ...patch };
    if (!validLook(p) || lookId(p) !== id) return false;
    const again = p.role !== working.role || p.mask !== working.mask;
    comparison.clear();
    working = p;
    staged = true;
    original = false;
    dirty = true;
    if (again) draw();
    else buttons();
    return true;
  }
  function draw() {
    if (!working) return;
    const focus = Array.from(fields.querySelectorAll("select")).indexOf(document.activeElement as HTMLSelectElement);
    const p = working;
    const role = select({ label: t("Surface"), size: "sm", value: p.role,
      options: roles.map((value) => ({ value, label: surfaces[value] })), onChange: (v) => trial({ role: v as Look["role"] }) });
    const mask = select({ label: t("Mask"), size: "sm", value: p.mask,
      options: masks.map((value) => ({ value, label: boundaries[value] })), onChange: (v) => trial({ mask: v as Look["mask"] }) });
    const value = (key: keyof Look, label: string, min = 0, max = 100, unit = "%") =>
      numberField({ label, class: "ui-numfield min-w-0", value: Number(p[key]), min, max, step: key === "line" ? 0.25 : 1, unit,
        onInput: (v) => trial({ [key]: v }), attrs: { data: { cmd: "shader.profile" } } }).root;
    const eyes = p.role === "eye";
    fields.replaceChildren(
      h("div", { class: "flex flex-wrap gap-2" }, role.root, mask.root),
      value("shade", t("Light balance"), -100), value("gloss", t("Highlight")), value("rim", t("Rim light")),
      ...(editing?.outlines.length ? [value("line", t("Outline"), 0, 8, "px")] : []),
      value("profile", t("Side strength")), value("back", t("Back strength")),
      ...(eyes || p.mask === "iris" ? [value("u", "U"), value("v", "V"), value("radius", t("Radius"), 1)] : []),
      ...(eyes ? [value("blink", t("Blink")), value("gaze", t("Gaze"))] : []),
      h("p", { class: "m-0 text-xs leading-relaxed text-dim" }, t("Missing masks use the original material. Existing eye keys take priority. This look stays on this computer with this model version.")),
      h("div", { class: "flex flex-wrap gap-1" }, plain, keep, remove, buttonFor(t("Revert"), "discard")), comparison.root);
    buttons();
    if (focus >= 0) [role, mask][focus]?.select.focus({ preventScroll: true });
  }
  onLooks(() => {
    kept = looks();
    dirty = true;
    // Never advance the expected value beneath an in-progress local adjustment.
    if (editing && (!staged || !can())) selectEntry(editing, true);
  });
  commands.add({
    id: "shader.profile", title: name, group: "Shader",
    enabled: () => !!working && can(),
    why: () => !working || !can() ? t("Select an MToon material on a local VRM.") : undefined,
    run(action) {
      const now = who();
      if (!now || !working || !editing || now.vrm !== actor || !can()) return false;
      if (!action) { root.open = true; root.scrollIntoView({ block: "nearest" }); return true; }
      if (typeof action === "string" && action.startsWith("compare")) return comparison.run(action, working, now.vrm.scene, editing.material);
      if (action === "state") return { draft: { ...working }, saved: previous && { ...previous }, original };
      if (typeof action === "object") {
        const ok = trial(action);
        if (ok) draw();
        return ok;
      }
      if (action === "original") { original = !original; dirty = true; buttons(); return true; }
      if (action === "discard") { selectEntry(editing, true); return true; }
      if (action !== "save" && action !== "remove") return false;
      const key = id, from = previous ?? null, to = action === "save" ? working : null;
      if ((!different() && to) || (!from && !to)) return false;
      const redo = () => changeLook(key, to, from), undo = () => changeLook(key, from, to);
      redo();
      // Successful compare-and-swap, including removal of a profile with a live preview.
      if (editing && key === id) selectEntry(editing, true);
      history.push({ label: name, undo, redo });
      return true;
    },
  });
  return { root, apply, selectEntry };
}
