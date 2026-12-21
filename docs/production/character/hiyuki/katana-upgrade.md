# HIYUKI · Nâng cấp Iai katana trong Studio

**Đề xuất cho `ue_katana_iai` dựa trên mã tại `7df7383`.** Giữ bản v11 đã duyệt làm mốc. Mục tiêu là thấy hướng kiếm trước, thấy hình nộm chịu lực ngay sau đó và còn đọc được tư thế thu kiếm khi băng vỡ. Phần giọng nhân vật có thể thử độc lập sau khi chốt các khoảng trống trong bản phối.

## 1. Những gì đã kiểm tra

- Đề bài và tài liệu đo nằm ở `work/vfx-ref/hiyuki/ue-katana-iai/` (gọi tắt là D). Dùng footage được cấp theo R2. Đã xem 10 khung của video so sánh hiện tại. `spec-check` báo 31 lớp, 8 nhịp trong bảng thời gian, 0 lỗi cấu trúc.
- Hai camera khác góc và cỡ cảnh. Ở f18 lưỡi liềm lệch hướng trên màn hình, f50 vòng xoáy gần như chỉ có nét sáng, f76 tinh thể to che dáng người. F161 lõi trắng lấn nhân vật, f187 vòm thiếu hạt, f205 nét cắt mới sinh dày, f240–280 khó thấy vết nứt. Chưa thể quy tất cả sai lệch cho hình học.
- Clip có 297 khung, f0–296 ở 30 fps. Video nguồn có 591 khung, 0–590 ở 60 fps. So f với khung nguồn 2f đến f295. Nếu giữ hình cuối để ghép f296, ghi rõ và loại f296 khỏi thống kê đối chiếu. Vẫn kiểm f296 trong Studio.
- `work/hiyuki-katana/NOTES.md` ghi v11 trượt chân 5,3 cm tại f127 và 1,3–2,5 cm trong các nhát cuối. Nhật ký âm thanh ghi 42/42 cue, sai lệch tối đa 0,3 khung ở 120 FPS, bản dựng ngoại tuyến −17 LUFS, đỉnh thực khoảng −2,1 dBTP. Đây là số lưu từ vòng trước, cần đo lại khi triển khai.

## 2. Thứ tự thực hiện

**M0 · Chụp mốc và thống nhất phép đo.** Giữ bản cũ của video, ảnh, spec và mix trước khi chạy công cụ có thể ghi đè. Tạo hai bộ ảnh cùng seed, ánh sáng và độ phân giải. Một bộ giữ camera Studio để so trước/sau. Bộ còn lại khớp góc 3/4, cỡ hình nộm và cảnh cận của video để đối chiếu, chỉ dùng cho kiểm tra. Ghi H theo chiều cao hình nộm đứng ở cùng độ sâu, đối chiếu quy ước 1 H = 1,62 m trong spec. Chụp riêng chuyển động và bản đủ lớp. Đo hiệu năng mốc ngay ở vòng này.

Đồng bộ `D/tools/make-spec.py`, `layers.md` và `work/vfx-ref/hiyuki/ue-katana-iai/spec.json` với lần đo mới. Đỉnh chớp trắng f201,5–202, hết khoảng f207. Giữ công thức trong `fx.ts`, lưu mốc nửa khung theo nguồn 60 fps và kiểm các khung kề. Giữ riêng mốc chém cuối f203. Không kéo chớp đến f210 theo bảng cũ.

**A1 · Chỉnh chuyển động trên bản thử v12.** Nhân bản action từ `work/hiyuki-katana/mocap-ue/hiyuki-mocap-v11.blend`. Vẽ đường hông, hai chân, cổ tay, gốc và mũi kiếm ở 60 Hz. Làm trước đoạn f118–140 vì có số đo trượt chân. Khóa chân từ khi chạm đất, giải bù ở hông và gối, giữ cú nhảy 12 cm và chuỗi chuyển động liên tục qua f164. Mục tiêu thử là trượt tối đa 2,5 cm khi chân chịu lực, không làm xấu các đoạn khác. Tách chuyển động có chủ đích khi xoay trên mũi chân khỏi trượt ngoài ý muốn.

