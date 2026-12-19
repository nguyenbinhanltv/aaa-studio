// The request loop of the VRM workshop, as the kit's app (main.mjs openRequest/copyRequest/cancelCopied, screens.mjs
// requestDialog/handFoot/failNote/lock/rightPanel): a dialog shows where the request goes and its text, which can be
// read and edited before it is copied; then the same dialog waits for the paste (Copy again, Cancel). While the agent
// works, the stage is covered by a lock with the agent's status line, and the panel shows the work's steps, progress
// and "Dừng việc" (asked first). Words in Vietnamese, one set per request kind.
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { textarea } from "../ui/field";

type Job = { id: string; kind: string; stage: string; steps?: string[] | null; index?: number | null; line?: string | null; progress?: number | null; error?: { message?: string } | null };

/** The step a request kind takes the character to (null: it stays). */
export const KIND_TO: Record<string, string | null> = {
  images: "images",
  "image-fix": "images",
  models: "candidates",
  regenerate: "candidates",
  materials: "proportion",
  rig: "rig",
  expressions: "expressions",
  "expressions-redo": "expressions",
  free: null,
};
const ASK: Record<string, string> = {
  images: "Sang bước vẽ ảnh?",
  "image-fix": "Nhờ sửa những chỗ này?",
  models: "Sang bước kiểm mesh?",
  regenerate: "Dựng lại phần này?",
  materials: "Dùng cặp này?",
  rig: "Sang bước rig?",
  expressions: "Sang bước biểu cảm?",
  "expressions-redo": "Làm lại biểu cảm?",
  free: "Gửi lời nhờ này?",
};
const LEAD: Record<string, string> = {
  images: "Agent vẽ 8 góc nhìn của đầu và thân từ ảnh nguồn.",
  "image-fix": "Những chỗ đã đánh dấu được vẽ lại, phần còn lại giữ nguyên.",
  models: "Đầu và thân được dựng từ 8 ảnh.",
  regenerate: "Chỉ phần này được dựng lại và thay cho bản hiện tại.",
  materials: "Cặp này được tô và lắp ráp; sau đó bạn chỉnh tỷ lệ.",
  rig: "Xương và các phần đung đưa được dựng theo tỷ lệ này.",
  expressions: "Cười, giận, buồn, chớp mắt, khẩu hình được làm cho khuôn mặt.",
  "expressions-redo": "Biểu cảm được sửa theo ghi chú rồi gắn lại vào thân.",
  free: "Nhân vật đã xong được sửa theo lời bạn viết.",
};
/** What the agent is doing, for the running panel's title. */
export const WORK: Record<string, string> = {
  images: "Đang vẽ ảnh",
  "image-fix": "Đang sửa ảnh",
  models: "Đang dựng mesh",
  regenerate: "Đang dựng lại mesh",
  materials: "Đang tô và lắp ráp",
  rig: "Đang rig",
  expressions: "Đang làm biểu cảm",
  "expressions-redo": "Đang làm lại biểu cảm",
  free: "Đang sửa",
};
/** What was made, for the "done" toast. */
export const FIN: Record<string, string> = {
  images: "Đã có 8 ảnh.",
  "image-fix": "Đã sửa ảnh.",
  models: "Đã có mesh đầu và thân.",
  regenerate: "Đã dựng lại mesh.",
  materials: "Đã lắp ráp. Chỉnh tỷ lệ tiếp.",
  rig: "Đã rig. Cử động thử để kiểm.",
  expressions: "Đã có biểu cảm.",
  "expressions-redo": "Đã làm lại biểu cảm.",
  free: "Đã sửa xong.",
};
// The work steps the agent reports (--step i/n), in the order of the kit's request kinds.
const LINES: Record<string, string[]> = {
  images: ["Đọc ảnh nguồn và những nét cần giữ", "Vẽ đầu 4 góc", "Vẽ thân 4 góc", "Vẽ ảnh ba mặt", "Ghi các ảnh"],
  "image-fix": ["Đọc đánh dấu và ghi chú", "Vẽ lại ảnh đã đánh dấu", "Ghi các ảnh"],
  models: ["Gửi 8 ảnh lên Tripo", "Dựng mesh đầu", "Dựng mesh thân", "Nhận và ghi mô hình"],
  regenerate: ["Gửi 4 ảnh lên Tripo", "Dựng lại mesh", "Nhận và thay"],
  materials: ["Tách đầu và thân thành phần", "Phân loại các phần", "Trải UV", "Vẽ ảnh mẫu cho texture", "Tô texture các phần", "Lắp ráp", "Chỉnh sơ tỷ lệ"],
  rig: ["Đặt vị trí xương", "Chuyển trọng số", "Dựng phần đung đưa", "Kiểm cử động"],
  expressions: ["Tạo hình biểu cảm", "Khớp mắt và miệng", "Kiểm chớp mắt và hướng nhìn", "Gắn vào thân và xuất VRM"],
  "expressions-redo": ["Tạo hình biểu cảm", "Khớp mắt và miệng", "Kiểm chớp mắt và hướng nhìn", "Gắn vào thân và xuất VRM"],
  free: ["Đọc lời nhờ và ảnh kèm", "Sửa trong file Blend làm việc", "Làm lại VRM xem thử", "Chạy kiểm tra tự động"],
};
const STEP_NAME: Record<string, string> = { source: "Nguồn", images: "Ảnh", candidates: "Mesh", proportion: "Tỷ lệ", rig: "Rig", expressions: "Biểu cảm", review: "Chạy thử" };

