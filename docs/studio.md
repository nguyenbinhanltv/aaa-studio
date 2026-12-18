# Studio: cách dùng

Mở `http://localhost:5173/studio` khi server dev đang chạy (`npm run dev`). Bản build cũng có sẵn ở `/studio`.

Game ở `/` không có nút dev và không tải mã studio. `?qa` và `?teamQA` vẫn bật bảng dev như cũ.

## Phím tắt

- **?** hoặc **H** (hay nút **?** góc phải): mở hoặc đóng trang hướng dẫn ngay trong studio.
- **Esc:** đóng hướng dẫn, ghi chú hoặc ngăn đang mở.
- **1 2:** chọn Rin hoặc Qingxiao (từ boss hay vũ khí cũng được).
- **Space** dừng hoặc chạy tiếp (clip, chiêu hay cutscene) · **[ ]** clip trước, clip sau.
- **N** ghi chú · **← →** từng frame · **C** đổi bảng màu của Rin (Havoc → Glacio → Spectro) · **M** tắt/bật tiếng.
- **E Q F R Shift:** bấm chiêu như trong game, có hồi chiêu.

## Chọn mục (cây bên trái)

- **Tìm mục…:** gõ không dấu cũng được; **Enter** chọn mục khớp đầu tiên, **Esc** xoá ô tìm.
- Bấm tên nhóm để gập hoặc mở; trình duyệt nhớ nhóm nào đang gập.
- Số đỏ cạnh một mục là số ghi chú chưa xong của mục đó.
- **Nhân vật:** Rin Golden Eclipse, Qingxiao.
- **Boss:**
  - Suhsin;
  - Suhsin dạng khổng lồ;
  - Tacet Construct.
- **Cutscene:** Mở màn, Sang pha 2, Clash Finisher, Chiến thắng (xem phần Cutscene).
- **Vũ khí:** Xích Kiếm Huyết Nhật Thực của Rin. Kiếm, kiếm bay của Qingxiao và lưỡi hái đã bỏ khỏi danh sách ngày 2026-12-18.

## Camera (đầu thanh dưới)

- Nhân vật luôn nằm giữa phần khung xem không bị che. Mở một ngăn bên phải thì khung hình lùi sang trái.
- **Toàn thân**, **Chân dung**, **Phía sau**:
  - với boss, khung hình theo cỡ của boss;
  - với vũ khí, "Chân dung" là cận chuôi.
- **Kéo chuột** để xoay, **cuộn** để zoom.
- **⟳ Xoay** để tự quay vòng.

## Hoạt ảnh (ngăn bên phải)

- Danh sách clip của mục đang chọn, xếp theo nhóm, có ô tìm.
  - Rin có 45 clip của Rin04, chia 7 nhóm: Di chuyển, Đánh thường, Kỹ năng, Toàn Thực, Né đỡ trúng đòn, Ra sân thắng trận, Biểu cảm. Mỗi dòng ghi tên chiêu theo bảng animation đã duyệt, mã clip đứng sau (ví dụ "Hồng Ấn · A1"). Chọn một clip để tua và xem tư thế từng khung hình.
  - Tacet Construct không có clip, nên "clip" của nó là hai đòn trên đồng hồ trận: `Strike_Parry` (vàng) và `Strike_Dodge` (đỏ).
- Thanh thời gian (cùng thanh với camera; cửa sổ hẹp hơn 1280 px thì Lặp và Tại chỗ chỉ còn biểu tượng):
  - ▶/■ để chạy hoặc dừng;
  - ◀ ▶ hoặc phím ← → để bước 1 frame;
  - kéo để tua;
  - vạch dưới thanh: cam là lúc trúng đòn, dải xanh là lúc vung vũ khí, xám là đổi góc máy (cutscene). Bấm vạch để nhảy tới đó. Clip của Suhsin không có dữ liệu trúng đòn nên không có vạch;
  - tốc độ 1x, ½, ¼;
  - **Lặp** để phát lặp lại;
  - **Tại chỗ** để giữ nhân vật đứng yên, tắt đi để thấy nhân vật di chuyển theo clip.

