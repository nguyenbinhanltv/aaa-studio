// Xưởng nhân vật (round A3): the one place the workspace talks to its data. `AvatarApi` keeps the operations and the
// payloads of the Charakuru kit 2.0.0's server (charakuru/server-*.mjs, called by charakuru/public/app/api.mjs), moved
// under the project's own routes (docs/planning/charakuru.md section 3.2):
//
//   GET    /studio-api/v1/projects/<p>/avatars                         the list (Character[], newest first)
//   POST   …/avatars                    {name?}                       create (201 Character)
//   POST   …/avatars/import             .charakit bytes               import (201 Character)
//   GET    …/avatars/<id>                                             one character with files, info, gazeScale (Detail)
//   PATCH  …/avatars/<id>               {name}                        rename (refused while locked)
//   DELETE …/avatars/<id>                                             to the trash ({ok, id}; refused while locked)
//   POST   …/avatars/<id>/restore                                     back from the trash (Character)
//   POST   …/avatars/<id>/duplicate     {name?}                       copy, under that name (201 Character)
//   PUT    …/avatars/<id>/thumbnail?kind=custom|snapshot  image bytes   Character
//   GET    …/avatars/<id>/files/<rel>                                 a file the character lists
//   GET    …/avatars/<id>/export.vrm | export.charakit                downloads (a finished character for the VRM)
//   POST   …/avatars/<id>/remake        {from, copy, name?}           make again from a step (Character; 201 with copy)
//   GET    …/avatars/<id>/before                                      the character around its last job, the other state (Before)
//   POST   …/avatars/<id>/take-back     {job, to}                     take that job back, or bring its result back (Character)
//   GET    …/avatars/<id>/early                                       the data of steps 1-4 (Early)
//   PATCH  …/avatars/<id>/early         {features?, marks?, proportion?, threeView?, meshSource?, turn?}   autosave (Early)
//   PUT    …/avatars/<id>/early/source  image bytes, X-Filename       the source picture (Early)
//   PUT    …/avatars/<id>/early/model/<head|body>  FBX bytes, X-Filename   the user's own mesh (Early)
//   POST   …/avatars/<id>/early/model                                on to Kiểm mesh with the two (Early)
//   PUT    …/avatars/<id>/early/overlay/<key>  PNG (empty: remove)    an image's marks for the agent ({ok})
//   PATCH  …/avatars/<id>/info          Partial<Info>                 VRM information ({info})
//   PATCH  …/avatars/<id>/gaze          {scale}                       how far the eyes turn, 0.5-2.5 ({gazeScale})
//   POST   …/avatars/<id>/review                                      Biểu cảm → Chạy thử, the one step the user moves
//   POST   …/avatars/<id>/finish                                      Hoàn tất ({ok, id, finished})
//   POST   …/avatars/requests           {characterId, kind, input, id?, text?, preview?}   {request, text}: a draft
//                                       (preview, 200, nothing kept) or the request the user copied (201, stage copied)
//   GET    …/avatars/requests/current                                 the one request (Request | null)
//   PUT    …/avatars/requests/<rid>/attachment  image bytes            a picture with the free request ({ok, name})
//   POST   …/avatars/requests/<rid>/cancel | dismiss  {}              stop (back to before the agent began) | close a failure
//   POST   …/avatars/requests/<rid>/close   {}                         close a request past its time limit (round A7)
//   POST   …/avatars/requests/<rid>/begin | progress | complete | fail    the agent's side (pipelines/avatar/agent-session.mjs)
//   GET    …/avatars/motions[?takenOut=1], POST …/avatars/motions?name=&scope=&author=&source=&licence=  VRMA bytes
//   PATCH  …/avatars/motions/<mid>  {name?, rights?}, DELETE …/<mid> (taken out), POST …/<mid>/restore  {}, GET …/<mid>.vrma
//   GET    …/avatars/settings, PATCH …/avatars/settings                agent and image settings
//   GET    …/avatars/versions, POST …/avatars/<id>/versions/<n>/pick  the finished VRM versions (characters/project.ts)
//
// U4.9: this file is the one HTTP client of these routes. `avatarRoutes(project).call()` is the only fetch of a route
// (the workspace's AvatarApi, the Nhân vật items' versions), `fileBytes()` the only fetch of a file
// a character lists; both throw AvatarError, and errorWords() is the one way an error becomes words, so no code, HTTP
// status or developer's message reaches a toast (a SaidError carries words of ours). A call takes an AbortSignal: an abort is AvatarError "aborted", which a
// caller drops silently (isAbort), and a time limit set by the caller (the poll's) is AvatarError "timeout".
// Every call sends X-Studio: 1 (the guard of /studio-api). Errors are {error: {code, message}} from the engine, or
// {code, requestId} from the local API's own guards (no key, wrong key, another origin); the code picks the
// words here, whatever language the server's message is in, and an unknown code is named by its HTTP status class.
// Round A2 serves these routes on the Vite server (dev and preview) and the local API; since A7 the workspace uses this
// client by default, and `?avatars=mock` picks the in-browser mock (apps/studio/avatar/mock.ts) for the tests.
import { SaidError, t } from "../lang";
import { gone, why } from "../ui/chunks";
import type { End, KindId, MeshSource, Place, Stage, StepId } from "./steps";