const pct = (j: Job) => Math.round((j.progress ?? 0) * 100);

/** Copy to the clipboard, falling back to execCommand where the clipboard API is refused. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* fall back below */
  }
  const ta = h("textarea", { style: "position:fixed;opacity:0" });
  ta.value = text;
  document.body.append(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

/** A yes/no question before an action that cannot be taken back. */
export function confirmAsk(o: { title: string; text: string; ok: string; danger?: boolean; flow?: [string, string]; run(): void }) {
  const cancel = button({ variant: "outline", attrs: { "data-cancel": "" } }, "Thôi");
  const ok = button({ variant: o.danger ? "destructive" : "default" }, o.ok);
  const dlg = dialog({ title: o.title, description: o.text, kind: "alert", className: "st-vrm-confirm", body: o.flow ? flowRow(o.flow[0], o.flow[1]) : undefined, footer: [cancel, ok] });
  cancel.addEventListener("click", () => dlg.close());
  ok.addEventListener("click", () => {
    dlg.close();
    o.run();
  });
  dlg.open();
}

function flowRow(from: string, to: string) {
  return h("div", { class: "st-vrm-flow" }, h("span", { class: "from" }, h("i", null, "●"), h("b", null, from)), h("span", { class: "arr" }, from === to ? "↻" : "→"), h("span", { class: "to" }, h("i", null, "●"), h("b", null, to)));
}

/**
 * The request dialog: where it goes, what it does, its text (editable, with Reset). "Copy the request" calls `copy`
 * with the text; when that succeeds the dialog shows the paste wait until `taken()` (the agent took it) or the user
 * cancels (`cancel`, also by closing it).
 */
export function requestDialog(o: { kind: string; from: string | null; text: string; copy(text: string): Promise<boolean>; recopy(): void; cancel(): void }) {
  let copied = false;
  let gone = false;
  const to = KIND_TO[o.kind] ?? null;
  const ta = textarea({ value: o.text, rows: 10, spellcheck: "false", "aria-label": "Lời nhờ", class: "st-vrm-prmta" });
  const reset = button({ variant: "outline", size: "sm", onClick: () => (ta.value = o.text) }, "Về bản đầu");
  const fold = h("details", { class: "st-vrm-prm" }, h("summary", null, "Xem hoặc sửa lời nhờ"), ta, reset);
  const body = h("div", { class: "st-vrm-reqbody" }, o.from && to ? flowRow(STEP_NAME[o.from] ?? o.from, STEP_NAME[to] ?? to) : null, h("p", { class: "st-vrm-lead" }, LEAD[o.kind] ?? ""), fold);
  const cancel = button({ variant: "outline" }, "Thôi");
  const go = button({ variant: "default", attrs: { class: "st-vrm-pulse" } }, "Copy lời nhờ");
  const foot = h("div", { class: "st-vrm-reqfoot" }, cancel, go);
  const dlg = dialog({
    title: ASK[o.kind] ?? "Gửi lời nhờ?",
    className: "st-vrm-reqd",
    body,
    footer: foot,
    onClose: () => {
      if (copied && !gone) o.cancel();
    },
  });
  const title = dlg.content.querySelector("h2");
  cancel.addEventListener("click", () => dlg.close());
  go.addEventListener("click", async () => {
    go.disabled = true;
    const ok = await o.copy(ta.value);
    go.disabled = false;
    if (!ok) {
      fold.open = true;
      ta.focus();
      ta.select();
      return;
    }
    copied = true;
    if (title) title.textContent = "Đã copy lời nhờ";
    body.replaceChildren(
      h("div", { class: "st-vrm-paste" }, h("span", { class: "done" }, h("i", null, "⧉"), h("b", null, "Đã copy")), h("span", { class: "arr" }, "→"), h("span", { class: "next" }, h("i", null, "💬"), h("b", null, "Dán vào phiên agent"))),
      h("p", { class: "st-vrm-wait" }, h("span", { class: "st-vrm-spin" }), "Đang chờ dán"),
    );
    const again = button({ variant: "secondary", onClick: o.recopy }, "Copy lại");
    foot.replaceChildren(button({ variant: "outline", onClick: () => dlg.close() }, "Hủy lời nhờ"), again);
    // The pressed button is gone: keep the focus inside, so Esc and Tab still work in the dialog.
    again.focus();
  });
  dlg.open();
  return {
    /** The agent took the request (or it went away): close without cancelling it. */
    taken() {
      gone = true;
      dlg.close();
    },
  };
}

/** The panel foot while the request is copied and not yet pasted. */
export function copiedFoot(recopy: () => void, cancel: () => void) {
  return h(
    "div",
    { class: "st-vrm-sub" },
    h("div", { class: "st-vrm-hand", title: "Dán vào phiên agent để bắt đầu" }, h("span", { class: "on" }, h("b", null, "Đã copy")), h("i", null, "›"), h("span", { class: "next" }, h("b", null, "Dán vào phiên agent"))),
    h("div", { class: "st-vrm-seg" }, button({ variant: "outline", size: "sm", onClick: recopy }, "Copy lại"), button({ variant: "outline", size: "sm", onClick: cancel }, "Hủy")),
  );
}

/** A failed request: the reason stays above the foot until it is closed. */
export function failNote(j: Job, close: () => void) {
  return h(
    "div",
    { class: "st-vrm-fail", role: "alert" },
    h("span", null, h("b", null, "Không xong"), h("em", null, j.error?.message || "Agent không gửi lý do.")),
    h("button", { type: "button", class: "st-vrm-x", "aria-label": "Đóng", title: "Đóng", on: { click: close } }, "✕"),
  );
}

/** The panel while the agent works: its steps (the header says what it does). */
export function runningPanel(j: Job) {
  const steps = LINES[j.kind] ?? j.steps ?? [];
  const i = j.index ?? -1;
  const run = j.stage === "run";
  const list = steps.length
    ? h(
        "ol",
        { class: "st-vrm-wsteps" },
        ...steps.map((s, k) => h("li", { class: run ? (k < i ? "ok" : k === i ? "now" : "") : "" }, h("i", null, "✓"), h("span", null, s))),
      )
    : null;
  return list ? h("div", { class: "st-vrm-sec st-vrm-busy" }, h("p", { class: "st-vrm-label" }, "Các bước"), list) : null;
}

/** Under the running panel: the progress and the stop button. */
export function runningFoot(j: Job, stop: () => void) {
  return h(
    "div",
    { class: "st-vrm-sub" },
    h("div", { class: "st-vrm-run" }, h("span", { class: "st-vrm-spin" }), h("div", { class: "st-vrm-prog" }, h("i", { data: { prog: "" }, style: { width: pct(j) + "%" } })), h("output", { data: { pct: "" } }, pct(j) + "%")),
    button({ variant: "outline", size: "sm", attrs: { class: "st-vrm-btnw" }, onClick: stop }, "Dừng việc"),
  );
}

/** The lock over the stage while the agent works; `update` moves the status line and progress without a redraw. */
export function lockUi(host: HTMLElement) {
  const line = h("div", { class: "st-vrm-sline" });
  const bar = h("i");
  const prog = h("div", { class: "st-vrm-prog" }, bar);
  const el = h("div", { class: "st-vrm-lock", hidden: true }, h("div", { class: "st-vrm-lockb" }, h("div", { class: "st-vrm-orb" }, h("i")), h("b", null, "Đang chờ agent"), line, prog));
  host.append(el);
  let shownLine = "";
  return {
    update(j: Job | null) {
      const on = !!j && (j.stage === "lock" || j.stage === "run");
      el.hidden = !on;
      if (!on || !j) return;
      el.classList.toggle("moved", j.stage === "run");
      prog.hidden = j.stage !== "run";
      bar.style.width = pct(j) + "%";
      const next = j.line ?? "";
      if (next === shownLine) return;
      shownLine = next;
      // The status line slides up as it changes.
      for (const old of line.children) {
        old.className = "out";
        window.setTimeout(() => old.remove(), 400);
      }
      line.append(h("span", { class: "in" }, next));
    },
  };
}
