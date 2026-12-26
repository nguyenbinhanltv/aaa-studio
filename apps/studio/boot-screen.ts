import { num, t } from "./lang";
import {activeProject} from "./project/storage"
import {projectLink} from "./project/links"
import type {Project} from "../../packages/project-api"
// Studio v3 B1: the Studio's loading screen and error screen: the Studio's frame (top bar, a neutral rail, empty panels
// and the five steps in the viewport cell). The Studio builds it itself (round 5): a project's page holds none of it.
//   const boot = bootScreen(name)  build the frame, count the bytes the page fetches, catch start-up errors
//   boot.opening(name)         the project's name, once the local store gave it
//   boot.step(id)              a step begins (gpu, cast, stage, warm, studio); the ones before it are done
//   boot.fail(error)           the loading screen becomes the error screen: the step that broke, the message, "Tải lại",
//                              "Chép chi tiết" (stack, browser, GPU) and a link to a light ?item=
//   boot.handOver(mount)       the frame gives up the id #studio, mount() puts the real shell in the page
//                              (apps/studio/ui/shell.ts makes its own #studio), and the frame goes as that one arrives
//   boot.done()                the frame goes now (?qa, where no Studio mounts)
// Until the frame goes, an uncaught error or an unhandled rejection is a start-up error. A step's bar counts the bytes
// of the files fetched during it whose size the server gives (not compressed ones); they stay written on its row.
// The frame is not quite opaque (99.6 %), as the old loading screen was not: the old HUD under it is still
// composited, so Chrome rasters its layers during the warm-up rather than in the first frames after it (a fully opaque
// cover is culled). Studio v3 B3: that HUD is under the frame on ?qa only; the Studio's page has none during start-up
// (it comes in with the Phòng tập, legacy-game-arena/hud/page.ts, which shows its labels once then).
import "./styles/tokens.css";
import "./boot-screen.css";
import { h } from "./ui/dom";

const STEPS = ["gpu", "cast", "stage", "warm", "studio"] as const;
export type BootStep = (typeof STEPS)[number];
const mb = (n: number) => num(n / 1048576, { maximumFractionDigits: 1 }) + " MB";

/** The GPU's name, from a throwaway context: the page's own may be the thing that failed. */
function gpu() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return t("no WebGL2");
    const x = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return name;
  } catch {
    return t("could not be read");
  }
}

const STEP_NAMES: Record<BootStep, string> = { gpu: t("Start the graphics"), cast: t("Load the characters"), stage: t("Build the stage"), warm: t("Warm up the shaders"), studio: t("Open the Studio", "step") };
const openingWords = (name?: string) => (name ? t("Opening {name}…", { name }) : t("Opening…"));
/** The frame, as the page painted it before round 5, or built now; `name` is the project's. */
function buildFrame(name?: string) {
  const have = document.querySelector<HTMLElement>(".st-boot");
  if (have) return have;
  const blank = (cls: string) => h("div", { class: cls, "aria-hidden": "true" });
  const frame = h(
    "div",
    { id: "studio", class: "st-boot", data: { boot: "gpu" } },
    h("header", { data: { hook: "boot-top" }, class: "bt-top" }, h("b", null, "AAA Studio"), h("span", null, openingWords(name))),
    h("div", { class: "bt-rail", "aria-hidden": "true", data: { hook: "boot-rail" } }, h("i", { class: "brand-mark" })),
    blank("bt-side"),
    h(
      "main",
      { data: { hook: "boot-view" }, class: "bt-view" },
      h("div", { class: "bt-card", role: "status", "aria-live": "polite" }, h("b", { class: "bt-head" }, t("Opening the Studio")),
        h("ol", { data: { hook: "boot-steps" }, class: "bt-steps" }, ...STEPS.map((s, i) => h("li", { data: { step: s, state: i ? undefined : "now" } }, STEP_NAMES[s])))),
    ),
    blank("bt-insp"),
    blank("bt-trans"),
    blank("bt-status"),
  );
  // Before the page's own corner (the project's frame rate and mute), which stays in reach above the frame.
  const corner = document.querySelector("body > aside");
  if (corner) corner.before(frame);
  else document.body.append(frame);
  return frame;
}

