# Hiyuki · Năm bộ kiếm Twin

Mỗi gói chứa một chiêu. Giải nén và mở **Hiyuki.html** bằng Chrome có WebGL 2. Trang chạy cục bộ, mặc định tắt tiếng. Bấm **Bật tiếng** để nghe, **Space** để phát hoặc dừng, **←** và **→** để đi từng khung. Chọn đoạn con, một trong năm góc máy và tốc độ 1×, 0,5× hoặc 0,25×. Bỏ chọn **VFX** để xem tay và mũi kiếm. Bỏ chọn **Kohaku** để chỉ nghe hiệu ứng.

| Gói | Khung nguồn ở 60 fps | Đoạn con | Sự kiện SFX | Lời thoại |
| --- | --- | --- | ---: | --- |
| Hồng Tinh · unity | 0–424 | U01–U12 | 36 | 見切った。 / 終わりね。 |
| Ngọc Liệt · jade | 146–1137 | J01–J11 | 45 | 風よ、集え。 / 砕け。 / 静かに眠れ。 |

Ngọc Liệt sử dụng lượt chính. Các lượt lặp và quay chậm dùng để tham khảo. Khung 0 của clip tương ứng với khung đầu của dải nguồn. Hai phim gốc không có tiếng. Giọng Nhật được tạo trên máy qua MCP và AivisSpeech, コハク 1.1.0, ノーマル 1878365376. Chuyển động miệng theo biên độ thoại.

## Hồng Tinh và Ngọc Liệt: tệp trong gói

