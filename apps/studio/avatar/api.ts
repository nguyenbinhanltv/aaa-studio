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
//   POST   …/avatars/<id>/duplicate                                   copy (201 Character)
//   PUT    …/avatars/<id>/thumbnail?kind=custom|snapshot  image bytes   Character
//   GET    …/avatars/<id>/files/<rel>                                 a file the character lists
//   GET    …/avatars/<id>/export.vrm | export.charakit                downloads (a finished character for the VRM)
//   POST   …/avatars/<id>/remake        {from, copy}                  make again from a step (Character; 201 with copy)
//   GET    …/avatars/<id>/early                                       the data of steps 1-4 (Early)
//   PATCH  …/avatars/<id>/early         {features?, marks?, proportion?, threeView?}   autosave (Early)
//   PUT    …/avatars/<id>/early/source  image bytes, X-Filename       the source picture (Early)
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
//   GET    …/avatars/motions, POST …/avatars/motions?name=  VRMA bytes, GET …/avatars/motions/<mid>.vrma
//   GET    …/avatars/settings, PATCH …/avatars/settings                agent and image settings
//   GET    …/avatars/versions, POST …/avatars/<id>/versions/<n>/pick  the finished VRM versions (characters/project.ts,
//                                                                    editor.ts read them through avatarRoutes())
//
// U4.9: this file is the one HTTP client of these routes. `avatarRoutes(project).call()` is the only fetch of a route
// (the workspace's AvatarApi, the Nhân vật items' versions, the data-only editor), `fileBytes()` the only fetch of a file
// a character lists; both throw AvatarError, and errorWords() is the one way an error becomes words, so no code, HTTP
// status or English message reaches a toast. A call takes an AbortSignal: an abort is AvatarError "aborted", which a
// caller drops silently (isAbort), and a time limit set by the caller (the poll's) is AvatarError "timeout".
// Every call sends X-Studio: 1 (the guard of /studio-api). Errors are {error: {code, message}} from the engine, or
// {code, requestId} from the local API's own guards (no key, wrong key, another origin); the code picks the Vietnamese
// words here, whatever language the server's message is in, and an unknown code is named by its HTTP status class.
// Round A2 serves these routes on the Vite server (dev and preview) and the local API; since A7 the workspace uses this
// client by default, and `?avatars=mock` picks the in-browser mock (apps/studio/avatar/mock.ts) for the tests.
import type { KindId, Place, Stage, StepId } from "./steps";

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
  /** Round A7: the last sign of the agent (or the copy); after `staleAt` the request is `stale` (past its time limit). */
  seenAt?: string | null;
  staleAt?: string | null;
  stale?: boolean;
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
}
export interface Motion {
  id: string;
  name: string;
  url: string;
  createdAt: string;
}

/** What a read can be given: a signal that aborts it. */
export interface Ask {
  signal?: AbortSignal;
}

