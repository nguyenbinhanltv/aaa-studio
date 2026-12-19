// The studio's guide card (the ? button, ? or H). The long version is
// docs/studio.md: keep the two in step.
import { bind, commands } from "./ui/commands";
const SECTIONS: [string, [string, string][]][] = [
  [
    "Xem",
    [
      ["Kéo chuột", "Xoay quanh"],
      ["Cuộn", "Zoom"],
      ["Space", "Dừng hoặc chạy tiếp (khi không có nút nào đang được chọn)"],
      ["R", "Phát lại clip hoặc chiêu đang chọn"],
      ["← →", "Lùi hoặc tới 1 frame của clip đang chọn"],
      ["[ ] hoặc , .", "Lùi hoặc tới 10 frame"],
      ["Home End", "Frame đầu, frame cuối"],
      ["PageUp PageDown", "Clip trước, clip sau"],
      ["Cây bên trái", "Chọn nhân vật, boss, cutscene, vũ khí (không còn phím số)"],
      ["C", "Đổi bảng màu của Rin"],
      ["M", "Tắt hoặc bật tiếng"],
    ],
  ],
  [
    "Diễn chiêu",
    [
      ["Ngăn VFX", "Bấm tên chiêu: hồi chiêu và năng lượng đã nạp sẵn"],
      ["½ ¼ ⟲", "Trên dòng chiêu: phát chậm, lặp liên tục"],
      ["Cutscene", "Chọn cảnh trong cây bên trái; kéo thanh thời gian để tua"],
      ["Phòng tập", "Ngăn Cảnh: phím đánh và chuột cho trận đấu (E Q F Shift, R là chiêu cuối, WASD); ngoài Phòng tập các phím này không làm gì; Esc để trả lại"],
      ["Ngăn Tham khảo", "Nạp video gốc: chạy cùng frame với clip, đặt Cạnh hoặc Chồng lên hình"],
      ["Lab · Số đo", "Thước theo chiều cao nhân vật, đo đoạn, độ phủ và thời lượng so với video"],
    ],
  ],
  [
    "Công cụ",
    [
      ["Charakuru", "Mục trong cây (chỉ ở npm run dev): mở app làm avatar VRM; sân khấu dừng phía sau"],
      ["▶ Khởi động", "Chạy app của kit nếu chưa chạy; ✕ hoặc Esc để về sân khấu"],
    ],
  ],
  [
    "Ghi chú cho tôi sửa",
    [
      ["N", "Dừng hình và mở ghi chú"],
      ["Kéo trên ảnh", "Khoanh chỗ cần sửa"],
      ["Ctrl + Enter", "Lưu ghi chú"],
      ["OK / Chưa được", "Đóng hoặc mở lại ghi chú đã sửa"],
    ],
  ],
  [
    "Đóng",
    [
      ["Esc", "Đóng hướng dẫn, ghi chú hoặc ngăn đang mở; không còn gì thì về khung hình"],
      ["↑ ↓ ← →", "Trong cây, danh sách và hàng ngăn: sang dòng khác"],
      ["? hoặc H", "Mở hoặc đóng hướng dẫn này"],
    ],
  ],
];

export function studioGuide() {
  let card: HTMLElement | null = null,
    from: HTMLElement | null = null;
  const el = (tag: string, cls = "", text = "") => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  function close() {
    if (!card) return;
    card.remove();
    card = null;
    from?.focus();
  }
  function open() {
    if (card) return;
    from = document.activeElement as HTMLElement | null;
    card = el("div", "st-note st-guide");
    const box = el("div", "st-guide-card");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "st-guide-title");
    const title = el("h2", "", "Hướng dẫn studio");
    title.id = "st-guide-title";
    const cols = el("div", "st-guide-cols");
    for (const [name, rows] of SECTIONS) {
      const s = el("section"),
        list = el("dl");
      for (const [key, what] of rows) list.append(el("dt", "", key), el("dd", "", what));
      s.append(el("h3", "", name), list);
      cols.append(s);
    }
    const done = bind(el("button", "st-primary", "Đóng"), "guide.close");
    box.append(title, cols, done);
    card.append(box);
    // A click beside the card closes it.
    card.onclick = (e) => e.target === card && close();
    document.body.append(card);
    done.focus();
  }
  commands.add({ id: "guide.close", title: "Đóng hướng dẫn", group: "Trợ giúp", dialog: true, enabled: () => !!card, run: close });
  return {
    close,
    toggle: () => (card ? close() : open()),
    get shown() {
      return !!card;
    },
  };
}