Chỉ sửa thêm các đoạn dưới đây khi hình sạch hoặc đường kiếm xác nhận vấn đề. So bản sạch ở 1× và 0,25×, chính diện, bên và góc Studio. Kiểm xuyên người/sàn, lật cổ tay, bật khớp, bám chuôi, chuyển về idle. Giữ root motion, thời lượng, bốn clip khác và socket. Dựng lại track kiếm/hông từ đúng bản đang thử trong `index.ts` trước khi canh VFX. Chỉ thay GLB trong `public/` sau khi bản mới được duyệt và được phép chép.

| Nhịp | Chuyển động và phản ứng cần kiểm | Hình và tiếng cần đọc cùng nhau |
|---|---|---|
| f12–39 | Giữ trụ, dẫn hai nhát bằng hông và vai, hình nộm phản ứng theo hai hướng. | Liềm chéo đạt đỉnh f18, nhát dọc f28. Tiếng gió đi trước tiếng thép. Lớp lam bám hình nộm, không thêm phân thân. |
| f39–66 | Kiểm cung cổ tay, hình nộm bị nâng rồi rơi f56–62. | Ba vòng đạt đỉnh f50, nhấn ngực f53, mảnh sáng rời f61. |
| f66–86 | Nén gối và vai, giữ khoảng hở giữa tay và thân. So lại thời điểm hình nộm ngồi dậy ở f76. | Cầu bật f71, vảy gom f76, kiếm sáng f78. Tiếng băng dồn vào trước khi lướt. |
| f86–118 | So tiếp xúc kiếm và đường lướt f88–95, hãm bằng chân trước, hình nộm đổ sau khi tan băng. | Tách tiếng rút, lực trầm f88 và đuôi ngang f90. Giữ ánh chớp ở mục tiêu. |
| f118–159 | Khóa tiếp đất f127, ổn định tư thế thấp và hướng nhìn trước nhát hất. | Đường sàn 9 H, sương 6 H, cung gom về hông. Để khoảng trống cho thoại thử. |
| f159–201 | Hất xuyên qua f164 rồi nối các nhát trên đầu, kiểm đường kiếm gần mặt. | Sao f161–162, vòng sáng ôm mục tiêu, co vòm f198–201. Tạo tương phản âm lượng trước tiếng nổ. |
| f201–235 | So đường chém cuối và động tác thu tay sau chớp. | 14 nét cùng lịch `CUT_BORN`, giữ tiếng thép riêng từng nét. |
| f235–296 | Kiểm chân trụ và độ lắng của tư thế kết. Hình nộm bắt đầu vỡ từ f228, hết f282. | Tiếng nứt dẫn f226, tiếng mảnh rơi f229. Chỉ còn vết sàn sau f282. |

**V1–V5 · Sửa từng nhóm lớp, so riêng trước khi ghép.** Bắt đầu ở `projects/studio-demo/content/characters/hiyuki-katana/prims.ts` và `fx.ts`, kiểm trạng thái đích trong `dummy.ts`. Mọi chuyển động tính trực tiếp từ f và `rng(seed)`. Không tích lũy hạt qua tick.

1. **Khói lạnh f15–61.** Thử trước trên liềm f18. Cho nhiễu trôi theo UV, làm vụn mép và tan dần sau lõi. Giữ khoảng trống trong cung. So chiều dài × dày của liềm 2,9 × 0,13 H, nhát dọc 2,4 × 0,16 H rồi mới áp cho ba vòng 3 × 0,04 H.
2. **Tụ lực f72–85.** Thay gai lớn bằng vảy nhỏ xoáy vào trong, lệch pha lấp lánh, biên cầu khoảng 3,5 × 3,3 H. Kiểm tay, chuôi và đầu gối ở f76. Giữ mốc lóe kiếm đến f86.
3. **Quỹ đạo f29–42 và vòm f163–201.** Rải hạt lam tập trung theo cung, điểm vàng thưa, dùng chung geometry và material. So độ phủ ở f33, f185 và f188. Giữ vòm 4,7 H, kiểm riêng sương sàn f140 và lõi sao f161 trước khi tăng sáng.
4. **Vết cắt f201–236.** Giảm bề rộng lúc sinh, giữ lõi mảnh, viền lam lệch màu nhẹ và vụn theo hướng cắt. So góc sau khi khớp camera. Đo lại chớp độc lập với ánh sáng từ nét cắt.
5. **Kết f228–296.** Vết sàn xuất hiện theo từng nhát từ f202, dài 1,5–4 H. Tăng tương phản cục bộ trên nền tối. Cột hạt lam nhẹ rơi theo mặt vỡ từ trên xuống, tắt cùng hình nộm. Kiểm cả nền sáng để tránh quầng đen.

