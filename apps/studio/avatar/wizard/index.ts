// The graph is a view of the chosen character. The inspector and every production tool
// continue to belong to the workshop, including its single stage and its request flow.
import { t } from "../../lang";
import { button, TOOL } from "../../ui/button";
import { commands, type Command } from "../../ui/commands";
import { h, keepFocus } from "../../ui/dom";
import { icon } from "../../ui/icons";
import { offer } from "../../ui/palette";
import { computed, effect, poll, signal, type Read } from "../../ui/store";
import { AvatarError, errorWords, isAbort, type AvatarApi, type Early, type Request } from "../api";
import { STAGE_WORDS, placeIndex, placeName, type Place, type StepId, type KindId } from "../steps";
import { evidence } from "./pictures";
import { reviews } from "./reviews";
import { wizardGraph } from "./graph";
import { nodes, isPart, meshOf, type NodeId, type OpenVersion, type Review, type Wizard } from "./types";
import { guide, names, status } from "./words";
import "./wizard.css";

type Mode = "steps" | "graph" | "detail";
type Options = {
  api: AvatarApi;
  chosenId: Read<string | null>;
  updatedAt: Read<string | null>;
  place: Read<Place | null>;
  view: Read<Place | null>;
  request: Read<Request | null>;
  shown: Read<boolean>;
  viewport: HTMLElement;
  pane: HTMLElement;
  nav: HTMLElement;
  frame: HTMLElement;
  start: HTMLElement;
  notice: HTMLElement;
  create(): Promise<unknown>;
  ask(title: string, description: string, yes: string): Promise<boolean>;
  toast(text: string, options?: { error?: boolean }): void;
  refresh(): Promise<void>;
  flush(): Promise<void>;
  picture?(): Promise<HTMLCanvasElement>;
  openVersion?: OpenVersion;
  displaying(id: string, at: string, final: boolean): boolean;
  goStep(p: Place): boolean;
  remake(from: StepId): Promise<string | undefined>;
  now(): void;
};

function destination(id: NodeId, current: Place): Place {
  const step = id === "ideation" ? "source" : id === "preview" ? "images" : id === "result" ? current : "proportion";
  return placeIndex(step) > placeIndex(current) ? current : step;
}

function revisit(id: NodeId, place: Place) {
  const step = isPart(id) ? "candidates" : id === "ideation" ? "source" : id === "preview" ? "images" : id === "fitting" ? "proportion" : "expressions";
  return placeIndex(step) < placeIndex(place) ? step : null;
}

