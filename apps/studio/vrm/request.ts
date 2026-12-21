// The request loop of the VRM workshop, as the kit's app (main.mjs openRequest/copyRequest/cancelCopied, screens.mjs
// requestDialog/handFoot/failNote/lock/rightPanel): a dialog shows where the request goes and its text, which can be
// read and edited before it is copied; then the same dialog waits for the paste (Copy again, Cancel). While the agent
// works, the stage is covered by a lock with the agent's status line, and the panel shows the work's steps, progress
// and "Dừng việc" (asked first). Words in Vietnamese or English (L from ./lang, the kit's English where it has the
// same words), one set per request kind.
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { textarea } from "../ui/field";
import { L, onLang } from "./lang";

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
/** Words per request kind in both languages, read in the workshop's language each time a kind is looked up. */
function pairs(o: Record<string, [string, string]>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, [vi, en]] of Object.entries(o)) Object.defineProperty(out, k, { get: () => L(vi, en), enumerable: true });
  return out;
}
const ASK = pairs({
  images: ["Sang bước vẽ ảnh?", "Go on to the images?"],
  "image-fix": ["Nhờ sửa những chỗ này?", "Ask for these fixes?"],
  models: ["Sang bước kiểm mesh?", "Go on to the mesh check?"],
  regenerate: ["Dựng lại phần này?", "Remake this part?"],
  materials: ["Dùng cặp này?", "Use this pair?"],
  rig: ["Sang bước rig?", "Go on to rigging?"],
  expressions: ["Sang bước biểu cảm?", "Go on to expressions?"],
  "expressions-redo": ["Làm lại biểu cảm?", "Redo the expressions?"],
  free: ["Gửi lời nhờ này?", "Send this request?"],
});
const LEAD = pairs({
  images: ["Agent vẽ 8 góc nhìn của đầu và thân từ ảnh nguồn.", "The agent draws 8 views of the head and body from the picture."],
  "image-fix": ["Những chỗ đã đánh dấu được vẽ lại, phần còn lại giữ nguyên.", "The marked parts are redrawn; the rest stays."],
  models: ["Đầu và thân được dựng từ 8 ảnh.", "Heads and bodies are made from the 8 images."],
  regenerate: ["Chỉ phần này được dựng lại và thay cho bản hiện tại.", "Only this part is made again and replaces the current one."],
  materials: ["Cặp này được tô và lắp ráp; sau đó bạn chỉnh tỷ lệ.", "The pair is textured and assembled; then you fit the proportions."],
  rig: ["Xương và các phần đung đưa được dựng theo tỷ lệ này.", "Bones and swaying parts are set up with these proportions."],
  expressions: ["Cười, giận, buồn, chớp mắt, khẩu hình được làm cho khuôn mặt.", "Smiles, anger, sadness, blinks and mouth shapes are made for the face."],
  "expressions-redo": ["Biểu cảm được sửa theo ghi chú rồi gắn lại vào thân.", "The expressions are fixed as you wrote and put on the body again."],
  free: ["Nhân vật đã xong được sửa theo lời bạn viết.", "The finished character is changed as you wrote."],
});
/** What the agent is doing, for the running panel's title (read in the current language). */
export const WORK: Record<string, string> = pairs({
  images: ["Đang vẽ ảnh", "Drawing the images"],
  "image-fix": ["Đang sửa ảnh", "Fixing the images"],
  models: ["Đang dựng mesh", "Making the meshes"],
  regenerate: ["Đang dựng lại mesh", "Remaking the model"],
  materials: ["Đang tô và lắp ráp", "Texturing and assembling"],
  rig: ["Đang rig", "Rigging"],
  expressions: ["Đang làm biểu cảm", "Making expressions"],
  "expressions-redo": ["Đang làm lại biểu cảm", "Redoing the expressions"],
  free: ["Đang sửa", "Editing"],
});
/** What was made, for the "done" toast (read in the current language). */
export const FIN: Record<string, string> = pairs({
  images: ["Đã có 8 ảnh.", "The 8 images are ready."],
  "image-fix": ["Đã sửa ảnh.", "The images are fixed."],
  models: ["Đã có mesh đầu và thân.", "The head and body meshes are ready."],
  regenerate: ["Đã dựng lại mesh.", "The model is remade."],
  materials: ["Đã lắp ráp. Chỉnh tỷ lệ tiếp.", "Assembled. Fit the proportions."],
  rig: ["Đã rig. Cử động thử để kiểm.", "Rigged. Move it to check."],
  expressions: ["Đã có biểu cảm.", "The expressions are ready."],
  "expressions-redo": ["Đã làm lại biểu cảm.", "The expressions are redone."],
  free: ["Đã sửa xong.", "The edit is in."],
});
// The work steps the agent reports (--step i/n), in the order of the kit's request kinds: [Vietnamese, English].
const EXPR_LINES: [string, string][] = [
  ["Tạo hình biểu cảm", "Shaping the expressions"],
  ["Khớp mắt và miệng", "Fitting the eyes and mouth"],
  ["Kiểm chớp mắt và hướng nhìn", "Checking the blink and the gaze"],
  ["Gắn vào thân và xuất VRM", "Putting them on the body and writing the VRM"],
];
const LINES: Record<string, [string, string][]> = {
  images: [
    ["Đọc ảnh nguồn và những nét cần giữ", "Read the picture and the features to keep"],
    ["Vẽ đầu 4 góc", "Draw the head in 4 views"],
    ["Vẽ thân 4 góc", "Draw the body in 4 views"],
    ["Vẽ ảnh ba mặt", "Draw the three views"],
    ["Ghi các ảnh", "Register the images"],
  ],
  "image-fix": [
    ["Đọc đánh dấu và ghi chú", "Read the marks and the fixes"],
    ["Vẽ lại ảnh đã đánh dấu", "Redraw the marked images"],
    ["Ghi các ảnh", "Register the images"],
  ],
  models: [
    ["Gửi 8 ảnh lên Tripo", "Send the 8 images to Tripo"],
    ["Dựng mesh đầu", "Generate the head mesh"],
    ["Dựng mesh thân", "Generate the body mesh"],
    ["Nhận và ghi mô hình", "Receive and register the models"],
  ],
  regenerate: [
    ["Gửi 4 ảnh lên Tripo", "Send the 4 images to Tripo"],
    ["Dựng lại mesh", "Generate the mesh again"],
    ["Nhận và thay", "Receive and replace"],
  ],
  materials: [
    ["Tách đầu và thân thành phần", "Split the head and body into parts"],
    ["Phân loại các phần", "Classify the parts"],
    ["Trải UV", "Unwrap the UVs"],
    ["Vẽ ảnh mẫu cho texture", "Draw the texture references"],
    ["Tô texture các phần", "Texture the parts"],
    ["Lắp ráp", "Assemble"],
    ["Chỉnh sơ tỷ lệ", "Roughly fit the proportions"],
  ],
  rig: [
    ["Đặt vị trí xương", "Fitting the bones"],
    ["Chuyển trọng số", "Transferring the weights"],
    ["Dựng phần đung đưa", "Setting up the swaying parts"],
    ["Kiểm cử động", "Checking the motion"],
  ],
  expressions: EXPR_LINES,
  "expressions-redo": EXPR_LINES,
  free: [
    ["Đọc lời nhờ và ảnh kèm", "Reading the request and the picture"],
    ["Sửa trong file Blend làm việc", "Editing in a working Blend"],
    ["Làm lại VRM xem thử", "Making the review VRM again"],
    ["Chạy kiểm tra tự động", "Running the automatic checks"],
  ],
};
const STEP_NAME = pairs({
  source: ["Nguồn", "Source"],
  images: ["Ảnh", "Images"],
  candidates: ["Mesh", "Mesh check"],
  proportion: ["Tỷ lệ", "Proportions"],
  rig: ["Rig", "Rigging"],
  expressions: ["Biểu cảm", "Expressions"],
  review: ["Chạy thử", "Test"],
});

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
  const cancel = button({ variant: "outline", attrs: { "data-cancel": "" } }, L("Thôi", "Cancel"));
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
  const ta = textarea({ value: o.text, rows: 10, spellcheck: "false", "aria-label": L("Lời nhờ", "Request"), class: "st-vrm-prmta" });
  const reset = button({ variant: "outline", size: "sm", onClick: () => (ta.value = o.text) }, L("Về bản đầu", "Reset"));
  const fold = h("details", { class: "st-vrm-prm" }, h("summary", null, L("Xem hoặc sửa lời nhờ", "View or edit the request")), ta, reset);
  const body = h("div", { class: "st-vrm-reqbody" }, o.from && to ? flowRow(STEP_NAME[o.from] ?? o.from, STEP_NAME[to] ?? to) : null, h("p", { class: "st-vrm-lead" }, LEAD[o.kind] ?? ""), fold);
  const cancel = button({ variant: "outline" }, L("Thôi", "Cancel"));
  const go = button({ variant: "default", attrs: { class: "st-vrm-pulse" } }, L("Copy lời nhờ", "Copy the request"));
  const foot = h("div", { class: "st-vrm-reqfoot" }, cancel, go);
  const dlg = dialog({
    title: ASK[o.kind] ?? L("Gửi lời nhờ?", "Send this request?"),
    closeLabel: L("Đóng", "Close"),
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
    if (title) title.textContent = L("Đã copy lời nhờ", "Request copied");
    body.replaceChildren(
      h("div", { class: "st-vrm-paste" }, h("span", { class: "done" }, h("i", null, "⧉"), h("b", null, L("Đã copy", "Copied"))), h("span", { class: "arr" }, "→"), h("span", { class: "next" }, h("i", null, "💬"), h("b", null, L("Dán vào phiên agent", "Paste into the agent chat")))),
      h("p", { class: "st-vrm-wait" }, h("span", { class: "st-vrm-spin" }), L("Đang chờ dán", "Waiting for the paste")),
    );
    const again = button({ variant: "secondary", onClick: o.recopy }, L("Copy lại", "Copy again"));
    foot.replaceChildren(button({ variant: "outline", onClick: () => dlg.close() }, L("Hủy lời nhờ", "Cancel")), again);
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
    h(
      "div",
      { class: "st-vrm-hand", title: L("Dán vào phiên agent để bắt đầu", "Paste it into the agent chat to start") },
      h("span", { class: "on" }, h("b", null, L("Đã copy", "Copied"))),
      h("i", null, "›"),
      h("span", { class: "next" }, h("b", null, L("Dán vào phiên agent", "Paste in chat"))),
    ),
    h("div", { class: "st-vrm-seg" }, button({ variant: "outline", size: "sm", onClick: recopy }, L("Copy lại", "Copy again")), button({ variant: "outline", size: "sm", onClick: cancel }, L("Hủy", "Cancel"))),
  );
}

