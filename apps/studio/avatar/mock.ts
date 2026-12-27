// Xưởng nhân vật (round A3): an in-browser AvatarApi (apps/studio/avatar/api.ts) for the tests (`?avatars=mock`; the
// workspace uses the project's routes by default since A7). Nothing leaves the page and nothing is kept across a reload. It follows the
// kit's rules (charakuru/server-*.mjs, charakuru/scripts/requests/store.mjs) where the screen can see them:
//   - one request at a time: a draft (preview) keeps nothing; copying makes it the request (stage copied);
//   - `begin` locks the character (stage lock, then run with each progress); while locked every write on it is refused
//     (locked), and a request for another character is refused (request_busy);
//   - `complete` moves the character to the kind's step; `fail` keeps the request as failed until it is dismissed;
//   - cancel while locked puts the character back as it was at begin;
//   - remake goes back to an earlier step (optionally on a copy), finished goes off;
//   - round A7: a request the agent left (agent.idle) is stale; closeRequest ends it and keeps what is there;
//   - HU8: a character's row says how its last requests ended, and what came back as it was (agent.complete's `keep`);
//   - HU10: the state from before a job stays until the next one begins or the character goes back a step, and the two
//     change places (takeBack); each rig, set of expressions and free change is a VRM of its own.
// `agent` plays the agent's side (pipelines/avatar/agent-session.mjs: begin, progress, complete, fail) for the tests.
// Round A4: the data of steps 1-3 (source picture, images and marks, meshes) is ./steps/mock-early.ts.
import { AvatarError, type AvatarApi, type Character, type Detail, type Early, type Ended, type Info, type Job, type Kept, type Motion, type Request } from "./api";
import { kindOf, placeIndex, RUNNING, workOf, type End, type KindId, type Place, type StepId } from "./steps";
import { mockProportion, patchProportion, proportionEarly, type MockProportion } from "./steps/proportion-mock";
import { copyEarly, describe, done, emptyEarly, filled, patchMarks, produce, putModel, putOverlay, putSource, serverInput, setMeshSource, turnModel, undoAfter, type EarlyData } from "./steps/mock-early";

const INFO: Omit<Info, "name"> = { author: "", version: "1.0", contact: "", avatar: "everyone", commercial: "personalNonProfit", modify: "prohibited", credit: "required" };
const LEVEL: Record<StepId, number> = { source: 0, images: 1, candidates: 2, proportion: 2, rig: 3, expressions: 4, review: 4 };

interface Row {
  id: string;
  name: string;
  updatedAt: string;
  step: StepId;
  finished: boolean;
  features: string;
  info: Omit<Info, "name">;
  gazeScale: number;
  /** Round A5: placements and three-view settings (step 4 Tỉ lệ). */
  prop: MockProportion;
  early: EarlyData;
  /** What the checks of the agent's work found (agent.warn). */
  warnings?: string[];
  /** Which of the agent's VRMs it has. */
  vrm: number;
}
/** What a person changes, for what they changed since a job (apps/api/avatar/requests/before.mjs, the ones the mock has). */
const sealOf = (r: Row) => ({
  name: r.name,
  features: r.features,
  marks: JSON.stringify(r.early.marks.items),
  source: r.early.source?.url,
  info: JSON.stringify(r.info),
  gaze: r.gazeScale,
  step: r.step + r.finished,
});
/** The last job of a character, the state it has not now, and what it had of a person when it came to each. */
interface Back {
  job: Kept;
  other: Row;
  seals: Record<Kept["side"], ReturnType<typeof sealOf>>;
}
interface Live extends Request {
  /** The character as it was at begin: put back by a cancel while locked. */
  base?: Row;
}

/** The time limit of a request (apps/api/avatar/requests/store.mjs REQUEST_LIMIT_MS). */
const LIMIT = 30 * 60000;
const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const token = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPHABET[b % 36]).join("");
const clone = <T>(v: T): T => structuredClone(v);

