// Every action below captures the identity of the comparison shown at click time.
// A different character, another tab or a new model cannot inherit a pending decision.
import { t, when } from "../../lang";
import { button } from "../../ui/button";
import { commands as studio, type Command } from "../../ui/commands";
import { dialog } from "../../ui/dialog";
import { h } from "../../ui/dom";
import { field, textarea } from "../../ui/field";
import { offer } from "../../ui/palette";
import type { Early } from "../api";
import { confirmChecks, finishTools, fittingLinks } from "./finish";
import { markPicture } from "./mark";
import { signal } from "../../ui/store";
import { VIEW_NAMES } from "../steps/marks";
import { byName, choosePictures, evidence, fold, png, pictureFile, pictures, referenceNote, references, slotName, slots, type Slot } from "./pictures";
import { isPart, meshOf, type Review, type Wizard, type WizardApi } from "./types";
import { names } from "./words";

type Actions = {
  api?: WizardApi;
  picture?(): Promise<HTMLCanvasElement>;
  displaying(id: string, at: string, final: boolean): boolean;
  current(): Wizard;
  selected(): Review;
  editing(): boolean;
  feedback(): boolean;
  flush(): Promise<void>;
  refresh(): Promise<void>;
  reread(): Promise<void>;
  change(w: Wizard, body: Record<string, unknown>): Promise<boolean>;
  command(id: string, title: string, enabled: () => boolean, run: Command["run"]): Command;
  ask(title: string, description: string, yes: string): Promise<boolean>;
  toast(text: string): void;
  fail(e: unknown): void;
};
type Answer = { note: string; file?: Blob };

function comment(r: Review, returning: boolean, src?: string): Promise<Answer | undefined> {
  return new Promise(done => {
    const note = textarea({ rows: 4, maxLength: 2000, data: { field: "wizard-note" } });
    let answer: Answer | undefined, file: File | undefined;
    const words = returning ? t("Send back") : t("Save feedback");
    const ok = button({ disabled: true, attrs: { data: { act: "wizard-send" } }, onClick: async () => {
      ok.disabled = true;
      answer = { note: note.value.trim(), file: await marker?.file() ?? file };
      d.close();
    } }, words);
    function has() {
      ok.disabled = !note.value.trim() && !file && !marker?.marked();
      attach.hidden = !!marker?.marked();
      if (marker) marker.root.hidden = !!file;
    }
    const marker = src ? markPicture(src, has) : undefined;
    note.addEventListener("input", has);
    const label = h("span", { class: "text-sm text-dim" });
    const attach = button({ variant: "outline", onClick: async () => {
      const [picked] = await choosePictures();
      if (picked) { file = picked; label.textContent = file.name; has(); }
    } }, t("Attach a marked picture"));
    const heading = words + " · " + names[r.id];
    const d = dialog({ title: heading, name: "wizard-feedback",
      description: t("The next request for this part will include the feedback. It stays with this character."),
      body: [field({ label: t("What needs to change?"), control: note }).root, ...(marker ? [marker.root] : []), attach, label],
      footer: [button({ variant: "outline", onClick: () => d.close() }, t("Cancel")), ok],
      onClose: () => done(answer) });
    d.open();
  });
}

