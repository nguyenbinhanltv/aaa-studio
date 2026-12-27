// Xưởng nhân vật, round A7 (docs/planning/charakuru.md sections 2 and 3.5): the agent request as the user sees it.
// The lifecycle is the kit's (apps/api/avatar/requests/store.mjs): a draft the server writes (nothing kept), copied when
// the user copies its text, locked when the agent runs `begin`, running with each `progress`, then completed, failed
// (until closed), cancelled or dismissed. This module draws it:
//   the dialog     Nhờ agent: the step it goes from and to, the request text (edited freely, Đặt lại puts the server's
//                  back), a copy of the character made first when that is on (HU10), Chép lời nhờ; then the wait for the paste with Chép lại, Rút lại and Đóng (closing the dialog
//                  keeps the request: it stays in the Bước pane and in Tiến trình)
//   the notice     in Bước and Tiến trình: copied (Chép lại, Rút lại), working (Dừng việc của agent, asked first),
//                  failed (the reason, Đóng lỗi), past its time limit (Rút lại, Đóng việc)
//   the free request of Đã xong: what kind of change, what to change, and the picture of the view sent with it
//   the words for something made again (HU11: a mesh, the expressions), with that picture when the user sends it
// What is typed stays in its box until the job is done, so a job that fails, or is stopped, does not lose it; once the job is
// taken back it is there again. The picture is the view as it was when the user asked, not when the text was copied.
// Commands: avatar.stop (Shift+X), avatar.recopy, avatar.closeRequest, avatar.freeSkill, avatar.freeAttach, avatar.redoAttach.
// The kit's behaviour the screen keeps: one request at a time; Rút lại on a copied request takes it back without
// asking; stopping a working request puts the character back as it was at begin; a failure stays until it is closed.
import { copyText, requestWindow, TEXT_BOX } from "../agent/window";
import { int, SaidError, t, when } from "../lang";
import { progress } from "../ui/bits";
import { h } from "../ui/dom";
import { keyText } from "../ui/keymap";
import { button } from "../ui/button";
import { commands, bind } from "../ui/commands";
import { field, pressed, textarea } from "../ui/field";
import { offer } from "../ui/palette";
import { effect, signal, type Read } from "../ui/store";
import { switchControl } from "../ui/toggle";
import { errorWords, type AvatarApi, type Character, type Request } from "./api";
import { FREE_SKILLS, kindOf, placeName, RUNNING, workList, type FreeSkill, type KindId, type Place } from "./steps";

const GROUP = t("Character workshop");
/** The widest picture of the view sent with a request. */
const PICTURE_WIDTH = 1280;

export interface RequestContext {
  api: AvatarApi;
  shown: Read<boolean>;
  request: Read<Request | null>;
  chosen: Read<Character | null>;
  place: Read<Place | null>;
  nameOf(id: string): string;
  toast(text: string): void;
  note(line: string): void;
  refresh(): Promise<void>;
  ask(title: string, description: string, yes: string): Promise<boolean>;
  /** Make a copy of the character as it is now; in the list once it is there. */
  keepCopy(characterId: string): Promise<void>;
  /** The view as the user sees it now, for the picture sent with a request. */
  picture?(): Promise<HTMLCanvasElement>;
}

const put = (el: HTMLElement, s: string) => {
  if (el.textContent !== s) el.textContent = s;
};
const clock = (iso: string | null | undefined) => (iso ? when(iso, { hour: "2-digit", minute: "2-digit" }) : "");
/** How long ago the agent last reported. */
function reported(r: Request) {
  const n = Math.max(0, Math.floor((Date.now() - Date.parse(r.seenAt!)) / 60000));
  return n ? t("Last report {n} min ago.", { n }) : t("Last report just now.");
}
/** The time limit in minutes, from the server's two times. */
const limitOf = (r: Request) => (r.seenAt && r.staleAt ? Math.round((Date.parse(r.staleAt) - Date.parse(r.seenAt)) / 60000) : 0);

/** What is typed for the agent is about one character: another one chosen has its own words, kept while the page is
 *  open, and never those of the one before. */
