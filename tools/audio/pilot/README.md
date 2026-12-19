# SFX 01 · Phòng nghe cục bộ

Mở `work/sfx-pilot/index.html` bằng Chrome hoặc Edge. Trang tự chứa âm, không cần server, không tự phát. Chỉ dùng riêng để đánh giá. Không đưa file HTML đã nhúng âm, mẫu nguồn hoặc thư mục kết quả vào Git, trang CC0 hay gói phát hành. Xem [kế hoạch và điều kiện sử dụng](../../../docs/elevenlabs-sfx-plan.md).

## Cách nghe

1. Chọn cặp hiện tại với thử nghiệm 1. Nghe bằng A và B. Chọn “Chỉ nghe đoạn chính” và “Lặp” để so cùng đoạn ngắn. “Đổi cùng mốc” giữ vị trí nếu âm đang chạy. Nghe lại cả cảnh rồi chấm. Đánh dấu ngang nếu thấy hai bản tương đương.
2. So với thử nghiệm 2. Để phân biệt tác dụng của việc đổi mẫu và việc chỉnh phối, thử thêm cặp CC0 chỉnh lại với bản đang thắng. A và B đảo độc lập theo cảnh và cặp. Điểm lưu cục bộ, tách từng chế độ.
3. Có thể bật ABX cho từng cặp. X trùng A hoặc B ngẫu nhiên. Mỗi nhóm có tám lượt luân phiên hai cảnh. Mục tiêu 7/8 chỉ xác nhận khả năng phân biệt. Nút xem kết quả sớm sẽ hỏi trước khi hiện đáp án.
4. Xuất phiếu JSON để tổng hợp những lựa chọn đã chấm. Phiếu có đáp án, nên xuất sau khi nghe. Làm lại chỉ đặt lại cặp và chế độ đang mở.

## Phạm vi thực nghiệm

Bản hiện tại dùng `9f58e6b`. Hai bản thử dùng lần lượt take a và b của từng mã. Bản CC0 chỉnh lại là một phương án miễn phí từ chính kho hiện tại. Chưa có mẫu lấy từ Explore.

| Mã | Cảnh | Chỉnh CC0 | Thử nghiệm 1 và 2 |
|---|---|---|---|
| R1 | Xích Kiếm, Liên kích | Bỏ khóa thắt lưng | Thay khóa bằng xích, đặt tại 52% âm vung |
| X1 | Cổ cầm, Kiếm bay | Ma sát vải ngắn | Ma sát đầu dây lọc thông cao 1.350 Hz, tối đa 45 ms |
| P1 | Lực va, Đỡ và phản đòn | Giảm tap phụ còn 52% | Giữ mức tap đã giảm, thay thân punch |
| H1 | Iai, Hồng Tinh | Giảm đá trong tiếng nổ Iai, thử băng CC0 ở tường tinh thể | Giữ cùng cách dọn chỗ, đổi vết nứt ở f88 và f212 |

Sáu cảnh chiến đấu là lịch kiểm có chủ ý qua engine thật, giữ nguyên các lớp ngoài nhóm đang xét. Iai trích sáu giây đầu với thoại gốc, lập lịch ngoại tuyến theo khung. Hồng Tinh dùng bản phối trước mã hóa, chỉ sửa cửa sổ 350 ms đã xác nhận không có thoại, so PCM giải mã đối chứng với MP3 Studio. Hai cảnh dùng thoại VOICEVOX:九州そら.

## Dựng lại trên máy có nguồn riêng

Chạy từ gốc repo, cần Node, esbuild, playwright-core, Chrome, FFmpeg, Python, NumPy và SciPy. Cần tám tệp âm gốc có đuôi .audio cùng manifest trong `work/sfx-pilot/private/` và bản phối cùng giọng đã lưu tại `work/audio-plan/studio/unity/`. Không có bước tạo âm, trả phí hoặc gọi API trong các lệnh này.

```powershell
python tools/audio/pilot/prepare.py
node tools/audio/pilot/render.mjs
python tools/audio/pilot/pack.py
node tools/audio/pilot/check.mjs
```

Bước chuẩn bị lưu mã băm và các điểm cắt. Bước dựng kiểm nguồn, lịch và sai số cực đại giữa hai lần dựng đối chứng. Bước đóng gói cân cả cảnh về khoảng −20 LUFS, đo lại từng WAV 16 bit và lưu số đo trong thư mục render. Bước cuối kiểm Chrome headless với `--mute-audio`, gồm giải mã cả 32 bản, điều khiển nghe, lưu và xuất phiếu.

Chưa có kết quả nghe của người dùng, đo độ trễ thiết bị hay thử FPS khi tích hợp. Không thay âm đang phát trong game hoặc Studio trước khi có lựa chọn.