**S1 · Ngắt tiếng đúng lúc.** `playBuffer` trả `AudioVoiceHandle.stop(fade)`. Giữ danh sách handle trong từng phiên `katanaSfx`, xóa khi hết hạn. Khi ẩn skill, đổi nhân vật, seek hoặc bắt đầu lượt mới, hạ nhanh 10–20 ms rồi dừng và đặt lại mốc cue. Thử ngắt giữa đuôi `flash` 1,8 s và `crumble` 1,9 s. Đo riêng tiếng nguồn và dư âm reverb dùng chung. Giữ nguyên các âm khác. Kiểm cả lần phát đầu khi buffer chưa chuẩn bị xong và bước nhảy ≥4 khung do giật máy.

**S2 · Chỉnh chất âm.** Giữ 42 cue tổng hợp bằng DSP. Tách gió, cạnh thép và tiếng băng theo bảng nhịp. So độ rõ của 14 nét khi giới hạn 8 voice cùng tag có thể cắt đuôi nhau. Phân biệt thời điểm phát cue với đỉnh va chạm sau `lead`. Dựng lại bằng `node pipelines/audio/hiyuki-katana.mjs`, đo LUFS-I và true peak. So bản cũ, mới, và bản thử có thoại ở cùng mức nghe. Người dùng nghe duyệt. Giữ nguyên mix mặc định.

## 3. Điều kiện bàn giao

- **Hình.** Chạy `spec-check.mjs`. Chụp PNG trước/sau ở f18, 50, 76, 90, 140, 161, 187, 205, 240, 280. Thêm ±2 khung quanh tiếp xúc và chớp, bốn góc f188 gồm một góc thấp. So pixel khi seek thuận, nghịch và nhảy trực tiếp, bỏ 60 px trên cùng. Kiểm pause, loop, thay tốc độ. Báo riêng sai số đầu/đỉnh/cuối, kích thước theo H, độ dày và độ phủ từng lớp. Đánh dấu vùng bị cắt hoặc chồng lớp chưa tách được.
- **Tiếng.** Mở rộng `D/tools/play.mjs` để đối chiếu từng ID thay vì chỉ đếm lần start. Yêu cầu 42/42, sai số ≤0,5 khung tại phép đo chuẩn 120 FPS. Thử thêm 30/60 FPS, báo sai số thực, số cue lặp hoặc thiếu. Dùng trace thật cho `audit.mjs`, kiểm không còn handle quá hạn khi ngắt và không phát bù khi tua.
- **Hiệu năng.** Để yên cửa sổ, đo f90, 161, 187, 215 và phát liền clip khi tắt VFX, chỉ lõi, đủ lớp. Tách lượt lạnh và lặp đã làm nóng. Ghi GPU, trình duyệt, độ phân giải, DPR, số mẫu, FPS, median/p95/p99/max, draw calls, tam giác, hạt sống, bộ nhớ và shader biên dịch mới. Ngân sách toàn cảnh 16,67 ms cho 60 FPS, hướng tới 8,33 ms cho 120 FPS. Báo mọi đoạn tụt dưới 60. Thử giảm độ phân giải rồi giảm số hạt riêng rẽ để xác định nguyên nhân trước khi tối ưu.
- **Tệp.** Chạy `npx tsc --noEmit -p .`. Chụp đủ 0–296 với bước 1 vào `D/_tmp/full`, chạy `D/tools/compare.sh` và công cụ `compare.mjs` của skill. Giao `D/out/hiyuki-katana-compare.mp4`, bảng ảnh trước/sau, số đo, sai lệch còn lại và danh sách commit. Ghi từng vòng vào `D/log.md` và `work/hiyuki-katana/NOTES.md`.
- **Phạm vi.** Mỗi thay đổi một commit riêng. Giới hạn móc Studio tại phần skill trong `avatar.ts`. Tuân thủ các đường dẫn loại trừ trong `D/CODEX-PROMPT.md`. Test headless với `--mute-audio`, cổng riêng, đóng tab và server đã mở. Không build dist, không ghi public khi chưa được phép, không commit GLB nặng.
