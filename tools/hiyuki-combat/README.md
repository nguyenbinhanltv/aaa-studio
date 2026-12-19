# Hiyuki · Kiếm chiến đấu v2

Mở **Hiyuki.html** bằng Chrome hoặc Edge có WebGL 2, nhấn **Phát** hoặc phím cách. Bản xem đã nhúng mô hình và dữ liệu. Có thể mở ngoại tuyến. Dùng ← và → để dừng và đi từng khung. Thanh thời gian ghi F theo bài, góc trên trái ghi f theo đòn. Vạch vàng đánh dấu nhịp đòn dự kiến, vạch xanh xám là điểm chuyển clip.

## Xem nhanh

| Tệp | Nội dung |
| --- | --- |
| film.mp4 | Toàn bài 12,33 giây, 1080p60. Tuốt kiếm, thủ, tam liên, né, gạt và phản, truy kích, nhánh nặng, song kích rồi tra kiếm. |
| bia.mp4 | Tam liên trúng, nhánh nặng bị đỡ, gạt hụt, gạt thành công rồi phản, rút tầm truy kích và song kích. |
| side.mp4 và side-half.mp4 | Cùng 740 hình từ góc ngang, không vệt kiếm. Tốc độ 1× và 0,5×. |
| Hiyuki.glb | Bản sao có nhân vật, kiếm, vỏ và 16 clip HYK_ ở 60 Hz. Vệt kiếm và bia thuộc bản xem. |
| moves.json và trace.json | Thời lượng, dịch chuyển, cửa nối và mẫu từng khung của hông, chân, gối trái, gốc, giữa, mũi kiếm. Đơn vị mét, tiến theo +Z. |
| audit.json và runtime.json | Phép đo trên GLB nạp lại, thử bia, tua, thời gian dựng khung và số lệnh vẽ. |

## Ba cách thử

1. Chọn **Tam liên** và **Bia · Trong tầm**. Xem F16, F37 và F72. Đổi sang **Nhánh nặng** để so thế kết thấp A3 với H1 giữ kiếm cao rồi bổ. Tắt **Vệt kiếm** để nhìn thân và chân. **Điểm khớp** tô chân xanh lá, cổ tay cam và ba điểm trên kiếm xanh lam. Kiếm chuyển màu hồng trong ±2 khung quanh nhịp chạm hoặc nhịp dự kiến khi hụt.
2. Chọn **Gạt và phản**. Bia trong tầm cho gạt ở f11 và nối C1 tại f17. Bia ngoài tầm chỉ chạy D1. Đổi bia sẽ đặt lại bài. Từng đòn vẫn có thể chọn riêng để soi tư thế.
3. Bật **Tự nối đòn** ở 0,25×. Chọn A1 từ G, bấm A2 trong f18–27, rồi chọn A3 hoặc H1 trong f17–26 của A2. Có thể dừng và bấm từng khung. Lệnh sớm được giữ tối đa 6 khung, lệnh muộn được nhận thêm 3 khung. Khi hai lệnh chồng nhau, né ưu tiên. Tua ngược về đòn trước sẽ xóa nhánh sau để chọn lại.

## Dựng lại từ gốc kho mã

Dùng các phụ thuộc Node của dự án, Chrome, FFmpeg và ba file HIYUKI.glb, katana.glb, saya.glb trong `public/assets/hiyuki/`. Công cụ chỉ ghi vào `work/hiyuki-combat/`. Chạy lần lượt.

```powershell
node tools/hiyuki-combat/bake.mjs
node tools/hiyuki-combat/verify.mjs --full
node tools/hiyuki-combat/render.mjs pack
node tools/hiyuki-combat/render.mjs test film 1280
node tools/hiyuki-combat/render.mjs ui film 1440
node tools/hiyuki-combat/render.mjs grid side
node tools/hiyuki-combat/render.mjs movie film 1920
node tools/hiyuki-combat/render.mjs movie side 1280
node tools/hiyuki-combat/render.mjs drill bia 1280
ffmpeg -loglevel error -y -i work/hiyuki-combat/side.mp4 -an -vf "setpts=2*PTS" -r 30 -c:v libx264 -preset veryfast -crf 16 -threads 4 -movflags +faststart work/hiyuki-combat/side-half.mp4
```

## Kết quả tự duyệt và phạm vi

- **Đạt cho bản xem độc lập.** Tạo tư thế theo bốn video, giải IK trên rig hiện có, giữ xương và socket. Chọn J1 nối ở f52, lớp chuyển 6 khung, đuôi kiếm 4 khung. Kiếm giữ cha cố định ở tay phải, bù biến đổi cục bộ khi nằm trong vỏ. Giữ chuyển động tiến thật và cộng độ dời một lần. Khi dùng từng clip độc lập cần áp dụng logic ghép trong viewer.mjs để có cùng chuyển tiếp.
- **Kiểm hình học.** Nạp lại 16 clip bằng Three.js. Sai số tái tạo gốc và mũi so với bản dựng dưới 0,01 mm. Độ trượt đo tại xương bàn chân trong khoảng khóa của từng clip dưới 2 mm. Kiểm sàn trên các đỉnh biến dạng gần chân và mở rộng khi hạ người. Khoảng cách đầu dùng điểm đại diện. Các số đo này không bao phủ mọi tiếp xúc trên da, ngón tay hay mọi khung pha trộn.
- **Chỗ cần chú ý.** Đã sửa cổ tay trái lật ở C1 và lỗi tua H1. S1 xoay trọn vòng, có khung đầu mút tóc hoặc áo dịch tới 0,31 m trong hệ thế giới. Cờ cảnh báo 50 mm tính cả chuyển động thân. Tóc và áo dùng xương có độ trễ, chưa có mô phỏng va chạm vải. Kiểm thêm ở tốc độ 0,25× khi đổi trang phục hoặc rig.
- **Bia tập.** Đường kiếm có hai đoạn, lấy mẫu mỗi ¼ khung quanh nhịp đòn. Chọn một lần chạm gần nhất. Bia đứng tại một vị trí trong mỗi chuỗi, đặt lại giữa các bài. Gạt dùng kiếm giả lập theo nhịp và khoảng cách. Đây là phép thử hình ảnh, chưa có AI, sát thương hay phán quyết va chạm với đối thủ thật.
- **Kiểm phát.** 30 trường hợp bia đơn, 12 mốc trong bài liên hoàn, 22 ảnh RGBA tua hai chiều và kiểm bấm A1 → A2. Kiểm logic đếm mốc ở 30/60/120 Hz. Đo p95 qua 84 khung ở 1280×720 bằng Chrome headless có đọc lại điểm ảnh. Số liệu chỉ đại diện cảnh thử trên máy ghi trong runtime.json.
- Giữ nguyên Studio, file nguồn và bản build game. Tất cả video im lặng.
