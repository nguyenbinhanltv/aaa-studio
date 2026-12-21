# HIYUKI · Tử Đoạn, Hồng Nguyệt và Tinh Liên

Vào **Studio → Hoạt ảnh → HIYUKI → Kiếm** và chọn tên chiêu. Chọn **Toàn thân** để thấy chuyển cảnh tự động của Tinh Liên. Hồng Nguyệt có thêm V02 và V03 trong nhóm **Hồng Nguyệt · Biến thể**. Ba phiên bản dùng chung xương và thời gian, thay đổi độ xước, tia chém và quầng sáng.

**Có chớp sáng nhanh**, đặc biệt ở Tử Đoạn F198–207 và Tinh Liên F153–169. Trong bản xem 3D có thể bỏ chọn VFX trước khi phát.

| Bộ | Tên xuất | Đoạn | Khung gốc của lượt chính | 60 fps | SFX |
|---|---|---|---|---:|---:|
| Tử Đoạn | Hiyuki_Violet | D01–D12 | MMSEi_SnSlQ · 0–359 | 360 | 21 |
| Hồng Nguyệt | Hiyuki_Moon | N01–N10 | nYz4OSqgwFs · 0–124 | 250 | 10 |
| Tinh Liên | Hiyuki_Star | L01–L13 | aMqSlPjJdoM · 0–339 | 340 | 26 |

## Gói tải về

Giải nén rồi từ thư mục gốc của gói, mở `./Hiyuki.html` trong Chrome để đổi camera, tua từng khung, bật âm thanh hoặc tắt tiếng thoại. `cinema.mp4` có góc máy điện ảnh, `profile.mp4` dùng góc đối chiếu. Bản xem ngoại tuyến của Hồng Nguyệt dùng V01.

- `./Hiyuki.glb` chứa nhân vật, kiếm, vỏ kiếm, chuyển động chính, từng đoạn và biểu cảm. Trình xem và Studio chạy phần hiệu ứng Three.js và âm thanh bên ngoài GLB.
- `audio/` có ba câu gốc, giọng riêng, hiệu ứng riêng, bản phối stereo 48 kHz và lịch phát trong `./audio/cues.json`. Giọng Nhật **VOICEVOX:九州そら** · ノーマル · 16. Tất cả lời thoại đều được kết xuất sẵn trên máy. Giữ ghi công khi sử dụng.
- `source/` chứa mã tham khảo cho chuyển động, VFX, thu thoại và âm thanh. Dùng cây thư mục của dự án để dựng lại. Các video gốc và tệp so sánh có chứa hình gốc chỉ nằm trong thư mục làm việc.

## Kiểm tra chuyển động và ánh sáng

MediaPipe Pose Heavy cung cấp hướng vai, hông và độ co chân khi nhận diện đủ tin cậy. Các khớp khuất, quỹ đạo kiếm, tay cầm, nhảy, tiếp đất và nhịp chém được dựng bằng keyframe và IK. Tử Đoạn hất mục tiêu, xoay kiếm trên không rồi bổ xuống. Hồng Nguyệt chuyển từ cung ngang sang cung đứng và đâm xuyên. Tinh Liên lướt qua ba mục tiêu, cắt vào chân dung rồi kích hoạt các nhát chém trễ tại vị trí đã đánh dấu.

Trong `work/hiyuki-twin/<bộ>/So-sanh.html`, bên trái là nguồn và bên phải là bản dựng. `frames.csv` ghép từng khung của lượt chính với khung dựng, lưu độ sáng, màu, thay đổi ảnh, tâm vùng sáng và hai đầu kiếm. Mỗi khung Hồng Nguyệt ở 30 fps ứng với hai mẫu 60 fps. Lượt lặp, góc rộng và bảng kỹ thuật phục vụ phân tích riêng.

`peaks.csv` đo độ lệch thời điểm vùng sáng đạt diện tích lớn nhất trong từng khoảng đã chọn. Mỗi ảnh được thu về 256 × 144, cắt vùng quan sát và đếm pixel có ít nhất một kênh trên 155. Cột `delta60` tính bằng khung 60 fps. Chỉ số này không đo độ trùng toàn ảnh hay độ chính xác từng khớp. `checks.txt` kiểm tra lại GLB, điểm cầm kiếm, chân trụ và đường mũi kiếm từng đoạn.

## Lần đối chiếu thứ hai

Cả ba bản dùng lại các tệp WAV của Sora. Tử Đoạn thêm hai vòng cổ tay trước khi bật nhảy, thu chân và lộn người, vung kiếm từ cao xuống sát sàn ở F208. Hồng Nguyệt nhấc gối lấy đà, chuyển lực qua chân trụ và tách vệt gần tay khỏi hai cung bay. Tinh Liên nâng quỹ đạo nhảy, chuyển hướng khi lướt giữa mục tiêu, đưa kiếm qua vai trong cảnh cận và tách hai cung cuối.

Bản tham chiếu được lưu từ video gốc ở độ cao 540 pixel. Đã so 825 khung nguồn của các lượt chính với 950 khung ở 60 fps. Trong 30 khoảng đo cố định của `peaks.csv`, số đỉnh sáng trùng khung tăng từ 22 lên 30. Vùng sáng vẫn khác về hình dạng, độ rộng và vị trí.

Mở `work/hiyuki-twin/Doi-chieu.mp4` để xem nguồn, bản trước và bản mới cùng lúc. Hàng dưới phóng to cùng một vùng của cả ba hình. Bảng `revision.csv` ghi diện tích vùng sáng, biến đổi ảnh và tọa độ mũi kiếm theo khung. Để tạo lại bản đối chiếu, chạy `python pipelines/hiyuki-twin/revision.py` trên máy dựng sau khi xuất cả ba bản. Lệnh sử dụng các bản trước ở `work/hiyuki-twin/refine/<bộ>`, gồm profile.mp4, frames.csv, peaks.csv và danh sách mã SHA-256 của các tệp âm thanh trong sora.json.

## Dựng lại trong dự án

Từ thư mục gốc dùng Node, Chrome, FFmpeg với NVENC và môi trường Python có MediaPipe, NumPy, SciPy, OpenCV. Đặt ba MP4 có mã ở bảng trên trong Downloads, trỏ biến POSE_TASK đến mô hình Heavy và chạy VOICEVOX cục bộ ở cổng 50021. Nếu đã có dữ liệu phân tích và Foley trong `work/hiyuki-slash-study` có thể bỏ hai lệnh đầu.

```powershell
$s = "pipelines/hiyuki-twin"
python "$s/slash_pose.py"
python "$s/slash_foley.py"
foreach ($k in "violet","moon","star") {
  $dir = "work/hiyuki-twin/$k"
  python "$s/score.py" $k
  node "$s/bake.mjs" $k
  node "$s/verify.mjs" $k > "$dir/checks.txt"
  node "$s/playback.mjs" $k > "$dir/playback.log"
  node "$s/studio.mjs" $k
  node "$s/render.mjs" $k movie profile 1920
  python "$s/compare.py" $k --video
  node "$s/render.mjs" $k review profile 1440 > "$dir/review.log"
  node "$s/render.mjs" $k movie cinema 1920
  node "$s/render.mjs" $k ui cinema 1440 > "$dir/ui.log"
}
node tests/hiyuki-twin.mjs
python "$s/release.py"
```