export interface Thumb {
  /** "image", "video", "snapshot" or "none". */
  kind: string;
  url: string | null;
}
/** The request a character has (the list's `job`): what the strip, the browser and the dock read. */
export interface Job {
  id: string;
  kind: KindId;
  stage: Stage;
  from: Place;
  to: StepId | null;
  /** The work list the agent reports through; `index` is the step it is on (-1 before the first). */
  steps: string[];
  index: number;
  line: string;
  /** 0..1 */
  progress: number;
  error: { message: string } | null;
  /** The mesh source it works with, when it is not Tripo. */
  source?: MeshSource;
  /** Round A7: the last sign of the agent (or the copy); after `staleAt` the request is `stale` (past its time limit). */
  seenAt?: string | null;
  staleAt?: string | null;
  stale?: boolean;
}
/** How a request of a character ended (HU8). */
export interface Ended {
  id: string;
  kind: KindId;
  end: End;
  at: string;
  /** This Wizard job ended before any changes were published. */
  discarded?: boolean;
  /** A Wizard edit can return a finished character to Test run. */
  to?: StepId;
  /** What the job had to make again and that is as it was before: pictures by their key, head or body, expressions, model. */
  same?: string[];
}
/** The two states of a character around its last job (HU10): as it was when the job began, and as the job left it. */
export type Side = "before" | "after";
/** The last job of a character while both states are kept, and the one it has now. */
export interface Kept {
  id: string;
  kind: KindId;
  end: "finished" | "failed" | "expired";
  at: string;
  side: Side;
}
/** The state that it does not have now, and everything about that one but `side`. */
export interface Before {
  job: Omit<Kept, "side">;
  /** The state it has now. */
  side: Side;
  /** What the user changed since the job ended, or since it was taken back. */
  since: string[];
  step: StepId;
  finished: boolean;
  /** What is not the same in the two: pictures by their key, head or body, the VRM. */
  changed: { images: string[]; meshes: string[]; vrm: boolean };
  early: Early;
  files: Detail["files"];
  gazeScale: number;
}
export interface Character {
  id: string;
  name: string;
  updatedAt: string;
  /** The step that shows the newest result (the kit's progressOf). */
  step: StepId;
  /** 0 empty, 1 source picture, 2 textured model, 3 bones, 4 expressions. */
  level: number;
  finished: boolean;
  thumb: Thumb;
  job: Job | null;
  /** Its last requests that ended, the newest first. */
  ended?: Ended[];
  /** Its last job, while it can be taken back. */
  kept?: Kept;
  /** The folder is there but its project.json cannot be read. */
  error?: string;
}
export interface Info {
  name: string;
  author: string;
  version: string;
  contact: string;
  avatar: "onlyAuthor" | "onlySeparatelyLicensedPerson" | "everyone";
  commercial: "personalNonProfit" | "personalProfit" | "corporation";
  modify: "prohibited" | "allowModification" | "allowModificationRedistribution";
  credit: "required" | "unnecessary";
}
export interface Detail extends Character {
  files: { source: string | null; vrm: string | null; expressions?: string | null };
  info?: Info;
  vrmSize?: number;
  gazeScale?: number;
  integrated?: boolean;
  warnings?: string[];
}
export interface Request extends Job {
  characterId: string;
  input: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  text?: string;
}
/** The data of steps 1-4 (charakuru/server-early.mjs describeEarly); steps A4 and A5 read the parts they show. */
export interface Early {
  id: string;
  updatedAt: string | null;
  source: { url: string; width: number | null; height: number | null } | null;
  features: string;
  /** Where the meshes come from (./steps/mesh-source.ts). */
  meshSource: MeshSource;
  images: Record<string, { url: string; width: number; height: number; id: string } | null>;
  marks: unknown;
  threeViews: Record<string, { url: string }>;
  threeView: unknown;
  production: { phase: string; selected: unknown } | null;
  candidates: Record<"head" | "body", unknown> | null;
  assembled: unknown[];
  placements: Record<"head" | "body" | "hair", unknown>;
  proportion: unknown;
}
export interface EarlyPatch {
  features?: string;
  marks?: unknown;
  proportion?: unknown;
  threeView?: unknown;
  meshSource?: MeshSource;
  /** A quarter turn of the user's own mesh file. */
  turn?: "head" | "body";
}
/** A motion file on the project's shelf: how far it may go and who made it, as of a saved model (apps/api/motions.ts). */
export interface Motion {
  id: string;
  name: string;
  url: string;
  createdAt: string;
  /** Missing when the file is. */
  sha256?: string;
  rights: { scope: "private" | "local-test" | "redistributable"; author: string; source: string; licence: string };
}

