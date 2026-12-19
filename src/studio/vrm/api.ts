// Browser client for the VRM workshop API mounted by tools/vite-vrm.ts.
import type { Marks, Proportion, ThreeView } from "./early";
import type { PartFile, Placement } from "./models";
import type { KitSettings, SettingsPatch } from "./dialogs";

export class VrmError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface VrmStatus {
  ready: boolean;
  kit: string;
  data: string;
}

export interface CharacterSummary {
  id: string;
  name: string;
  step: string;
  level?: number;
  finished: boolean;
  updatedAt: string;
  thumb?: { kind: string; url: string | null };
  job?: { id: string; kind: string; stage: string; to?: string | null; steps?: string[] | null; index?: number | null; line?: string | null; progress?: number | null; error?: { message?: string } | null } | null;
  error?: string;
}

export interface CharacterDetail extends CharacterSummary {
  files?: { source: string | null; vrm: string | null; expressions?: string | null };
  info?: Record<string, string>;
  gazeScale?: number;
  expressions?: string | null;
  integrated?: boolean;
  /** Bytes of the review VRM (the kit's server-late lateDetail). */
  vrmSize?: number;
}

export interface EarlyView {
  id: string;
  updatedAt: string | null;
  source: { url: string; width: number | null; height: number | null } | null;
  features: string;
  images: Record<string, { url: string; width: number; height: number; id: string } | null>;
  marks: Marks;
  threeViews: Record<string, { url: string }>;
  threeView: ThreeView;
  production: { phase: string; selected: Record<string, string> } | null;
  candidates: { head: (PartFile & { id: string; name: string }) | null; body: (PartFile & { id: string; name: string }) | null } | null;
  assembled: (PartFile & { role: string })[];
  placements: Record<string, Placement | null>;
  proportion: Proportion;
}

const headers = (json = false): HeadersInit => ({
  "X-Studio": "1",
  ...(json ? { "Content-Type": "application/json" } : {}),
});

async function parse(res: Response) {
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } | string } | null)?.error;
    const message = typeof err === "object" && err?.message ? err.message : typeof err === "string" ? err : res.statusText;
    const code = typeof err === "object" && err?.code ? err.code : String(res.status);
    throw new VrmError(code, message, res.status);
  }
  return data;
}

async function call(method: string, path: string, body?: unknown) {
  const json = body !== undefined && !(body instanceof Blob) && !(body instanceof ArrayBuffer);
  const res = await fetch(path, {
    method,
    headers: method === "GET" || method === "HEAD" ? undefined : headers(json),
    body: body === undefined ? undefined : json ? JSON.stringify(body) : (body as BodyInit),
  });
  return parse(res);
}

export const vrmApi = {
  status: () => call("GET", "/__vrm/status") as Promise<VrmStatus>,
  settings: () => call("GET", "/api/settings") as Promise<KitSettings>,
  patchSettings: (patch: SettingsPatch) => call("PATCH", "/api/settings", patch) as Promise<KitSettings>,
  openFolder: () => call("POST", "/api/settings/open-folder", {}),
  list: () => call("GET", "/api/characters") as Promise<CharacterSummary[]>,
  get: (id: string) => call("GET", "/api/characters/" + encodeURIComponent(id)) as Promise<CharacterDetail>,
  create: (name?: string) => call("POST", "/api/characters", name ? { name } : {}) as Promise<CharacterSummary>,
  rename: (id: string, name: string) => call("PATCH", "/api/characters/" + encodeURIComponent(id), { name }) as Promise<CharacterSummary>,
  remove: (id: string) => call("DELETE", "/api/characters/" + encodeURIComponent(id)),
  duplicate: (id: string) => call("POST", "/api/characters/" + encodeURIComponent(id) + "/duplicate") as Promise<CharacterSummary>,
  early: (id: string) => call("GET", "/api/characters/" + encodeURIComponent(id) + "/early") as Promise<EarlyView>,
  patchEarly: (id: string, patch: Record<string, unknown>) => call("PATCH", "/api/characters/" + encodeURIComponent(id) + "/early", patch) as Promise<EarlyView>,
  putSource: (id: string, file: Blob) =>
    fetch("/api/characters/" + encodeURIComponent(id) + "/early/source", { method: "PUT", headers: { "X-Studio": "1", "Content-Type": file.type || "application/octet-stream" }, body: file }).then(parse) as Promise<EarlyView>,
  putOverlay: (id: string, key: string, png: Blob) =>
    fetch("/api/characters/" + encodeURIComponent(id) + "/early/overlay/" + encodeURIComponent(key), { method: "PUT", headers: { "X-Studio": "1", "Content-Type": "image/png" }, body: png }).then(parse),
  motions: () => call("GET", "/api/motions") as Promise<{ id: string; name: string; url: string }[]>,
  addMotion: (file: File) =>
    fetch("/api/motions?name=" + encodeURIComponent(file.name), { method: "POST", headers: { "X-Studio": "1", "Content-Type": "application/octet-stream" }, body: file }).then(parse) as Promise<{ id: string; name: string; url: string }>,
  attachRequest: (requestId: string, png: Blob) =>
    fetch("/api/requests/" + encodeURIComponent(requestId) + "/attachment", { method: "PUT", headers: { "X-Studio": "1", "Content-Type": "image/png" }, body: png }).then(parse),
  patchGaze: (id: string, scale: number) => call("PATCH", "/api/characters/" + encodeURIComponent(id) + "/gaze", { scale }) as Promise<{ gazeScale: number }>,
  remake: (id: string, from: string, copy: boolean) => call("POST", "/api/characters/" + encodeURIComponent(id) + "/remake", { from, copy }) as Promise<CharacterSummary>,
  previewRequest: (characterId: string, kind: string, input: Record<string, unknown> = {}) =>
    call("POST", "/api/requests", { characterId, kind, input, preview: true }) as Promise<{ request: { id: string }; text: string }>,
  request: (characterId: string, kind: string, input: Record<string, unknown> = {}, id?: string, text?: string) =>
    call("POST", "/api/requests", { characterId, kind, input, id, text }) as Promise<{ request: { id: string }; text: string }>,
  currentRequest: () => call("GET", "/api/requests/current") as Promise<{ text?: string } | null>,
  cancel: (id: string) => call("POST", "/api/requests/" + encodeURIComponent(id) + "/cancel", {}),
  dismiss: (id: string) => call("POST", "/api/requests/" + encodeURIComponent(id) + "/dismiss", {}),
  finish: (id: string) => call("POST", "/api/characters/" + encodeURIComponent(id) + "/finish"),
  review: (id: string) => call("POST", "/api/characters/" + encodeURIComponent(id) + "/review"),
  patchInfo: (id: string, info: Record<string, string>) => call("PATCH", "/api/characters/" + encodeURIComponent(id) + "/info", info) as Promise<{ info: Record<string, string> }>,
  setThumbnail: (id: string, file: File) =>
    fetch("/api/characters/" + encodeURIComponent(id) + "/thumbnail", { method: "PUT", headers: { "X-Studio": "1", "Content-Type": file.type || "application/octet-stream" }, body: file }).then(parse),
  importKit: (file: File) =>
    fetch("/api/characters/import", { method: "POST", headers: { "X-Studio": "1", "Content-Type": "application/octet-stream" }, body: file }).then(parse) as Promise<CharacterSummary>,
  exportVrm: (id: string) => "/api/characters/" + encodeURIComponent(id) + "/export.vrm",
  exportKit: (id: string) => "/api/characters/" + encodeURIComponent(id) + "/export.charakit",
};