export function characterWizard(o: Options) {
  const api = document.documentElement.dataset.hosted === undefined ? o.api.wizard : undefined;
  const graph = wizardGraph();
  const title = h("h3", { class: "av-pane-title", tabIndex: -1 });
  const state = h("span", { class: "text-xs text-dim", "aria-live": "polite" });
  const explain = h("p", { class: "text-sm text-dim" });
  const tools = h("div", { class: "wz-detail" });
  const actions = h("div", { class: "wz-actions" });
  const review = h("section", { class: "wz-pane border-b border-line pb-3 mb-3", data: { hook: "wizard-review" }, hidden: true },
    h("div", { class: "flex items-center justify-between gap-2" }, title, state), explain, tools, actions);
  const classic = o.pane.firstElementChild as HTMLElement;
  const openLabel = h("span", null, t("Wizard"));
  const open = button({ variant: "bare", cmd: "wizard.open", attrs: { class: TOOL, title: t("Open Wizard") } }, icon("grid"), openLabel);
  const start = button({ variant: "outline", cmd: "wizard.new" }, icon("grid"), t("New Wizard"));
  if (api) {
    o.nav.firstElementChild!.append(open);
    o.start.firstElementChild!.append(start);
    o.viewport.append(graph.root);
    o.pane.prepend(review);
  }

  const placeOnScreen = signal<Place | null>(null);
  effect(() => placeOnScreen.set(o.place()));
  const mode = signal<Mode>("steps"), selected = signal<NodeId>("ideation");
  const current = signal<Wizard | null>(null, (a, b) => JSON.stringify(a) === JSON.stringify(b));
  const early = signal<Early | null>(null);
  const busy = signal(false);
  const active = computed(() => !!current()?.active && o.shown() && current()?.character === o.chosenId());
  const covered = computed(() => active() && mode() === "graph");
  const node = () => current.peek()?.nodes[selected.peek()];
  const local = () => !!api && o.shown.peek();
  const ownRequest = signal(false);
  effect(() => ownRequest.set(o.request()?.characterId === o.chosenId()));
  const requestStatus = computed(() => {
    const job = o.request();
    if (!job) return t("No active request");
    if (job.characterId !== o.chosenId()) return t("Busy with another character");
    return job.stale ? status.overdue : STAGE_WORDS[job.stage];
  });
  const waiting = () => o.request.peek()?.characterId === o.chosenId.peek();
  const writable = () => active.peek() && !busy.peek() && !current.peek()?.paused;
  const picture = (w: Wizard, hash: string) => api!.picture(w.character, hash);
  const fail = (e: unknown) => {
    if (!isAbort(e)) o.toast(errorWords(e), { error: true });
  };
  // One outstanding read. Changing characters discards an old answer even if the
  // user switches back again before the server replies.
  let owner: string | null = null, turn = 0, earlyAt = "";
  async function read(signal: AbortSignal) {
    const id = o.chosenId.peek(), at = turn;
    if (!api || !id || !o.shown.peek()) return;
    try {
      const w = await api.read(id, { signal });
      if (signal.aborted || at !== turn || id !== o.chosenId.peek()) return;
      const first = owner !== id;
      owner = id;
      current.set(w.exists ? w : null);
      if (!w.active) return void mode.set("steps");
      if (first) {
        selected.set(w.next);
        mode.set("graph");
        graph.fit();
      }
      if (w.updatedAt !== earlyAt || !early.peek()) {
        const data = await o.api.getEarly(id, { signal });
        if (signal.aborted || at !== turn || id !== o.chosenId.peek()) return;
        earlyAt = w.updatedAt;
        early.set(data);
      }
    } catch (e) {
      if (!signal.aborted && at === turn && owner !== id) fail(e);
      return false;
    }
  }
  const auto = poll(computed(() => active()), read, { ms: 2000, max: 16000, timeout: 10000, reason: () => new AvatarError("timeout") });
  effect(() => {
    const id = o.chosenId();
    if (!o.shown() || !api) return;
    if (id !== owner) {
      turn++;
      owner = null;
      mode.set("steps");
      current.set(null);
      early.set(null);
      if (id) void auto.now();
    }
  });

  // A change made by an existing step (including a source upload) need not wait
  // for the next regular poll before the user can review it.
  let lastRead = "";
  effect(() => {
    const stamp = o.updatedAt(), id = o.chosenId();
    if (active() && stamp && id + stamp !== lastRead) {
      lastRead = id + stamp;
      if (current.peek()?.updatedAt !== stamp) void auto.now();
    }
  });

  async function change(w: Wizard, body: Record<string, unknown>) {
    if (!api || busy.peek() || o.chosenId.peek() !== w.character) return false;
    busy.set(true);
    try {
      await api.change(w.character, { revision: w.revision, ...body });
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      await auto.now();
      busy.set(false);
    }
  }
  function focus(id: NodeId) {
    requestAnimationFrame(() => {
      if (covered.peek()) graph.focus(id);
      else if (mode.peek() === "detail") title.focus();
    });
  }
  async function show(make = false) {
    if (!api) return fail(new AvatarError("hosted"));
    if (busy.peek()) return;
    busy.set(true);
    try {
      const id = make ? await o.create() : o.chosenId.peek();
      if (typeof id !== "string" || id !== o.chosenId.peek()) return;
      const w = await api.read(id);
      if (!w.active) {
        if (!make && !await o.ask(t("Use the Wizard for this character?"), t("The Wizard adds review steps to the current work. You can leave it and keep all production files."), t("Open Wizard"))) return;
        if (id !== o.chosenId.peek()) return;
        await api.change(id, w.exists ? { action: "resume", revision: w.revision } : { action: "start" });
      }
      await auto.now();
      if (id !== o.chosenId.peek() || !active.peek()) return;
      if (!w.active) selected.set(current.peek()!.next);
      mode.set("graph");
      focus(selected.peek());
      return true;
    } catch (e) { fail(e); }
    finally { busy.set(false); }
  }
  async function visit(key: unknown) {
    const id = key as NodeId, place = o.place.peek();
    if (!nodes.includes(id) || !active.peek() || !place) return;
    selected.set(id);
    const r = node()!;
    if (!r.needs.length) {
      o.now();
      o.goStep(destination(id, place));
      mode.set("detail");
    } else mode.set("graph");
    await commands.run("ui.show", "tab:step");
    if (r.needs.length) title.focus();
    else {
      if (isPart(id) && active.peek() && selected.peek() === id && current.peek()?.assembled && mode.peek() === "detail") {
        await detail.chooseView(r.comparison?.reference?.slot.split("-")[1] ?? "front");
      }
      focus(id);
    }
    return true;
  }
  const group = t("Character Wizard");
  const command = (id: string, title: string, enabled: () => boolean, run: Command["run"]): Command => ({
    id: "wizard." + id, title, group, enabled: () => !!api && enabled(), run,
    why: () => !o.shown.peek() ? t("only in the Character workshop") : !api ? t("Use the local Studio for the Wizard.") : busy.peek() ? t("Saving…") : t("Open the Wizard and select a stage first."),
  });
  const detail = reviews({
    api, command, picture: o.picture, displaying: o.displaying, current: () => current.peek()!, selected: () => node()!,
    editing: () => writable() && !waiting() && mode.peek() === "detail",
    feedback: () => writable() && mode.peek() === "detail",
    ask: o.ask, toast: o.toast, flush: o.flush, refresh: o.refresh, reread: auto.now, change, fail,
  });
  const canOpen = () => active.peek() && !!o.openVersion && current.peek()?.nodes.result.status === "done" && !!current.peek()?.nodes.result.comparison?.output;
  async function openVersion(to: "character" | "animation") {
    const w = current.peek()!;
    const hash = w.nodes.result.comparison!.output!;
    const ok = await o.openVersion!(w.character, hash, to, n => o.ask(t("Use version {n}?", { n }),
      t("The project uses a different version. Switching affects both Character and Animation."), t("Use this version")));
    if (!ok) o.toast(t("The reviewed version is unavailable. Check the project versions and try again."), { error: true });
    return ok;
  }
  const selectedAction = (action: string) => change(current.peek()!, { action, node: selected.peek() });
  const stateChange = (action: string) => change(current.peek()!, { action });
  commands.add(
    ...detail.commands,
    command("openCharacter", t("Open in Character"), canOpen, () => openVersion("character")),
    command("openAnimation", t("Open in Animation"), canOpen, () => openVersion("animation")),
    command("open", t("Open Wizard"), () => o.shown.peek() && !!o.chosenId.peek() && !busy.peek(), () => show()),
    command("new", t("New Wizard"), () => o.shown.peek() && !busy.peek(), () => show(true)),
    command("steps", t("Show the seven steps"), () => active.peek() && mode.peek() !== "steps", () => {
      mode.set("steps");
      requestAnimationFrame(() => open.focus());
    }),
    command("leave", t("Leave Wizard"), () => active.peek() && !waiting() && !busy.peek(), async () => {
      const w = current.peek()!;
      if (await o.ask(t("Leave Wizard?"), t("The seven steps will work without the extra approvals. Your pictures, work and decisions will stay here."), t("Leave Wizard"))) return change(w, { action: "leave" });
    }),
    command("revise", t("Go back to fix this part"), () => writable() && !waiting() && mode.peek() === "detail" && !!revisit(selected.peek(), o.place.peek()!), async () => {
      const from = revisit(selected.peek(), o.place.peek()!);
      if (!from) return;
      await o.flush();
      const made = await o.remake(from);
      if (made) await auto.now();
      return made;
    }),
    command("rebuild", t("Rebuild the shared mesh"), () => writable() && !waiting() && isPart(selected.peek()) && o.view.peek() === "candidates" && o.place.peek() === "candidates" && current.peek()?.source !== "file", () => {
      const part = selected.peek();
      if (isPart(part)) return commands.run("avatar.ask", { kind: "regenerate", input: { part: meshOf(part) } });
    }),
    command("queue", t("Queue this stage"), () => writable() && node()?.queued === -1, () => selectedAction("queue")),
    command("unqueue", t("Remove from queue"), () => writable() && (node()?.queued ?? -1) >= 0, () => selectedAction("unqueue")),
    command("pause", t("Pause Wizard"), writable, () => stateChange("pause")),
    command("resume", t("Resume Wizard"), () => active.peek() && !!current.peek()?.paused && !busy.peek(), () => stateChange("resume")),
    command("node", t("Open a Wizard stage"), active.peek, visit),
    command("next", t("Next review"), active.peek, () => visit(current.peek()!.next)),
    command("fit", t("Fit all"), covered.peek, graph.fit),
    command("in", t("Zoom in"), covered.peek, () => graph.zoom(1.2)),
    command("out", t("Zoom out"), covered.peek, () => graph.zoom(1 / 1.2)),
  );
  offer("wizard.node", () => nodes.map(id => ({ label: names[id], args: id })));

  function thumb(w: Wizard, data: Early | null, id: NodeId) {
    const hash = w.nodes[id].comparison?.picture;
    if (hash) return picture(w, hash);
    if (id === "ideation") return data?.source?.url;
    if (id === "preview" || isPart(id)) return data?.images[id === "body" || id === "clothing" ? "body-front" : "head-front"]?.url;
  }
  const action = (cmd: string, label: string, disabled = false, primary = false) =>
    button({ cmd, size: "sm", variant: primary ? "default" : "outline", disabled }, label);
  function fill(w: Wizard, r: Review, overview: boolean) {
    title.textContent = names[r.id];
    state.textContent = status[r.status];
    state.dataset.state = r.status;
    explain.textContent = guide(w, r);
    const block = busy() || w.paused;
    const mine = ownRequest();
    const place = placeOnScreen()!;
    const steps = r.needs.length ? r.needs : r.bind ? [r.bind] : [];
    const links = steps.map(id => button({ cmd: "wizard.node", args: id, variant: "outline", size: "sm" }, names[id]));
    const row = h("div", { class: "wz-actions" }, links);
    if (overview && !r.needs.length) row.append(button({ cmd: "wizard.node", args: r.id, size: "sm" },
      r.id === "result" && w.finished ? t("View final result") : t("Open {name}", { name: placeName(destination(r.id, place)) })));
    if (!overview) row.prepend(action("wizard.open", t("Back to graph")), action("wizard.steps", t("Steps")));
    const folds = new Map([...tools.querySelectorAll("details")].map(d => [d.querySelector("summary")?.textContent, d.open]));
    tools.replaceChildren(row);
    if (!overview) {
      const from = revisit(r.id, place);
      if (from && (r.status === "rejected" || isPart(r.id) && r.approved)) {
        tools.append(h("p", { class: "text-xs text-dim" }, isPart(r.id)
          ? t("Going back removes the assembly, rig and expressions. The same parts will keep their approvals when reassembled. You can make a copy first.")
          : t("Later work will be removed. You can make a copy first.")),
          action("wizard.revise", t("Go back to {name}", { name: placeName(from) }), block || mine));
      }
      if (isPart(r.id) && place === "candidates" && r.comparison) {
        tools.append(h("p", { class: "text-xs text-dim" }, t("Approvals are on hold until the assembly is back. Unchanged parts keep their decisions.")));
        if (w.source !== "file") tools.append(action("wizard.rebuild", t("Rebuild {name}", { name: names[meshOf(r.id)] }), block || mine));
      }
      detail.fill(tools, w, r, early(), block || mine);
      for (const d of tools.querySelectorAll("details")) d.open = folds.get(d.querySelector("summary")?.textContent) ?? d.open;
    }
    if (r.id === "result" && r.status === "done") tools.append(h("div", { class: "wz-actions" },
      action("wizard.openCharacter", t("Open in Character")), action("wizard.openAnimation", t("Open in Animation"))));
    if (overview) {
      const last = r.feedback.at(-1);
      if (last) {
        tools.append(h("div", { class: "wz-note", data: { hook: "wizard-last-feedback" } },
          h("strong", { class: "text-xs font-medium" }, t("Latest feedback")),
          last.note ? h("p", { class: "text-sm" }, last.note) : null,
          last.picture ? evidence(picture(w, last.picture), t("Marked picture")) : null));
      }
      if (w.queue.length) {
        const list = h("ol", { class: "grid gap-1 m-0 p-0 list-none", data: { hook: "wizard-queue" }, "aria-label": t("Planned work") });
        w.queue.forEach(({ node }, i) => list.append(h("li", null, button({ cmd: "wizard.node", args: node, variant: "bare", attrs: { class: TOOL } }, (i + 1) + ". " + names[node], " · " + status[w.nodes[node].status]))));
        tools.append(h("strong", { class: "text-sm font-semibold" }, t("Planned work")), list);
      }
      const source = w.source === "tripo" ? t("Tripo · paid credits") : w.source === "agent" ? t("The agent builds") : t("My FBX files");
      const item = (name: string, value: string) => h("div", { class: "flex justify-between gap-2" },
        h("dt", { class: "text-dim" }, name), h("dd", { class: "m-0 text-right" }, value));
      tools.append(h("dl", { class: "wz-fold text-xs grid gap-2 m-0", data: { hook: "wizard-summary" } },
        item(t("Mesh source"), source),
        item(t("Pictures"), t("{n}/8 views · {g}/3 guides", { n: w.images, g: w.guides })),
        item(t("Agent"), requestStatus())),
        h("p", { class: "text-xs text-dim" }, t("Review and copy each request yourself. No service runs automatically.")));
      tools.append(o.notice);
    }
    actions.replaceChildren();
    if (!w.paused && (!r.approved || r.queued >= 0)) actions.append(r.queued < 0
      ? action("wizard.queue", t("Queue this stage"), block)
      : action("wizard.unqueue", t("Remove from queue"), block));
    if (w.paused) actions.append(action("wizard.resume", t("Resume Wizard"), busy(), true));
    else if (overview) actions.append(action("wizard.pause", t("Pause Wizard"), block));
    if (overview) actions.append(action("wizard.leave", t("Leave Wizard"), mine || busy()));
    if (!overview && !block && w.nodes[w.next].id !== r.id) actions.append(action("wizard.next", t("Next · {name}", { name: names[w.next] })));
  }
  effect(() => {
    const over = covered(), on = active() && mode() !== "steps";
    graph.root.hidden = !over;
    review.hidden = !on;
    classic.hidden = over;
    o.nav.inert = o.frame.inert = over;
    open.disabled = start.disabled = busy();
    const label = active() && mode() === "detail" ? t("Graph") : t("Wizard");
    if (openLabel.textContent !== label) openLabel.textContent = label;
  });
  effect(() => {
    const w = current(), id = selected(), data = early();
    if (w && covered()) graph.fill(w, id, (k) => thumb(w, data, k));
  });
  effect(() => {
    const w = current();
    if (active() && w && mode() !== "steps" && placeOnScreen()) keepFocus(() => fill(w, w.nodes[selected()], covered()));
  });
  /** The same rule is used by the classic buttons and by the palette. The server
   *  rechecks the real data at copy, begin, publication and the user's last click. */
  function gate(kind: KindId | "finish" | "review" | "toMeshes") {
    const w = current();
    if (!w || !active()) return;
    if (w.paused) return t("Resume the Wizard first.");
    if (o.request()) return t("Finish or close the current request first.");
    const key = kind === "images" || kind === "image-fix" ? "ideation"
      : ["models", "regenerate", "materials", "toMeshes"].includes(kind) ? "preview"
      : kind === "finish" ? "result" : "fitting";
    if (!w.nodes[key].approved) return t("Approve {parts} first.", { parts: names[key] });
  }
  async function prepare(id: string, kind: KindId, input: Record<string, unknown>) {
    if (!active.peek()) return input;
    await auto.now();
    const w = current.peek(), off = gate(kind);
    if (!w || !w.active || w.character !== id || o.chosenId.peek() !== id) return;
    if (off) { o.toast(off); return; }
    const tripo = (["models", "regenerate", "materials"].includes(kind) && w.source === "tripo")
      || (kind === "rig" && w.source !== "agent");
    if (tripo && !await o.ask(t("Prepare this Tripo request?"), t("Tripo can use paid credits. Check the price with the agent before each run. Copying the request sends no files to Tripo."), t("Prepare request"))) return;
    let idOf = selected.peek();
    if (kind === "regenerate" && (!isPart(idOf) || meshOf(idOf) !== input.part)) idOf = input.part === "body" ? "body" : "head";
    return { ...input, wizard: { revision: w.revision, node: idOf, confirm: tripo } };
  }
  return {
    gate, prepare,
    pendingVersion: () => active.peek() && current.peek()?.nodes.result.status === "approved",
    revision: () => active.peek() ? current.peek()?.revision : undefined,
    covered: covered.peek,
    comparing: () => {
      const id = selected();
      return active() && mode() === "detail" && isPart(id) && current()?.assembled && o.view() === "proportion" ? meshOf(id) : null;
    },
    state: () => {
      const w = current.peek();
      return { available: local(), active: active.peek(), mode: mode.peek(), selected: selected.peek(), paused: !!w?.paused,
        count: w?.count, next: w?.next, statuses: w && Object.fromEntries(nodes.map(id => [id, w.nodes[id].status])), camera: graph.camera() };
    },
  };
}