function ownWords(box: HTMLTextAreaElement, chosen: Read<Character | null>) {
  const kept = new Map<string, string>(),
    /** The words that went out, by the request that took them, and whether it carried them out. */
    sent = new Map<string, { who: string; words: string; done?: boolean }>();
  let id = "";
  const of = (who: string) => (who === id ? box.value : (kept.get(who) ?? ""));
  function put(who: string, words: string) {
    if (who !== id) return void kept.set(who, words);
    box.value = words;
    box.dispatchEvent(new Event("input"));
  }
  effect(() => {
    const now = chosen()?.id ?? "";
    if (now === id) return;
    kept.set(id, box.value);
    id = now;
    put(now, kept.get(now) ?? "");
  });
  return {
    /** The request took these words; not when it was asked with others than the box has. */
    sent: (request: string, who: string, words: unknown) => void (words && of(who).trim() === words && sent.set(request, { who, words: of(who) })),
    /** They are carried out: gone, unless others were written meanwhile. */
    done(request: string) {
      const one = sent.get(request);
      if (!one) return;
      one.done = true;
      if (of(one.who) === one.words) put(one.who, "");
    },
    /** What they made is taken back: there again, unless others were written meanwhile. Or it is brought back. */
    moved(request: string, back: boolean) {
      const one = sent.get(request);
      if (one?.done && of(one.who) === (back ? "" : one.words)) put(one.who, back ? one.words : "");
    },
  };
}

