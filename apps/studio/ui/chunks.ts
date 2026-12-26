// HU1: the parts of the page that come late, each in a file of its own (a chunk, asked for with import()).
//
// Chrome remembers a module that did not come by its address until the page goes: asked again it gives the same error and
// asks the server for nothing, also when the network has long been back. And Vite asks for a part's stylesheet once, so the
// second time the part would come without its looks. So part() asks as the page always did, and only when that fails looks
// for what is missing and tries once more:
//   - fetch() asks for a missing file under another address, as it leaves nothing behind when the file is not there;
//   - one that is there goes into an import map, for the modules that come from then on. Its first address stays dead, so
//     no module is in the page twice;
//   - the part's own file, whose address import() has used up, is imported by the new one;
//   - a stylesheet is asked for once more under its own.
// A part that comes waits for none of this, whatever another one misses. One that fails waits for the looks begun before
// it. Safari asks the server again itself and does not name the file, so there, and in Firefox (not tried), only the
// stylesheet needs help.
//
// Try again is offered where it can help. In Chrome it cannot when a file came but one that it imports did not and that file
// stands between the part and the missing one: a room of effects may stay closed so after another one was opened in a break
// (trinity after tempest, by trinity-stage-*.js), and a card of the VFX library by what it imports (/vfx-vendor/, whose files Vite
// puts no link into the page for). It shows when all that was missing is there again and the part still fails. Nor can it
// bring there what the project's package asks for by itself (its sounds, its rooms), nor in Safari a file that had a page
// in its place. Safari does not tell when a file came and one of its imports did not: there Try again stays and may not help.
// Reload the page is the sure way out and always there.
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
/** How long a file or a stylesheet asked for once more may take, ms; then it counts as not there. */
const PATIENCE = 15000;
let turn = 0,
  looking = Promise.resolve(false),
  hearing = false;

/** Vite puts a link into the page for every file a part imports: the ones that fail are heard there. Chrome does not ask for
 *  one again that the page has, so none of those is among them. */
function hear() {
  if (hearing) return;
  hearing = true;
  addEventListener("error", ({ target }) => void (target instanceof HTMLLinkElement && target.rel === "modulepreload" && missing.add(target.href)), true);
}

/** Look for the missing files; those that are there again count from now on. True when all of them are. One look at a time: a
 *  file gets one new address. */
const look = () =>
  (looking = looking.then(async () => {
    const all = missing.size,
      came: [at: string, now: string][] = [];
    await Promise.all(
      [...missing].map(async (at) => {
        const now = `${at}${at.includes("?") ? "&" : "?"}again=${++turn}`;
        const there = await fetch(now, { signal: AbortSignal.timeout(PATIENCE) })
          .then(async (r) => r.ok && /javascript/.test(r.headers.get("content-type") ?? "") && !!(await r.blob()))
          .catch(() => false);
        if (there) came.push([at, now]);
      }),
    );
    if (!came.length) return false;
    for (const [at, now] of came) missing.delete(at), anew.set(at, now);
    // `imports` is for the modules still to come. A rule there is left out for an address the page has asked for by
    // import(), and one of these files may import such a one: for them it is said again, each by its own new address.
    const known = Object.fromEntries(anew);
    document.head.append(h("script", { type: "importmap" }, JSON.stringify({ imports: Object.fromEntries(came), scopes: Object.fromEntries(came.map(([, now]) => [now, known])) })));
    return came.length === all;
  }));

const NO_STYLE = "Unable to preload CSS for ";
/** What import() says of a file that did not come (404, a page in its place, no network), after the browsers: Chrome,
 *  Firefox, Safari twice; and Vite of a stylesheet. Vite's event vite:preloadError comes for a bug in the part too. */
const GONE = new RegExp(`^(Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|'.*' is not a valid JavaScript MIME type|${NO_STYLE})`);
/** Safari's words for a page in the file's place: it keeps that answer and does not ask again. */
const NO_MODULE = /^'.*' is not a valid JavaScript MIME type/;
/** Whether `e` says that a file of the page did not come. */
export const gone = (e: unknown) => e instanceof Error && GONE.test(e.message);
/** The errors of part() after which it may still bring what is missing. */
const ours = new WeakSet<Error>();
/** What Firefox and Safari say; Safari then asks the server again when the page does. */
const ASKS_AGAIN = /^(error loading dynamically imported module|Importing a module script failed)/;
/** Whether Try again can help after `e`. */
export const again = (e: unknown) => !gone(e) || ours.has(e as Error) || ASKS_AGAIN.test((e as Error).message);
/** Why something failed, in words for a message. */
export const why = (e: unknown) =>
  !gone(e)
    ? e instanceof Error
      ? e.message
      : String(e)
    : again(e)
      ? t("This part of the page did not arrive. If the network was cut for a moment, try again. If the Studio was updated since you opened this page, reload the page.")
      : t("This part of the page did not arrive, and trying again does not bring it. Reload the page.");
