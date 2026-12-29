// Personal, per-material looks. A revision of a different model cannot inherit this one's settings.
import { revisionOf } from "../../../packages/animation/identity";
import { SaidError, t } from "../lang";
import { PART_LIMIT, registerExtension } from "./extensions";
import { laid, within } from "./laid";
import { projectKey, tellKept } from "./storage";

export const roles = ["skin", "cloth", "hair", "metal", "eye"] as const;
export const masks = ["material", "red", "iris"] as const;
export interface Look {
  version: 1;
  item: string;
  revision: string;
  material: string;
  role: typeof roles[number];
  mask: typeof masks[number];
  shade: number;
  gloss: number;
  rim: number;
  line: number;
  profile: number;
  back: number;
  u: number;
  v: number;
  radius: number;
  blink: number;
  gaze: number;
}
let opaque = false;
const key = () => projectKey("actorLooks");
const local = () => typeof location !== "undefined" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
  && globalThis.document?.documentElement.dataset.hosted === undefined && globalThis.document?.documentElement.dataset.shared === undefined
  && new URLSearchParams(location.search).get("actorLook") !== "0";
export const canStyle = () => !opaque && local();
export const lookId = (e: Pick<Look, "item" | "revision" | "material">) => revisionOf(JSON.stringify([e.item, e.revision, e.material]));
const word = (v: unknown, n: number) => typeof v === "string" && v.length > 0 && v.length <= n && !/[\x00-\x1f]/.test(v);
export function validLook(v: unknown): v is Look {
  const data = v as Look;
  return data?.version === 1 && word(data.item, 220) && !data.item.startsWith("local:") && word(data.material, 1024) &&
    word(data.revision, 16) && /^[a-f0-9]{16}$/.test(data.revision) && roles.includes(data.role) && masks.includes(data.mask) &&
    within(data.shade, -100, 100) && within(data.gloss, 0, 100) && within(data.rim, 0, 100) && within(data.line, 0, 8) &&
    within(data.u, 0, 100) && within(data.v, 0, 100) && within(data.radius, 1, 100) &&
    [data.profile, data.back, data.gaze, data.blink].every((x) => within(x, 0, 100)) && Object.keys(data).length === 17;
}
function validMap(raw: unknown): raw is string {
  if (raw === "") return true;
  if (typeof raw !== "string" || raw.length > PART_LIMIT) return false;
  try {
    const map = JSON.parse(raw);
    return !!map && !Array.isArray(map) && typeof map === "object" &&
      Object.entries(map).every(([k, v]) => validLook(v) && lookId(v) === k);
  } catch { return false; }
}
const store = laid<Look>("actorLooks", (v) => validLook(v) ? v : null);
export const onLooks = store.on;
export const looks = () => canStyle() ? [...store.all().values()] : [];
export function changeLook(id: string, next: Look | null, was: Look | null) {
  const raw = localStorage.getItem(key()) ?? "";
  if (!canStyle() || !validMap(raw) || (next && (!validLook(next) || lookId(next) !== id))) throw new SaidError(t("This material profile cannot be saved here."));
  const map = JSON.parse(raw || "{}");
  if (JSON.stringify(map[id] ?? null) !== JSON.stringify(was))
    throw new SaidError(t("This profile changed in another window. Open it again."));
  if (next) map[id] = next;
  else delete map[id];
  if (JSON.stringify(map).length > PART_LIMIT) throw new SaidError(t("There is no more room for material profiles."));
  store.keep([[id, next]]);
}

export function registerLooks(page: () => boolean) {
  registerExtension<string>({
    id: "shader.actors", version: 1, label: t("Character material profiles"),
    limit: PART_LIMIT, entries: true, kept: true, valid: validMap, empty: () => "",
    apply(data, revision, part) {
      opaque = !!part && (part.version !== 1 || !validMap(part.data));
      if (!local() || !page() || revision <= 0 || opaque || data === (localStorage.getItem(key()) ?? "")) return;
      if (data) localStorage.setItem(key(), data);
      else localStorage.removeItem(key());
      tellKept("actorLooks");
    },
    capture() {
      if (!page() || !canStyle()) return;
      const raw = localStorage.getItem(key()) ?? "";
      return validMap(raw) ? raw : undefined;
    },
    words: (entry) => validLook(entry) ? entry.material : t("Character material profiles"),
  });
}
