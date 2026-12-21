# HIYUKI · Ảnh Liệt R1

Cảnh Three.js độc lập, dùng rig HIYUKI (SHA-256 bắt đầu bằng 06C131C7D3E6). Bản tham chiếu là [Student 10](../../docs/production/character/hiyuki/student10-study.md), đoạn F0–450, 60 Hz. Hai góc quay dùng cùng một chuyển động. Bản film theo gần HIYUKI, bản wide bám góc toàn của nguồn. Có nhiều chớp nhanh.

## Nhịp hành động

| Khung | Diễn hoạt | Hiệu ứng và âm |
|---|---|---|
| 0–75 | Thủ kiếm, thở nhẹ rồi dồn chân sau | Máy ổn định, tiếng vải nhỏ |
| 76–134 | Hạ thế, đưa hai tay lên, lấy đà | Vòng tím thu về thân và tiếng nạp |
| 135–165 | Phóng qua mũi kiếm rồi kéo tay về | Đạn đến giáp F144, sao F150, xung quay lại F165 |
| 166–194 | Nén gối rồi lao thẳng | Khói tại điểm xuất phát và nhòe hướng tâm |
| 195–240 | Đảo vai sáu lần trong hai vòng lướt | F195, 204, 212, 221, 231, 240. Mỗi nhịp có gió dẫn, kim loại và âm va |
| 241–285 | Nhát hất F248, thu chân, giơ kiếm và giữ trên không | Dải hồng ngắt, các đường rạn đen lưu lại, hạ tiếng nền |
| 286–317 | Bổ hai tay và chùng gối, giáp bị đẩy lùi | Chạm đất F288, chớp lớn F290, cột vỡ và đá bắn |
| 318–450 | Lấy lại thăng bằng, lùi, về thủ | Mảnh vỡ rơi, khói mỏng dần, còn vết cháy |

Thân đối thủ nằm trên trục +Z, cách 10,5 m. Đường lướt áp dụng sau khi giải IK. Mũi kiếm lấy tại +Y 0,794 m trong hệ katana_gripR sau khi cập nhật pose. Các lớp bám quỹ đạo thực, cột và bụi theo tọa độ sân, sáu rạn dài theo tọa độ màn hình. Mỗi lớp tính lại được khi tua. Đối thủ là bộ giáp khớp động dựng riêng để xem phản ứng. Động tác và quỹ đạo được dựng tay. Màu sàn, các nhánh bụi, kích thước vòng và máy quay được điều chỉnh cho cảnh mới.

GLB có nhân vật, kiếm, vỏ, biểu cảm và một clip Hiyuki_Anh_Liet. Khóa 451 để nội suy. Cảnh, đối thủ và VFX được dựng ở Three.js. SFX dùng bản tổng hợp của nghiên cứu và [Foley CC0](../../LICENSES/foley.md). Không có thoại. Chưa tích hợp vào Studio, chưa đặt luật trúng đích hoặc ngắt đòn.

## Dựng lại

Chạy tại thư mục gốc. Cần môi trường Node của dự án, Chrome, Python có NumPy và SciPy, FFmpeg, ffprobe, kho Foley, các tệp Student10.wav, cues.json, reference.mp4 ở work/vfx-ref/hiyuki/student10.

~~~powershell
$s = 'pipelines/hiyuki-anh-liet'
$r = 'pipelines/hiyuki-loi-giang/render.mjs'
New-Item -ItemType Directory -Force work/vfx-ref/hiyuki/anh-liet
node pipelines/hiyuki-lightning/bake.mjs "$s/score.mjs"
python "$s/mix.py"
node $r film 960 test "$s/score.mjs"
node $r film 1920 movie "$s/score.mjs"
node $r wide 1280 movie "$s/score.mjs"
node $r clean 1280 movie "$s/score.mjs"
python "$s/review.py"
~~~

Bản xem ở work/vfx-ref/hiyuki/anh-liet. compare.mp4 đặt nguồn trái và HIYUKI phải. half.mp4 phát chậm cả hình lẫn tiếng, cao độ giảm một quãng tám. clean.mp4 giữ góc film, âm và phản ứng giáp, tắt bộ hiệu ứng kiếm và hậu kỳ vết rạn. Tác vụ test so điểm ảnh sau khi tua. review.py đo khóa chân, hướng và tầm kiếm, khớp tay, số khung, thời lượng, đỉnh sáng và độ lệch âm sau mã hóa. Các phép kiểm tra này chỉ dành cho bản xem.
