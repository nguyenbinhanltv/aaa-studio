# Studio: cách dùng

Mở `http://localhost:5173/studio` khi server dev đang chạy (`npm run dev`). Bản build cũng có sẵn ở `/studio`.

Game ở `/` không có nút dev và không tải mã studio. `?qa`, `?teamQA` và `?formQA` vẫn bật bảng dev như cũ.

## Phím tắt

- **?** hoặc **H** (hay nút **?** góc phải): mở hoặc đóng trang hướng dẫn ngay trong studio.
- **Esc:** đóng hướng dẫn, ghi chú hoặc ngăn đang mở.
- **1 2 3:** chọn Rin, Qingxiao hoặc Kaede (từ boss hay vũ khí cũng được).
- **Space** dừng hoặc chạy tiếp (clip, chiêu hay cutscene) · **[ ]** clip trước, clip sau.
- **N** ghi chú · **← →** từng frame · **C** đổi bảng màu của Rin (Azure Tempest → Havoc → Glacio → Spectro) · **M** tắt/bật tiếng.
- **E Q F R Shift:** bấm chiêu như trong game, có hồi chiêu.

## Chọn mục (cây bên trái)

- **Tìm mục…:** gõ không dấu cũng được; **Enter** chọn mục khớp đầu tiên, **Esc** xoá ô tìm.
- Bấm tên nhóm để gập hoặc mở; trình duyệt nhớ nhóm nào đang gập.
- Số đỏ cạnh một mục là số ghi chú chưa xong của mục đó.
- **Nhân vật:** Rin, Rin Sovereign, Qingxiao, Kaede.
- **Boss:**
  - Suhsin;
  - Suhsin dạng khổng lồ;
  - Tacet Construct.
- **Cutscene:** Mở màn, Sang pha 2, Clash Finisher, Chiến thắng, Biến hình, Skyrend (xem phần Cutscene).
- **Vũ khí:**
  - katana và vỏ;
  - đại kiếm và vỏ;
  - Echo Blade;
  - kiếm, vỏ kiếm và kiếm bay của Qingxiao;
  - lưỡi hái của Kaede.

Vỏ đại kiếm và Echo Blade trong game chỉ có hình khối, ánh sáng do shader vẽ. Ở studio chúng mang một lớp màu xanh sáng thay cho shader đó.

## Camera (đầu thanh dưới)

- Nhân vật luôn nằm giữa phần khung xem không bị che. Mở một ngăn bên phải thì khung hình lùi sang trái.
- **Toàn thân**, **Chân dung**, **Phía sau**:
  - với boss, khung hình theo cỡ của boss;
  - với vũ khí, "Chân dung" là cận chuôi (với lưỡi hái là cận lưỡi).
- **Kéo chuột** để xoay, **cuộn** để zoom.
- **⟳ Xoay** để tự quay vòng.

## Hoạt ảnh (ngăn bên phải)

- Danh sách clip của mục đang chọn, xếp theo nhóm, có ô tìm.
  - Rin Sovereign chỉ có clip của dạng đó (`Sov_*` và Skyrend); các clip còn lại nằm ở mục Rin.
  - Nhóm "Kit cũ" của Rin là clip chỉ bộ chiêu `?kit=classic` dùng.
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
- **⟲** trên mỗi dòng: lặp chiêu đó liên tục, bấm lần nữa hoặc chọn chiêu khác để thôi. Dòng "Biến hình Sovereign" không lặp được, hãy dùng mục Cutscene › Biến hình.
- **Kit của Rin:** nhãn trên dòng ghi chiêu thuộc kit Katana (mặc định), kit cũ, hay cả hai. Danh sách chỉ hiện chiêu của kit đang chạy. "Mở kit cũ" tải lại studio với `?kit=classic`; ở đó không có Sovereign, và nhóm Cutscene có thêm Liberation.
- **↻ Phát lại:** phát lại chiêu vừa xem.
- **◎ Mục tiêu:** đặt Tacet Construct trước mặt làm hình nộm (không đánh trả, không gục). Camera chuyển sang góc ba phần tư để thấy cả hai.
  - Các dòng cần mục tiêu ("Katana Skill", "3 Sigil Blade", "Chuỗi Ephemeral") tự đặt hình nộm ra, rồi cất đi khi bạn bấm dòng khác.
- **Ra sân (Concerto đầy):** màn đổi nhân vật mạnh của Rin, Qingxiao và Kaede.
- **Boss:** đòn thật của Suhsin cùng VFX của chúng; hai đòn của Tacet Construct.
- **Vũ khí:** nút "Trên tay…" chuyển sang nhân vật dùng vũ khí đó và phát chiêu.
- Nút bật/tắt Bloom nằm ở ngăn **Cảnh**.

## Ghi chú cho tôi sửa

1. Bấm **✎ Ghi chú** hoặc phím **N**. Hình dừng lại và khung hình được chụp.
2. Khoanh chỗ cần sửa bằng chuột, gõ nội dung, rồi bấm **Ctrl+Enter** để lưu.
3. Ghi chú lưu vào `work/studio/notes/`, gồm ảnh, mục, clip, frame và góc camera.
   - Trên thanh thời gian có dấu đỏ ở frame đã ghi chú.
   - Bấm một ghi chú trong danh sách để quay lại đúng chỗ đó.
   - Danh sách mở ra ở bộ lọc **Chưa xong**. Bấm **Tất cả** để xem cả ghi chú đã đóng, hoặc một trạng thái (Mới, Đang sửa, Chờ bạn xem, Mở lại, Xong) để lọc riêng. Số bên cạnh là số ghi chú.
4. Khi tôi sửa xong, ghi chú chuyển sang "Đã sửa". Bạn bấm **OK** để đóng, hoặc **Chưa được** để mở lại.

## Ngăn Cảnh và Âm thanh

- **Cảnh:** nền studio hoặc đấu trường, Bloom, độ nét, cho boss đánh, đặt lại trận, bảng màu, chọn boss, các màn của Suhsin. Cutscene giờ nằm trong cây mục.
- **Âm thanh:** bảng mix âm như trong game. Phím M vẫn tắt tiếng.
