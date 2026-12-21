# HIYUKI · Mặt, đứng chờ, đi, cổ vũ, vẫy tay và thoại

Các bản duyệt độc lập dựng trên action và 26 điều khiển mặt có sẵn trong `public/assets/hiyuki/HIYUKI.glb` (SHA-256 `06c131c7d3e6df33fb41ba932b5cb6854bc01fa1c3eb71f117844cc23960c68d`; file không có trong Git, dựng lại theo [tài nguyên](../../docs/production/assets.md)). Không sửa model, action, Studio đang chạy hay bản build. Chạy mọi lệnh từ gốc dự án, cần Chrome, Node và FFmpeg. Ảnh ghép dùng font Segoe UI của Windows. Đường dẫn chỉ số đế giày và chân trong các script gắn với mã băm model trên: kiểm lại khi topology đổi.

## Chân dung Iai

Lớp mặt Iai đã duyệt là lớp duy nhất Studio dùng lúc chạy. Bản chụp sân dùng chính lớp Iai đang chạy; chân dung nhập cùng lớp TypeScript vào một ngữ cảnh trình duyệt tạm, tắt tiếng. Camera chân dung bám trung điểm hai mắt, có ánh sáng, nền và bóng trong môi riêng. Lớp xoay mắt giả định hai track mắt tĩnh của action này.

Hai lệnh âm thanh đầu chỉ cần khi thiếu bản phối 48 kHz đã duyệt (cần take giọng cục bộ). Mọi bản xem trước ghi vào `work/hiyuki-katana/face-p1/out`.

```powershell
node pipelines/audio/hiyuki-katana.mjs
node pipelines/voice/aivis/mix-hiyuki.mjs
node pipelines/hiyuki-iai/shots.mjs
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-katana/face-p1/close.json
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-katana/face-p1/audit.json
node pipelines/hiyuki-iai/stage.mjs
node pipelines/hiyuki-iai/export.mjs
```

Chân dung lấy mẫu từ f108 đến f159,5 (đơn vị 30 Hz) ở 60 fps, một lần chính diện và một lần góc ba phần tư, phát lại cùng đoạn âm. Action đầy đủ dùng dòng thời gian gốc, có một câu thoại ở f128. Video tốc độ ¼ không có tiếng. Bài thứ tự ngược so 18 cặp PNG từng byte.

Đường cong môi được đặt khóa tay vì query của take lưu thời lượng từng âm vị bằng 0. Khi diễn lại câu mới, căn theo thay đổi nguyên âm thật của take. Ở 1×, giọng bắt đầu ở f128 và tắt dần trước f141. Camera và ánh sáng khoang miệng chỉ thuộc bản cận cảnh.

## Biểu cảm mặt

Bản C dùng một tư thế cố định ở đầu action đứng chờ. Tám biểu cảm là dữ liệu duyệt.

```powershell
$q = 'work/hiyuki-katana/face-p2'
node pipelines/hiyuki-iai/expression-shots.mjs
node pipelines/hiyuki-iai/capture.mjs "$q/review.json" "$q/C"
node pipelines/hiyuki-iai/capture.mjs "$q/motion.json" "$q/C"
node pipelines/hiyuki-iai/expression-export.mjs
```

Mỗi đoạn dài 64 khung ở 30 fps. Ảnh chính diện và chéo lấy khung 26 của đoạn, trừ vui (37) và nhẹ nhõm (21). Phim không tiếng gồm cả lúc vào và lúc nhả. Bảng điều khiển có tư thế trộn với hai nguyên âm mạnh nhất của Iai: khi nói, khẩu hình cảm xúc giảm phần đóng góp. Script xuất kiểm mặt trở về trung tính so với mặt chưa đặt tư thế ở một góc camera cố định.

## Đứng chờ C

Lấy mẫu vòng đứng chờ 368 khung từ cùng GLB với biểu cảm C. Giữ bước ngang gốc và kiếm trong vỏ. Lớp riêng điều khiển thở, ánh nhìn, chớp mắt, tiếp xúc mũi chân và khép vòng. Chỉ số đế giày nằm trong `pipelines/hiyuki-iai/idle.mjs` và `pipelines/hiyuki-iai/idle-audit.mjs`.

```powershell
$q = 'work/hiyuki-katana/idle-p2'
node pipelines/hiyuki-iai/idle-shots.mjs
node pipelines/hiyuki-iai/idle-audit.mjs
foreach ($job in 'check','movie','stance') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/C"
}
node pipelines/hiyuki-iai/idle-export.mjs
```

Vòng đầy đủ có 736 mẫu ở 60 fps. Bản phát 15 fps cho thấy 1,5 giây cuối và đầu ở tốc độ ¼. Góc nghiêng dùng 30 fps. Log tiếp xúc ghi khoảng cách bằng milimét, mẫu nửa khung theo thời gian nguồn 30 Hz.

## Đi bộ C

Cùng GLB với Đứng chờ C. Bốn điểm tiếp xúc mũi chân trong `pipelines/hiyuki-iai/walk.mjs` gắn với topology giày. Bản duyệt đi theo 2,48675 m chuyển động gốc mỗi 56 khung nguồn. Mắt, thân trên và nhịp thở dùng câu dài 336 khung. Bài vào và ra bắt đầu và kết thúc ở tư thế đứng chờ đã duyệt. Không ghi animation, mesh hay âm thanh vào Studio.

```powershell
$q = 'work/hiyuki-katana/walk-p2'
node pipelines/hiyuki-iai/walk-shots.mjs
node pipelines/hiyuki-iai/walk-audit.mjs
foreach ($job in 'check','movie','side','blend') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/C"
}
node pipelines/hiyuki-iai/walk-export.mjs
```