- **cinema.mp4** là bản có chuyển động máy quay và đầy đủ âm thanh. **profile.mp4** dùng góc đối chiếu. **side.mp4** cho thấy động tác từ bên cạnh khi tắt VFX. **SFX.mp4** dùng góc điện ảnh và bỏ giọng nói.
- **Hiyuki.glb** có clip liền ở vị trí đầu, các đoạn con, nhân vật, katana, vỏ kiếm và chuyển động mặt. Dùng trình đọc hỗ trợ EXT_texture_webp. Shader, sân, máy quay và âm thanh nằm ở trình xem và mã nguồn riêng. Chỉ chạy một clip trên cùng bộ xương tại mỗi thời điểm.
- **audio/** chứa các âm rời cùng ba bản stereo 48 kHz cùng độ dài gồm mix.wav, sfx.wav và kohaku.wav. Căn theo audio/cues.json với 800 mẫu mỗi khung tính từ đầu clip. **Kohaku.wav** ở thư mục chính để nghe thử.
- Trong workspace, mở **So-sanh.html** cạnh Hiyuki.html hoặc xem **compare.mp4**. Hai tệp này dùng hình từ video người dùng cung cấp và được giữ riêng trên máy.

## Đọc kết quả đối chiếu

MediaPipe Pose Landmarker Heavy trích mốc từ video gốc. Chuyển động thân, hướng kiếm, khoảng bật nhảy và tiếp đất được chỉnh bằng keyframe và IK trên rig Hiyuki. Khi tay hoặc lưỡi kiếm bị che, tư thế là ước lượng. Có khác biệt về dáng người, độ rộng vệt, tâm sáng và mật độ hạt, nhất là cầu sáng Hồng Tinh F196 và vùng bùng sáng Ngọc Liệt F729.

Trong **analysis/**, frames.csv ghép từng khung của góc đối chiếu với bản thu nhỏ của phim nguồn. Đếm vùng sáng và vùng màu, đo thay đổi so với khung trước và tâm vùng sáng trên lưới 240 × 135. Các cột grip và tip là tọa độ 3D của Hiyuki. peaks.csv đo chênh lệch thời điểm diện tích sáng lớn nhất trong từng cửa sổ. Delta dương là bản dựng muộn hơn. Hồng Tinh muộn một khung tại F209. Ngọc Liệt muộn một khung tại F385 và F424, sớm một khung tại F652. Những số liệu này chỉ đo nhịp hình. Chưa xác minh được sai số đầu kiếm dưới 5% chiều cao nhân vật trên toàn bộ phim.

checks.txt ghi kiểm tra GLB, độ trượt chân, khoảng cách với đầu và sai lệch giữa clip liền và đoạn con. playback.log kiểm tra trạng thái hai bộ hiệu ứng đồng thời khi tua, ngắt và lặp ở 30, 60 và 120 Hz. perf.json đo thời gian dựng một cảnh độc lập 1080p bằng Chrome headless trên máy xuất, đơn vị ms. Chưa đo trong Studio hoặc khi có logic va chạm của game.

## Trong Studio

Vào **Hoạt ảnh**, chọn **HIYUKI**. Clip liền của mỗi bộ nằm trong nhóm **Tuyết Mai · Kiếm**, các đoạn con (U01–U12, J01–J11, D01–D12, N01–N10, L01–L13) trong nhóm **Tuyết Mai · <tên bộ>**. Xem thêm [trang HIYUKI](../../docs/production/character/hiyuki.md). Tua hoặc bấm mốc trên thanh thời gian để xem một tư thế. Hai clip dùng 60 hình/giây. Có thể xoay, thu phóng, giảm tốc và lặp. Bật tiếng ở thanh trên để nghe cả hiệu ứng và lời thoại qua kênh SFX.

Studio dùng trực tiếp rig HIYUKI hiện có. Mỗi bộ dùng một tệp chuyển động nén, một bản phối MP3 và cùng mã VFX với trình xem. Bản Studio từ commit `7e8d26c` dùng VOICEVOX Kyushu Sora và khẩu hình đã căn lại. Các gói độc lập ở phần trên giữ giọng Kohaku. Ở góc toàn thân, máy quay được nâng lên để thấy các vệt sáng trên sàn tối. Đổi sang clip khác sẽ khôi phục sân cũ. Studio cần tệp nhân vật cục bộ như trước.

Để cập nhật sau khi thay đổi chuyển động hoặc bản phối, chuẩn bị các bản phối và dữ liệu miệng theo [quy trình VOICEVOX](../voice/voicevox/README.md), rồi chạy `node pipelines/hiyuki-twin/studio.mjs` từ gốc repo để cập nhật dữ liệu trong projects/studio-demo/content/characters/hiyuki-twin. Chạy `node tests/hiyuki-twin.mjs` để kiểm tra trên máy chủ dev tạm hoặc truyền thêm đường dẫn thư mục build để kiểm tra bản đóng gói.

## Dựng lại trong repo

Mã nằm tại pipelines/hiyuki-twin. Bản sao trong source/ giữ cấu trúc tools/ tương ứng. Cần các gói Node của repo, Chrome, FFmpeg có NVENC và ffprobe, môi trường mocap có MediaPipe, OpenCV, NumPy, SciPy và D:/METAGRIT/.venvs/pose_landmarker_heavy.task. Dùng các tệp HIYUKI.glb, katana.glb, saya.glb trong public/assets/hiyuki. Bật AivisSpeech cục bộ có Kohaku và dùng môi trường Python của cầu MCP.

Chạy tại gốc repo trong PowerShell. Gán $kit bằng unity hoặc jade và $inputMovie bằng đường dẫn đầy đủ đến đúng phim nguồn 60 fps. Phần đối chiếu cần toàn bộ phim, kể cả phần mở đầu.

```powershell
$s = 'pipelines/hiyuki-twin'
$d = "work/hiyuki-twin/$kit"
$py = 'D:/METAGRIT/.venvs/mocap/Scripts/python.exe'
$voice = 'work/voice/.venv/Scripts/python.exe'
New-Item -ItemType Directory -Force work/hiyuki-katana-study
ffmpeg -i $inputMovie -vf scale=960:540 -c:v h264_nvenc -cq 16 -preset p2 -an "work/hiyuki-katana-study/$kit.mp4"
& $py -X utf8 "$s/track.py" $kit $inputMovie
& $voice -X utf8 "$s/kohaku.py" $kit
& $py -X utf8 "$s/mix.py" $kit
node "$s/bake.mjs" $kit
node "$s/verify.mjs" $kit > "$d/checks.txt"
node "$s/playback.mjs" $kit > "$d/playback.log"
& "$s/export.ps1" $kit
```

Sau khi dựng đủ hai bộ, chạy `& $py -X utf8 "$s/bundle.py"` để kiểm tra video, âm thanh và đóng hai gói ZIP trong work/hiyuki-twin.

## Tử Đoạn, Hồng Nguyệt và Tinh Liên

Ba gói violet, moon và star dùng cùng trình xem. Mở **Hiyuki.html** từ thư mục gốc của gói. **cinema.mp4** có góc máy điện ảnh, **profile.mp4** dùng góc đối chiếu. Bản ngoại tuyến của Hồng Nguyệt dùng V01. Gói có chớp sáng nhanh, nhất là Tử Đoạn F198–207 và Tinh Liên F153–169.

| Gói | Clip | Đoạn con | Khung gốc của lượt chính | Khung 60 fps |
| --- | --- | --- | --- | ---: |
| Tử Đoạn · violet | Hiyuki_Violet | D01–D12 | MMSEi_SnSlQ · 0–359 | 360 |
| Hồng Nguyệt · moon | Hiyuki_Moon | N01–N10 | nYz4OSqgwFs · 0–124 (30 fps) | 250 |
| Tinh Liên · star | Hiyuki_Star | L01–L13 | aMqSlPjJdoM · 0–339 | 340 |

- **Hiyuki.glb** chứa nhân vật, kiếm, vỏ kiếm, clip liền, từng đoạn con và biểu cảm. Hiệu ứng Three.js và âm thanh nằm ngoài GLB.
- **audio/** có ba câu thoại, giọng riêng, hiệu ứng riêng, bản phối stereo 48 kHz và lịch phát `audio/cues.json`. Giọng **VOICEVOX:九州そら** · ノーマル · 16, kết xuất sẵn trên máy. Giữ ghi công khi dùng.
- **checks.txt** kiểm GLB, điểm cầm kiếm, chân trụ và đường mũi kiếm từng đoạn. **frames.csv** ghép từng khung nguồn với khung dựng; **peaks.csv** đo độ lệch thời điểm vùng sáng lớn nhất trong từng cửa sổ (cột `delta60` tính bằng khung 60 fps). Phân tích nguồn: [video tham chiếu](../../docs/research/hiyuki-references.md).

Dựng lại từ gốc repo với Node, Chrome, FFmpeg có NVENC và môi trường Python có MediaPipe, NumPy, SciPy, OpenCV. Đặt ba MP4 nguồn trong Downloads, trỏ biến POSE_TASK đến mô hình Heavy và chạy VOICEVOX cục bộ ở cổng 50021. Có sẵn dữ liệu phân tích và Foley trong `work/hiyuki-slash-study` thì bỏ hai lệnh đầu.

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

`release.py` đóng mỗi bộ thành `Hiyuki-<tên>.zip` trong work/hiyuki-twin, với README này làm README của gói. Để tạo video đối chiếu bản trước và bản mới, chạy `python pipelines/hiyuki-twin/revision.py` sau khi xuất cả ba bộ; lệnh đọc các bản trước ở `work/hiyuki-twin/refine/<bộ>`.