export function bootScreen(name?: string) {
  const frame = buildFrame(name);
  const card = frame.querySelector<HTMLElement>(".bt-card")!;
  const rows = [...card.querySelectorAll<HTMLElement>(".bt-steps li")];
  const t0 = performance.now();
  let at = 0,
    failed = false,
    over = false,
    queued = 0;
  // Per step: bytes arrived and bytes announced.
  const bytes = STEPS.map(() => [0, 0]);
  const fill = h("i");
  const bar = h("div", { class: "bt-bar", role: "progressbar", "aria-valuemin": 0 }, fill);
  function paint() {
    queued = 0;
    rows.forEach((row, i) => {
      const [got, all] = bytes[i];
      if (!all) return;
      row.dataset.bytes = `${got}/${all}`;
      const note = row.querySelector("small") ?? row.appendChild(h("small"));
      note.textContent = i === at ? `${mb(got)} / ${mb(all)}` : mb(got);
    });
    const [got, all] = bytes[at];
    bar.hidden = !all || failed;
    if (!all) return;
    rows[at].append(bar);
    bar.setAttribute("aria-valuemax", String(all));
    bar.setAttribute("aria-valuenow", String(got));
    bar.setAttribute("aria-valuetext", `${mb(got)} / ${mb(all)}`);
    fill.style.width = `${Math.min(100, (100 * got) / all)}%`;
  }
  const later = () => void (queued ||= requestAnimationFrame(paint));

  // HU7: Ctrl+S saves the project once the Studio is there (ui/keymap.ts). Until then too the browser does not get it: its
  // own window would save this page, which holds none of the work.
  addEventListener("keydown", (e) => {
    const key = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.code;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (key === "s" || key === "KeyS")) e.preventDefault();
  });

  // Every fetch until the frame goes: a clone of the response is read beside the caller, for its byte count.
  const raw = window.fetch;
  window.fetch = (input, init) =>
    raw.call(window, input, init).then((r) => {
      const all = +(r.headers.get("content-length") ?? 0),
        b = bytes[at];
      if (over || !r.ok || !r.body || !all || r.headers.has("content-encoding")) return r;
      b[1] += all;
      const reader = r.clone().body!.getReader();
      const pump = (): Promise<void> =>
        reader.read().then(({ done, value }) => {
          if (done) return;
          b[0] += value.byteLength;
          later();
          return pump();
        });
      pump().catch(() => {});
      later();
      return r;
    });

  const onError = (e: ErrorEvent) => fail(e.error ?? e.message);
  const onRejection = (e: PromiseRejectionEvent) => fail(e.reason);
  addEventListener("error", onError);
  addEventListener("unhandledrejection", onRejection);

  function opening(name: string) {
    if (!failed && !over) frame.querySelector(".bt-top span")!.textContent = openingWords(name);
  }

  function step(id: BootStep) {
    if (failed || over) return;
    at = STEPS.indexOf(id);
    frame.dataset.boot = id;
    rows.forEach((row, i) => (row.dataset.state = i < at ? "done" : i === at ? "now" : ""));
    paint();
  }

  function fail(e: unknown) {
    if (failed || over) return;
    failed = true;
    const error = e instanceof Error ? e : new Error(String(e));
    const name = rows[at].firstChild!.textContent!.trim();
    const after = num((performance.now() - t0) / 1000, { maximumFractionDigits: 1 });
    const details = [
      t("AAA Studio: error at start-up"),
      t("Step: {name} ({STEPS})", { name, STEPS: STEPS[at] }),
      t("Error: {error}", { error: error.message }),
      t("Address: {href}", { href: location.href }),
      t("After: {after} s", { after }),
      t("Browser: {userAgent}", { userAgent: navigator.userAgent }),
      `GPU: ${gpu()}`,
      "Stack:",
      error.stack ?? t("(none)"),
    ].join("\n");
    frame.dataset.bootState = "error";
    rows[at].dataset.state = "fail";
    paint();
    card.querySelector(".bt-head")!.textContent = t("The Studio did not open");
    frame.querySelector(".bt-top span")!.textContent = t("Error at start-up");
    const more = h("details", null, h("summary", null, t("Details")), h("pre", null, details));
    const copy = h("button", { data: { hook: "boot-copy" }, class: "bt-btn bt-copy", type: "button", "data-variant": "outline" }, t("Copy the details"));
    copy.onclick = async () => {
      let ok = false;
      try {
        await navigator.clipboard.writeText(details);
        ok = true;
      } catch {
        // No clipboard (an insecure page, or refused): select the details so Ctrl+C takes them.
        more.open = true;
        getSelection()?.selectAllChildren(more.querySelector("pre")!);
      }
      copy.textContent = ok ? t("Copied") : t("Could not copy: the text is selected under Details");
      setTimeout(() => (copy.textContent = t("Copy the details")), 2500);
    };
    const reload = h("button", { class: "bt-btn", type: "button", on: { click: () => location.reload() } }, t("Reload"));
    // HIYUKI is the lightest item; an item named in the address may be what broke.
    const id = activeProject()
    const fallback = (import.meta.env.STUDIO_PACKAGES as Project[]).find(p=>p.id===id)?.lightItem
    const light = fallback && new URLSearchParams(location.search).get("item") !== fallback;
    card.append(
      h(
        "div",
        { class: "bt-error", role: "alert" },
        h("p", null, h("strong", null, t("It failed at the step {name}.", { name }))),
        h("code", { class: "bt-msg" }, error.message || t("Unknown error")),
        h("div", { class: "bt-actions" }, reload, copy),
        light ? h("a", { href: projectLink({ item: fallback! }) }, t("Open with a light item (?item={fallback})", { fallback })) : null,
        h("a", { href: "/studio" }, t("Back to the project list")),
        more,
      ),
    );
    reload.focus();
  }

  function done() {
    over = true;
    window.fetch = raw;
    removeEventListener("error", onError);
    removeEventListener("unhandledrejection", onRejection);
    frame.remove();
  }

  function handOver(mount: () => void) {
    if (failed) return;
    frame.id = "st-boot";
    new MutationObserver((_, watch) => {
      if (!document.getElementById("studio")) return;
      watch.disconnect();
      done();
    }).observe(document.body, { childList: true });
    mount();
  }

  return { opening, step, fail, done, handOver };
}
