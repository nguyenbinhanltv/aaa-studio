// U1.2 (docs/planning/studio-upgrade.md, D-X4 and Library L3 of docs/research/studio-features.md): a part of a panel
// that comes in its own chunk, built the first time it shows. While the chunk loads the pane says "Đang mở …"; if it
// does not load (or building it throws), the pane says "Không mở được …" with the reason and **Thử lại**, where it
// used to stay empty for the rest of the session. Thử lại is a command (`cmd`), added the first time the part fails and
// enabled only while it has failed. HU1: a chunk that did not come offers Tải lại trang beside it (./chunks.ts, through
// which `load` asks for it), or alone, with the command off, where asking again brings nothing.
// Hooks: `[data-lazy="loading|failed"]` in the pane (docs/development/studio-hooks.md).
import { t } from "../lang";
import { button } from "./button";
import { again, failure } from "./chunks";
import { commands } from "./commands";
import { h } from "./dom";
import { effect, signal, type Read } from "./store";

export function lazyPart(o: {
  /** Where the loading line and the failure show (the part itself may build there too). */
  pane: HTMLElement;
  /** Load the first time this is true. */
  shown: Read<boolean>;
  /** The part's name in the sentence: "Không mở được <what>." */
  what: string;
  /** The Thử lại command's id and group. */
  cmd: string;
  group: string;
  /** Load the chunk and build the part. */
  load(): Promise<unknown>;
}) {
  const state = signal<"idle" | "loading" | "ready" | "failed">("idle");
  let line: HTMLElement | null = null,
    /** Asking again can bring what failed. */
    askable = false;
  const say = (el: HTMLElement | null) => {
    line?.remove();
    line = el;
    if (el) o.pane.prepend(el);
  };
  let coming = Promise.resolve();
  /** Load it now (again, after a failure); settles when the part is in or has failed. */
  function go(): Promise<void> {
    const now = state.peek();
    if (now === "loading" || now === "ready") return coming;
    state.set("loading");
    say(h("p", { class: "st-lazy", role: "status", data: { lazy: "loading" } }, t("Opening {what}…", { what: o.what })));
    return (coming = o.load().then(
      () => {
        say(null);
        state.set("ready");
        stop();
      },
      (e: unknown) => {
        askable = again(e);
        console.warn(t("Could not open {what}", { what: o.what }), e);
        if (!commands.has(o.cmd))
          commands.add({ id: o.cmd, title: t("Open {what} again", { what: o.what }), group: o.group, enabled: () => state.peek() === "failed" && askable, why: () => (state.peek() === "failed" ? t("only reloading the page brings it") : t("only after it failed to open")), run: go });
        say(
          h(
            "div",
            { class: "st-loadfail", role: "alert", data: { lazy: "failed" } },
            h("p", null, t("{what} did not open.", { what: o.what })),
            failure(e, button({ variant: "outline", size: "sm", cmd: o.cmd }, t("Try again"))),
          ),
        );
        state.set("failed");
      },
    ));
  }
  const stop = effect(() => {
    if (o.shown() && state.peek() === "idle") void go();
  });
  return { open: go };
}
