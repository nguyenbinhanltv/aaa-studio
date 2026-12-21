# Hiyuki · Kiếm chiến đấu

## Trong Studio

Chọn **HIYUKI → Hoạt ảnh** rồi nhập **Tuyết Mai** vào ô **Tìm clip** để xem Iai, R1, Combat và Twin. Trong nhóm **Tuyết Mai · Combat · Phối hợp**, chọn **Bài diễn liên hoàn**. Có thể mở thẳng [bài diễn trong Studio](http://localhost:5173/?project=studio-demo&ws=animation&item=hiyuki&clip=HYK_DEMO&loop=1) khi máy chủ chạy ở cổng mặc định.

Combat có 16 động tác riêng, tám bài phối hợp và mục **Tự nối đòn**. Phím cách, phím mũi tên, tốc độ, lặp và **Tại chỗ** dùng thanh thời gian của Studio. Tắt **Tại chỗ** để xem quãng tiến thật. Mỗi đòn giữ nhún hông và độ cao bật nhảy khi loại quãng tiến. Bảng bên trái có bốn chế độ bia, tám góc máy, vệt kiếm và điểm khớp.

- Chọn **Tự nối đòn**, giảm tốc còn ¼ và bắt đầu bằng A1. Số bên cạnh nút nối là khoảng khung cục bộ cho phép bấm. Tua ngược về đòn trước để rẽ nhánh, bấm **Về thế thủ** để bắt đầu lại. Một lượt luyện dài giữ tối đa 32 đoạn, sau đó giữ 16 đoạn cuối để giới hạn bộ nhớ.
- Mốc cam trên thanh thời gian là nhịp dự kiến khi tắt bia và thời điểm xác nhận khi bật bia. Bia ngoài tầm bỏ mốc chạm và loại C1 sau D1. Đổi chế độ bia bắt đầu lại bài. Camera riêng áp dụng ở góc toàn thân. Chọn bài cũ hoặc đổi nhân vật sẽ gỡ bia, vệt và phông riêng.
- Bộ mới dùng lại mô hình, vật liệu, socket và bộ phát animation của Studio. Gói nén trong `projects/studio-demo/content/characters/hiyuki-combat/` chỉ chứa kênh chuyển động, điểm trên lưỡi và độ tiến. Dữ liệu tải khi chọn Hiyuki lần đầu.

### Tuyết Mai · bản Studio

- Bật **Giảm chớp** trong bảng âm thanh để hạ ánh sáng của vệt, hạt và các lớp lóe của Combat, Iai, Twin và R1. Phông, trang phục và điều khiển âm lượng giữ nguyên.
- Combat luân phiên ba cách phát theo từng động tác. Hướng gió theo mũi kiếm chiếu lên trục ngang máy quay. Khi có thoại, phần ngân giảm 2,5 dB sau 16 ms đầu. Hủy đòn hoặc tua sẽ dừng các tiếng đang phát của lượt đó.
- Ở sáu khung trộn, hai chân giữ điểm tì và tay phụ bám theo hệ tọa độ cổ tay chính. Nhánh né sớm của A3 dùng lại đường khép ngón đã dựng. C1 mở tay trong khoảng f4–5. Hồng Tinh và Thủy Trảm đưa tay phụ vòng qua lưỡi trước khi chia chương.

- Studio chỉnh góc ngón trên các kênh kiếm lúc nạp clip và nội suy trọng số vùng cổ trên bản GLB trong bộ nhớ. Khi xuất lại model, kiểm tên mesh, số đỉnh và tỉ lệ trong `projects/studio-demo/content/characters/hiyuki-katana/fit.ts`. Các bản HTML và GLB độc lập đã xuất trước đây giữ nguyên.
- Âm thanh đi qua bộ trộn Studio. Không bia hoặc ngoài tầm vẫn có gió kiếm. Bia trong tầm có tiếng cắt, tiếng đỡ và tiếng gạt theo kết quả tiếp xúc. Các mẫu katana thử riêng của Iai dùng được trên localhost khi có sẵn gói cục bộ. Khi thiếu gói này, Studio dùng Foley CC0 và âm tổng hợp.
- Giọng mới do **VOICEVOX:九州そら** (16) tổng hợp trên máy, WAV mono 24 kHz. Combat dùng はっ！ (A1), そこっ！ (gạt), 遅い！ (C1 riêng), 断つ！ (H1) và 逃がさない！ (J1). R1 dùng 轟け！ (Lôi Giáng), これで、終わり！ (Ảnh Liệt) và 咲け！ (Hỏa Luân). Các tệp nằm trong `projects/studio-demo/content/characters/hiyuki-combat/`. Khi xuất video có giọng, ghi công **VOICEVOX:九州そら**.
- Để kiểm tra quỹ đạo so với bản dựng gốc, đặt `CHECK_TRACE=1` cho `tests/hiyuki-combat.mjs` khi có `work/hiyuki-combat/trace.json`. Đặt `SHOTS` thành đường dẫn thư mục ảnh để đo ở 720p, thêm `HYK_HD=1` để đo ở 1080p.

### Tự kiểm trong Studio

Chạy `node tests/hiyuki-contacts.mjs` với Node 24 từ thư mục gốc. Bài này dùng GLB trong `public/assets/hiyuki` và dữ liệu chuyển động của Studio, kiểm 16 đòn và 95 trường hợp nối ở bước ¼ khung. Phép đo so các điểm ngón với thế thủ chuẩn, cổ tay trái khi đang nắm, chân trụ, cạnh cổ và mũi kiếm. Để kiểm đường kiếm trên trình duyệt, dùng khóa chung như sau.

```powershell
$env:LOCK_NAME = 'hiyuki-combat'
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node tests/hiyuki-combat.mjs
```

Để xuất bản xem riêng sau khi đã có `work/hiyuki-combat/Hiyuki.glb` và `trace.json` từ bước dựng gốc, chạy `node pipelines/hiyuki-combat/portable.mjs`. Kết quả nằm trong `work/hiyuki-tuyet-mai/`. GLB có đủ 16 clip và 26 kênh biểu cảm. HTML tự chứa mô hình, bộ phối hợp và VFX, không phát âm thanh. Dùng Studio để kiểm thoại và tiếng kiếm. Giữ nguyên đầu vào của `studio.mjs` để tránh áp hai lần hiệu chỉnh.

- Dùng Chrome headless tắt tiếng ở 1600×900 và 1280×720. Đối chiếu mũi kiếm trên rig Studio với dữ liệu nguồn trong từng khung phát của 16 clip, tắt **Tại chỗ**. Sai số lớn nhất dưới 0,001 mm. Kiểm tua hai chiều tám bài, so A1 f23 riêng và trong chuỗi, thử đệm lệnh bằng cả phát liên tục và bước từng khung, tua về nhánh cũ, gạt hụt, đỡ, lặp và đổi nhân vật.
- Đã đổi nền riêng của bài kiếm vì nền sáng làm mờ nét ở A1 f17. Tách nhãn trên thanh thời gian, giữ các mốc chạm. Kiểm tra chuyển về idle, Iai, bài kiếm cũ và đi bộ. Cả năm bộ kiếm cũ qua bài kiểm tra lại. Có một lượt trước đó bị lệch âm ở tốc độ ½, khoảng 241 ms. Lượt chạy lại lệch tối đa khoảng 12 ms.
- Thử tua Tam liên ở 1280×720 với bia trong tầm. Đo khoảng cách giữa các lần gọi requestAnimationFrame sau 30 khung làm nóng. Từng ghi một khung 775 ms khi bật VFX. Bốn lượt kiểm tra lại, mỗi lượt 120 khung, tắt/bật/bật/tắt VFX, có trung vị 8,3 ms, p95 từ 8,4 đến 8,5 ms và tối đa 16,7 ms. Chưa xác định nguyên nhân khung chậm ở lượt trước. Đây là phép đo trình duyệt trên máy thử.

## Bản độc lập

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
node pipelines/hiyuki-combat/bake.mjs
node pipelines/hiyuki-combat/verify.mjs --full
node pipelines/hiyuki-combat/render.mjs pack
node pipelines/hiyuki-combat/render.mjs test film 1280
node pipelines/hiyuki-combat/render.mjs ui film 1440
node pipelines/hiyuki-combat/render.mjs grid side
node pipelines/hiyuki-combat/render.mjs movie film 1920
node pipelines/hiyuki-combat/render.mjs movie side 1280
node pipelines/hiyuki-combat/render.mjs drill bia 1280
ffmpeg -loglevel error -y -i work/hiyuki-combat/side.mp4 -an -vf "setpts=2*PTS" -r 30 -c:v libx264 -preset veryfast -crf 16 -threads 4 -movflags +faststart work/hiyuki-combat/side-half.mp4
```

## Kết quả tự duyệt và phạm vi

- **Đạt cho bản xem độc lập.** Tạo tư thế theo bốn video, giải IK trên rig hiện có, giữ xương và socket. Chọn J1 nối ở f52, lớp chuyển 6 khung, đuôi kiếm 4 khung. Kiếm giữ cha cố định ở tay phải, bù biến đổi cục bộ khi nằm trong vỏ. Giữ chuyển động tiến thật và cộng độ dời một lần. Khi dùng từng clip độc lập cần áp dụng logic ghép trong viewer.mjs để có cùng chuyển tiếp.
- **Kiểm hình học.** Nạp lại 16 clip bằng Three.js. Sai số tái tạo gốc và mũi so với bản dựng dưới 0,01 mm. Độ trượt đo tại xương bàn chân trong khoảng khóa của từng clip dưới 2 mm. Kiểm sàn trên các đỉnh biến dạng gần chân và mở rộng khi hạ người. Khoảng cách đầu dùng điểm đại diện. Các số đo này không bao phủ mọi tiếp xúc trên da, ngón tay hay mọi khung pha trộn.
- **Chỗ cần chú ý.** Đã sửa cổ tay trái lật ở C1 và lỗi tua H1. S1 xoay trọn vòng, có khung đầu mút tóc hoặc áo dịch tới 0,31 m trong hệ thế giới. Cờ cảnh báo 50 mm tính cả chuyển động thân. Tóc và áo dùng xương có độ trễ, chưa có mô phỏng va chạm vải. Kiểm thêm ở tốc độ 0,25× khi đổi trang phục hoặc rig.
- **Bia tập.** Đường kiếm có hai đoạn, lấy mẫu mỗi ¼ khung quanh nhịp đòn. Chọn một lần chạm gần nhất. Bia đứng tại một vị trí trong mỗi chuỗi, đặt lại giữa các bài. Gạt dùng kiếm giả lập theo nhịp và khoảng cách. Đây là phép thử hình ảnh, chưa có AI, sát thương hay phán quyết va chạm với đối thủ thật.
- **Kiểm phát.** 30 trường hợp bia đơn, 12 mốc trong bài liên hoàn, 22 ảnh RGBA tua hai chiều và kiểm bấm A1 → A2. Kiểm logic đếm mốc ở 30/60/120 Hz. Đo p95 qua 84 khung ở 1280×720 bằng Chrome headless có đọc lại điểm ảnh. Số liệu chỉ đại diện cảnh thử trên máy ghi trong runtime.json.
- Tất cả video im lặng. Bản độc lập vẫn chạy riêng sau khi tích hợp Studio.

## Cập nhật dữ liệu Studio

Sau khi dựng và kiểm lại GLB, chạy các lệnh dưới đây từ gốc kho mã. Bước xuất ghi đè **motion.bin.gz** đã quản lý trong git. Không chép GLB sang public. Bài kiểm tra mặc định chỉ dùng dữ liệu đã tích hợp. Bật CHECK_TRACE khi có trace.json vừa dựng để đối chiếu mũi kiếm ở từng khung phát với bản độc lập.

```powershell
node pipelines/hiyuki-combat/studio.mjs
node node_modules/typescript/bin/tsc --noEmit
$env:CHECK_TRACE = "1"
$env:SHOTS = "work/hiyuki-combat"
$env:LOCK_EXCLUSIVE = '1'
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node tests/hiyuki-combat.mjs
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node tests/hiyuki-twin.mjs
```