/** What a read can be given: a signal that aborts it. */
export interface Ask {
  signal?: AbortSignal;
}

export interface AvatarApi {
  /** Local review data, kept separately from exported characters. */
  wizard?: import("./wizard/types").WizardApi;
  /** "http": the project's routes (the default); "mock": the in-browser mock (`?avatars=mock`, for the tests). */
  readonly kind: "mock" | "http";
  /** The reads the workspace repeats (the poll, the chosen character) take a signal: leaving or choosing again aborts them. */
  listCharacters(o?: Ask): Promise<Character[]>;
  getCharacter(id: string, o?: Ask): Promise<Detail>;
  createCharacter(name?: string): Promise<Character>;
  renameCharacter(id: string, name: string): Promise<Character>;
  duplicateCharacter(id: string, name?: string): Promise<Character>;
  deleteCharacter(id: string): Promise<{ ok: true; id: string }>;
  /** Bring back the character deleted last under this id. */
  restoreCharacter(id: string): Promise<Character>;
  setThumbnail(id: string, file: Blob, kind?: "custom" | "snapshot"): Promise<Character>;
  importKit(file: Blob): Promise<Character>;
  exportVrmUrl(id: string): string;
  exportKitUrl(id: string): string;
  previewRequest(characterId: string, kind: KindId, input?: Record<string, unknown>): Promise<{ request: Request; text: string }>;
  requestJob(characterId: string, kind: KindId, o?: { id?: string; text?: string; input?: Record<string, unknown> }): Promise<{ request: Request; text: string }>;
  attachRequest(requestId: string, file: Blob): Promise<{ ok: true; name: string }>;
  currentRequest(o?: Ask): Promise<Request | null>;
  cancelJob(requestId: string): Promise<null>;
  dismissFailure(requestId: string): Promise<null>;
  /** End an overdue request. Unpublished Wizard work is discarded. */
  closeRequest(requestId: string): Promise<null>;
  lookBack(id: string, o?: Ask): Promise<Before>;
  takeBack(id: string, job: string, to: Side): Promise<Character>;
  /** `name`: the copy's. */
  remake(id: string, from: StepId, copy: boolean, name?: string, revision?: string): Promise<Character>;
  finishCharacter(id: string, revision?: string): Promise<{ ok: true; id: string; finished: true }>;
  advanceToReview(id: string): Promise<{ ok: true; id: string; step: "review" }>;
  patchInfo(id: string, info: Partial<Info>): Promise<{ info: Info }>;
  patchGaze(id: string, scale: number): Promise<{ gazeScale: number }>;
  getEarly(id: string, o?: Ask): Promise<Early>;
  patchEarly(id: string, patch: EarlyPatch): Promise<Early>;
  putSource(id: string, file: Blob, name?: string): Promise<Early>;
  /** The user's own FBX as the head or the body, then on to Kiểm mesh with the two. */
  putModel(id: string, part: "head" | "body", file: Blob, name?: string): Promise<Early>;
  useModels(id: string): Promise<Early>;
  putOverlay(id: string, key: string, png: Blob): Promise<{ ok: true }>;
  listMotions(): Promise<Motion[]>;
  addMotion(file: Blob, name?: string): Promise<Motion>;
  getSettings(): Promise<Record<string, unknown>>;
  patchSettings(patch: Record<string, unknown>): Promise<Record<string, unknown>>;
}