/** A failed request: the reason stays above the foot until it is closed. */
export function failNote(j: Job, close: () => void) {
  return h(
    "div",
    { class: "st-vrm-fail", role: "alert" },
    h("span", null, h("b", null, L("Không xong", "It did not work")), h("em", null, j.error?.message || L("Agent không gửi lý do.", "The agent sent no reason."))),
    h("button", { type: "button", class: "st-vrm-x", "aria-label": L("Đóng", "Close"), title: L("Đóng", "Close"), on: { click: close } }, "✕"),
  );
}

/** The panel while the agent works: its steps (the header says what it does). */
export function runningPanel(j: Job) {
  const steps = LINES[j.kind]?.map(([vi, en]) => L(vi, en)) ?? j.steps ?? [];
  const i = j.index ?? -1;
  const run = j.stage === "run";
  const list = steps.length
    ? h(
        "ol",
        { class: "st-vrm-wsteps" },
        ...steps.map((s, k) => h("li", { class: run ? (k < i ? "ok" : k === i ? "now" : "") : "" }, h("i", null, "✓"), h("span", null, s))),
      )
    : null;
  return list ? h("div", { class: "st-vrm-sec st-vrm-busy" }, h("p", { class: "st-vrm-label" }, L("Các bước", "Steps")), list) : null;
}