Bài kiểm đo khoảng hở đế giày, các đoạn chân trụ đã chọn trong không gian thế giới, độ dời của đầu tóc và vải qua vòng lặp, và sai phân bậc hai lớn nhất ở 60 Hz. Script xuất thử tua ngược với 12 khung chuẩn và kiểm số khung đã mã hóa.

## Cổ vũ D

Clip nguồn bắt đầu và kết thúc giữa động tác. Bản một lần này giữ thế đứng cổ vũ rộng, thêm đoạn dẫn vào và cho hai tay hạ xuống. Chỉ thân trên dùng Đứng chờ C lúc vào và ra. Biểu cảm dùng bản C. Không có thoại.

```powershell
$q = 'work/hiyuki-katana/cheer-p2'
node pipelines/hiyuki-iai/cheer-shots.mjs
node pipelines/hiyuki-iai/cheer-audit.mjs
foreach ($job in 'review','movie','side') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/D"
}
node pipelines/hiyuki-iai/cheer-export.mjs
```

Phim 60 Hz bắt đầu ở khung nguồn −24. Đoạn tốc độ ¼ là lần nâng tay thứ hai, khung nguồn 156–200,5 (đơn vị 30 Hz). Bản gốc và bản đề xuất dùng cùng ánh sáng, điều khiển camera và trường nhìn.

## Vẫy tay tạm biệt D

Vẫy tay khi ngồi dùng `wave_goodbye_01` và các biểu cảm C. Ghế và chỗ gác chân là đạo cụ duyệt. Kiếm trong vỏ dựa cạnh bậc để không vướng cẳng tay. Bài kiểm 60 Hz lấy mẫu tiếp xúc giày, đỉnh tay áo so với ghế và sàn, chuyển động phụ và các lần đảo chiều ngang của bàn tay vẫy.

```powershell
$q = 'work/hiyuki-katana/goodbye-p2'
node pipelines/hiyuki-iai/goodbye-shots.mjs
node pipelines/hiyuki-iai/goodbye-audit.mjs
foreach ($job in 'review','movie','side') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/D"
}
node pipelines/hiyuki-iai/goodbye-export.mjs
```

Xuất mới cần VOICEVOX ở localhost cổng 50021; có sẵn `work/hiyuki-katana/goodbye-p2/sora.wav` thì dùng lại. Ghi công **VOICEVOX:九州そら** cho V06 (またね。), speaker 16. WAV bắt đầu ở khung nguồn 62, tính cả pre-roll. Cả hai bản cắt giữ khẩu hình. Bản nghiêng và bản tốc độ ¼ không tiếng. Đầu ra ở `work/hiyuki-katana/goodbye-p2/out`.

## Thoại và diễn xuất trong Studio

Studio dùng thư viện clip đã nướng và sáu take ngoại tuyến trong `projects/studio-demo/content/characters/hiyuki-performance`. Chỉ lệnh tạo take còn thiếu hoặc metadata query cần VOICEVOX Engine cục bộ cổng 50021. Ghi công **VOICEVOX:九州そら**. Mảng kênh mặt lấy mẫu 60 Hz. Khi phát, đồng hồ mẫu của thoại điều khiển miệng, bộ trộn điều khiển ánh nhìn và thân. Cuộn tổng dùng cùng track animation và WAV dưới ánh sáng chân dung.

```powershell
$q = 'work/hiyuki-katana/performance'
node pipelines/hiyuki-iai/performance-voice.mjs
node pipelines/hiyuki-iai/performance-bake.mjs
node pipelines/hiyuki-iai/performance-shots.mjs
foreach ($job in 'check','reel') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/C"
}
node pipelines/hiyuki-iai/performance-export.mjs
node tests/hiyuki-performance.mjs
node tests/hiyuki-kohaku.mjs
```

Bài thứ nhất kiểm tua, quãng đi của gốc, điểm neo, thời điểm giọng, kênh thiếu, tắt tiếng và dừng trên bục. Bài thứ hai dùng Studio đầy đủ, kiểm thời điểm Iai và các mục mới trên dòng thời gian. Cả hai tự đóng server cục bộ và trình duyệt headless tắt tiếng.

### Nhóm Quyến rũ

Sáu câu thêm tạo nhóm **Quyến rũ** trong Studio: mặt bản V2 (`pipelines/hiyuki-iai/allure-face.mjs`), thân bản V3 và các take あまあま đã chọn, đặt lên cuối vòng đứng chờ. Thiết kế ở [Quyến rũ](../../docs/production/character/hiyuki/allure.md). Bước nướng chỉ thay các mục `allure_*`; `pipelines/hiyuki-iai/performance-bake.mjs` giữ nguyên chúng.

```powershell
node pipelines/hiyuki-iai/allure-shots.mjs
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/face-v2/stills.json work/hiyuki-allure/face-v2/C
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/face-v2/lines.json work/hiyuki-allure/face-v2/C
node pipelines/hiyuki-iai/allure-export.mjs
node pipelines/hiyuki-iai/allure-bake.mjs
node pipelines/hiyuki-iai/allure-audit.mjs
node pipelines/hiyuki-iai/allure-reel.mjs job
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/body-v3/reel.json work/hiyuki-allure/body-v3/C
node pipelines/hiyuki-iai/allure-reel.mjs export
```

Thân (`pipelines/hiyuki-iai/allure-body.mjs`) phủ lên cuối vòng đứng chờ và về yên trước khung cuối; bước nướng khẳng định điều đó. Bài kiểm báo trượt chân, phép thử giật ở đầu tóc, áo choàng và ruy băng, điểm gần nhất của tay phải tới đầu và ngực, và khoảng cách tới khung đầu của vòng đứng chờ.
