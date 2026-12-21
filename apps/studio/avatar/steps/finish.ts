// Xưởng nhân vật, Chạy thử and Đã xong (round A6): what the VRM file holds (Tệp VRM), read from the file itself when it
// loads, and what export still needs. The information written into the exported VRM is the workspace's Thông tin VRM
// pane; export is avatar.exportVrm and avatar.exportKit (Shift+E, Shift+K).
import { h } from "../../ui/dom";
import { effect } from "../../ui/store";
import { put, section, type LateContext, type LateState } from "./state";

const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function fileFacts(s: LateState, c: LateContext) {
  const rows: [string, string][] = [
    ["spec", "Chuẩn"],
    ["bones", "Xương chuẩn"],
    ["springs", "Xương đung đưa"],
    ["chains", "Chuỗi đung đưa"],
    ["expressions", "Biểu cảm"],
    ["gaze", "Xoay mắt"],
    ["size", "Dung lượng"],
  ];
  const cells = new Map<string, HTMLElement>();
  const list = h(
    "dl",
    { class: "avl-facts" },
    rows.flatMap(([key, words]) => {
      const dd = h("dd", { data: { fact: key } });
      cells.set(key, dd);
      return [h("dt", null, words), dd];
    }),
  );
  const ready = h("p", { class: "avl-hint", data: { late: "export-ready" } });
  effect(() => {
    const f = s.facts(),
      k = s.gazeScale();
    const v: Record<string, string> = f
      ? {
          spec: f.spec,
          bones: String(f.bones),
          springs: String(f.springs),
          chains: String(f.chains),
          expressions: String(f.expressions.length),
          gaze: f.gaze ? `${Math.round(f.outer * k)}° (${Math.round(k * 100)}%)` : "không",
          size: size(f.bytes),
        }
      : {};
    for (const [key] of rows) put(cells.get(key)!, v[key] ?? "…");
  });
  effect(() => {
    const info = c.info(),
      v = c.view(),
      p = c.place();
    const author = !!info?.author?.trim();
    put(
      ready,
      !author ? "Xuất VRM cần Tác giả ở Thông tin VRM." : p === "finished" ? "Sẵn sàng xuất: tên, tác giả và giấy phép ở Thông tin VRM được ghi vào tệp VRM." : v === "review" ? "Hoàn tất (Shift+F) để xuất VRM; tệp .charakit xuất được lúc nào cũng được." : "",
    );
  });
  return h("fieldset", { class: "avl-group", data: { late: "file" } }, section("file-facts", "Tệp VRM", list, ready));
}