/** What a call of a route can carry besides its signal. */
interface CallOptions extends Ask {
  json?: unknown;
  body?: Blob;
  type?: string;
  headers?: Record<string, string>;
}

/** The kit's error codes (charakuru/server-api.mjs STATUS), in the Studio's words. */
const ERROR_WORDS: Record<string, string> = {
  bad_request: t("The request is not valid."),
  bad_model: t("This file cannot be read as a model. Export a binary FBX (7.4 or newer) with one or more meshes."),
  rigged_model: t("This FBX has bones. Export the meshes without the skeleton."),
  invalid_name: t("The name needs 1 to 200 characters."),
  invalid_setting: t("The setting's value is not valid."),
  invalid_kit: t("This file cannot be imported as a .charakit file."),
  invalid_image: t("This picture cannot be read: the file is damaged or a side is over 8,192 px. Choose another one."),
  invalid_thumbnail: t("The thumbnail must be a picture (PNG, JPEG, WebP, GIF) or a video (MP4, WebM)."),
  invalid_project: t("The character data to save is not valid."),
  forbidden: t("The Studio's server refused this action."),
  not_found: t("The character or file was not found."),
  method_not_allowed: t("This action is not supported."),
  busy: t("Another save is running. Try again in a moment."),
  conflict: t("Something else just changed the character. Reload, then try again."),
  in_use: t("A file is in use, so nothing was deleted. Close the other app (such as Blender), then try again."),
  not_finished: t("Only a finished character can export a VRM."),
  no_vrm: t("There is no VRM to export yet."),
  missing_file: t("One of this character's files is missing."),
  hosted: t("This step needs the Studio on your own computer: here it runs on a server, where the agent and Blender are not."),
  locked: t("The agent is working on this character. Wait for it, or stop the task, before editing."),
  request_busy: t("The agent is working on another character. Wait for that task to finish."),
  cancelled: t("The task was stopped."),
  request_done: t("This task has ended."),
  nothing_kept: t("This job can no longer be taken back: only the last job of a character can, until the next one begins."),
  request_waiting: t("A request for this character waits for the agent. Withdraw it first."),
  not_ready: t("The result is not enough for the next step yet."),
  bad_stage: t("This task cannot do that now."),
  too_large: t("The file is too large."),
  broken: t("The character's data cannot be read."),
  broken_file: t("One of the character's files is damaged."),
  internal: t("Something went wrong. Try again."),
  network: t("The Studio's server cannot be reached."),
  request_gone: t("This task is gone: the agent or something else just ended it."),
  // The client's own (U4.9): a call its caller aborted, and one past the caller's time limit.
  aborted: t("Stopped."),
  timeout: t("The Studio's server did not answer in time. Try again."),
  // The local API's guards (apps/api/server.ts), as {code, requestId}.
  UNAUTHORIZED: t("The project's key is missing: open the Studio again from the project's server."),
  FORBIDDEN: t("This key may not write to the project."),
  BAD_ORIGIN: t("The project's server only takes requests from itself."),
  NOT_FOUND: t("This project or path was not found."),
  BAD_METHOD: t("This action is not supported."),
  BAD_TYPE: t("The type of the data sent is wrong."),
  BAD_INPUT: t("The data sent is not valid."),
  BODY_LIMIT: t("The file is too large."),
  DISK_FULL: t("The disk is full."),
  BUSY: t("The project's server is busy. Try again in a moment."),
  INTERNAL: t("The project's server had an error. Try again."),
  // A hosted Studio with accounts (apps/api/usage.ts, apps/host/people.ts).
  SIGN_IN: t("You are signed out. Open the Studio again in another tab and sign in; then try again here."),
  PLAN_STORAGE: t("Your account's storage is full, so nothing was saved. Delete models for good, or characters you do not need."),
  PLAN_CHARACTERS: t("You have as many characters in the workshop as your plan allows. Delete one first."),
  PLAN_FILE: t("The file is larger than your plan allows."),
  PLAN_TODAY: t("You have sent as much today as your account may in a day. Go on tomorrow; what was saved stays."),
  // The project registry's answers (apps/api/registry.ts, tools/vite-project.ts, tools/project-scope.ts, packages/project-api).
  // They may come in either case; wordsOf() finds them both ways.
  BAD_PROJECT_ID: t("The project's id is not valid."),
  PROJECT_NOT_FOUND: t("This project was not found."),
  PROJECT_NOT_AUTHORIZED: t("The Studio may not use this project yet: open the Studio again from the project's server."),
  PROJECT_NOT_OPEN_IN_API: t("The project is not open on its server: open it there, then try again."),
  PROJECT_UNSUPPORTED: t("This Studio does not support this kind of project yet."),
  PROJECT_INVALID: t("The project's data is not valid."),
  NOT_EDITABLE: t("This project can be viewed but not edited."),
  CAPABILITY_MISSING: t("This project does not have the part this action needs."),
};
/** The words of a code: its own row, else the same code in the other case (the registry's codes come in both). */
const wordsOf = (code: string): string | undefined => ERROR_WORDS[code] ?? ERROR_WORDS[code.toUpperCase()] ?? ERROR_WORDS[code.toLowerCase()];
/** Words for a code this table does not know, by the HTTP status. */
const statusWords = (status: number) =>
  status === 401 || status === 403
    ? t("The Studio's server refused this action.")
    : status === 404
      ? t("What this needs was not found on the server.")
      : status === 409
        ? t("This clashed with something else. Reload, then try again.")
        : status === 413
          ? t("The file is too large.")
          : status >= 500
            ? t("The Studio's server had an error or did not answer. Try again.")
            : t("The request is not valid.");