/** Under the running panel: the progress and the stop button. */
export function runningFoot(j: Job, stop: () => void) {
  return h(
    "div",
    { class: "st-vrm-sub" },
    h("div", { class: "st-vrm-run" }, h("span", { class: "st-vrm-spin" }), h("div", { class: "st-vrm-prog" }, h("i", { data: { prog: "" }, style: { width: pct(j) + "%" } })), h("output", { data: { pct: "" } }, pct(j) + "%")),
    button({ variant: "outline", size: "sm", attrs: { class: "st-vrm-btnw" }, onClick: stop }, L("Dừng việc", "Stop the work")),
  );
}

/** The lock over the stage while the agent works; `update` moves the status line and progress without a redraw. */
export function lockUi(host: HTMLElement) {
  const line = h("div", { class: "st-vrm-sline" });
  const bar = h("i");
  const prog = h("div", { class: "st-vrm-prog" }, bar);
  const head = h("b", null, L("Đang chờ agent", "Waiting for the agent"));
  const el = h("div", { class: "st-vrm-lock", hidden: true }, h("div", { class: "st-vrm-lockb" }, h("div", { class: "st-vrm-orb" }, h("i")), head, line, prog));
  host.append(el);
  // The lock is built once with the stage, so its title follows the language itself (until the lock leaves the page).
  const off = onLang(() => {
    if (!el.isConnected) return void off();
    head.textContent = L("Đang chờ agent", "Waiting for the agent");
  });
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
