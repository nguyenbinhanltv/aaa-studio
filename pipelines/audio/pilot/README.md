# SFX 01 · Phòng nghe cục bộ

Mở `work/sfx-pilot/index.html` bằng Chrome hoặc Edge. Trang tự chứa âm, không cần server, không tự phát. Chỉ dùng riêng để đánh giá. Không đưa file HTML đã nhúng âm, mẫu nguồn hoặc thư mục kết quả vào Git, trang CC0 hay gói phát hành. Xem [việc còn mở và điều kiện sử dụng](../../../docs/planning/audio.md).

## Cách nghe

1. Chọn cặp hiện tại với thử nghiệm 1. Nghe bằng A và B. Chọn “Chỉ nghe đoạn chính” và “Lặp” để so cùng đoạn ngắn. “Đổi cùng mốc” giữ vị trí nếu âm đang chạy. Nghe lại cả cảnh rồi chấm. Đánh dấu ngang nếu thấy hai bản tương đương.
2. So với thử nghiệm 2. Để phân biệt tác dụng của việc đổi mẫu và việc chỉnh phối, thử thêm cặp CC0 chỉnh lại với bản đang thắng. A và B đảo độc lập theo cảnh và cặp. Điểm lưu cục bộ, tách từng chế độ.
3. Có thể bật ABX cho từng cặp. X trùng A hoặc B ngẫu nhiên. Mỗi nhóm có tám lượt luân phiên hai cảnh. Mục tiêu 7/8 chỉ xác nhận khả năng phân biệt. Nút xem kết quả sớm sẽ hỏi trước khi hiện đáp án.
4. Xuất phiếu JSON để tổng hợp những lựa chọn đã chấm. Phiếu có đáp án, nên xuất sau khi nghe. Làm lại chỉ đặt lại cặp và chế độ đang mở.

## Phạm vi thực nghiệm

Bản hiện tại dùng `9f58e6b`. Hai bản thử dùng lần lượt take a và b của từng mã. Bản CC0 chỉnh lại là một phương án miễn phí từ chính kho hiện tại. Chưa có mẫu lấy từ Explore.

| Mã | Cảnh | Chỉnh CC0 | Thử nghiệm 1 và 2 |
|---|---|---|---|
| R1 | Xích Kiếm (đã gỡ khỏi Studio), Liên kích | Bỏ khóa thắt lưng | Thay khóa bằng xích, đặt tại 52% âm vung |
| X1 | Cổ cầm, Kiếm bay | Ma sát vải ngắn | Ma sát đầu dây lọc thông cao 1.350 Hz, tối đa 45 ms |
| P1 | Lực va, Đỡ và phản đòn | Giảm tap phụ còn 52% | Giữ mức tap đã giảm, thay thân punch |
| H1 | Iai, Hồng Tinh | Giảm đá trong tiếng nổ Iai, thử băng CC0 ở tường tinh thể | Giữ cùng cách dọn chỗ, đổi vết nứt ở f88 và f212 |

Sáu cảnh chiến đấu là lịch kiểm có chủ ý qua engine thật, giữ nguyên các lớp ngoài nhóm đang xét. Iai trích sáu giây đầu với thoại gốc, lập lịch ngoại tuyến theo khung. Hồng Tinh dùng bản phối trước mã hóa, chỉ sửa cửa sổ 350 ms đã xác nhận không có thoại, so PCM giải mã đối chứng với MP3 Studio. Hai cảnh dùng thoại VOICEVOX:九州そら.

## Dựng lại trên máy có nguồn riêng

Chạy từ gốc repo, cần Node, esbuild, playwright-core, Chrome, FFmpeg, Python, NumPy và SciPy. Cần tám tệp âm gốc có đuôi .audio cùng manifest trong `work/sfx-pilot/private/` và bản phối cùng giọng đã lưu tại `work/audio-plan/studio/unity/`. Không có bước tạo âm, trả phí hoặc gọi API trong các lệnh này.

```powershell
python pipelines/audio/pilot/prepare.py
node pipelines/audio/pilot/render.mjs
python pipelines/audio/pilot/pack.py
node pipelines/audio/pilot/check.mjs
```

Bước chuẩn bị lưu mã băm và các điểm cắt. Bước dựng kiểm nguồn, lịch và sai số cực đại giữa hai lần dựng đối chứng. Bước đóng gói cân cả cảnh về khoảng −20 LUFS, đo lại từng WAV 16 bit và lưu số đo trong thư mục render. Bước cuối kiểm Chrome headless với `--mute-audio`, gồm giải mã cả 32 bản, điều khiển nghe, lưu và xuất phiếu.

## Katana và thư viện miễn phí

Hai trang bổ sung dùng cùng giao diện nhưng có khóa lưu phiếu riêng. Mở trực tiếp từ máy này hoặc dùng các liên kết phía trên tiêu đề. Không gửi bản HTML nhúng âm lên mạng.