export class AvatarError extends Error {
  constructor(
    readonly code: string,
    message?: string,
    readonly status = 0,
  ) {
    super(message ?? wordsOf(code) ?? (status ? statusWords(status) : ERROR_WORDS.internal));
  }
}
/** The words for an error, as the browser, the notes and the toasts show them: never a code, a bare HTTP status or a
 *  developer's English message (that one goes to the console). */
export function errorWords(e: unknown): string {
  if (e instanceof AvatarError) return wordsOf(e.code) ?? (e.status ? statusWords(e.status) : ERROR_WORDS.internal);
  if (e instanceof SaidError) return e.message;
  if (e instanceof DOMException && e.name === "AbortError") return ERROR_WORDS.aborted;
  if (gone(e)) return why(e);
  // fetch() itself refuses with a TypeError when the server cannot be reached.
  if (e instanceof TypeError && /fetch|network|load failed/i.test(e.message)) return ERROR_WORDS.network;
  console.warn(t("[Character workshop]"), e);
  return ERROR_WORDS.internal;
}
/** An abort its caller asked for (leaving the workspace, choosing another character): nothing to tell the user. */
export const isAbort = (e: unknown) => (e instanceof AvatarError && e.code === "aborted") || (e instanceof DOMException && e.name === "AbortError");
/** A signal's abort as an AvatarError: the reason its caller gave (the poll's time limit), else "aborted". */
const abortOf = (signal: AbortSignal) => (signal.reason instanceof AvatarError ? signal.reason : new AvatarError("aborted"));