export interface AvatarApi {
  /** "http": the project's routes (the default); "mock": the in-browser mock (`?avatars=mock`, for the tests). */
  readonly kind: "mock" | "http";
  /** The reads the workspace repeats (the poll, the chosen character) take a signal: leaving or choosing again aborts them. */
  listCharacters(o?: Ask): Promise<Character[]>;
  getCharacter(id: string, o?: Ask): Promise<Detail>;
  createCharacter(name?: string): Promise<Character>;
  renameCharacter(id: string, name: string): Promise<Character>;
  duplicateCharacter(id: string): Promise<Character>;
  deleteCharacter(id: string): Promise<{ ok: true; id: string }>;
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
  /** Round A7: end a request past its time limit, keeping what the agent saved. */
  closeRequest(requestId: string): Promise<null>;
  remake(id: string, from: StepId, copy: boolean): Promise<Character>;
  finishCharacter(id: string): Promise<{ ok: true; id: string; finished: true }>;
  advanceToReview(id: string): Promise<{ ok: true; id: string; step: "review" }>;
  patchInfo(id: string, info: Partial<Info>): Promise<{ info: Info }>;
  patchGaze(id: string, scale: number): Promise<{ gazeScale: number }>;
  getEarly(id: string, o?: Ask): Promise<Early>;
  patchEarly(id: string, patch: EarlyPatch): Promise<Early>;
  putSource(id: string, file: Blob, name?: string): Promise<Early>;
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
  bad_request: "Yêu cầu không hợp lệ.",
  invalid_name: "Tên cần từ 1 tới 200 ký tự.",
  invalid_setting: "Giá trị cài đặt không hợp lệ.",
  invalid_kit: "Tệp này không nhập được như một tệp .charakit.",
  invalid_thumbnail: "Ảnh nhỏ cần là ảnh (PNG, JPEG, WebP, GIF) hoặc video (MP4, WebM).",
  invalid_project: "Dữ liệu nhân vật định lưu không hợp lệ.",
  forbidden: "Server của Studio từ chối thao tác này.",
  not_found: "Không tìm thấy nhân vật hoặc tệp.",
  method_not_allowed: "Thao tác này không được hỗ trợ.",
  busy: "Đang có lần lưu khác. Thử lại sau giây lát.",
  conflict: "Nhân vật vừa bị thao tác khác thay đổi. Tải lại rồi thử lại.",
  in_use: "Có tệp đang được dùng nên chưa xóa được. Đóng ứng dụng khác (như Blender) rồi thử lại.",
  not_finished: "Chỉ nhân vật đã xong mới xuất được VRM.",
  no_vrm: "Chưa có VRM để xuất.",
  missing_file: "Thiếu một tệp của nhân vật này.",
  locked: "Agent đang làm nhân vật này. Chờ xong hoặc dừng việc rồi mới sửa được.",
  request_busy: "Agent đang làm nhân vật khác. Chờ việc đó xong.",
  cancelled: "Việc đã bị dừng.",
  request_done: "Việc này đã kết thúc.",
  not_ready: "Kết quả chưa đủ để sang bước sau.",
  bad_stage: "Việc này không làm được thao tác đó lúc này.",
  too_large: "Tệp quá lớn.",
  broken: "Không đọc được dữ liệu nhân vật.",
  broken_file: "Một tệp của nhân vật bị hỏng.",
  internal: "Có lỗi. Thử lại.",
  network: "Không kết nối được tới server của Studio.",
  request_gone: "Không còn việc này: agent hoặc thao tác khác vừa kết thúc nó.",
  // The client's own (U4.9): a call its caller aborted, and one past the caller's time limit.
  aborted: "Đã dừng.",
  timeout: "Server của Studio không trả lời kịp. Thử lại.",
  // The local API's guards (apps/api/server.ts), as {code, requestId}.
  UNAUTHORIZED: "Thiếu khóa của dự án: mở lại Studio từ server của dự án.",
  FORBIDDEN: "Khóa này không được ghi vào dự án.",
  BAD_ORIGIN: "Server của dự án chỉ nhận yêu cầu từ chính nó.",
  NOT_FOUND: "Không tìm thấy dự án hoặc đường dẫn này.",
  BAD_METHOD: "Thao tác này không được hỗ trợ.",
  BAD_TYPE: "Kiểu dữ liệu gửi đi không đúng.",
  BAD_INPUT: "Dữ liệu gửi đi không hợp lệ.",
  BODY_LIMIT: "Tệp quá lớn.",
  DISK_FULL: "Ổ đĩa đã đầy.",
  BUSY: "Server của dự án đang bận. Thử lại sau giây lát.",
  INTERNAL: "Server của dự án gặp lỗi. Thử lại.",
  // The project registry's answers (apps/api/registry.ts, tools/vite-project.ts, tools/project-scope.ts).
  BAD_PROJECT_ID: "Mã dự án không hợp lệ.",
  PROJECT_NOT_FOUND: "Không có dự án này trên máy.",
  PROJECT_NOT_AUTHORIZED: "Dự án có trên máy nhưng không nằm trong danh sách được mở (AAA_PROJECTS).",
  PROJECT_NOT_OPEN_IN_API: "Server của Studio chưa mở dự án này.",
  PROJECT_UNSUPPORTED: "Dự án chưa có phần tích hợp Studio.",
  PROJECT_INVALID: "project.json của dự án sai quy tắc.",
  NOT_EDITABLE: "Dự án chỉ có dữ liệu, không sửa được trong Studio.",
  CAPABILITY_MISSING: "Dự án chưa khai báo tính năng này trong project.json.",
  project_not_found: "Không có dự án này trên máy.",
  project_not_authorized: "Dự án không nằm trong danh sách được mở (AAA_PROJECTS).",
  project_not_open_in_api: "Server của Studio chưa mở dự án này.",
};
/** The words of a code: its own row, else the same code in the other case (the registry's codes come in both). */
const wordsOf = (code: string): string | undefined => ERROR_WORDS[code] ?? ERROR_WORDS[code.toUpperCase()] ?? ERROR_WORDS[code.toLowerCase()];
/** A Vietnamese letter: text with one is the Studio's own words (safe to show); text without is a developer's message. */
const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;
/** Words for a code this table does not know, by the HTTP status. */
const statusWords = (status: number) =>
  status === 401 || status === 403
    ? "Server của Studio từ chối thao tác này."
    : status === 404
      ? "Không tìm thấy nội dung cần dùng trên server."
      : status === 409
        ? "Thao tác vướng một việc khác. Tải lại rồi thử lại."
        : status === 413
          ? "Tệp quá lớn."
          : status >= 500
            ? "Server của Studio gặp lỗi hoặc không trả lời. Thử lại."
            : "Yêu cầu không hợp lệ.";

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
  if (e instanceof AvatarError) return wordsOf(e.code) ?? (VIETNAMESE.test(e.message) ? e.message : e.status ? statusWords(e.status) : ERROR_WORDS.internal);
  if (e instanceof DOMException && e.name === "AbortError") return ERROR_WORDS.aborted;
  // fetch() itself refuses with a TypeError when the server cannot be reached.
  if (e instanceof TypeError && /fetch|network|load failed/i.test(e.message)) return ERROR_WORDS.network;
  const text = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  if (VIETNAMESE.test(text)) return text;
  console.warn("[Xưởng nhân vật]", e);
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
      // Unknown codes and non-JSON answers get words by their status. The server's own message is in its store's
      // language: it is shown only when it has no code and is in Vietnamese.
      const message = d?.error?.message;
      const words = code && wordsOf(code) ? undefined : !code && message && VIETNAMESE.test(message) ? message : statusWords(res.status);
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
    listCharacters: (o) => call("GET", "", o),
    getCharacter: (id, o) => call("GET", `/${enc(id)}`, o),
    createCharacter: (name) => call("POST", "", { json: name ? { name } : {} }),
    renameCharacter: (id, name) => call("PATCH", `/${enc(id)}`, { json: { name } }),
    duplicateCharacter: (id) => call("POST", `/${enc(id)}/duplicate`),
    deleteCharacter: (id) => call("DELETE", `/${enc(id)}`),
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
    remake: (id, from, copy) => call("POST", `/${enc(id)}/remake`, { json: { from, copy } }),
    finishCharacter: (id) => call("POST", `/${enc(id)}/finish`),
    advanceToReview: (id) => call("POST", `/${enc(id)}/review`),
    patchInfo: (id, info) => call("PATCH", `/${enc(id)}/info`, { json: info }),
    patchGaze: (id, scale) => call("PATCH", `/${enc(id)}/gaze`, { json: { scale } }),
    getEarly: (id, o) => call("GET", `/${enc(id)}/early`, o),
    patchEarly: (id, patch) => call("PATCH", `/${enc(id)}/early`, { json: patch }),
    putSource: (id, file, name) => call("PUT", `/${enc(id)}/early/source`, { ...bytes(file), headers: name ? { "X-Filename": enc(name) } : {} }),
    putOverlay: (id, key, png) => call("PUT", `/${enc(id)}/early/overlay/${enc(key)}`, { body: png, type: "image/png" }),
    listMotions: () => call("GET", "/motions"),
    addMotion: (file, name) => call("POST", `/motions?name=${enc(name ?? "")}`, { body: file, type: "application/octet-stream" }),
    getSettings: () => call("GET", "/settings"),
    patchSettings: (patch) => call("PATCH", "/settings", { json: patch }),
  };
}
