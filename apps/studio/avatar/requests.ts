// Xưởng nhân vật, round A7 (docs/planning/charakuru.md sections 2 and 3.5): the agent request as the user sees it.
// The lifecycle is the kit's (apps/api/avatar/requests/store.mjs): a draft the server writes (nothing kept), copied when
// the user copies its text, locked when the agent runs `begin`, running with each `progress`, then completed, failed
// (until closed), cancelled or dismissed. This module draws it:
//   the dialog     Nhờ agent: the step it goes from and to, the request text (edited freely, Đặt lại puts the server's
//                  back), Chép lời nhờ; then the wait for the paste with Chép lại, Rút lại and Đóng (closing the dialog
//                  keeps the request: it stays in the Bước pane and in Tiến trình)
//   the notice     in Bước and Tiến trình: copied (Chép lại, Rút lại), working (Dừng việc của agent, asked first),
//                  failed (the reason, Đóng lỗi), past its time limit (Rút lại, Đóng việc)
//   the free request of Đã xong: what kind of change, what to change, and the picture of the view sent with it
// Commands: avatar.stop (Shift+X), avatar.recopy, avatar.closeRequest, avatar.freeSkill, avatar.freeAttach.
// The kit's behaviour the screen keeps: one request at a time; Rút lại on a copied request takes it back without
// asking; stopping a working request puts the character back as it was at begin; a failure stays until it is closed.
import { int, SaidError, t, when } from "../lang";
import { progress } from "../ui/bits";
import { h } from "../ui/dom";
import { keyText } from "../ui/keymap";
import { button } from "../ui/button";
import { commands, bind } from "../ui/commands";
import { dialog } from "../ui/dialog";
import { field, pressed, textarea } from "../ui/field";
import { offer } from "../ui/palette";
import { effect, signal, type Read } from "../ui/store";
import { switchControl } from "../ui/toggle";
import { errorWords, type AvatarApi, type Character, type Request } from "./api";
import { FREE_SKILLS, kindOf, placeName, RUNNING, workList, type FreeSkill, type KindId, type Place } from "./steps";

const GROUP = t("Character workshop");
/** The widest picture of the view sent with a free request. */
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
  /** The next drawn frame of the stage, for the free request's picture. */
  picture?(): Promise<HTMLCanvasElement>;
}

const put = (el: HTMLElement, s: string) => {
  if (el.textContent !== s) el.textContent = s;
};
const clock = (iso: string | null | undefined) => (iso ? when(iso, { hour: "2-digit", minute: "2-digit" }) : "");
/** The time limit in minutes, from the server's two times. */
const limitOf = (r: Request) => (r.seenAt && r.staleAt ? Math.round((Date.parse(r.staleAt) - Date.parse(r.seenAt)) / 60000) : 0);

/** Copy text: the Clipboard API, else a selected text box and execCommand (a page without clipboard rights). */
async function copyText(text: string, host: HTMLElement) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Refused (no permission, not focused): try the old way below.
  }
  const box = h("textarea", { value: text, readOnly: true, class: "av-copy-buffer", "aria-hidden": "true", tabIndex: -1 });
  const had = document.activeElement as HTMLElement | null;
  host.append(box);
  box.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  box.remove();
  had?.focus();
  return ok;
}

/** What is typed for the agent is about one character: another one chosen has its own words, kept while the page is
 *  open, and never those of the one before. */
export function ownWords(box: HTMLTextAreaElement, chosen: Read<Character | null>) {
  const kept = new Map<string, string>();
  let id = "";
  effect(() => {
    const now = chosen()?.id ?? "";
    if (now === id) return;
    kept.set(id, box.value);
    id = now;
    box.value = kept.get(now) ?? "";
    box.dispatchEvent(new Event("input"));
  });
}

