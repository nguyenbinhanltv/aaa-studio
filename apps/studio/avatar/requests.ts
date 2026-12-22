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
import { when } from "../lang";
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

const GROUP = "Xưởng nhân vật";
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
      const png = await new Promise<Blob>((done, fail) => out.toBlob((b) => (b ? done(b) : fail(new Error("Không đọc được hình trên sân"))), "image/png"));
      await api.attachRequest(requestId, png);
      c.note("Đã gửi ảnh màn hình kèm lời nhờ");
      return true;
    } catch (e) {
      // As in the kit, the request stands without its picture.
      c.toast("Không gửi được ảnh màn hình: " + errorWords(e));
      return false;
    }
  }

  // ---- the dialog ---------------------------------------------------------------------------------------------------
  /** The request dialog: the draft's text to read and edit, then copied and waiting for the agent. */
  function open(characterId: string, kind: KindId, input: Record<string, unknown>, draft: { request: Request; text: string }) {
    const k = kindOf(kind);
    let made: string | null = null;
    const route = k.to && k.to !== k.from ? `${placeName(k.from)} → ${placeName(k.to)}` : `${placeName(k.from)} (bước giữ nguyên)`;
    const box = textarea({ value: draft.text, rows: 10, spellcheck: "false", class: "av-request-text", data: { field: "request-text" } });
    const f = field({ label: "Lời nhờ gửi agent", control: box, hint: "Sửa được trước khi chép. Chép rồi dán vào Claude Code hoặc Codex; agent báo tiến độ về Xưởng." });
    const reset = button({ variant: "outline", size: "sm", onClick: () => ((box.value = draft.text), box.focus()), attrs: { data: { act: "reset-request" }, title: "Đặt lại lời nhờ như server đã soạn" } }, "Đặt lại lời nhờ");
    const problem = h("p", { data: { hook: "request-error" }, class: "av-request-error", role: "alert", hidden: true });
    const draftView = h("div", { class: "av-request-body" }, h("p", { data: { hook: "request-route" }, class: "av-request-route" }, h("strong", null, "Bước: "), route), f.root, h("div", { class: "av-request-row" }, reset), problem);
    const waitLine = h("p", { class: "av-request-wait", role: "status" }, "Đang chờ agent nhận việc…");
    const manual = h("div", { class: "av-request-body", hidden: true });
    const waitView = h(
      "div",
      { class: "av-request-body", hidden: true },
      h("ol", { class: "av-request-how" }, h("li", null, "Đã chép lời nhờ."), h("li", null, "Dán vào phiên Claude Code hoặc Codex.")),
      waitLine,
      manual,
    );
    const copyButton = button({ onClick: () => void copy(), attrs: { data: { act: "copy-request" } } }, "Chép lời nhờ");
    const draftFoot = [button({ variant: "outline", onClick: () => d.close() }, "Hủy"), copyButton];
    const waitFoot = [
      button({ variant: "outline", cmd: "avatar.stop", attrs: { data: { act: "withdraw" }, title: "Rút lời nhờ lại: agent không nhận được nữa" } }, "Rút lại"),
      button({ variant: "outline", cmd: "avatar.recopy", attrs: { data: { act: "recopy" }, title: "Chép lời nhờ vào bộ nhớ tạm lần nữa" } }, "Chép lại"),
      button({ onClick: () => d.close(), attrs: { data: { act: "hide" }, title: "Đóng hộp này; lời nhờ vẫn chờ agent (xem ở Tiến trình)" } }, "Đóng"),
    ];
    let watch = () => {};
    const d = dialog({
      title: `Nhờ agent: ${k.title}`,
      description: k.makes,
      name: "request",
      className: "av-request",
      body: [draftView, waitView],
      footer: draftFoot,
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
        put(problem, "Chưa nhờ được: " + words);
        problem.hidden = false;
        copyButton.disabled = false;
        c.note("Không gửi được lời nhờ: " + words);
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
        manual.replaceChildren(field({ label: "Chép bằng tay", control: again, hint: keyText("Không chép được vào bộ nhớ tạm. Chọn chữ trong ô rồi nhấn Ctrl+C.") }).root);
        manual.hidden = false;
        again.select();
      }
      c.toast(copied ? "Đã chép lời nhờ. Dán vào agent để bắt đầu." : "Chưa chép được vào bộ nhớ tạm: chép lời nhờ bằng tay.");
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
      c.toast("Không soạn được lời nhờ: " + words);
      c.note("Không soạn được lời nhờ: " + words);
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
    if (working && !sure && !(await c.ask("Dừng việc của agent?", "Nhân vật trở về như trước khi agent bắt đầu; phần agent làm dở không được dùng và không tiếp tục giữa chừng được.", "Dừng việc"))) return false;
    try {
      await (failed ? api.dismissFailure(r.id) : api.cancelJob(r.id));
    } catch (e) {
      const words = errorWords(e);
      c.toast((failed ? "Không đóng được lỗi: " : working ? "Không dừng được: " : "Không rút lại được: ") + words);
      c.note((failed ? "Không đóng được lỗi: " : "Không dừng được: ") + words);
      await c.refresh();
      return false;
    }
    c.toast(failed ? "Đã đóng lỗi của agent." : working ? "Đã dừng. Nhân vật trở về như trước khi agent bắt đầu; dừng cả agent trong phiên chat." : "Đã rút lời nhờ.");
    await c.refresh();
    return true;
  }
  /** A request past its time limit: end it and keep what the agent saved (asked first while the agent held it). */
  async function closeStale(sure = false) {
    const r = c.request.peek();
    if (!r?.stale) return false;
    if (RUNNING.includes(r.stage) && !sure && !(await c.ask("Đóng việc quá hạn?", "Việc kết thúc, nhân vật giữ những gì agent đã lưu và không sang bước sau. Nếu agent báo về sau, nó được bảo dừng.", "Đóng việc"))) return false;
    try {
      await api.closeRequest(r.id);
    } catch (e) {
      c.toast("Không đóng được việc: " + errorWords(e));
      await c.refresh();
      return false;
    }
    c.toast("Đã đóng việc quá hạn. Nhân vật giữ những gì agent đã lưu.");
    c.note(`Đóng việc quá hạn: ${kindOf(r.kind).title} (${c.nameOf(r.characterId)})`);
    await c.refresh();
    return true;
  }
  /** Copy the copied request's text again (from this page, or the server's after a reload). */
  async function recopy() {
    const r = c.request.peek();
    if (!r || r.stage !== "copied") return false;
    const text = r.text ?? (await api.currentRequest().catch(() => null))?.text ?? "";
    const ok = !!text && (await copyText(text, document.body));
    c.toast(ok ? "Đã chép lại lời nhờ. Dán vào agent." : keyText("Không chép được: chọn chữ của lời nhờ trong Tiến trình rồi nhấn Ctrl+C."));
    return ok;
  }

  // ---- the notice: Bước and Tiến trình ------------------------------------------------------------------------------
  /** Where the request stands, in words, with its buttons. `mine`: only for the chosen character (Bước). */
  function notice(mine: boolean) {
    const say = h("p", { data: { hook: "notice-text" }, class: "av-notice-text" });
    const fault = h("p", { data: { hook: "request-fault" }, class: "av-error", role: "alert", hidden: true });
    const stopB = button({ variant: "outline", size: "sm", cmd: "avatar.stop", attrs: { data: { act: "stop" } } }, "Dừng việc của agent");
    const recopyB = button({ variant: "outline", size: "sm", cmd: "avatar.recopy", attrs: { data: { act: "recopy" }, title: "Chép lời nhờ vào bộ nhớ tạm lần nữa" } }, "Chép lại");
    const closeB = button({ variant: "outline", size: "sm", cmd: "avatar.closeRequest", attrs: { data: { act: "close" }, title: "Kết thúc việc quá hạn, giữ những gì agent đã lưu" } }, "Đóng việc");
    const text = textarea({ rows: 4, readOnly: true, class: "av-request-text", data: { field: "request-copied" } });
    const textField = field({ label: "Lời nhờ đã chép", control: text });
    // UX8: how far the agent is, beside the step's button (Tiến trình has the whole list of its steps).
    const bar = progress("Tiến độ của agent ở bước này", 100);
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
          ? `Đã chép lời nhờ${who}. Dán vào Claude Code hoặc Codex để agent bắt đầu.`
          : state === "working"
            ? `Agent đang làm${who}: mọi thao tác ghi trên nhân vật này tạm khóa.`
            : state === "stale"
              ? `Agent chưa báo gì từ ${clock(r.seenAt)}${who}, quá ${limitOf(r)} phút. Có thể agent đã dừng: rút lại để nhân vật về như trước, hoặc đóng việc để giữ phần đã làm.`
              : `Việc không xong${who}.`,
      );
      if (far) {
        far.hidden = !RUNNING.includes(r.stage);
        bar.set(Math.round(r.progress * 100));
        put(at, r.index >= 0 && r.steps[r.index] ? `Bước ${r.index + 1}/${r.steps.length}: ${workList(r)[r.index]}` : "Agent đang chuẩn bị");
      }
      fault.hidden = state !== "failed";
      put(fault, state === "failed" ? `Agent báo lỗi: ${r.error?.message ?? ""}` : "");
      recopyB.hidden = r.stage !== "copied";
      closeB.hidden = state !== "stale";
      put(stopB, state === "failed" ? "Đóng lỗi" : state === "working" ? "Dừng việc của agent" : "Rút lại");
      const tip = state === "failed" ? "Đóng lỗi (Shift+X)" : state === "working" ? "Dừng việc của agent, nhân vật về như trước (Shift+X)" : "Rút lại: nhân vật về như trước khi nhờ (Shift+X)";
      if (stopB.title !== tip) stopB.title = tip;
      textField.root.hidden = mine || r.stage !== "copied" || !r.text;
      if (text.value !== (r.text ?? "")) text.value = r.text ?? "";
    });
    return root;
  }

  // ---- the free request's panel -------------------------------------------------------------------------------------
  const skills = h(
    "div",
    { data: { hook: "request-skills" }, class: "av-skills", role: "group", "aria-label": "Loại việc" },
    FREE_SKILLS.map(([id, words, hint]) => button({ variant: "outline", size: "sm", cmd: "avatar.freeSkill", args: id, attrs: { data: { skill: id }, title: hint } }, words)),
  );
  effect(() => {
    const now = skill();
    for (const b of skills.querySelectorAll<HTMLButtonElement>("button")) pressed(b, b.dataset.skill === now);
  });
  const freeBox = textarea({ rows: 4, maxLength: 4000, placeholder: "Ví dụ: cắt mái ngắn hơn một chút", data: { field: "free-text" } });
  freeBox.addEventListener("input", () => freeText.set(freeBox.value));
  const attachSwitch = switchControl({ label: "Gửi kèm ảnh màn hình hiện tại" });
  bind(attachSwitch.root, "avatar.freeAttach");
  effect(() => attachSwitch.set(attach()));
  const freePanel = h(
    "div",
    { class: "av-free", data: { slot: "free-request" } },
    h("h4", { class: "av-pane-subtitle" }, "Nhờ agent sửa nhân vật đã xong"),
    skills,
    field({ label: "Việc cần làm", control: freeBox, hint: "Tối đa 4.000 ký tự." }).root,
    h("label", { class: "av-switch" }, attachSwitch.root, h("span", null, "Gửi kèm ảnh màn hình hiện tại")),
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
      title: "Dừng việc của agent, rút lời nhờ hoặc đóng lỗi",
      group: GROUP,
      keys: ["Shift+X"],
      enabled: () => inWs() && !!c.request(),
      why: () => (!inWs() ? "chỉ dùng trong Xưởng nhân vật" : "không có việc nào đang nhờ agent"),
      run: (sure) => stop(sure === true),
    },
    {
      id: "avatar.recopy",
      title: "Chép lại lời nhờ",
      group: GROUP,
      enabled: () => inWs() && c.request()?.stage === "copied",
      why: () => (!inWs() ? "chỉ dùng trong Xưởng nhân vật" : "không có lời nhờ nào đang chờ agent"),
      run: () => recopy(),
    },
    {
      id: "avatar.closeRequest",
      title: "Đóng việc quá hạn, giữ phần agent đã lưu",
      group: GROUP,
      enabled: () => inWs() && !!c.request()?.stale,
      why: () => (!inWs() ? "chỉ dùng trong Xưởng nhân vật" : "chỉ khi agent quá hạn chưa báo"),
      run: (sure) => closeStale(sure === true),
    },
    {
      id: "avatar.freeSkill",
      title: "Chọn loại việc nhờ agent sửa",
      group: GROUP,
      enabled: atFinished,
      why: () => (!inWs() ? "chỉ dùng trong Xưởng nhân vật" : "chỉ ở bước Đã xong, khi agent không làm"),
      run: (a) => (FREE_SKILLS.some(([id]) => id === a) ? (skill.set(a as FreeSkill), true) : false),
    },
    {
      id: "avatar.freeAttach",
      title: "Gửi kèm ảnh màn hình: bật hoặc tắt",
      group: GROUP,
      enabled: atFinished,
      why: () => (!inWs() ? "chỉ dùng trong Xưởng nhân vật" : "chỉ ở bước Đã xong, khi agent không làm"),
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
    freeWhy: () => (freeText().trim() ? undefined : "chưa ghi việc cần làm"),
    /** The free request's state, for the tests. */
    freeState: () => ({ skill: skill.peek(), text: freeText.peek(), attach: attach.peek() }),
  };
}