export function mockAvatarApi(o: { seed?: boolean } = {}) {
  const rows = new Map<string, Row>(),
    bin = new Map<string, Row>();
  let current: Live | null = null;
  const ended = new Map<string, Ended[]>(),
    back = new Map<string, Back>();
  let clock = Date.parse("2026-12-21T09:00:00Z"),
    vrms = 1;
  const now = () => new Date((clock += 1000)).toISOString();
  const fail = (code: string): never => {
    throw new AvatarError(code);
  };
  const row = (id: string) => rows.get(id) ?? fail("not_found");
  const motions: Motion[] = [];
  const samples = new Map<string, Promise<{ url: string; size: number }>>();
  const sampleBytes = (name: string, expressions: boolean, vrm: number) => {
    const key = `${name}|${expressions}|${vrm}`;
    let got = samples.get(key);
    if (!got)
      samples.set(
        key,
        (got = import("../../../packages/avatar/sample-vrm.mjs").then(({ sampleVRM }) => {
          const bytes = sampleVRM({ name, expressions });
          return { url: URL.createObjectURL(new Blob([bytes], { type: "model/gltf-binary" })), size: bytes.byteLength };
        })),
      );
    return got;
  };
  const running = () => !!current && RUNNING.includes(current.stage);
  const writable = (id: string) => {
    if (running() && current!.characterId === id) fail("locked");
  };
  const clean = (name: unknown) => {
    const n = typeof name === "string" ? name.trim() : "";
    return n && n.length <= 200 ? n : fail("invalid_name");
  };
  const nextName = (base: string) => {
    const used = new Set([...rows.values()].map((r) => r.name));
    for (let n = 1; ; n++) if (!used.has(`${base} ${n}`)) return `${base} ${n}`;
  };
  function add(name: string, step: StepId = "source", finished = false) {
    let id = "c_" + token(8);
    while (rows.has(id)) id = "c_" + token(8);
    rows.set(id, { id, name, updatedAt: now(), step, finished, features: "", info: { ...INFO }, gazeScale: 1, prop: mockProportion(), early: emptyEarly(), vrm: 1 });
    return id;
  }
  const job = (r: Request): Job => ({ id: r.id, kind: r.kind, stage: r.stage, from: r.from, to: r.to, steps: r.steps, index: r.index, line: r.line, progress: r.progress, error: r.error, stale: !!r.stale, seenAt: r.seenAt, staleAt: r.staleAt });
  /** The agent (or the copy) gave a sign this many minutes ago, by the real clock: the page says how long ago. */
  const seen = (r: Live, minutes = 0) => {
    const at = Date.now() - minutes * 60000;
    Object.assign(r, { seenAt: new Date(at).toISOString(), staleAt: new Date(at + LIMIT).toISOString(), stale: minutes * 60000 >= LIMIT });
  };
  function finish(r: Live, end?: End, same: string[] = []) {
    end ??= r.stage === "failed" ? "failed" : RUNNING.includes(r.stage) ? "stopped" : "withdrawn";
    ended.set(r.characterId, [{ id: r.id, kind: r.kind, end, at: now(), ...(same.length ? { same } : {}) }, ...(ended.get(r.characterId) ?? [])]);
    current = null;
  }
  /** A job is over: what was there when it began stays, to be taken back to. */
  function keepBefore(r: Live, end: Kept["end"]) {
    const made = rows.get(r.characterId);
    if (r.base && made && RUNNING.includes(r.stage)) back.set(r.characterId, { job: { id: r.id, kind: r.kind, end, at: now(), side: "after" }, other: r.base, seals: { before: sealOf(r.base), after: sealOf(made) } });
  }
  const publicRequest = (r: Live | null): Request | null => {
    if (!r) return null;
    const { base: _base, ...rest } = r;
    return clone(rest);
  };
  const item = (r: Row): Character => ({
    id: r.id,
    name: r.name,
    updatedAt: r.updatedAt,
    step: r.step,
    level: r.finished ? 4 : LEVEL[r.step],
    finished: r.finished,
    thumb: { kind: "none", url: null },
    job: current && current.characterId === r.id ? job(current) : null,
    ...(ended.has(r.id) ? { ended: clone(ended.get(r.id)!) } : {}),
    ...(back.has(r.id) ? { kept: { ...back.get(r.id)!.job } } : {}),
  });
  const detail = (r: Row): Detail => ({ ...item(r), files: { source: null, vrm: null }, info: { name: r.name, ...r.info }, vrmSize: 0, gazeScale: r.gazeScale, integrated: LEVEL[r.step] >= 4, ...(r.warnings?.length ? { warnings: [...r.warnings] } : {}) });
  // Steps 1-3 (A4) come from the early data, step 4 (A5) from the proportion data; three views the agent made win.
  const early = async (r: Row): Promise<Early> => {
    const d = describe(r.id, r.updatedAt, r.features, await filled(r.early));
    const p = proportionEarly(r.prop, assembled(r));
    return { ...d, ...p, threeViews: Object.keys(d.threeViews ?? {}).length ? d.threeViews : p.threeViews };
  };
  /** The VRM of a character from Rig on: small, made in code (packages/avatar/sample-vrm.mjs), it stands for the agent's (round A6). */
  const vrmOf = async (r: Row) => (LEVEL[r.step] >= 3 || r.finished ? sampleBytes(r.name, LEVEL[r.step] >= 4 || r.finished, r.vrm) : null);
  /** The assembly exists from step 4 on (the materials request made it). */
  const assembled = (r: Row) => r.finished || placeIndex(r.step) >= placeIndex("proportion");
  const touch = (r: Row) => (r.updatedAt = now());
  const place = (r: Row): Place => (r.finished ? "finished" : r.step);
  const live = (rid: string) => (current && current.id === rid ? current : fail("not_found"));
  function draft(characterId: string, kind: KindId, input: Record<string, unknown> | undefined, id?: string): Live {
    const r = row(characterId),
      k = kindOf(kind) ?? fail("bad_request");
    if (k.from !== place(r)) fail("bad_stage");
    const t = now();
    const steps = [...workOf(kind, r.early.meshSource)];
    const made = serverInput(kind, r.early, r.features, clone(input ?? {}));
    return { id: id ?? "r_" + token(10), characterId, kind, from: k.from, to: k.to, stage: "preview", steps, index: -1, line: "", progress: 0, error: null, input: made, createdAt: t, updatedAt: t };
  }
  const text = (r: Request) => {
    const c = row(r.characterId);
    // The input the agent reads (round A4): the marks and notes to fix, the part to make again.
    const input = r.input as { marks?: { n: number; image: string; note: string }[]; redo?: { n: number; image: string }[]; part?: string; features?: string; note?: string; attach?: boolean };
    const lines = [
      ...(input.features ? [`Đặc điểm cần giữ: ${input.features}`] : []),
      ...(input.marks ?? []).map((m) => `${m.n}. ${m.image}: ${m.note || "(chưa ghi)"}`),
      ...(input.redo ?? []).map((m) => `${m.n}. ${m.image}: làm lại cả ảnh`),
      ...(input.part ? [`Phần dựng lại: ${input.part === "body" ? "thân" : "đầu"}`] : []),
      ...(input.note ? [`Chỗ cần sửa: ${input.note}`] : []),
      ...(input.attach ? ["Có kèm ảnh màn hình lúc này."] : []),
    ];
    return [`Việc nhờ agent: ${kindOf(r.kind).title}`, `Nhân vật: ${c.name} (${c.id})`, `Mã việc: ${r.id}`, ...lines, "", "Đây là dữ liệu giả lập của Studio: không có agent nào nhận việc này."].join("\n");
  };
  const ordered = () => [...rows.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  if (o.seed !== false) {
    const seeded = [add("Nhân vật mẫu C", "review", true), add("Nhân vật mẫu B", "candidates")];
    add("Nhân vật mẫu A", "source");
    for (const id of seeded) row(id).early.fill = "candidates";
  }

  const api: AvatarApi = {
    kind: "mock",
    listCharacters: async () => ordered().map(item),
    async getCharacter(id) {
      const r = row(id),
        d = detail(r);
      const vrm = await vrmOf(r);
      return vrm ? { ...d, files: { ...d.files, vrm: vrm.url }, vrmSize: vrm.size } : d;
    },
    createCharacter: async (name) => item(row(add(name ? clean(name) : nextName("Nhân vật mới")))),
    async renameCharacter(id, name) {
      const r = row(id);
      writable(id);
      r.name = clean(name);
      return item(r);
    },
    async duplicateCharacter(id, name = row(id).name + " (copy)") {
      const r = row(id);
      const copy = row(add(clean(name), r.step, r.finished));
      Object.assign(copy, { features: r.features, info: { ...r.info }, gazeScale: r.gazeScale, prop: clone(r.prop), early: copyEarly(r.early), vrm: r.vrm });
      return item(copy);
    },
    async deleteCharacter(id) {
      const r = row(id);
      writable(id);
      bin.set(id, r);
      rows.delete(id);
      if (current?.characterId === id) finish(current);
      return { ok: true, id };
    },
    async restoreCharacter(id) {
      const r = bin.get(id) ?? fail("not_found");
      if (rows.has(id)) fail("conflict");
      bin.delete(id);
      rows.set(id, r);
      return item(r);
    },
    async setThumbnail(id) {
      const r = row(id);
      writable(id);
      touch(r);
      return item(r);
    },
    async importKit(file) {
      // A .charakit is a zip: the mock checks the signature only and makes a character at step 1.
      const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      if (head[0] !== 0x50 || head[1] !== 0x4b) fail("invalid_kit");
      const name = (file as File).name?.replace(/\.charakit$/i, "").trim();
      return item(row(add(name || nextName("Nhân vật nhập"))));
    },
    exportVrmUrl: (id) => `#mock-export-vrm-${id}`,
    exportKitUrl: (id) => `#mock-export-charakit-${id}`,
    async previewRequest(characterId, kind, input) {
      const r = draft(characterId, kind, input);
      return { request: publicRequest(r)!, text: text(r) };
    },
    async requestJob(characterId, kind, opt = {}) {
      if (running()) fail(current!.characterId === characterId ? "locked" : "request_busy");
      const r = draft(characterId, kind, opt.input, opt.id);
      if (current) finish(current);
      r.stage = "copied";
      seen(r);
      if (opt.text) r.text = opt.text;
      current = r;
      return { request: publicRequest(r)!, text: opt.text ?? text(r) };
    },
    async attachRequest(requestId) {
      live(requestId);
      return { ok: true, name: "screen.png" };
    },
    currentRequest: async () => publicRequest(current),
    async cancelJob(requestId) {
      const r = live(requestId);
      if (RUNNING.includes(r.stage) && r.base) rows.set(r.characterId, r.base);
      finish(r);
      return null;
    },
    async closeRequest(requestId) {
      const r = live(requestId);
      if (!r.stale || !["copied", ...RUNNING].includes(r.stage)) fail("bad_stage");
      keepBefore(r, "expired");
      finish(r, "expired");
      return null;
    },
    async dismissFailure(requestId) {
      if (!current || current.id !== requestId) return null;
      if (current.stage !== "failed") fail("bad_stage");
      finish(current);
      return null;
    },
    async lookBack(id) {
      const r = row(id),
        b = back.get(id) ?? fail("nothing_kept"),
        { side, ...job } = b.job,
        now = sealOf(r),
        keys = Object.keys(now) as (keyof typeof now)[];
      const [mine, other, vrm, otherVrm] = await Promise.all([early(r), early(b.other), vrmOf(r), vrmOf(b.other)]);
      return {
        job,
        side,
        since: keys.filter((k) => now[k] !== b.seals[side][k]),
        step: b.other.step,
        finished: b.other.finished,
        changed: {
          images: Object.keys(mine.images).filter((k) => mine.images[k]?.id !== other.images[k]?.id),
          meshes: (["head", "body"] as const).filter((p) => JSON.stringify(mine.candidates?.[p] ?? null) !== JSON.stringify(other.candidates?.[p] ?? null)),
          vrm: vrm?.url !== otherVrm?.url,
        },
        early: other,
        files: { source: null, vrm: otherVrm?.url ?? null },
        gazeScale: b.other.gazeScale,
      };
    },
    async takeBack(id, jobId, to) {
      const r = row(id),
        b = back.get(id);
      if (current?.characterId === id && current.stage !== "failed") fail(running() ? "locked" : "request_waiting");
      if (b?.job.id !== jobId) fail("nothing_kept");
      if (current?.characterId === id) finish(current);
      if (b!.job.side !== to) {
        b!.seals[b!.job.side] = sealOf(r);
        rows.set(id, b!.other);
        b!.other = r;
        b!.job.side = to;
      }
      return item(row(id));
    },
    async remake(id, from, copy, name = row(id).name + " (copy)") {
      const r = row(id);
      if (!copy) writable(id);
      if (placeIndex(from) >= placeIndex(place(r))) fail("bad_request");
      if (!copy) back.delete(id);
      const target = copy ? row(add(clean(name))) : r;
      Object.assign(target, { step: from, finished: false, features: r.features, info: { ...r.info }, early: copy ? copyEarly(await filled(r.early)) : await filled(r.early) });
      undoAfter(target.early, from);
      // Back before step 4 undoes the assembly: the next materials request makes new placements.
      target.prop = placeIndex(from) < placeIndex("proportion") ? mockProportion() : clone(r.prop);
      touch(target);
      return item(target);
    },
    async finishCharacter(id) {
      const r = row(id);
      writable(id);
      if (r.step !== "review") fail("no_vrm");
      r.finished = true;
      touch(r);
      return { ok: true, id, finished: true };
    },
    async advanceToReview(id) {
      const r = row(id);
      writable(id);
      if (r.step !== "expressions" || r.finished) fail("bad_stage");
      r.step = "review";
      touch(r);
      return { ok: true, id, step: "review" };
    },
    async patchInfo(id, info) {
      const r = row(id);
      writable(id);
      for (const [k, v] of Object.entries(info)) {
        if (k === "name") r.name = clean(v);
        else if (k in r.info && typeof v === "string") (r.info as Record<string, string>)[k] = v;
        else fail("bad_request");
      }
      touch(r);
      return { info: { name: r.name, ...r.info } };
    },
    async patchGaze(id, scale) {
      const r = row(id);
      writable(id);
      if (!(scale >= 0.5 && scale <= 2.5)) fail("bad_request");
      r.gazeScale = Math.round(scale * 100) / 100;
      return { gazeScale: r.gazeScale };
    },
    getEarly: async (id) => early(row(id)),
    async patchEarly(id, patch) {
      const r = row(id);
      writable(id);
      if (patch.features !== undefined) r.features = String(patch.features).slice(0, 2000);
      if (patch.proportion !== undefined || patch.threeView !== undefined) {
        const refused = patchProportion(r.prop, patch, assembled(r));
        if (refused) throw new AvatarError("bad_request", refused, 400);
      }
      if (patch.marks !== undefined) patchMarks(await filled(r.early), patch.marks);
      if (patch.meshSource !== undefined) setMeshSource(await filled(r.early), patch.meshSource, r.step);
      if (patch.turn !== undefined) turnModel(await filled(r.early), patch.turn);
      touch(r);
      return early(r);
    },
    async putSource(id, file) {
      const r = row(id);
      writable(id);
      await putSource(await filled(r.early), file);
      touch(r);
      return early(r);
    },
    async putModel(id, part, file, name) {
      const r = row(id);
      writable(id);
      await putModel(await filled(r.early), part, file, name, r.step);
      touch(r);
      return early(r);
    },
    async useModels(id) {
      const r = row(id);
      writable(id);
      if (r.early.meshSource !== "file" || r.step !== "images") fail("bad_stage");
      if (!done(r.early, "models")) fail("not_ready");
      r.step = "candidates";
      touch(r);
      return early(r);
    },
    async putOverlay(id, key, png) {
      const r = row(id);
      writable(id);
      putOverlay(r.early, key, png);
      return { ok: true };
    },
    listMotions: async () => motions.map((m) => ({ ...m })),
    async addMotion(file, name) {
      const m = { id: "m_" + token(8), name: (name ?? "").replace(/\.vrma$/i, "").trim().slice(0, 80) || "Chuyển động " + (motions.length + 1), url: URL.createObjectURL(file), createdAt: now(), rights: { scope: "private" as const, author: "", source: "", licence: "" } };
      motions.push(m);
      return { ...m };
    },
    getSettings: async () => ({}),
    patchSettings: async (patch) => ({ ...patch }),
  };

  /** The agent's side, as pipelines/avatar/agent-session.mjs reports it. */
  const agent = {
    /** Round A7: the agent goes quiet, by default past the time limit (the server's stale). */
    idle(requestId: string, minutes = 31) {
      seen(live(requestId), minutes);
      return publicRequest(current);
    },
    async begin(requestId: string) {
      const r = live(requestId);
      if (r.stage === "failed") fail("bad_stage");
      seen(r);
      if (!RUNNING.includes(r.stage)) {
        await filled(row(r.characterId).early);
        r.base = clone(row(r.characterId));
        back.delete(r.characterId);
        Object.assign(r, { stage: "lock", index: -1, line: "", progress: 0, updatedAt: now() });
      }
      return publicRequest(r);
    },
    async progress(requestId: string, p: { step?: number; line?: string } = {}) {
      const r = live(requestId);
      if (!RUNNING.includes(r.stage)) fail("bad_stage");
      r.stage = "run";
      seen(r);
      if (typeof p.step === "number") r.index = Math.max(0, Math.min(r.steps.length - 1, p.step));
      if (typeof p.line === "string") r.line = p.line.slice(0, 500);
      r.progress = r.steps.length ? (r.index + 1) / r.steps.length : 0;
      r.updatedAt = now();
      return publicRequest(r);
    },
    /** `keep`: what comes back as it was, by its name (body-back, head, expressions, model). */
    async complete(requestId: string, keep: string[] = []) {
      const r = live(requestId);
      if (!RUNNING.includes(r.stage)) fail("bad_stage");
      const c = row(r.characterId);
      // What the agent registers before it reports (the samples), then the kind's done-check.
      await produce(await filled(c.early), r.kind, r.input, keep);
      if (!done(c.early, r.kind)) fail("not_ready");
      if (["rig", "expressions", "expressions-redo", "free"].includes(r.kind) && !keep.includes("model")) c.vrm = ++vrms;
      if (r.to) Object.assign(c, { step: r.to, finished: false });
      touch(c);
      keepBefore(r, "finished");
      finish(r, "finished", keep);
      return { ok: true, step: r.to, ...(keep.length ? { same: keep } : {}) };
    },
    /** What the checks of its work found. */
    warn(characterId: string, warnings: string[]) {
      const c = row(characterId);
      c.warnings = warnings;
      touch(c);
    },
    /** The marked pictures the screen sent for a character (the kit's work/marks/<key>.png): key and size. */
    overlays: (id: string) => Object.fromEntries(Object.entries(row(id).early.overlays).map(([k, b]) => [k, b.size])),
    async fail(requestId: string, reason = "") {
      const r = live(requestId);
      keepBefore(r, "failed");
      Object.assign(r, { stage: "failed", error: { message: reason || "Agent không gửi lý do." }, updatedAt: now() });
      return publicRequest(r);
    },
  };
  return { api, agent };
}