export function requestFlow(c: RequestContext) {
  const api = c.api;

  // ---- the free request's inputs (Đã xong) --------------------------------------------------------------------------
  const skill = signal<FreeSkill>("color");
  const attach = signal(true);
  const freeText = signal("");
  const freeInput = () => ({ skill: skill.peek(), text: freeText.peek().trim(), attach: attach.peek() });

  // ---- what to change when something is made again ------------------------------------------------------------------
  /** Whether the picture goes along with those words. */
  const look = signal(false);
  const words: Partial<Record<KindId, ReturnType<typeof ownWords>>> = {};
  const pictureSwitch = (cmd: string, on: Read<boolean>, says: string) => {
    const s = switchControl({ label: says });
    bind(s.root, cmd);
    effect(() => s.set(on()));
    return h("label", { class: "av-switch" }, s.root, h("span", null, says));
  };
  /** The box and the switch of a kind that makes something again. */
  function again(kind: KindId, o: { label: string; placeholder: string }) {
    const box = textarea({ rows: 3, maxLength: 4000, placeholder: o.placeholder, data: { field: "again-words" } });
    words[kind] = ownWords(box, c.chosen);
    return {
      root: h("div", { class: "flex flex-col gap-2", data: { again: kind } }, field({ label: o.label, control: box, hint: t("{n} characters at most.", { n: int(4000) }) }).root, pictureSwitch("avatar.redoAttach", look, t("Send a picture of what I see with it"))),
      input: () => ({ note: box.value.trim(), attach: look.peek() }),
    };
  }

  /** The picture of the view, as PNG no wider than PICTURE_WIDTH, sent with the request the user just copied. */
  async function sendPicture(requestId: string, view: Promise<HTMLCanvasElement>) {
    try {
      const frame = await view;
      const scale = Math.min(1, PICTURE_WIDTH / Math.max(1, frame.width));
      const out = h("canvas");
      out.width = Math.max(1, Math.round(frame.width * scale));
      out.height = Math.max(1, Math.round(frame.height * scale));
      out.getContext("2d")!.drawImage(frame, 0, 0, out.width, out.height);
      const png = await new Promise<Blob>((done, fail) => out.toBlob((b) => (b ? done(b) : fail(new SaidError(t("The picture on the stage could not be read")))), "image/png"));
      await api.attachRequest(requestId, png);
      c.note(t("Sent the picture of the screen with the request"));
      return true;
    } catch (e) {
      // As in the kit, the request stands without its picture.
      c.toast(t("Could not send the picture of the screen: {e}", { e: errorWords(e) }));
      return false;
    }
  }

  // ---- the dialog ---------------------------------------------------------------------------------------------------
  /** The request dialog: the draft's text to read and edit, then copied and waiting for the agent. Its window is the one of
   *  "Ask an agent" (apps/studio/agent/window.ts). */
  function open(characterId: string, kind: KindId, input: Record<string, unknown>, draft: { request: Request; text: string }, view?: Promise<HTMLCanvasElement>) {
    const k = kindOf(kind);
    let made: string | null = null;
    const { from, to } = draft.request;
    const route = to && to !== from ? `${placeName(from)} → ${placeName(to)}` : t("{from} (the step stays)", { from: placeName(from) });
    const box = textarea({ value: draft.text, rows: 10, spellcheck: "false", class: TEXT_BOX, data: { field: "request-text" } });
    const f = field({ label: t("Request to the agent"), control: box, hint: t("You can edit it before you copy it. Copy it, then paste it into Claude Code or Codex; the agent reports its progress here.") });
    const reset = button({ variant: "outline", size: "sm", onClick: () => ((box.value = draft.text), box.focus()), attrs: { data: { act: "reset-request" }, title: t("Put back the request as the server wrote it") } }, t("Reset the request"));
    const keep = switchControl({ label: t("Keep a copy first"), attrs: { data: { hook: "request-keep" } } });
    let kept = false;
    const problem = h("p", { data: { hook: "request-error" }, class: "m-0 text-sm text-danger", role: "alert", hidden: true });
    let watch = () => {};
    const d = requestWindow({
      title: t("Ask the agent: {title}", { title: k.title }),
      description: k.makes,
      name: "request",
      body: [
        h("p", { data: { hook: "request-route" }, class: "m-0 text-sm" }, h("strong", null, t("Step: ")), route),
        f.root,
        h("div", { class: "flex justify-end" }, reset),
        h("label", { class: "av-switch" }, keep.root, h("span", { class: "grid gap-1" }, t("Keep a copy first"), h("span", { class: "text-xs text-dim" }, t("A copy of the character as it is now goes into the list; the agent works on this one.")))),
        problem,
      ],
      // U0.5: the server keeps the request first; only a request it accepted reaches the clipboard, so a refused one
      // (locked, another request live) is never pasted into an agent.
      async take() {
        problem.hidden = true;
        const text = box.value.trim() ? box.value : draft.text;
        try {
          // Pressed again after a refusal, it is there already.
          if (keep.checked() && !kept) await c.keepCopy(characterId);
          kept ||= keep.checked();
          made = (await api.requestJob(characterId, kind, { id: draft.request.id, text, input })).request.id;
          return text;
        } catch (e) {
          // The dialog stays on the draft with the reason (the kit's toast), so the user can try again or cancel.
          const words = errorWords(e);
          put(problem, t("Not asked yet: {words}", { words }));
          problem.hidden = false;
          c.note(t("Could not send the request: {words}", { words }));
        }
      },
      async copied() {
        words[kind]?.sent(made!, characterId, input.note ?? input.text);
        if (view) await sendPicture(made!, view);
        await c.refresh();
      },
      after: {
        say: h("p", { class: "m-0 text-sm text-dim", role: "status" }, t("Waiting for the agent to take the job…")),
        buttons: [
          button({ variant: "outline", cmd: "avatar.stop", attrs: { data: { act: "withdraw" }, title: t("Withdraw the request: the agent can no longer take it") } }, t("Withdraw")),
          button({ variant: "outline", cmd: "avatar.recopy", attrs: { data: { act: "recopy" }, title: t("Copy the request to the clipboard again") } }, t("Copy again")),
        ],
        close: t("Close this box; the request still waits for the agent (see Progress)"),
      },
      // A request someone has written into is theirs: Hủy, Esc, the X and the overlay ask before it goes, as a note does.
      own: {
        name: "request-discard",
        changed: () => box.value !== draft.text && !!box.value.trim(),
        title: t("Discard the request you edited?"),
        description: t("What you changed in the text will be lost."),
        discard: t("Discard the request"),
      },
      onClose: () => watch(),
    });
    d.open();
    // The agent took it (lock), or it ended or was replaced: the dialog has nothing left to wait for.
    watch = effect(() => {
      const r = c.request();
      if (made && (!r || r.id !== made || r.stage !== "copied")) d.close();
    });
    return d;
  }

  /** Ask for a kind on a character: the server's draft (nothing kept) in the dialog. */
  async function ask(characterId: string, kind: KindId, input: Record<string, unknown>) {
    // Now: a mesh that turns shows another side by the time the text is copied.
    const view = (kind === "free" ? input.attach !== false : input.attach === true) ? c.picture?.() : undefined;
    // Without it the request stands; what went wrong is said once the text is copied.
    view?.catch(() => {});
    let draft: { request: Request; text: string };
    try {
      draft = await api.previewRequest(characterId, kind, input);
    } catch (e) {
      const words = errorWords(e);
      c.toast(t("Could not write the request: {words}", { words }));
      c.note(t("Could not write the request: {words}", { words }));
      return undefined;
    }
    open(characterId, kind, input, draft, view);
    return draft.request.id;
  }

  // ---- stop, take back, close ---------------------------------------------------------------------------------------
  /** The requests ended on this page: the workspace says how each one ended when it reads that (endWords of ./steps.ts). */
  const ended = new Set<string>();
  /** Shift+X: take back a copied request, stop a working one (asked first unless `sure`), close a failure. */
  async function stop(sure = false, id?: string) {
    const r = c.request.peek();
    if (!r || (id && r.id !== id)) return false;
    const failed = r.stage === "failed",
      working = RUNNING.includes(r.stage);
    if (working && !sure && !(await c.ask(t("Stop the agent's job?"), t("The character goes back to how it was before the agent started; the unfinished work is not used and cannot be continued."), t("Stop the job")))) return false;
    try {
      ended.add(r.id);
      await (failed ? api.dismissFailure(r.id) : api.cancelJob(r.id));
    } catch (e) {
      const words = errorWords(e);
      c.toast(failed ? t("Could not close the error: {words}", { words }) : working ? t("Could not stop it: {words}", { words }) : t("Could not withdraw it: {words}", { words }));
      c.note(failed ? t("Could not close the error: {words}", { words }) : t("Could not stop it: {words}", { words }));
      await c.refresh();
      return false;
    }
    await c.refresh();
    return true;
  }
  /** Ask first while the agent holds the request. Only the original steps keep partial saves. */
  async function closeStale(sure = false) {
    const r = c.request.peek();
    if (!r?.stale) return false;
    if (RUNNING.includes(r.stage) && !sure && !(await c.ask(t("Close the overdue job?"), r.input.wizard ? t("The Wizard will discard the unfinished job. The live character stays as it is.") : t("The job ends; the character keeps what the agent has saved and does not go to the next step. If the agent reports later, it is told to stop."), t("Close the job")))) return false;
    try {
      ended.add(r.id);
      await api.closeRequest(r.id);
    } catch (e) {
      c.toast(t("Could not close the job: {e}", { e: errorWords(e) }));
      await c.refresh();
      return false;
    }
    await c.refresh();
    return true;
  }
  /** Copy the copied request's text again (from this page, or the server's after a reload). */
  async function recopy() {
    const r = c.request.peek();
    if (!r || r.stage !== "copied") return false;
    const text = r.text ?? (await api.currentRequest().catch(() => null))?.text ?? "";
    const ok = !!text && (await copyText(text));
    c.toast(ok ? t("The request is copied again. Paste it to the agent.") : keyText(t("It could not be copied: select the request's text in Progress, then press Ctrl+C.")));
    return ok;
  }

  // ---- the notice: Bước and Tiến trình ------------------------------------------------------------------------------
  /** Where the request stands, in words, with its buttons. `mine`: only for the chosen character (Bước). */
  function notice(mine: boolean) {
    const say = h("p", { data: { hook: "notice-text" }, class: "av-notice-text" });
    const seen = h("p", { data: { hook: "notice-seen" }, class: "m-0 text-xs text-dim" });
    const fault = h("p", { data: { hook: "request-fault" }, class: "av-error", role: "alert", hidden: true });
    const stopB = button({ variant: "outline", size: "sm", cmd: "avatar.stop", attrs: { data: { act: "stop" } } }, t("Stop the agent's job"));
    const recopyB = button({ variant: "outline", size: "sm", cmd: "avatar.recopy", attrs: { data: { act: "recopy" }, title: t("Copy the request to the clipboard again") } }, t("Copy again"));
    const closeB = button({ variant: "outline", size: "sm", cmd: "avatar.closeRequest", attrs: { data: { act: "close" } } }, t("Close the job"));
    const text = textarea({ rows: 4, readOnly: true, data: { field: "request-copied" } });
    const textField = field({ label: t("Copied request"), control: text });
    // UX8: how far the agent is, beside the step's button (Tiến trình has the whole list of its steps).
    const bar = progress(t("The agent's progress in this step"), 100);
    const at = h("p", { class: "m-0 text-xs text-dim" });
    const far = mine ? h("div", { class: "flex flex-col gap-1", hidden: true }, bar.root, at) : null;
    const root = h("div", { class: "av-notice", hidden: true, data: { notice: "" } }, say, seen, far, fault, mine ? null : textField.root, h("div", { class: "av-notice-actions" }, recopyB, stopB, closeB));
    effect(() => {
      const r = c.request(),
        ch = c.chosen();
      const on = !!r && (!mine || r.characterId === ch?.id);
      root.hidden = !on;
      if (!on || !r) return;
      const state = r.stage === "failed" ? "failed" : r.stale ? "stale" : r.stage === "copied" ? "copied" : "working";
      root.dataset.notice = state;
      const who = mine ? "" : ` (${c.nameOf(r.characterId)})`;
      put(
        say,
        state === "copied"
          ? t("The request is copied{who}. Paste it into Claude Code or Codex so the agent can start.", { who })
          : state === "working"
            ? t("The agent is working{who}: nothing can be changed on this character for now.", { who })
            : state === "stale"
              ? r.input.wizard ? t("The agent has not reported since {seenAt}{who}. Closing discards the unfinished job.", { seenAt: clock(r.seenAt), who }) : t("The agent has not reported since {seenAt}{who}, more than {r} minutes. It may have stopped: withdraw to put the character back, or close the job to keep what is done.", { seenAt: clock(r.seenAt), who, r: limitOf(r) })
              : t("The job did not finish{who}.", { who }),
      );
      // Said again with every read of the poll.
      put(seen, state === "working" && r.seenAt ? reported(r) : "");
      seen.hidden = !seen.textContent;
      if (far) {
        far.hidden = !RUNNING.includes(r.stage);
        bar.set(Math.round(r.progress * 100));
        put(at, r.index >= 0 && r.steps[r.index] ? t("Step {index}/{n}: {r}", { index: r.index + 1, n: r.steps.length, r: workList(r)[r.index] }) : t("The agent is getting ready"));
      }
      fault.hidden = state !== "failed";
      put(fault, state === "failed" ? t("The agent reports an error: {error}", { error: r.error?.message ?? "" }) : "");
      recopyB.hidden = r.stage !== "copied";
      closeB.hidden = state !== "stale";
      if (!closeB.hidden) closeB.title = r.input.wizard ? t("Close the overdue job and discard the unfinished work") : t("End the overdue job and keep what the agent has saved");
      put(stopB, state === "failed" ? t("Close the error") : state === "working" ? t("Stop the agent's job") : t("Withdraw"));
      const tip = state === "failed" ? t("Close the error (Shift+X)") : state === "working" ? t("Stop the agent's job and put the character back (Shift+X)") : t("Withdraw: the character goes back to how it was before you asked (Shift+X)");
      if (stopB.title !== tip) stopB.title = tip;
      textField.root.hidden = mine || r.stage !== "copied" || !r.text;
      if (text.value !== (r.text ?? "")) text.value = r.text ?? "";
    });
    return root;
  }

  // ---- the free request's panel -------------------------------------------------------------------------------------
  const skills = h(
    "div",
    { data: { hook: "request-skills" }, class: "av-skills", role: "group", "aria-label": t("Kind of job") },
    FREE_SKILLS.map(([id, words, hint]) => button({ variant: "outline", size: "sm", cmd: "avatar.freeSkill", args: id, attrs: { data: { skill: id }, title: hint } }, words)),
  );
  effect(() => {
    const now = skill();
    for (const b of skills.querySelectorAll<HTMLButtonElement>("button")) pressed(b, b.dataset.skill === now);
  });
  const freeBox = textarea({ rows: 4, maxLength: 4000, placeholder: t("For example: cut the fringe a little shorter"), data: { field: "free-text" } });
  freeBox.addEventListener("input", () => freeText.set(freeBox.value));
  words.free = ownWords(freeBox, c.chosen);
  const freePanel = h(
    "div",
    { class: "av-free", data: { slot: "free-request" } },
    h("h4", { class: "av-pane-subtitle" }, t("Ask the agent to change the finished character")),
    skills,
    field({ label: t("What to do"), control: freeBox, hint: t("{n} characters at most.", { n: int(4000) }) }).root,
    pictureSwitch("avatar.freeAttach", attach, t("Send a picture of what I see with it")),
  );
  effect(() => {
    const r = c.request();
    freeBox.disabled = !!r && RUNNING.includes(r.stage);
  });

  // ---- commands -----------------------------------------------------------------------------------------------------
  const inWs = () => c.shown.peek();
  const idle = () => !(c.request() && RUNNING.includes(c.request()!.stage));
  const atFinished = () => inWs() && c.place() === "finished" && idle();
  const atAgain = () => inWs() && (c.place() === "candidates" || c.place() === "expressions") && idle();
  commands.add(
    {
      id: "avatar.stop",
      title: t("Stop the agent's job, withdraw the request or close the error"),
      group: GROUP,
      keys: ["Shift+X"],
      enabled: () => inWs() && !!c.request(),
      why: () => (!inWs() ? t("only in the Character workshop") : t("the agent has no job")),
      run: (sure) => stop(sure === true),
    },
    {
      id: "avatar.recopy",
      title: t("Copy the request again"),
      group: GROUP,
      enabled: () => inWs() && c.request()?.stage === "copied",
      why: () => (!inWs() ? t("only in the Character workshop") : t("no request is waiting for the agent")),
      run: () => recopy(),
    },
    {
      id: "avatar.closeRequest",
      title: t("Close the overdue job"),
      group: GROUP,
      enabled: () => inWs() && !!c.request()?.stale,
      why: () => (!inWs() ? t("only in the Character workshop") : t("only when the agent is overdue")),
      run: (sure) => closeStale(sure === true),
    },
    {
      id: "avatar.freeSkill",
      title: t("Choose the kind of change to ask for"),
      group: GROUP,
      enabled: atFinished,
      why: () => (!inWs() ? t("only in the Character workshop") : t("only in the Finished step, while the agent is not working")),
      run: (a) => (FREE_SKILLS.some(([id]) => id === a) ? (skill.set(a as FreeSkill), true) : false),
    },
    {
      id: "avatar.freeAttach",
      title: t("Send a picture of the screen with it: on or off"),
      group: GROUP,
      enabled: atFinished,
      why: () => (!inWs() ? t("only in the Character workshop") : t("only in the Finished step, while the agent is not working")),
      run: (a) => (attach.set(typeof a === "boolean" ? a : !attach.peek()), attach.peek()),
    },
    {
      id: "avatar.redoAttach",
      title: t("Send a picture of what I see when something is made again: on or off"),
      group: GROUP,
      enabled: atAgain,
      why: () => (!inWs() ? t("only in the Character workshop") : t("only where the agent can make a mesh or the expressions again, while it is not working")),
      run: (a) => (look.set(typeof a === "boolean" ? a : !look.peek()), look.peek()),
    },
  );
  offer("avatar.freeSkill", () => FREE_SKILLS.map(([id, words]) => ({ label: words, args: id })));

  return {
    ask,
    stop,
    endedHere: (id: string) => ended.has(id),
    closeStale,
    recopy,
    /** For Bước (the chosen character's request) and Tiến trình (the project's one request). */
    notice,
    freePanel,
    freeInput,
    again,
    /** A job of the agent made what was asked for. */
    carriedOut: (kind: KindId, request: string) => words[kind]?.done(request),
    /** A job was taken back, or its result was brought back. */
    moved: (kind: KindId, request: string, back: boolean) => words[kind]?.moved(request, back),
    /** The free request needs words (the kit's button is off without them). */
    freeWhy: () => (freeText().trim() ? undefined : t("what to do is not written yet")),
    /** The free request's state, for the tests. */
    freeState: () => ({ skill: skill.peek(), text: freeText.peek(), attach: attach.peek() }),
  };
}