## Cutscene

- Chọn cảnh trong cây: cảnh chạy một lần ở đấu trường rồi dừng ở hình cuối. Bật **Lặp** để chạy mãi. Chọn mục khác thì nền cũ trở lại.
- **Space** dừng hoặc chạy tiếp, kéo thanh thời gian để tua tới hay lui, ½ và ¼ để xem chậm, **[ ]** để sang cảnh khác, **N** để ghi chú.
- Khi tua, studio chạy lại trận từ đầu cảnh tới đúng mốc (không hình, không tiếng), nên hiệu ứng ở mốc đó giống hệt lúc xem liền.
- Cảnh dùng camera của nó: các nút Toàn thân, Chân dung, Phía sau, Xoay, Tại chỗ tắt đi.

## VFX (ngăn bên phải)

- Mỗi dòng là một chiêu. Bấm để phát đúng chiêu đó bằng input của game; hồi chiêu và năng lượng được nạp sẵn.
- **½ ¼** trên mỗi dòng: phát chiêu đó ở tốc độ chậm; bấm lần nữa để về 1x.
- Bấm **⟲** để lặp chiêu. Bấm lần nữa hoặc chọn chiêu khác để dừng lặp.
- **↻ Phát lại:** phát lại chiêu vừa xem.
- **◎ Mục tiêu:** đặt Tacet Construct trước mặt làm hình nộm (không đánh trả, không gục). Camera chuyển sang góc ba phần tư để thấy cả hai.
  - Các dòng cần mục tiêu ("Chuỗi Ephemeral") tự đặt hình nộm ra, rồi cất đi khi bạn bấm dòng khác.
- **Ra sân (Concerto đầy):** màn đổi nhân vật mạnh của Rin và Qingxiao.
- **Boss:** đòn thật của Suhsin cùng VFX của chúng; hai đòn của Tacet Construct.
- **Vũ khí:** nút "Trên tay…" chuyển sang nhân vật dùng vũ khí đó và phát chiêu.
- Nút bật/tắt Bloom nằm ở ngăn **Cảnh**.

## Ghi chú cho tôi sửa

1. Bấm **✎ Ghi chú** hoặc phím **N**. Hình dừng lại và khung hình được chụp.
2. Khoanh chỗ cần sửa bằng chuột, gõ nội dung, rồi bấm **Ctrl+Enter** để lưu.
3. Ghi chú lưu vào `notes/studio/` (có trong git), gồm ảnh, mục, clip, frame và góc camera.
   - Trên thanh thời gian có dấu đỏ ở frame đã ghi chú.
   - Bấm một ghi chú trong danh sách để quay lại đúng chỗ đó.
   - Danh sách mở ra ở bộ lọc **Chưa xong**. Bấm **Tất cả** để xem cả ghi chú đã đóng, hoặc một trạng thái (Mới, Đang sửa, Chờ bạn xem, Mở lại, Xong) để lọc riêng. Số bên cạnh là số ghi chú.
4. Khi tôi sửa xong, ghi chú chuyển sang "Đã sửa". Bạn bấm **OK** để đóng, hoặc **Chưa được** để mở lại.
5. Ghi chú viết cho một mục đã bỏ khỏi Studio (ví dụ bản Rin cũ) nằm dưới tiêu đề **Mục đã bỏ khỏi Studio**. Bấm vào nó không đưa đi đâu; bấm **Đóng ghi chú** để đóng.

## Ngăn Cảnh và Âm thanh

- **Cảnh:** nền studio hoặc đấu trường, Bloom, độ nét, cho boss đánh, đặt lại trận, bảng màu, chọn boss, các màn của Suhsin. Cutscene giờ nằm trong cây mục.
- **Âm thanh:** bảng mix âm như trong game. Phím M vẫn tắt tiếng.
