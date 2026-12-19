// The studio's guide card (the ? button, ? or H). The long version is
// docs/studio.md: keep the two in step.
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { dialog } from "./ui/dialog";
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
      ["Charakuru", "Mục trong cây (chỉ ở npm run dev): xưởng avatar VRM trong Studio; sân khấu dừng phía sau"],
      ["Nhân vật mới", "Tạo nhân vật trên kệ; nút nhờ việc copy lời nhờ cho agent trong thư mục kit"],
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
  // Studio v2 L3b: a dialog of the kit (src/studio/ui/dialog.ts): focus kept inside, Esc and a click beside it close
  // it, focus goes back to what had it. The content keeps the class `st-guide`.
  const cols = h(
    "div",
    { class: "st-guide-cols" },
    SECTIONS.map(([name, rows]) => h("section", null, h("h3", null, name), h("dl", null, rows.map(([key, what]) => [h("dt", null, key), h("dd", null, what)])))),
  );
  const card = dialog({ title: "Hướng dẫn studio", className: "st-guide", body: cols, footer: button({ cmd: "guide.close" }, "Đóng") });
  const close = () => card.close();
  commands.add({ id: "guide.close", title: "Đóng hướng dẫn", group: "Trợ giúp", dialog: true, enabled: () => card.opened, run: close });
  return {
    close,
    toggle: () => (card.opened ? close() : card.open()),
    get shown() {
      return card.opened;
    },
  };
}