export function reviews(o: Actions) {
  const views = ["front", "left", "right", "back"];
  const angle = signal("front");
  function chooseView(key: unknown) {
    if (typeof key !== "string" || !views.includes(key)) return;
    angle.set(key);
    return studio.run("camera.from." + (key === "back" ? "behind" : key));
  }
  const taking = signal(false);
  const at = (id: string) => o.selected().id === id;
  const ready = () => o.editing() && (at("preview") || at("fitting"));
  const canSubmit = () => o.editing() && (at("ideation") || at("preview")) && o.selected().submit;
  const canCapture = () => o.editing() && !taking.peek() && !at("ideation") && !at("preview") && o.selected().submit;
  const upload = async (w: Wizard, blob: Blob) => (await o.api!.upload(w.character, blob)).picture;
  async function addReference() {
    const w = o.current();
    try {
      const [file] = await choosePictures();
      if (!file) return;
      await pictureFile(file);
      await o.reread();
      const latest = o.current();
      if (w.character !== latest?.character) return;
      const note = await referenceNote(file);
      if (note === null) return;
      return o.change(latest, { action: "reference", note, picture: await upload(w, file) });
    } catch (e) { o.fail(e); }
  }
  async function removeReference(hash: unknown) {
    const w = o.current();
    if (!w.references.some(r => r.picture === hash)) return;
    if (await o.ask(t("Remove this reference?"), t("The idea and all work based on it will need another review."), t("Remove"))) {
      return o.change(w, { action: "remove-reference", picture: hash });
    }
  }
  async function images(slot?: Slot) {
    const w = o.current();
    try {
      const files = await choosePictures(!slot);
      if (!files.length) return;
      const keys = files.map(f => slot ?? byName(f));
      if (keys.some(key => !key) || new Set(keys).size !== keys.length) return o.toast(t("Choose each view once. Name the files after the views, or choose one picture at a time."));
      if ((w.images || w.guides) && !await o.ask(t("Import these pictures?"), t("The corresponding views and their marks will be replaced. Check these views · {views}", { views: keys.map(k => slotName(k!)).join(", ") }), t("Import"))) return;
      await o.flush();
      const list = [];
      for (const [i, f] of files.entries()) {
        const picture = await upload(w, await pictureFile(f, true));
        list.push({ slot: keys[i], picture });
      }
      if (await o.change(w, { action: "images", slots: list })) {
        await o.refresh();
        o.toast(t("Imported {n} pictures.", { n: list.length }));
        return true;
      }
    } catch (e) { o.fail(e); }
  }
  async function submit() {
    const w = o.current(), r = o.selected();
    await o.flush();
    await o.reread();
    const latest = o.current();
    if (latest?.character !== w.character || o.selected().id !== r.id) return;
    return o.change(latest, { action: "submit", node: r.id });
  }
  async function capture() {
    const w = o.current(), r = o.selected(), view = angle.peek();
    // Flushing edits and rendering the frame both yield. The selected
    // reference must still be the one that was in view when capture began.
    const showing = () => o.editing() && o.selected()?.id === r.id && angle.peek() === view && o.displaying(w.character, w.updatedAt, r.id === "result");
    const wait = t("Open the current model and wait for it to finish loading and saving before taking a picture.");
    taking.set(true);
    try {
      await o.flush();
      if (!o.picture || !showing()) return o.toast(wait);
      const snapshot = await png(await o.picture());
      if (!showing()) return o.toast(wait);
      const picture = await upload(w, snapshot);
      if (!showing()) return o.toast(wait);
      return o.change(w, { action: "submit", node: r.id, picture, view });
    } catch (e) { o.fail(e); }
    finally { taking.set(false); }
  }

  async function approve() {
    const w = o.current(), r = o.selected();
    if (!r.approve || !r.comparison) return;
    let checks;
    if (r.id === "fitting" || r.id === "result") {
      if (!await confirmChecks(r.id)) return;
      checks = true;
    } else if (!await o.ask(t("Approve {name}?", { name: names[r.id] }), t("This decision applies only to the comparison on view."), t("Approve"))) return;
    return o.change(w, { action: "approve", node: r.id, comparison: r.comparison.id, checks });
  }
  async function feedback(returning: boolean) {
    const w = o.current(), r = o.selected();
    try {
      const snapshot = r.id !== "preview" && r.comparison?.picture;
      const answer = await comment(r, returning, snapshot ? o.api!.picture(w.character, snapshot) : undefined);
      if (!answer) return;
      const { file, note } = answer;
      const picture = file && await upload(w, file instanceof File ? await pictureFile(file) : file);
      return o.change(w, { action: returning ? "reject" : "feedback", node: r.id, comparison: r.comparison?.id, picture, note });
    } catch (e) { o.fail(e); }
  }

  offer("wizard.angle", () => views.map(key => ({ label: VIEW_NAMES[key], args: key })));
  offer("wizard.image", () => slots.map(k => ({ label: slotName(k), args: k })));
  offer("wizard.removeReference", () => (o.current()?.references ?? []).map((r, i) => ({ label: t("Reference {n}", { n: i + 1 }), args: r.picture })));
  const { command } = o;
  const commands = [
    command("reference", t("Add reference"), () => o.editing() && at("ideation") && o.current().references.length < 12, addReference),
    command("removeReference", t("Remove a reference"), () => o.editing() && at("ideation") && !!o.current().references.length, removeReference),
    command("image", t("Choose a picture for a view"), ready, k => slots.includes(k as Slot) && images(k as Slot)),
    command("import", t("Import named pictures"), ready, () => images()),
    command("angle", t("Choose a comparison view"), () => !taking.peek() && o.feedback() && isPart(o.selected().id) && o.current().assembled, chooseView),
    command("capture", t("Capture for review"), canCapture, capture),
    command("submit", t("Submit for review"), canSubmit, submit),
    command("approve", t("Approve"), () => o.editing() && o.selected().approve, approve),
    command("reject", t("Send back"), () => o.editing() && o.selected().reject, () => feedback(true)),
    command("feedback", t("Give feedback"), o.feedback, () => feedback(false)),
  ];
  function fill(tools: HTMLElement, w: Wizard, r: Review, data: Early | null, off: boolean) {
    const url = (key: string) => o.api!.picture(w.character, key);
    const c = r.comparison, previous = r.previous;
    const deciding = r.approve || r.approved;
    const row = h("div", { class: "wz-actions", data: { hook: "wizard-decide" } });
    if (r.id === "fitting" || r.id === "result") tools.append(fittingLinks(w, r.id === "result"));
    if (r.id === "result") tools.append(finishTools(w, off));
    if (r.id === "ideation") tools.append(references(w, url, off));
    if (r.id === "preview" || r.id === "fitting") tools.append(pictures(w, r, data, url, off));
    if (isPart(r.id)) {
      const part = meshOf(r.id);
      const refs = w.nodes.preview.comparison?.pictures ?? {};
      const key = part + "-" + angle();
      const choices = h("div", { class: "wz-angles", role: "group", "aria-label": t("Choose a comparison view") },
        views.map(v => button({ cmd: "wizard.angle", args: v, variant: "bare", disabled: w.paused || taking(), label: t("Compare from {view}", { view: VIEW_NAMES[v] }),
          attrs: { class: "wz-angle", "aria-pressed": String(v === angle()), data: { wizardAngle: v } } }, VIEW_NAMES[v])));
      tools.append(h("p", { class: "text-xs text-dim" }, part === "head"
        ? t("Head and hair share one mesh. Rebuilding it can reopen both reviews.")
        : t("Body and clothing share one mesh. Rebuilding it can reopen both reviews.")));
      if (w.assembled && refs[key]) {
        const pair = h("div", { class: "wz-proof", data: { hook: "wizard-proof" } });
        const fixed = c?.reference;
        pair.append(h("div", null, evidence(url(refs[key].picture), slotName(key as Slot)), h("span", { class: "text-xs" }, t("Approved view"))));
        if (c) {
          const label = c.key === r.key ? t("Submitted comparison") : t("Previous comparison");
          pair.append(h("div", null, evidence(url(c.picture), label, fixed && url(fixed.picture), fixed && slotName(fixed.slot as Slot)),
            h("span", { class: "text-xs" }, fixed ? label + " · " + slotName(fixed.slot as Slot) : label)));
        }
        tools.append(choices, pair);
        if (!deciding && !r.bind) tools.append(h("p", { class: "text-xs text-dim" }, t("Choose a view to turn the assembly. Adjust the framing, then capture it.")));
      } else if (!w.assembled && !r.needs.length) {
        tools.append(h("p", { class: "text-sm text-dim" }, w.candidates
          ? t("Check both meshes. Ask for materials and assembly to review the four parts.")
          : t("Build both meshes from the eight pictures or select your FBX files in Images.")));
      }
    }
    if (c && r.id !== "preview" && !isPart(r.id)) {
      const label = c.key === r.key ? t("Submitted comparison") : t("Previous comparison");
      tools.append(h("div", { class: "wz-ref" }, evidence(url(c.picture), label, previous && url(previous.picture)),
        h("span", { class: "text-xs text-dim" }, label, " · ", when(new Date(c.at), { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }))));
    }
    if (r.feedback.length) {
      const notes = r.feedback.slice().reverse().map(f => h("div", { class: "wz-note" },
        h("span", { class: "text-xs text-dim" }, when(new Date(f.at), { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })),
        f.note ? h("p", { class: "text-sm" }, f.note) : null,
        f.picture ? evidence(url(f.picture), t("Marked picture")) : null));
      tools.append(fold(t("Feedback · {n}", { n: notes.length }), r.status === "rejected", ...notes));
    }
    if (!deciding && (r.id === "ideation" || r.id === "preview")) row.append(button({ cmd: "wizard.submit", size: "sm", disabled: off || !r.submit }, t("Submit for review")));
    if (!deciding && !["preview", "ideation"].includes(r.id) && r.ready && !r.bind) {
      row.append(button({ cmd: "wizard.capture", size: "sm", disabled: off || !r.submit || taking() }, t("Capture for review")));
    }
    if (r.approve) row.append(button({ cmd: "wizard.approve", size: "sm", disabled: off }, t("Approve")));
    if (r.reject) row.append(button({ cmd: "wizard.reject", size: "sm", variant: "outline", disabled: off }, t("Send back")));
    row.append(button({ cmd: "wizard.feedback", variant: "outline", size: "sm", disabled: w.paused }, t("Give feedback")));
    tools.append(row);
  }
  return { commands, fill, chooseView };
}
