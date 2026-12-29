// Round A4, step 3 · Kiểm mesh (the kit's メッシュ確認, step id candidates: charakuru/public/app/steps/early-3d.mjs
// data, makeSolid, stats, wsCandidates, rpCandidates, ftCandidates). The untextured head and body meshes (the
// agent's, made with Tripo or built by its scripts, or the user's own files: ./mesh-source.ts), read from their FBX files as the kit reads them (packages/avatar/models.mjs: the file's axes and
// unit, the recorded normalization and source orientation), shown one at a time on the workshop's spot of the shared
// stage, drawn by the Studio's one renderer:
//   - a plain grey solid for the whole mesh, both sides of the faces, to find faults (the file's own materials are
//     only counted); the wireframe over it; turning slowly (0.45 rad/s) or still;
//   - Chính diện, and each Xoay 90°, stop the turning with the front to the camera, wherever the user has turned the view;
//   - standing on the floor, fitted to the spot's height (as the kit's turntable frames each candidate);
//   - the numbers in the Bước pane: vertices, triangles, materials of the file;
//   - Dựng lại đầu, Dựng lại thân ask for the regenerate request with that part; Tách phần, UV, texture và ghép
//     (materials) needs both meshes. What to change, in the user's words and with a picture of the mesh as they see it,
//     goes along (HU11). With the user's own files, Đổi tệp FBX and Xoay take the place of Dựng lại.
// Around the agent's last job (../last-job.ts) the mesh from before takes the place of the one now, at its scale and turned
// as far; both stay read as long as the job can be taken back.
// The parsed meshes are kept on the CPU while the character is open; the stage frees their GPU buffers whenever
// another step shows (apps/studio/avatar/stage.ts), and they upload again when this one comes back.
import { int, t } from "../../lang";
import * as T from "three";
import { localTool } from "../../project/authoring";
import { h } from "../../ui/dom";
import { button, offWhy, WRAP } from "../../ui/button";
import { part as chunk } from "../../ui/chunks";
import { commands, fire, type Command } from "../../ui/commands";
import { pressed } from "../../ui/field";
import { offer } from "../../ui/palette";
import { computed, effect, signal } from "../../ui/store";
import { tokenColour } from "../../ui/token-colour";
import { errorWords, fileBytes } from "../api";
import { RUNNING } from "../steps";
import type { MeshSourceState } from "./mesh-source";
import type { EarlyState, Workshop } from "./steps13";

const GROUP = t("Character workshop");
type Part = "head" | "body";
const PART_NAMES: Record<Part, string> = { head: t("Head"), body: t("Body") };
/** The model file as GET …/early lists a candidate. */
interface ModelFile {
  id: string;
  path: string;
  url: string;
  normalization?: { scale: number; offset: number[] } | null;
  orientation?: number[] | null;
  resources?: { path: string; url: string }[];
}
interface Loaded {
  key: string;
  obj: T.Group;
  stats: { v: number; t: number; m: number };
  size: T.Vector3;
}
const SPIN = 0.45; // rad/s, the kit's turntable
const TALL = 1.6,
  WIDE = 1.3;

