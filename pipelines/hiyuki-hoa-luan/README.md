# HIYUKI · Hỏa Luân R1

Bản xem trước Three.js độc lập. Đoạn đầu của Hỏa Luân trong [Student 10](../../docs/production/character/hiyuki/student10-study.md) chạy từ F1537 tới hết F1787 ở 60 fps. Khung 0 bên dưới tương ứng F1537. Cảnh có chớp sáng nhanh.

| Khung | Chuyển động và điểm bám | Hiệu ứng và âm thanh |
|---|---|---|
| 0–20 | Bật lùi, cuộn người một vòng, kiếm đi qua đầu | Hai vệt lửa tách nhau, tiếng rút gió và nhát cắt |
| 21–31 | Chạm chân ở phía sau, hạ gối, đưa kiếm về sát hông | Tro và bụi ở điểm xuất phát, lửa tụ ở tay |
| 32–67 | Xoay hai vòng về trước trên quãng đường 6,06 m | Vành lửa nghiêng bám hông, vệt kiếm theo khớp tay, gió quét từ trái sang phải |
| 68–84 | Chân trái chống, kiếm chạm sát sàn ở F68, chân phải hạ ở F72 | Chớp từ mũi kiếm, đá vỡ F72, trụ lửa và chấn động lan ra F79 |
| 85–164 | Nén thân, nhấc kiếm khỏi sàn, bước lùi | Mảnh đá rơi, đốm lửa bốc lên và tiếng than nổ lách tách |
| 165–250 | Giữ thế thủ, thở nhẹ | Vết nứt nguội dần, dấu cháy còn trên sàn |

GLB gồm rig HIYUKI (SHA-256 nguồn bắt đầu bằng 06C131C7D3E6), kiếm, vỏ và clip Hiyuki_Hoa_Luan có khóa cuối để nội suy. Chuyển động dựng tay. Phép lộn quanh hông thực hiện sau khi giải chân và hai tay. Mũi kiếm tại +Y 0,794 m trong hệ katana_gripR. Tâm vụ nổ lấy từ vị trí đó ở F68, chiếu xuống mặt sân. Vành lửa, tia và mảnh vỡ dựng lại theo khung trong thế giới 3D. Camera, shader mặt đất, bloom và nhòe hướng tâm nằm trong cảnh Three.js. Cảnh chỉ nạp GLB, không cần video nguồn để chạy.

Nguồn tham chiếu có track âm thanh im lặng. Hai bản dựng dùng âm tổng hợp của nghiên cứu và [Foley CC0](../../LICENSES/foley.md). A nhấn gió từ lượt đầu. B ghép đoạn mở với lượt lặp, tăng lực va và đá vỡ. Hai bản dùng chung mốc chạm, không thoại. Mỗi khung tương ứng 800 mẫu ở 48 kHz. B là bản mặc định của video. Chưa đưa vào Studio, chưa kiểm thử ngắt đòn hay chi phí chạy nhiều hiệu ứng cùng lúc trong game.

## Dựng lại ở thư mục gốc

Cần Node và phụ thuộc dự án, Chrome, Python với NumPy và SciPy, FFmpeg, ffprobe, kho Foley và các tệp nghiên cứu Student10.wav, cues.json, reference.mp4 trong work/vfx-ref/hiyuki/student10.

~~~powershell
$s = 'pipelines/hiyuki-hoa-luan'
$r = 'pipelines/hiyuki-loi-giang/render.mjs'
New-Item -ItemType Directory -Force work/vfx-ref/hiyuki/hoa-luan
node pipelines/hiyuki-lightning/bake.mjs "$s/score.mjs"
python "$s/mix.py"
node $r film 960 test "$s/score.mjs"
node $r wide 960 test "$s/score.mjs"
node $r film 1920 movie "$s/score.mjs"
node $r wide 1280 movie "$s/score.mjs"
node $r clean 1280 movie "$s/score.mjs"
python "$s/review.py"
~~~

Kết quả ở work/vfx-ref/hiyuki/hoa-luan. film và film-A dùng cùng luồng hình. wide và compare giữ máy toàn, nguồn ở bên trái bản so sánh. clean giữ máy film và tắt hiệu ứng. half phát từng khung ở 30 fps, âm thanh cũng kéo dài gấp đôi.