export function requestFlow(c: RequestContext) {
  const api = c.api;

  // ---- the free request's inputs (Đã xong) --------------------------------------------------------------------------
  const skill = signal<FreeSkill>("color");
  const attach = signal(true);
  const freeText = signal("");
  const freeInput = () => ({ skill: skill.peek(), text: freeText.peek().trim(), attach: attach.peek() });

  /** The picture of the view, as PNG no wider than PICTURE_WIDTH, sent with the request the user just copied. */
  async function sendPicture(requestId: string) {
    if (!c.picture) return false;
    try {
      const frame = await c.picture();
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
  /** The request dialog: the draft's text to read and edit, then copied and waiting for the agent. */
  function open(characterId: string, kind: KindId, input: Record<string, unknown>, draft: { request: Request; text: string }) {
    const k = kindOf(kind);
    let made: string | null = null;
    const route = k.to && k.to !== k.from ? `${placeName(k.from)} → ${placeName(k.to)}` : t("{from} (the step stays)", { from: placeName(k.from) });
    const box = textarea({ value: draft.text, rows: 10, spellcheck: "false", class: "av-request-text", data: { field: "request-text" } });
    const f = field({ label: t("Request to the agent"), control: box, hint: t("You can edit it before you copy it. Copy it, then paste it into Claude Code or Codex; the agent reports its progress here.") });
    const reset = button({ variant: "outline", size: "sm", onClick: () => ((box.value = draft.text), box.focus()), attrs: { data: { act: "reset-request" }, title: t("Put back the request as the server wrote it") } }, t("Reset the request"));
    const problem = h("p", { data: { hook: "request-error" }, class: "av-request-error", role: "alert", hidden: true });
    const draftView = h("div", { class: "av-request-body" }, h("p", { data: { hook: "request-route" }, class: "av-request-route" }, h("strong", null, t("Step: ")), route), f.root, h("div", { class: "av-request-row" }, reset), problem);
    const waitLine = h("p", { class: "av-request-wait", role: "status" }, t("Waiting for the agent to take the job…"));
    const manual = h("div", { class: "av-request-body", hidden: true });
    const waitView = h(
      "div",
      { class: "av-request-body", hidden: true },
      h("ol", { class: "av-request-how" }, h("li", null, t("The request is copied.")), h("li", null, t("Paste it into a Claude Code or Codex session."))),
      waitLine,
      manual,
    );
    const copyButton = button({ onClick: () => void copy(), attrs: { data: { act: "copy-request" } } }, t("Copy the request"));
    // A request someone has written into is theirs: Hủy, Esc, the X and the overlay ask before it goes, as a note does.
    const edited = () => !made && box.value !== draft.text && !!box.value.trim();
    let asking = false;
    const leave = () => {
      if (!edited()) return d.close();
      if (asking) return;
      asking = true;
      const a = dialog({
        kind: "alert",
        title: t("Discard the request you edited?"),
        description: t("What you changed in the text will be lost."),
        name: "request-discard",
        footer: [
          button({ variant: "outline", onClick: () => a.close(), attrs: { data: { cancel: "true" } } }, t("Keep writing")),
          button({ variant: "destructive", onClick: () => (a.close(), d.close()), attrs: { data: { act: "discard-request" } } }, t("Discard the request")),
        ],
        onClose: () => (asking = false),
      });
      a.open();
    };
    const draftFoot = [button({ variant: "outline", onClick: leave }, t("Cancel")), copyButton];
    const waitFoot = [
      button({ variant: "outline", cmd: "avatar.stop", attrs: { data: { act: "withdraw" }, title: t("Withdraw the request: the agent can no longer take it") } }, t("Withdraw")),
      button({ variant: "outline", cmd: "avatar.recopy", attrs: { data: { act: "recopy" }, title: t("Copy the request to the clipboard again") } }, t("Copy again")),
      button({ onClick: () => d.close(), attrs: { data: { act: "hide" }, title: t("Close this box; the request still waits for the agent (see Progress)") } }, t("Close")),
    ];
    let watch = () => {};
    const d = dialog({
      title: t("Ask the agent: {title}", { title: k.title }),
      description: k.makes,
      name: "request",
      className: "av-request",
      body: [draftView, waitView],
      footer: draftFoot,
      canClose() {
        if (!edited()) return true;
        leave();
        return false;
      },
      onClose: () => watch(),
    });
    d.content.dataset.stage = "preview";
    const foot = () => d.content.querySelector<HTMLElement>(".ui-dialog-footer")!;

    async function copy() {
      copyButton.disabled = true;
      problem.hidden = true;
      const text = box.value.trim() ? box.value : draft.text;
      // U0.5: the server keeps the request first; only a request it accepted reaches the clipboard, so a refused one
      // (locked, another request live) is never pasted into an agent.
      try {
        const r = await api.requestJob(characterId, kind, { id: draft.request.id, text, input });
        made = r.request.id;
      } catch (e) {
        // The dialog stays on the draft with the reason (the kit's toast), so the user can try again or cancel.
        const words = errorWords(e);
        put(problem, t("Not asked yet: {words}", { words }));
        problem.hidden = false;
        copyButton.disabled = false;
        c.note(t("Could not send the request: {words}", { words }));
        return;
      }
      const copied = await copyText(text, d.content);
      if (kind === "free" && input.attach !== false) await sendPicture(made);
      draftView.hidden = true;
      waitView.hidden = false;
      d.content.dataset.stage = "copied";
      foot().replaceChildren(...waitFoot);
      if (!copied) {
        // The request is made either way: its text is here (and in Tiến trình) to copy by hand.
        const again = textarea({ value: text, rows: 6, readOnly: true, class: "av-request-text", data: { field: "request-copy" } });
        manual.replaceChildren(field({ label: t("Copy it by hand"), control: again, hint: keyText(t("It could not be copied to the clipboard. Select the text in the box, then press Ctrl+C.")) }).root);
        manual.hidden = false;
        again.select();
      }
      c.toast(copied ? t("The request is copied. Paste it to the agent to start.") : t("It could not be copied to the clipboard: copy the request by hand."));
      await c.refresh();
      if (copied) (waitFoot[1] as HTMLElement).focus();
    }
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
    let draft: { request: Request; text: string };
    try {
      draft = await api.previewRequest(characterId, kind, input);
    } catch (e) {
      const words = errorWords(e);
      c.toast(t("Could not write the request: {words}", { words }));
      c.note(t("Could not write the request: {words}", { words }));
      return undefined;
    }
    open(characterId, kind, input, draft);
    return draft.request.id;
  }

  // ---- stop, take back, close ---------------------------------------------------------------------------------------
  /** Shift+X: take back a copied request, stop a working one (asked first unless `sure`), close a failure. */
  async function stop(sure = false, id?: string) {
    const r = c.request.peek();
    if (!r || (id && r.id !== id)) return false;
    const failed = r.stage === "failed",
      working = RUNNING.includes(r.stage);
    if (working && !sure && !(await c.ask(t("Stop the agent's job?"), t("The character goes back to how it was before the agent started; the unfinished work is not used and cannot be continued."), t("Stop the job")))) return false;
    try {
      await (failed ? api.dismissFailure(r.id) : api.cancelJob(r.id));
    } catch (e) {
      const words = errorWords(e);
      c.toast(failed ? t("Could not close the error: {words}", { words }) : working ? t("Could not stop it: {words}", { words }) : t("Could not withdraw it: {words}", { words }));
      c.note(failed ? t("Could not close the error: {words}", { words }) : t("Could not stop it: {words}", { words }));
      await c.refresh();
      return false;
    }
    c.toast(failed ? t("The agent's error is closed.") : working ? t("Stopped. The character is as it was before the agent started; stop the agent in its chat session too.") : t("The request is withdrawn."));
    await c.refresh();
    return true;
  }
  /** A request past its time limit: end it and keep what the agent saved (asked first while the agent held it). */
  async function closeStale(sure = false) {
    const r = c.request.peek();
    if (!r?.stale) return false;
    if (RUNNING.includes(r.stage) && !sure && !(await c.ask(t("Close the overdue job?"), t("The job ends; the character keeps what the agent has saved and does not go to the next step. If the agent reports later, it is told to stop."), t("Close the job")))) return false;
    try {
      await api.closeRequest(r.id);
    } catch (e) {
      c.toast(t("Could not close the job: {e}", { e: errorWords(e) }));
      await c.refresh();
      return false;
    }
    c.toast(t("The overdue job is closed. The character keeps what the agent has saved."));
    c.note(t("Closed the overdue job: {title} ({characterId})", { title: kindOf(r.kind).title, characterId: c.nameOf(r.characterId) }));
    await c.refresh();
    return true;
  }
  /** Copy the copied request's text again (from this page, or the server's after a reload). */
  async function recopy() {
    const r = c.request.peek();
    if (!r || r.stage !== "copied") return false;
    const text = r.text ?? (await api.currentRequest().catch(() => null))?.text ?? "";
    const ok = !!text && (await copyText(text, document.body));
    c.toast(ok ? t("The request is copied again. Paste it to the agent.") : keyText(t("It could not be copied: select the request's text in Progress, then press Ctrl+C.")));
    return ok;
  }

  // ---- the notice: Bước and Tiến trình ------------------------------------------------------------------------------
  /** Where the request stands, in words, with its buttons. `mine`: only for the chosen character (Bước). */
  function notice(mine: boolean) {
    const say = h("p", { data: { hook: "notice-text" }, class: "av-notice-text" });
    const fault = h("p", { data: { hook: "request-fault" }, class: "av-error", role: "alert", hidden: true });
    const stopB = button({ variant: "outline", size: "sm", cmd: "avatar.stop", attrs: { data: { act: "stop" } } }, t("Stop the agent's job"));
    const recopyB = button({ variant: "outline", size: "sm", cmd: "avatar.recopy", attrs: { data: { act: "recopy" }, title: t("Copy the request to the clipboard again") } }, t("Copy again"));
    const closeB = button({ variant: "outline", size: "sm", cmd: "avatar.closeRequest", attrs: { data: { act: "close" }, title: t("End the overdue job and keep what the agent has saved") } }, t("Close the job"));
    const text = textarea({ rows: 4, readOnly: true, class: "av-request-text", data: { field: "request-copied" } });
    const textField = field({ label: t("Copied request"), control: text });
    // UX8: how far the agent is, beside the step's button (Tiến trình has the whole list of its steps).
    const bar = progress(t("The agent's progress in this step"), 100);
    const at = h("p", { class: "m-0 text-xs text-dim" });
    const far = mine ? h("div", { class: "flex flex-col gap-1", hidden: true }, bar.root, at) : null;
    const root = h("div", { class: "av-notice", hidden: true, data: { notice: "" } }, say, far, fault, mine ? null : textField.root, h("div", { class: "av-notice-actions" }, recopyB, stopB, closeB));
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
              ? t("The agent has not reported since {seenAt}{who}, more than {r} minutes. It may have stopped: withdraw to put the character back, or close the job to keep what is done.", { seenAt: clock(r.seenAt), who, r: limitOf(r) })
              : t("The job did not finish{who}.", { who }),
      );
      if (far) {
        far.hidden = !RUNNING.includes(r.stage);
        bar.set(Math.round(r.progress * 100));
        put(at, r.index >= 0 && r.steps[r.index] ? t("Step {index}/{n}: {r}", { index: r.index + 1, n: r.steps.length, r: workList(r)[r.index] }) : t("The agent is getting ready"));
      }
      fault.hidden = state !== "failed";
      put(fault, state === "failed" ? t("The agent reports an error: {error}", { error: r.error?.message ?? "" }) : "");
      recopyB.hidden = r.stage !== "copied";
      closeB.hidden = state !== "stale";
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
  ownWords(freeBox, c.chosen);
  const attachSwitch = switchControl({ label: t("Send a picture of the screen now with it") });
  bind(attachSwitch.root, "avatar.freeAttach");
  effect(() => attachSwitch.set(attach()));
  const freePanel = h(
    "div",
    { class: "av-free", data: { slot: "free-request" } },
    h("h4", { class: "av-pane-subtitle" }, t("Ask the agent to change the finished character")),
    skills,
    field({ label: t("What to do"), control: freeBox, hint: t("{n} characters at most.", { n: int(4000) }) }).root,
    h("label", { class: "av-switch" }, attachSwitch.root, h("span", null, t("Send a picture of the screen now with it"))),
  );
  effect(() => {
    const r = c.request();
    freeBox.disabled = !!r && RUNNING.includes(r.stage);
  });

  // ---- commands -----------------------------------------------------------------------------------------------------
  const inWs = () => c.shown.peek();
  const atFinished = () => inWs() && c.place() === "finished" && !(c.request() && RUNNING.includes(c.request()!.stage));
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
      title: t("Close the overdue job and keep what the agent has saved"),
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
  );
  offer("avatar.freeSkill", () => FREE_SKILLS.map(([id, words]) => ({ label: words, args: id })));

  return {
    ask,
    stop,
    closeStale,
    recopy,
    /** For Bước (the chosen character's request) and Tiến trình (the project's one request). */
    notice,
    freePanel,
    freeInput,
    /** The free request needs words (the kit's button is off without them). */
    freeWhy: () => (freeText().trim() ? undefined : t("what to do is not written yet")),
    /** The free request's state, for the tests. */
    freeState: () => ({ skill: skill.peek(), text: freeText.peek(), attach: attach.peek() }),
  };
}