const fetchBytes = async (url: string) => new Uint8Array(await fileBytes(url));
const studies = chunk(() => import("./part-view"));
const modelsChunk = chunk(() => import("../../../../packages/avatar/models.mjs"));
/** One model file as the kit shows it: normalization, then the recorded source orientation. */
async function loadModel(d: ModelFile) {
  const { parseModel, orient } = await modelsChunk();
  const files = new Map<string, Uint8Array>();
  await Promise.all((d.resources ?? []).map(async (r) => files.set(r.path, await fetchBytes(r.url))));
  const root = await parseModel(await fetchBytes(d.url), { path: d.path, resources: d.resources ?? [], files });
  const n = d.normalization ?? { scale: 1, offset: [0, 0, 0] };
  const normal = new T.Group();
  normal.scale.setScalar(n.scale);
  normal.position.fromArray(n.offset);
  normal.add(orient(root, d.orientation));
  return normal;
}
const matsOf = (m: T.Mesh) => [m.material].flat().filter(Boolean) as T.Material[];
/** The shape alone: one neutral grey, both sides, pushed back a little so the wireframe drawn over it shows. */
const solid = new T.MeshStandardMaterial({ color: 0xc4c7cd, roughness: 0.78, metalness: 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); // check-ui: ok a material under the stage's lights
const wireMaterial = new T.LineBasicMaterial({ transparent: true, opacity: 0.38 });
function makeSolid(o: T.Object3D) {
  const old = new Set<T.Material>();
  o.traverse((n) => {
    const m = n as T.Mesh;
    if (!m.isMesh || m.userData.wire) return;
    matsOf(m).forEach((x) => old.add(x));
    m.material = solid;
    m.castShadow = true;
  });
  for (const m of old) {
    for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
    m.dispose();
  }
}
function stats(o: T.Object3D) {
  let v = 0,
    t = 0;
  const mats = new Set<T.Material>();
  o.traverse((n) => {
    const m = n as T.Mesh;
    if (!m.isMesh || m.userData.wire) return;
    const g = m.geometry;
    v += g.attributes.position.count;
    t += (g.index ? g.index.count : g.attributes.position.count) / 3;
    matsOf(m).forEach((x) => mats.add(x));
  });
  return { v, t: Math.round(t), m: mats.size };
}
function setWire(o: T.Object3D, on: boolean) {
  if (on && !o.userData.wired) {
    o.userData.wired = true;
    wireMaterial.color.set(tokenColour("--st-ink-mesh-wire"));
    const meshes: T.Mesh[] = [];
    o.traverse((n) => (n as T.Mesh).isMesh && !n.userData.wire && meshes.push(n as T.Mesh));
    for (const m of meshes) {
      const l = new T.LineSegments(new T.WireframeGeometry(m.geometry), wireMaterial);
      l.userData.wire = true;
      m.add(l);
    }
  }
  if (o.userData.wired) o.traverse((n) => n.userData.wire && (n.visible = on));
}
function dispose(o: T.Object3D) {
  o.traverse((n) => {
    const m = n as T.Mesh;
    m.geometry?.dispose();
  });
  o.removeFromParent();
}

export function meshStep(w: Workshop, E: EarlyState, box: HTMLElement, from: MeshSourceState) {
  const here = computed(() => E.on() && w.view() === "candidates");
  const part = signal<Part>("head");
  const spin = signal(true);
  const wire = signal(false);
  const study = signal<(Loaded & { label: string }) | null>(null);
  let ticket = 0;
  function leaveStudy() {
    ticket++;
    const shown = study.peek();
    if (shown) {
      study.set(null);
      dispose(shown.obj);
    }
    return true;
  }
  /** What each part shows: loading, loaded, or why it could not be read. */
  const status = signal<Record<Part, { key: string; state: "none" | "loading" | "ready" | "error"; error?: string; stats?: Loaded["stats"] }>>({
    head: { key: "", state: "none" },
    body: { key: "", state: "none" },
  });
  /** The mesh of each part on view, and every one that is read and still of use, by its part and key. */
  const loaded = new Map<Part, Loaded>(),
    shelf = new Map<string, Loaded>(),
    reading = new Set<string>();
  let forId: string | null = null;
  type Files = Record<Part, ModelFile | null> | null;
  const files = computed(() => (E.seen()?.candidates ?? null) as Files);
  const mineNow = computed(() => (E.data()?.candidates ?? null) as Files);
  const both = computed(() => !!mineNow()?.head && !!mineNow()?.body);
  /** A mesh as it is shown: its file and the way it is turned. */
  const keyOf = (d?: ModelFile | null) => (d ? (d.path || d.url) + "@" + (d.orientation ?? []).join() : "");
  const busy = computed(() => {
    const r = w.request();
    return !!r && RUNNING.includes(r.stage);
  });
  /** The part the agent makes again now (its mesh is the old one until the agent registers the new one). */
  const remaking = computed(() => {
    const r = w.request();
    return r && RUNNING.includes(r.stage) && r.characterId === w.chosen()?.id && r.kind === "regenerate" ? ((r.input as { part?: Part }).part ?? "head") : null;
  });

  // ---- the spot on the stage --------------------------------------------------------------------------------------
  let table: T.Group | null = null;
  let angle = 0;
  w.stage.builders.candidates = () => {
    const g = new T.Group();
    g.name = "avatar_step_candidates";
    table = new T.Group();
    table.name = "avatar_turntable";
    g.add(table);
    queueMicrotask(put);
    return g;
  };
  /** The part on view on the turntable (when its mesh is read), fitted to the spot. */
  /** The turntable is on stage (its step's group is still in the holder: the stage frees and detaches it on leaving). */
  const onStage = () => !!table?.parent?.parent;
  const fitOf = ({ size }: Loaded) => Math.min(TALL / Math.max(size.y, 1e-6), WIDE / Math.max(size.x, size.z, 1e-6));
  /** The scale of the mesh the character has now also for the one from before, so that a change of size is seen; two that
   *  are far apart are each fitted by themselves. */
  function scaleOf(l: Loaded) {
    const own = fitOf(l),
      now = shelf.get(part.peek() + keyOf(mineNow.peek()?.[part.peek()])),
      scale = now ? fitOf(now) : own;
    return scale > own / 1.25 && scale < own * 1.25 ? scale : own;
  }
  /** The files on view, and the ones of the other state while there is one. */
  const wanted = () => new Set([files.peek(), mineNow.peek(), w.last.other.peek()?.early.candidates as Files | undefined].flatMap((f) => (f ? (Object.keys(PART_NAMES) as Part[]).map((p) => p + keyOf(f[p])) : [])));
  function sweep() {
    const of = wanted();
    for (const [k, l] of shelf) if (!of.has(k) && loaded.get("head") !== l && loaded.get("body") !== l) dispose(l.obj), shelf.delete(k);
  }
  function put() {
    if (!table || !onStage()) return;
    const l = study.peek() ?? loaded.get(part.peek());
    for (const c of [...table.children]) if (c.userData.part !== part.peek() || c.userData.key !== l?.key) table.remove(c);
    if (!l || table.children.length) return;
    const fit = new T.Group();
    fit.userData = { part: part.peek(), key: l.key };
    fit.scale.setScalar(study.peek() ? fitOf(l) : scaleOf(l));
    fit.add(l.obj);
    setWire(l.obj, wire.peek());
    table.add(fit);
    table.rotation.y = angle;
  }
  async function read(p: Part, d: ModelFile, id: string) {
    const key = keyOf(d);
    /** It is still the one on view. */
    const here = () => forId === id && keyOf(files.peek()?.[p]) === key;
    reading.add(p + key);
    try {
      const normal = await loadModel(d);
      const obj = new T.Group();
      obj.add(normal);
      obj.updateMatrixWorld(true);
      // Standing on the floor at the middle, as the kit's turntable frames it.
      const b = new T.Box3().setFromObject(obj),
        size = b.getSize(new T.Vector3()),
        c = b.getCenter(new T.Vector3());
      normal.position.sub(new T.Vector3(c.x, b.min.y, c.z));
      const st = stats(obj); // the file's numbers (its own materials); the look is the solid
      makeSolid(obj);
      if (forId !== id || !wanted().has(p + key)) return void dispose(obj);
      shelf.set(p + key, { key, obj, stats: st, size });
      if (here()) take(p, key);
    } catch (e) {
      if (here()) {
        status.set({ ...status.peek(), [p]: { key, state: "error", error: errorWords(e) } });
        // The other one does not stay on the stage under the words of this one.
        loaded.delete(p);
        put();
      }
      w.note(t("Could not read the {PART_NAMES} mesh: {e}", { PART_NAMES: PART_NAMES[p].toLowerCase(), e: errorWords(e) }));
    } finally {
      reading.delete(p + key);
    }
  }
  /** A mesh that is read goes on view. */
  function take(p: Part, key: string) {
    const l = shelf.get(p + key)!;
    loaded.set(p, l);
    setWire(l.obj, wire.peek());
    status.set({ ...status.peek(), [p]: { key, state: "ready", stats: l.stats } });
    sweep();
    put();
  }
  // New data: read what changed (only while the step shows; kept until the character changes).
  effect(() => {
    const id = E.id(),
      f = files(),
      on = here();
    if (id !== forId) {
      forId = id;
      for (const l of shelf.values()) dispose(l.obj);
      shelf.clear();
      loaded.clear();
      status.set({ head: { key: "", state: "none" }, body: { key: "", state: "none" } });
      part.set("head");
    }
    if (!on) return;
    for (const p of ["head", "body"] as const) {
      const d = f?.[p] ?? null,
        key = keyOf(d),
        s = status.peek()[p];
      if (s.key === key && s.state !== "none") continue;
      if (!d) {
        loaded.delete(p);
        status.set({ ...status.peek(), [p]: { key: "", state: "none" } });
        continue;
      }
      if (shelf.has(p + key)) {
        take(p, key);
        continue;
      }
      status.set({ ...status.peek(), [p]: { key, state: "loading" } });
      if (id && !reading.has(p + key)) void read(p, d, id);
    }
    void w.last.other();
    sweep();
  });
  effect(() => {
    void part();
    void study();
    put();
  });
  effect(() => {
    const on = wire();
    for (const l of shelf.values()) setWire(l.obj, on);
    const shown = study();
    if (shown) setWire(shown.obj, on);
  });
  // The slow turn, only while the step shows (no DOM is written).
  let raf = 0,
    last = 0;
  const turn = (t: number) => {
    raf = 0;
    if (!spin.peek() || !here.peek()) return;
    angle += Math.min(0.1, (t - (last || t)) / 1000) * SPIN;
    last = t;
    if (table) table.rotation.y = angle;
    raf = requestAnimationFrame(turn);
  };
  effect(() => {
    if (here() && spin() && !raf) {
      last = 0;
      raf = requestAnimationFrame(turn);
    }
  });
  /** The front to the camera, standing still: on a mesh that goes on turning nobody can tell which side is the front. */
  function front() {
    spin.set(false);
    angle = w.stage.facing();
    if (table) table.rotation.y = angle;
    return true;
  }
  // A quarter turn of the user's own file is judged by its front.
  effect(() => {
    const now = from.turned();
    if (!now) return;
    leaveStudy();
    part.set(now.part);
    front();
  });

  // A file is a temporary view, never the head/body candidate, an approval or a reference for a job.
  effect(() => {
    void E.id();
    void files();
    void here();
    void w.reviewing();
    void w.locked();
    void busy();
    leaveStudy();
  });
  const picker = h("input", { type: "file", accept: ".glb", hidden: true });
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (file) void fire("avatar.tryPart", file);
  });
  const leave = t("Close part preview");
  const tryPart = t("Preview a part");
  w.reference.model("candidates", {
    kind: part,
    turn: () => angle,
    // What lies on the turntable: another mesh is another object, and is measured anew.
    solid: () => (!study.peek() && onStage() && table!.children.length ? { root: table!.children[0] } : null),
    off: () => study() ? leave : (status()[part()].state === "ready" ? undefined : t("there is no mesh yet")),
  });

  // ---- commands -----------------------------------------------------------------------------------------------------
  const why = () => (!here() ? t("only in the Meshes step") : !files() ? t("there is no mesh yet") : undefined);
  const noStudy = () => why() || (!localTool("partStudy") ? t("Local part preview is off.")
    : w.reviewing() || w.locked() || busy() ? t("Finish the current request first.") : undefined);
  const list: Command[] = [
    {
      id: "avatar.tryPart", title: tryPart, group: GROUP, enabled: () => !noStudy(), why: noStudy,
      async run(a) {
        if (a === "close" || (!a && study.peek())) return leaveStudy();
        if (a === undefined) { picker.click(); return true; }
        if (!(a instanceof File)) return false;
        const token = ++ticket;
        try {
          const next = await (await studies()).candidate(a);
          if (token !== ticket || noStudy()) { next.geometry.dispose(); return false; }
          leaveStudy();
          const obj = new T.Group(), mesh = new T.Mesh(next.geometry, solid);
          mesh.castShadow = true;
          obj.add(mesh);
          const label = (next.kind === "hair" ? t("Hair") : next.kind === "cloth" ? t("Cloth") : t("Accessory")) + " · LOD " + next.lod;
          study.set({ label, obj, size: next.size, key: next.key, stats: stats(obj) });
          return true;
        } catch {
          if (token === ticket) w.note(t("Choose a GLB from the part tool, up to 1 MB."));
          return false;
        }
      },
    },
    { id: "avatar.meshPart", title: t("View the mesh"), group: GROUP, enabled: () => !why(), why, run: (p) => (p === "head" || p === "body" ? (leaveStudy(), part.set(p), p) : false) },
    { id: "avatar.meshSpin", title: t("Turn the mesh slowly, or stop it"), group: GROUP, keys: ["Shift+Space"], enabled: () => !why(), why, run: () => (spin.set(!spin.peek()), spin.peek()) },
    {
      id: "avatar.meshFront",
      title: t("Turn the mesh to the front"),
      group: GROUP,
      enabled: () => !why(),
      why,
      run: front,
    },
    { id: "avatar.meshWire", title: t("Turn the mesh's wireframe on or off"), group: GROUP, keys: ["Shift+L"], enabled: () => !why(), why, run: () => (wire.set(!wire.peek()), wire.peek()) },
  ];
  commands.add(...list);
  offer("avatar.meshPart", () => (["head", "body"] as const).map((p) => ({ args: p, label: PART_NAMES[p] })));

  // ---- the frame: which part, the turn, the wireframe ----------------------------------------------------------------
  const partButtons = (["head", "body"] as const).map((p) => button({ variant: "outline", size: "sm", cmd: "avatar.meshPart", args: p, attrs: { data: { part: p }, title: p === "head" ? t("View the head mesh") : t("View the body mesh") } }, PART_NAMES[p]));
  const spinButton = button({ variant: "outline", size: "sm", cmd: "avatar.meshSpin", attrs: { title: t("Turn slowly (Shift+Space)") } }, t("Turn slowly"));
  const frontButton = button({ variant: "outline", size: "sm", cmd: "avatar.meshFront", attrs: { title: t("Turn to the front") } }, t("Front view"));
  const wireButton = button({ variant: "outline", size: "sm", cmd: "avatar.meshWire", attrs: { title: "Wireframe (Shift+L)" } }, "Wireframe");
  const line = h("p", { class: "av-muted", "aria-live": "polite", data: { mesh: "status" } });
  const tools = h("div", { class: "av-bar", role: "toolbar", "aria-label": t("View the mesh") }, h("span", { class: "av-sws", role: "group", "aria-label": t("Part") }, partButtons), spinButton, frontButton, wireButton);
  const view = h("div", { class: "av-mesh", data: { pane: "candidates" } }, tools, line);
  box.append(view);
  effect(() => {
    const on = here(),
      f = files(),
      s = status()[part()],
      again = remaking();
    view.hidden = !on;
    tools.hidden = !f;
    for (const b of partButtons) pressed(b, !study() && b.dataset.part === part());
    pressed(spinButton, spin());
    pressed(wireButton, wire());
    const said = study() ? t("Part preview only. Your character has not changed.") : !E.data()
      ? t("Loading the step's data…")
      : !f
        ? t("No meshes yet: the agent builds the head and body in the Images step.")
        : again
          ? t("The agent is building the {PART_NAMES} again; this is the old one.", { PART_NAMES: PART_NAMES[again].toLowerCase() })
          : s.state === "loading" || from.reading() === part()
            ? t("Reading the {PART_NAMES} mesh…", { PART_NAMES: PART_NAMES[part()].toLowerCase() })
            : s.state === "error"
              ? t("Could not read the {PART_NAMES} mesh: {error}", { PART_NAMES: PART_NAMES[part()].toLowerCase(), error: s.error ?? "" })
              : s.state === "ready"
                ? t("The {PART_NAMES} mesh, plain grey, both sides visible.", { PART_NAMES: PART_NAMES[part()].toLowerCase() })
                : t("No {PART_NAMES} mesh yet.", { PART_NAMES: PART_NAMES[part()].toLowerCase() });
    if (line.textContent !== said) line.textContent = said;
  });

  // ---- the Bước pane: the numbers and the two remakes ------------------------------------------------------------------
  const nums = (["v", "t", "m"] as const).map((k) => [k, h("dd", { data: { stat: k } })] as const);
  const title = h("h4");
  const dl = h("dl", { class: "av-kv" }, nums.map(([k, dd]) => [h("dt", null, k === "v" ? t("Vertices") : k === "t" ? t("Triangles") : t("Materials")), dd]));
  const regen = (["head", "body"] as const).map((p) =>
    button({ variant: "outline", cmd: "avatar.ask", args: { kind: "regenerate", input: { part: p } }, attrs: { data: { ask: "regenerate", part: p } } }, t("Ask the agent: Build the {PART_NAMES} again", { PART_NAMES: PART_NAMES[p].toLowerCase() })),
  );
  const regenSays = (p: Part) => {
    const PART_NAME = PART_NAMES[p].toLowerCase();
    return from.source() === "agent" ? t("Build only the {PART_NAME} again with the agent's scripts; the other part stays", { PART_NAME }) : t("Build only the {PART_NAMES} again with Tripo; the other part stays", { PART_NAMES: PART_NAME });
  };
  // The user's own files: another file for the part on view, or the same one turned.
  const mine = (["head", "body"] as const).flatMap((p) => [
    button({ variant: "outline", cmd: "avatar.meshFile", args: p, attrs: { data: { hook: "mesh-change", part: p } } }, from.CHANGE[p]),
    button({ variant: "outline", cmd: "avatar.meshTurn", args: p, attrs: { data: { hook: "mesh-turn", part: p }, title: t("Turn the mesh a quarter round, until it faces front") } }, t("Turn 90°")),
  ]);
  const remakes = h("div", { class: "av-actions " + WRAP, role: "group", "aria-label": t("Build again") }, regen);
  const own = h("div", { class: "av-actions " + WRAP, role: "group", "aria-label": t("My mesh file") }, mine);
  const again = w.again("regenerate", { label: t("What to change in the mesh"), placeholder: t("For example: a rounder chin, a shorter fringe") });
  const partPreview = button({ variant: "outline", cmd: "avatar.tryPart" }, tryPart);
  const pane = h("section", { class: "av-s13-pane av-sec", data: { pane: "candidates" }, "aria-label": t("Meshes") }, title, dl, again.root, remakes, own, picker, partPreview);
  w.stepTools.append(pane);
  effect(() => {
    const on = here(),
      f = files(),
      s = status()[part()],
      r = w.reviewing() || w.locked();
    pane.hidden = !on || !f;
    const showing = study();
    partPreview.hidden = !localTool("partStudy");
    offWhy(partPreview, noStudy());
    pressed(partPreview, !!showing);
    const caption = showing ? leave : tryPart;
    if (partPreview.textContent !== caption) partPreview.textContent = caption;
    const name = showing?.label ?? (part() === "head" ? t("Head mesh") : t("Body mesh"));
    if (title.textContent !== name) title.textContent = name;
    for (const [k, dd] of nums) {
      const count = showing?.stats ?? s.stats;
      const v = count ? int(count[k]) : "—";
      if (dd.textContent !== v) dd.textContent = v;
    }
    const given = from.source() === "file";
    remakes.hidden = given || !!showing;
    again.root.hidden = given || r || !!showing;
    own.hidden = !given || r || !!showing;
    for (const b of regen) {
      b.hidden = r;
      b.disabled = !both() || busy();
      b.title = regenSays(b.dataset.part as Part);
    }
    for (const b of mine) {
      b.hidden = b.dataset.part !== part();
      offWhy(b, from.off(b));
    }
  });

  // The regenerate request has its two buttons here; materials needs both meshes (the kit's ftCandidates).
  w.askInput.regenerate = (given) => {
    const said = again.input(),
      p = given?.part === "head" || given?.part === "body" ? given.part : part.peek();
    // The picture that goes along shows the part it is about.
    if (given?.attach ?? said.attach) part.set(p);
    return { part: p, ...said };
  };
  w.askGate.regenerate = () => ({ hidden: true, why: study() ? leave : !both() ? t("both the head and body meshes are needed") : undefined });
  w.askGate.materials = () => (study() ? { why: leave } : !both() ? { why: t("both the head and body meshes are needed") } : {});

  return { loading: () => here.peek() && status.peek()[part.peek()].state === "loading", state: () => ({ part: part.peek(), /** What lies on the turntable. */ stands: (table?.children[0]?.userData.key as string) ?? null, spin: spin.peek(), front: Math.abs(angle - w.stage.facing()) < 0.01, wire: wire.peek(), meshes: Object.fromEntries((["head", "body"] as const).map((p) => [p, { ...status.peek()[p] }])), turntable: onStage() ? table!.children.length : 0 }) };
}
