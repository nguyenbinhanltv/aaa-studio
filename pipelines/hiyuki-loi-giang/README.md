# HIYUKI · Lôi Giáng

Bản dựng độc lập bằng Three.js trên rig HIYUKI (SHA-256 bắt đầu bằng 06C131C7D3E6). Phim dài 416 khung ở 60 Hz. Khung 0 trùng F2044 của Student 10, khung 415 trùng F2459. Dữ liệu nguồn và ghi chú ở [bản phân tích](../../docs/production/character/hiyuki/student10-study.md). Động tác dựng tay. Không dùng hình phim làm lớp phủ trong cảnh 3D.

| Khung | Hành động | Dấu âm và hình |
|---|---|---|
| 0–67 | Nâng kiếm, mở tấn | Điện từ sàn, xung nạp 45–46 |
| 68–127 | Chém lên, trả kiếm, kéo ngược | 91, 105, 119. Hướng tia tách khỏi dải bám lưỡi |
| 128–190 | Xoay một vòng, quét thấp, nén chân | 154 và 162. Chân trái khóa từ 161, chân phải từ 163 |
| 191–220 | Nhảy, nâng kiếm quá đầu | Điện bốn hướng, lóe sao tại 215 |
| 221–237 | Bổ, chạm nền và nén hông | Chạm 231. Xung kim loại khô và tiếng giày |
| 238–283 | Giữ thế sau va | Sấm lớn tại 238, nhánh lẻ ở 245 và đá rơi |
| 284–415 | Lùi, thu kiếm, về thủ | Khói tan, điện dư tắt, vết nền còn lại |

Dùng bộ giải hai tay và bộ đóng gói của Lôi Trảm. GLB chứa nhân vật, vỏ, kiếm, chuyển động và nét mặt. Một khóa giữ ở 416 để nội suy. Xương katana_gripR là gốc, đầu lưỡi cách gốc 0,794 m theo +Y cục bộ. Cảnh lấy mẫu sau khi cập nhật xương. Cột sét đặt trước điểm chạm theo trục tiến +Z, lệch về phía máy quay. Mảnh đá, rãnh nền và cột không đi theo chân khi hồi. Đây là chiêu đánh xuống đất trong bản xem, chưa có luật trúng đích, ngắt chiêu hay tích hợp Studio.

## Xuất từ thư mục gốc

Cần tệp Student10.wav, cues.json và reference.mp4 của bản phân tích trong work/vfx-ref/hiyuki/student10, kho âm thanh [Foley CC0](../../LICENSES/foley.md), Python với NumPy và SciPy, Chrome, FFmpeg và ffprobe. Các lệnh không mở cổng HTTP. Chrome headless luôn tắt tiếng.

~~~powershell
$s = 'pipelines/hiyuki-loi-giang'
New-Item -ItemType Directory -Force work/vfx-ref/hiyuki/loi-giang
node pipelines/hiyuki-lightning/bake.mjs "$s/score.mjs"
python "$s/mix.py"
node "$s/render.mjs" film 960 test
node "$s/render.mjs" film 1920 movie
node "$s/render.mjs" wide 1280 movie
node "$s/render.mjs" clean 1280 movie
python "$s/review.py"
~~~

Tệp ra nằm ở work/vfx-ref/hiyuki/loi-giang. film.mp4 dùng máy quay gần theo động tác. wide.mp4 giữ góc xa giống phim mẫu và chỉnh độ tỏa ánh sáng, kích thước vòng điện cho khung rộng. compare.mp4 đặt nguồn bên trái, góc rộng bên phải. clean.mp4 dùng máy quay của film, bỏ hiệu ứng, giữ âm thanh. half.mp4 phát chậm cả hình và tiếng ở 30 Hz nên cao độ giảm một quãng tám. Âm gốc im lặng. Bản phối dùng thiết kế âm thanh của bản phân tích và lớp thu thật, không có thoại.

Để kiểm tra, xem các khung 91, 162, 205, 231, 238, 245. Rủi ro chính là chớp lớn che người trong vài hình và khói giao mặt sân. Lệnh test kiểm tra khi tua ngược. review.py kiểm tra khóa chân, khoảng cách kiếm, sai số tay cầm, số khung, thời lượng, giải mã, hình lặp và đỉnh trắng. Thời gian xuất phim không đại diện cho tốc độ trong trận đấu.
