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
//   POST   …/avatars/requests/<rid>/begin | progress | complete | fail    the agent's side (pipelines/avatar/agent-session.mjs)
//   GET    …/avatars/motions, POST …/avatars/motions?name=  VRMA bytes, GET …/avatars/motions/<mid>.vrma
//   GET    …/avatars/settings, PATCH …/avatars/settings                agent and image settings
//
// Every call sends X-Studio: 1 (the guard of /studio-api). Errors are {error: {code, message}}; the code picks the
// Vietnamese words here, whatever language the server's message is in. Until A2 serves these routes the workspace uses
// the in-browser mock (apps/studio/avatar/mock.ts): `?avatars=http` picks this client instead.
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

export interface AvatarApi {
  /** "mock" until A2 serves the routes, then "http". */
  readonly kind: "mock" | "http";
  listCharacters(): Promise<Character[]>;
  getCharacter(id: string): Promise<Detail>;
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
  currentRequest(): Promise<Request | null>;
  cancelJob(requestId: string): Promise<null>;
  dismissFailure(requestId: string): Promise<null>;
  remake(id: string, from: StepId, copy: boolean): Promise<Character>;
  finishCharacter(id: string): Promise<{ ok: true; id: string; finished: true }>;
  advanceToReview(id: string): Promise<{ ok: true; id: string; step: "review" }>;
  patchInfo(id: string, info: Partial<Info>): Promise<{ info: Info }>;
  patchGaze(id: string, scale: number): Promise<{ gazeScale: number }>;
  getEarly(id: string): Promise<Early>;
  patchEarly(id: string, patch: EarlyPatch): Promise<Early>;
  putSource(id: string, file: Blob, name?: string): Promise<Early>;
  putOverlay(id: string, key: string, png: Blob): Promise<{ ok: true }>;
  listMotions(): Promise<Motion[]>;
  addMotion(file: Blob, name?: string): Promise<Motion>;
  getSettings(): Promise<Record<string, unknown>>;
  patchSettings(patch: Record<string, unknown>): Promise<Record<string, unknown>>;
}

/** The kit's error codes (charakuru/server-api.mjs STATUS), in the Studio's words. */
const ERROR_WORDS: Record<string, string> = {
  bad_request: "Yêu cầu không hợp lệ.",
  invalid_name: "Tên cần từ 1 tới 200 ký tự.",
  invalid_setting: "Giá trị cài đặt không hợp lệ.",
  invalid_kit: "Tệp này không nhập được như một tệp .charakit.",
  invalid_thumbnail: "Ảnh nhỏ cần là ảnh (PNG, JPEG, WebP, GIF) hoặc video (MP4, WebM).",
  invalid_project: "Dữ liệu nhân vật định lưu không hợp lệ.",
  forbidden: "Không mở được tệp này.",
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
};

export class AvatarError extends Error {
  constructor(
    readonly code: string,
    message?: string,
    readonly status = 0,
  ) {
    super(message ?? ERROR_WORDS[code] ?? ERROR_WORDS.internal);
  }
}
/** The words for an error code, as the browser and the toasts show them. */
export const errorWords = (e: unknown) => (e instanceof AvatarError ? (ERROR_WORDS[e.code] ?? e.message) : e instanceof Error ? e.message : String(e));

/** The client of the planned routes, for the project this page opened. */
export function httpAvatarApi(project: string): AvatarApi {
  const base = `/studio-api/v1/projects/${encodeURIComponent(project)}/avatars`;
  const enc = encodeURIComponent;
  async function call<T>(method: string, path: string, o: { json?: unknown; body?: Blob; type?: string; headers?: Record<string, string> } = {}): Promise<T> {
    let res: Response;
    try {
      res = await fetch(base + path, {
        method,
        cache: "no-store",
        redirect: "error",
        headers: { "X-Studio": "1", ...(o.json !== undefined ? { "Content-Type": "application/json" } : o.type ? { "Content-Type": o.type } : {}), ...o.headers },
        body: o.json !== undefined ? JSON.stringify(o.json) : o.body,
      });
    } catch {
      throw new AvatarError("network");
    }
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!res.ok) {
      const e = (data as { error?: { code?: string; message?: string } } | null)?.error;
      throw new AvatarError(e?.code ?? String(res.status), e?.code && ERROR_WORDS[e.code] ? undefined : e?.message, res.status);
    }
    return data as T;
  }
  const bytes = (file: Blob) => ({ body: file, type: file.type || "application/octet-stream" });
  return {
    kind: "http",
    listCharacters: () => call("GET", ""),
    getCharacter: (id) => call("GET", `/${enc(id)}`),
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
    currentRequest: () => call("GET", "/requests/current"),
    cancelJob: (requestId) => call("POST", `/requests/${enc(requestId)}/cancel`, { json: {} }),
    dismissFailure: (requestId) => call("POST", `/requests/${enc(requestId)}/dismiss`, { json: {} }),
    remake: (id, from, copy) => call("POST", `/${enc(id)}/remake`, { json: { from, copy } }),
    finishCharacter: (id) => call("POST", `/${enc(id)}/finish`),
    advanceToReview: (id) => call("POST", `/${enc(id)}/review`),
    patchInfo: (id, info) => call("PATCH", `/${enc(id)}/info`, { json: info }),
    patchGaze: (id, scale) => call("PATCH", `/${enc(id)}/gaze`, { json: { scale } }),
    getEarly: (id) => call("GET", `/${enc(id)}/early`),
    patchEarly: (id, patch) => call("PATCH", `/${enc(id)}/early`, { json: patch }),
    putSource: (id, file, name) => call("PUT", `/${enc(id)}/early/source`, { ...bytes(file), headers: name ? { "X-Filename": enc(name) } : {} }),
    putOverlay: (id, key, png) => call("PUT", `/${enc(id)}/early/overlay/${enc(key)}`, { body: png, type: "image/png" }),
    listMotions: () => call("GET", "/motions"),
    addMotion: (file, name) => call("POST", `/motions?name=${enc(name ?? "")}`, { body: file, type: "application/octet-stream" }),
    getSettings: () => call("GET", "/settings"),
    patchSettings: (patch) => call("PATCH", "/settings", { json: patch }),
  };
}