/** The button of a message (apps/studio/toast.ts) that reloads the page. */
export const RELOAD = { label: t("Reload the page"), run: () => void fire("page.reload") };
/** The ways on in a message about `e`: Try again, which runs `run`, and Reload the page, each where it can help. */
export const ways = (e: unknown, run: () => void) => {
  const retry = { label: t("Try again"), run };
  return !gone(e) ? retry : again(e) ? ([retry, RELOAD] as const) : RELOAD;
};
/** The same under "… did not open." in a panel; `retry` is its Try again button. */
export const failure = (e: unknown, retry: HTMLElement) =>
  gone(e)
    ? [h("p", null, why(e)), h("code", null, (e as Error).message), h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" }, again(e) && retry, button({ variant: "outline", size: "sm", cmd: "page.reload" }, t("Reload the page")))]
    : [h("code", null, why(e)), retry];

const sheets = () => [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')];
/** Whether a stylesheet is there. Chrome says `load` also when a page stood in its place, and has no rule of it then; the
 *  rules of one that broke off it does not let anybody read. */
function styled(link: HTMLLinkElement) {
  try {
    return !!link.sheet?.cssRules.length;
  } catch {
    return false;
  }
}
/** A stylesheet that did not come, once more; with Vite's own words when it still does not. */
const style = (href: string) =>
  new Promise<void>((done, fail) => {
    const lost = () => (clearTimeout(late), link.remove(), fail(new Error(NO_STYLE + href))),
      late = setTimeout(lost, PATIENCE),
      link = h("link", { rel: "stylesheet", href, on: { load: () => (styled(link) ? (clearTimeout(late), done()) : lost()), error: lost } });
    document.head.append(link);
  });

/** The module in a chunk imported by its address. Where other chunks import the same file, the build keeps the module as a
 *  whole under a short name in it, and import() in the source is made to take that one. */
const whole = (chunk: object): unknown => Object.values(chunk).find((x) => (x as { [Symbol.toStringTag]?: string } | null)?.[Symbol.toStringTag] === "Module") ?? chunk;
/** The file that did not come, where the browser names it (Chrome). */
const named = (e: unknown) => /^Failed to fetch dynamically imported module: (\S+)/.exec(e instanceof Error ? e.message : "")?.[1];

/** After import() failed with `e`: the same file by its new address, if it has one. */
async function renewed<M>(e: unknown): Promise<M> {
  const at = named(e);
  if (!at) throw e;
  try {
    const now = anew.get(at);
    if (!now) throw e;
    return whole(await import(/* @vite-ignore */ now)) as M;
  } catch (e) {
    // The new address is used up too: the next look gives it another. A bug in the file stays that file's.
    if (gone(e)) anew.delete(at), missing.add(at);
    throw e;
  }
}

/** A part of the page: `load` is its import(), `pick` what is wanted of it. Each call of the function returned loads it, and
 *  after a failure really asks again. One chunk is one part, also when several ask for it: it knows which stylesheets are its
 *  own, and gives nobody the module without them. Its own are those it was the first to ask for: Vite puts a stylesheet into the
 *  page once, so of one that two parts share and that did not come, only the first knows. No two late parts share one today. */
export function part<M, P = M>(load: () => Promise<M>, pick?: (module: M) => P): () => Promise<P> {
  /** Its stylesheets not known to be there, by address. */
  const wanted = new Set<string>();
  let coming: Promise<M> | null = null;
  /** load(), and which stylesheets Vite puts into the page for it: it does so at once, before the module, and one time only. */
  function ask() {
    const before = new Set(sheets()),
      module = load();
    for (const link of sheets()) if (!before.has(link)) wanted.add(link.href);
    return module;
  }
  async function once(): Promise<M> {
    // Without one of its stylesheets Vite does not even ask for the module; the second time it does.
    const module = await ask().catch((e: unknown) => (e instanceof Error && e.message.startsWith(NO_STYLE) ? load().catch(renewed<M>) : renewed<M>(e)));
    for (const href of wanted) {
      const there = sheets().filter((link) => link.href === href);
      if (!there.some(styled)) {
        for (const link of there) link.remove();
        await style(href);
      }
      wanted.delete(href);
    }
    return module;
  }
  async function get() {
    hear();
    let helps = true;
    try {
      return await once().catch(async (e: unknown) => {
        if (!named(e)) throw e;
        const all = await look();
        return once().catch((e: unknown) => {
          helps = !(all && named(e));
          throw e;
        });
      });
    } catch (e) {
      if (gone(e) && helps && !NO_MODULE.test((e as Error).message)) ours.add(e as Error);
      throw e;
    }
  }
  return async () => {
    const module = await (coming ??= get().finally(() => (coming = null)));
    return pick ? pick(module) : (module as unknown as P);
  };
}

/** A part and what the project's package loads for it. When neither came, the package's error is the one to tell: Try again
 *  would bring the part and stop at that. It has a moment to come after the part's own. */
export async function withOwn<A, B>(coming: Promise<A>, own: Promise<B>): Promise<[A, B]> {
  const late = coming.then(
    () => own,
    (e: unknown) => new Promise<never>((_, fail) => setTimeout(fail, 3000, e)),
  );
  late.catch(() => {});
  const theirs = await Promise.race([own, late]);
  return [await coming, theirs];
}