- **Katana** ở `work/sfx-pilot/katana.html`. Cặp mặc định so [Samurai](https://elevenlabs.io/sound-effects/samurai) với bốn WAV Explore do người dùng cung cấp. Có thể chuyển sang đối chứng CC0. Cảnh 01–08 chỉ đổi lớp đang xét. Cảnh 09 và 10 thay đồng thời bốn lớp. Đây là các cảnh dựng để nghe, không phải bản ghi trận đấu. Hai bản CC0 và Samurai dùng âm rút kiếm, gió, va thép và chém giáp gỗ. Bản Explore thử nhát katana nhanh sau chốt mở, lướt kiếm ở lớp gió, tiếng kiếm ngân ở lớp thép và đâm trúng ở lớp va. Khi đánh giá cần kiểm tiếng ngân có khiến cú hụt nghe như trúng hay không.
- **Thư viện miễn phí** ở `work/sfx-pilot/library.html`. Hai ứng viên mỗi lớp lấy từ danh mục công khai ElevenLabs. Có chín cặp so sánh, gồm hai ứng viên với nhau và từng ứng viên với bốn bản của vòng đầu. Xem [cách quyết định](../../../docs/planning/audio.md). Tệp xuất có tên khác nhau giữa ba trang.

Sau khi dựng vòng đầu, cần ba thư mục con của `work/sfx-pilot/private/` trên máy. Thư mục katana chứa bốn MP3 Samurai đặt tên draw, swing, clash và wood. Thư mục explore giữ tên gốc bốn WAV. Thư mục library giữ tám đầu vào theo mã R1, X1, H1 và P1, hậu tố a hoặc b, đuôi .audio. Mỗi thư mục cần manifest riêng ghi tên và SHA-256. Các bước dưới chỉ đọc bản đã lưu, không tải lại.

```powershell
python -B pipelines/audio/pilot/katana.py
python -B pipelines/audio/pilot/prepare.py --library
node pipelines/audio/pilot/render.mjs --library
python pipelines/audio/pilot/pack.py --library
node pipelines/audio/pilot/check.mjs --katana
node pipelines/audio/pilot/check.mjs --library
```

## Iai trong Studio cục bộ

Phiếu katana đã xuất (katana-explore.json) chọn Samurai ở hai cảnh rút kiếm và Explore ở tám cảnh còn lại. Để nghe cùng hình, mở [Iai · Explore](http://localhost:5173/?project=studio-demo&item=hiyuki&iai=explore) khi Vite đang chạy. Clip đứng ở khung đầu. Bấm tên bản phối để phát lại từ đầu, giữ nguyên tốc độ đang chọn. Nếu Studio đang tắt tiếng, bật lại bằng nút loa.

- **Explore** dùng cả bốn WAV cho tiếng vung nhanh, lướt, ngân thép và chạm đích.
- **Theo phiếu** đổi phần mở đầu sang Samurai. Đây là lựa chọn khi mở Iai từ danh sách trên máy có bộ thử.
- **Gốc** giữ các mẫu CC0 và âm tổng hợp hiện tại.

Hai bản thử dùng chung 19 mốc âm, chỉ khác `cut1-air`. 39 mốc còn lại và giọng Sora giữ nguyên. Phần mềm chọn bộ đệm theo từng mốc của clip, kể cả khi tua hoặc giảm tốc. Chỉ bản Vite dev trên máy cục bộ mới có bộ chọn. Nếu thiếu dữ liệu, Iai vẫn phát bản gốc.

Để dựng lại riêng phần nghe thử trong Studio, cần bốn WAV trong `private/explore`, `private/katana/draw.mp3` và hai manifest đã nêu trên. Từ gốc dự án chạy

```powershell
node pipelines/audio/pilot/iai.mjs
node pipelines/audio/pilot/check-iai.mjs
```

Bước đầu kiểm SHA-256, phối và đo SFX ở tốc độ 1× bằng FFmpeg trước khi ghi một tệp `work/sfx-pilot/iai/mix.bin`. Phép đo không gồm thoại và xử lý đầu ra của Studio. Bước sau kiểm mẫu phát, đổi bản, VFX và trường hợp thiếu tệp bằng Chrome headless tắt tiếng. Không đưa bộ thử vào bản phát hành.

Ba trang HTML và bộ thử Iai hoạt động độc lập với các bản trung gian trong `render`. Sau khi kiểm tra có thể dọn PCM, F32, MP3 của cảnh Unity và ảnh kiểm thử trong thư mục này. Giữ các JSON, đầu vào trong `private`, ba HTML và `iai/mix.bin`. Khi cần đóng gói lại thư viện, dựng lại vòng đầu trước vì thư viện dùng cả PCM của vòng đó.