/** The routes of one project's avatars. `call()` is the one fetch of a route: X-Studio, no cache, no redirect, an
 *  AbortSignal, and every failure an AvatarError whose words come from its code (or its HTTP status). */
export function avatarRoutes(project: string) {
  const base = `/studio-api/v1/projects/${encodeURIComponent(project)}/avatars`;
  async function call<T>(method: string, path: string, o: CallOptions = {}): Promise<T> {
    let res: Response, text: string;
    try {
      res = await fetch(base + path, {
        method,
        cache: "no-store",
        redirect: "error",
        signal: o.signal,
        headers: { "X-Studio": "1", ...(o.json !== undefined ? { "Content-Type": "application/json" } : o.type ? { "Content-Type": o.type } : {}), ...o.headers },
        body: o.json !== undefined ? JSON.stringify(o.json) : o.body,
      });
      text = await res.text();
    } catch {
      throw o.signal?.aborted ? abortOf(o.signal) : new AvatarError("network");
    }
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!res.ok) {
      // The engine's {error: {code, message}}, or the local API guard's {code, requestId}.
      const d = data as { error?: { code?: string; message?: string }; code?: string } | null;
      let code = d?.error?.code ?? (typeof d?.code === "string" ? d.code : undefined);
      // A request id the server no longer knows: the request ended meanwhile (not a missing character or file).
      if (code === "not_found" && path.startsWith("/requests/")) code = "request_gone";
      // Unknown codes and non-JSON answers get words by their status; the server's own message is for developers.
      const words = code && wordsOf(code) ? undefined : statusWords(res.status);
      throw new AvatarError(code ?? "http_" + res.status, words, res.status);
    }
    return data as T;
  }
  return { base, call };
}

/** The bytes of a file a character lists (a model, a VRM, a motion): the one fetch of such a file, failures as
 *  AvatarError (a missing file is `missing_file`). */
export async function fileBytes(url: string, o: Ask & { cache?: RequestCache } = {}): Promise<ArrayBuffer> {
  try {
    const res = await fetch(url, { cache: o.cache ?? "default", signal: o.signal });
    if (!res.ok) throw new AvatarError(res.status === 404 ? "missing_file" : "http_" + res.status, undefined, res.status);
    return await res.arrayBuffer();
  } catch (e) {
    if (e instanceof AvatarError) throw e;
    throw o.signal?.aborted ? abortOf(o.signal) : new AvatarError("network");
  }
}

