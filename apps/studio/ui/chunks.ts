// HU1: the parts of the page that come late, each in a file of its own (a chunk, asked for with import()).
//
// A browser remembers a module that did not come by its address until the page goes: Chrome every one, Safari what a
// module imports. Asking again gives the same error and asks the server for nothing, also when the network has long been
// back. And Vite asks for a part's stylesheet once, so the second time the part would come without its looks. part() asks
// for what is missing under another address instead:
//   - fetch() looks whether a file is there now, as it leaves nothing behind when it is not;
//   - one that is goes into an import map, so that every module that imports it gets the new address, once for the page;
//   - the part's own file, whose address import() has used up, is imported by the new one.
//
// After an update of the online Studio the files of a page opened before it are not there any more: only a new page has the
// new ones. The error is the same as in a break of the network, so whoever shows it says what helps when, and offers both
// ways: Try again, and Reload the page (command page.reload). Nothing reloads by itself, and the browser asks about unsaved
// work as always. An error in a part that did come (a bug) is not that: a reload would bring the same one.
import { t } from "../lang";
import { button } from "./button";
import { fire } from "./commands";
import { h } from "./dom";

/** The files that did not come, by address, and the address under which one came since. */
const missing = new Set<string>(),
  anew = new Map<string, string>();
let turn = 0,
  looking: Promise<void> | null = null,
  hearing = false;

/** Vite puts a link into the page for every file a part imports: the ones that fail are heard there. The page's own script
 *  is among them, for a part that imports from it, and that one is here already: a second one would start the Studio twice. */
function hear() {
  if (hearing) return;
  hearing = true;
  addEventListener("error", ({ target }) => void (target instanceof HTMLLinkElement && target.rel === "modulepreload" && ![...document.scripts].some((s) => s.src === target.href) && missing.add(target.href)), true);
}

/** Look for the missing files; those that are there again count from now on. */
async function look() {
  const came: [at: string, now: string][] = [];
  await Promise.all(
    [...missing].map(async (at) => {
      const now = `${at}${at.includes("?") ? "&" : "?"}again=${++turn}`;
      const there = await fetch(now).then(async (r) => r.ok && /javascript/.test(r.headers.get("content-type") ?? "") && !!(await r.blob()), () => false);
      if (there) came.push([at, now]);
    }),
  );
  if (!came.length) return;
  for (const [at, now] of came) missing.delete(at), anew.set(at, now);
  // `imports` is for the modules still to come. A rule there is left out for an address the page has asked for by
  // import(), and one of these files may import such a one: for them it is said again, each by its own new address.
  const all = Object.fromEntries(anew);
  document.head.append(h("script", { type: "importmap" }, JSON.stringify({ imports: Object.fromEntries(came), scopes: Object.fromEntries(came.map(([, now]) => [now, all])) })));
}

const NO_STYLE = "Unable to preload CSS for ";
/** What import() says of a file that did not come (404, a page in its place, no network), after the browsers: Chrome,
 *  Firefox, Safari twice; and Vite of a stylesheet. Vite's event vite:preloadError comes for a bug in the part too. */
const GONE = new RegExp(`^(Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|'.*' is not a valid JavaScript MIME type|${NO_STYLE})`);
/** Whether `e` says that a file of the page did not come. */
export const gone = (e: unknown) => e instanceof Error && GONE.test(e.message);
/** Why something failed, in words for a message. */
export const why = (e: unknown) =>
  gone(e)
    ? t("This part of the page did not arrive. If the network was cut for a moment, try again. If the Studio was updated since you opened this page, reload the page.")
    : e instanceof Error
      ? e.message
      : String(e);
/** The button of a message (apps/studio/toast.ts) that reloads the page. */
export const RELOAD = { label: t("Reload the page"), run: () => void fire("page.reload") };
/** The ways on in a message about `e`: Try again, which runs `run`, and beside it Reload the page where that can help. */
export const ways = (e: unknown, run: () => void) => {
  const again = { label: t("Try again"), run };
  return gone(e) ? ([again, RELOAD] as const) : again;
};
/** The same under "… did not open." in a panel; `again` is its Try again button. */
export const failure = (e: unknown, again: HTMLElement) =>
  gone(e)
    ? [h("p", null, why(e)), h("code", null, (e as Error).message), h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" }, again, button({ variant: "outline", size: "sm", cmd: "page.reload" }, t("Reload the page")))]
    : [h("code", null, why(e)), again];

/** A stylesheet that did not come, once more; with Vite's own words when it still does not. */
const style = (href: string) =>
  new Promise<void>((done, fail) => {
    const link = h("link", { rel: "stylesheet", href, on: { load: () => done(), error: () => (link.remove(), fail(new Error(NO_STYLE + href))) } });
    document.head.append(link);
  });

/** The module in a chunk imported by its address. Where other chunks import the same file, the build keeps the module as a
 *  whole under a short name in it, and import() in the source is made to take that one. */
const whole = (chunk: object): unknown => Object.values(chunk).find((x) => (x as { [Symbol.toStringTag]?: string } | null)?.[Symbol.toStringTag] === "Module") ?? chunk;

/** A part of the page: `load` is its import(), `pick` what is wanted of it. Each call of the function returned loads it, and
 *  after a failure really asks again. */
export function part<M, P = M>(load: () => Promise<M>, pick?: (module: M) => P): () => Promise<P> {
  let unstyled = "";
  const get = async (): Promise<M> => {
    hear();
    if (missing.size) await (looking ??= look().finally(() => (looking = null)));
    if (unstyled) await style(unstyled);
    unstyled = "";
    try {
      return await load();
    } catch (e) {
      const said = e instanceof Error ? e.message : "",
        at = /^(?:Failed to fetch|error loading) dynamically imported module: (\S+)/.exec(said)?.[1];
      if (said.startsWith(NO_STYLE)) unstyled = said.slice(NO_STYLE.length);
      if (!at) throw e;
      const now = anew.get(at);
      if (now)
        try {
          return whole(await import(/* @vite-ignore */ now)) as M;
        } catch (e) {
          // Something it imports is still missing, or it has a bug: it is looked for again the next time.
          anew.delete(at);
          missing.add(at);
          throw e;
        }
      missing.add(at);
      throw e;
    }
  };
  return async () => {
    const module = await get();
    return pick ? pick(module) : (module as unknown as P);
  };
}
