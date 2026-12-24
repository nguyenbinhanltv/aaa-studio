// The window's line to the Studio's server while it is open to agents (tools/vite-studio-window.ts, docs/planning/agent-access.md
// AX6). The user's press of the switch opens it, and only this page can: the server hands an agent's call down a line that
// is open and knows no other way in. It ends with the switch, with Esc, with a reload and with the window.
import { t } from "../lang";
import { activeProject } from "../project/storage";
import { toast } from "../toast";
import { button } from "../ui/button";
import { h } from "../ui/dom";
import { icon } from "../ui/icons";
import { effect } from "../ui/store";
import { tasks, type Task } from "../ui/tasks";
import { No, act, workWords, type Acted, type AgentHost, type Call } from "./act";
import { ownFrames } from "./frames";
import { agentWorks, lineIs, worksOn } from "./state";

const AT = "/__studio/windows";
/** So long the bar still says what an agent did last. */
const LINGER = 4000;

/** In the top bar while the window is open to agents: who works in it and what they do, and the way to end it. */
function mark() {
  const words = h("span", { class: "min-w-0 truncate max-[1200px]:sr-only", role: "status", data: { hook: "agent-words" } }),
    stop = button({ variant: "ghost", size: "sm", cmd: "agent.stop", attrs: { class: "flex-none", title: t("Stop the agent and close this window to agents (Esc)") } }, t("Stop"));
  // Lit while an agent works: under 1200 px the words are for a screen reader only, and the bar looked the same at rest.
  const root = h("div", { class: "flex min-w-0 max-w-80 items-center gap-1.5 rounded-pill border border-solid border-line bg-panel py-0.5 pr-0.5 pl-2.5 text-xs text-fg data-[works=true]:border-accent data-[works=true]:bg-tint [&[data-works=true]>svg]:text-accent", role: "group", "aria-label": t("Agents"), data: { ui: "agent" } }, icon("bot"), words, stop);
  const off = effect(() => {
    const w = agentWorks(),
      now = w ? `${w.by}: ${w.what}` : t("Open to agents");
    if (words.textContent !== now) words.textContent = root.title = now;
    root.dataset.works = String(!!w);
  });
  return { root, end: () => (off(), root.remove()) };
}

/** Open this window to agents; resolves once the server has the line, rejects with the reason for the user. */
export function openLine(o: { host: AgentHost; hush(on: boolean): void; lead: HTMLElement }): Promise<void> {
  const source = new EventSource(`${AT}/line?project=${encodeURIComponent(activeProject())}`);
  return new Promise((opened, refused) => {
    let shown: ReturnType<typeof mark> | undefined,
      frames: ReturnType<typeof ownFrames> | undefined,
      now: { call: string; stop: AbortController } | undefined,
      linger: ReturnType<typeof setTimeout> | undefined,
      quiet = false;
    /** The long jobs an agent began: they end with it, and the user's own do not. */
    const begun = new Set<Task>();
    const hush = (on: boolean) => on !== quiet && o.hush((quiet = on));
    const touched = () => void (now || hush(false));

    function close(why?: string) {
      source.close();
      now?.stop.abort();
      for (const job of begun) if (tasks.peek().includes(job)) job.cancel();
      clearTimeout(linger);
      frames?.end();
      hush(false);
      removeEventListener("pointerdown", touched, true);
      shown?.end();
      lineIs(null);
      if (why === "stopped") toast(t("Stopped. No agent reaches this window any more."));
      else if (why) toast(why, { error: true });
    }

    source.addEventListener("window", () => {
      // Once more when the server was started again: the browser takes the line up by itself.
      if (shown) return;
      frames = ownFrames();
      shown = mark();
      o.lead.append(shown.root);
      addEventListener("pointerdown", touched, true);
      lineIs({ close, touched });
      void frames.own.then(opened);
    });
    source.onerror = () => {
      if (source.readyState !== EventSource.CLOSED) return;
      const why = t("This window could not be opened to agents: the Studio's server refused, or three other windows are open to them already.");
      if (shown) close(why);
      else refused(new Error(why));
    };
    source.addEventListener("drop", (e) => {
      const { call } = JSON.parse((e as MessageEvent<string>).data) as { call: string };
      if (now?.call === call) now.stop.abort();
    });
    source.addEventListener("call", (e) => void take(JSON.parse((e as MessageEvent<string>).data) as Call & { call: string; by: string }));

    async function take({ call, by, does, args }: Call & { call: string; by: string }) {
      const stop = new AbortController(),
        before = new Set(tasks.peek()),
        mine = (now = { call, stop });
      clearTimeout(linger);
      hush(true);
      frames!.work(true);
      worksOn({ by, what: workWords(o.host, { does, args }) });
      let said: Partial<Acted> & { error?: string };
      try {
        const gone = new Promise<never>((_, no) => stop.signal.addEventListener("abort", () => no(new No("stopped"))));
        said = await Promise.race([frames!.own.then(() => act(o.host, { does, args }, stop.signal)), gone]);
      } catch (e) {
        if (!(e instanceof No)) console.error("agent", does, e);
        said = { error: e instanceof No ? e.message : `The Studio could not do it: ${e instanceof Error ? e.message : String(e)}` };
      }
      for (const job of tasks.peek()) if (!before.has(job)) begun.add(job);
      if (now !== mine) return;
      // Once more: what came on the stage has its names now.
      if (!said.error) worksOn({ by, what: workWords(o.host, { does, args }) });
      now = undefined;
      frames!.work(false);
      if (stop.signal.aborted) return worksOn(null);
      linger = setTimeout(() => worksOn(null), LINGER);
      await fetch(`${AT}/answer`, { method: "POST", headers: { "Content-Type": "application/json", "X-Studio": "1" }, body: JSON.stringify({ call, ...said }) }).catch((e) => console.warn("agent answer", e));
    }
  });
}