/** The client of the planned routes, for the project this page opened. */
export function httpAvatarApi(project: string): AvatarApi {
  const { base, call } = avatarRoutes(project);
  const enc = encodeURIComponent;
  const bytes = (file: Blob) => ({ body: file, type: file.type || "application/octet-stream" });
  return {
    kind: "http",
    wizard: {
      read: (id, o) => call("GET", `/${enc(id)}/wizard`, o),
      change: (id, json) => call("POST", `/${enc(id)}/wizard`, { json }),
      upload: (id, file) => call("PUT", `/${enc(id)}/wizard/pictures`, bytes(file)),
      picture: (id, picture) => `${base}/${enc(id)}/wizard/pictures/${enc(picture)}`,
    },
    listCharacters: (o) => call("GET", "", o),
    getCharacter: (id, o) => call("GET", `/${enc(id)}`, o),
    createCharacter: (name) => call("POST", "", { json: name ? { name } : {} }),
    renameCharacter: (id, name) => call("PATCH", `/${enc(id)}`, { json: { name } }),
    duplicateCharacter: (id, name) => call("POST", `/${enc(id)}/duplicate`, { json: { name } }),
    deleteCharacter: (id) => call("DELETE", `/${enc(id)}`),
    restoreCharacter: (id) => call("POST", `/${enc(id)}/restore`),
    setThumbnail: (id, file, kind = "custom") => call("PUT", `/${enc(id)}/thumbnail?kind=${kind}`, bytes(file)),
    importKit: (file) => call("POST", "/import", { body: file, type: "application/octet-stream" }),
    exportVrmUrl: (id) => `${base}/${enc(id)}/export.vrm`,
    exportKitUrl: (id) => `${base}/${enc(id)}/export.charakit`,
    previewRequest: (characterId, kind, input) => call("POST", "/requests", { json: { characterId, kind, input, preview: true } }),
    requestJob: (characterId, kind, o = {}) => call("POST", "/requests", { json: { characterId, kind, input: o.input, id: o.id, text: o.text } }),
    attachRequest: (requestId, file) => call("PUT", `/requests/${enc(requestId)}/attachment`, { body: file, type: file.type || "image/png" }),
    currentRequest: (o) => call("GET", "/requests/current", o),
    cancelJob: (requestId) => call("POST", `/requests/${enc(requestId)}/cancel`, { json: {} }),
    dismissFailure: (requestId) => call("POST", `/requests/${enc(requestId)}/dismiss`, { json: {} }),
    closeRequest: (requestId) => call("POST", `/requests/${enc(requestId)}/close`, { json: {} }),
    lookBack: (id, o) => call("GET", `/${enc(id)}/before`, o),
    takeBack: (id, job, to) => call("POST", `/${enc(id)}/take-back`, { json: { job, to } }),
    remake: (id, from, copy, name, revision) => call("POST", `/${enc(id)}/remake`, { json: { from, copy, name, revision } }),
    finishCharacter: (id, revision) => call("POST", `/${enc(id)}/finish`, { json: { revision } }),
    advanceToReview: (id) => call("POST", `/${enc(id)}/review`),
    patchInfo: (id, info) => call("PATCH", `/${enc(id)}/info`, { json: info }),
    patchGaze: (id, scale) => call("PATCH", `/${enc(id)}/gaze`, { json: { scale } }),
    getEarly: (id, o) => call("GET", `/${enc(id)}/early`, o),
    patchEarly: (id, patch) => call("PATCH", `/${enc(id)}/early`, { json: patch }),
    putSource: async (id, file, name) => {
      // The server reads only a picture's head: drawing it here finds a file that was cut short.
      await createImageBitmap(file).then((b) => b.close(), () => { throw new AvatarError("invalid_image"); });
      return call("PUT", `/${enc(id)}/early/source`, { ...bytes(file), headers: name ? { "X-Filename": enc(name) } : {} });
    },
    putModel: (id, part, file, name) => call("PUT", `/${enc(id)}/early/model/${part}`, { ...bytes(file), headers: name ? { "X-Filename": enc(name) } : {} }),
    useModels: (id) => call("POST", `/${enc(id)}/early/model`, { json: {} }),
    putOverlay: (id, key, png) => call("PUT", `/${enc(id)}/early/overlay/${enc(key)}`, { body: png, type: "image/png" }),
    listMotions: () => call("GET", "/motions"),
    addMotion: (file, name) => call("POST", `/motions?name=${enc(name ?? "")}`, { body: file, type: "application/octet-stream" }),
    getSettings: () => call("GET", "/settings"),
    patchSettings: (patch) => call("PATCH", "/settings", { json: patch }),
  };
}
