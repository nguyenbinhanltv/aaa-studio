# Hiyuki · Hồng Tinh và Ngọc Liệt

Mỗi gói chứa một chiêu. Giải nén và mở **Hiyuki.html** bằng Chrome có WebGL 2. Trang chạy cục bộ, mặc định tắt tiếng. Bấm **Bật tiếng** để nghe, **Space** để phát hoặc dừng, **←** và **→** để đi từng khung. Chọn đoạn con, một trong năm góc máy và tốc độ 1×, 0,5× hoặc 0,25×. Bỏ chọn **VFX** để xem tay và mũi kiếm. Bỏ chọn **Kohaku** để chỉ nghe hiệu ứng.

| Gói | Khung nguồn ở 60 fps | Đoạn con | Sự kiện SFX | Lời thoại |
| --- | --- | --- | ---: | --- |
| Hồng Tinh · unity | 0–424 | U01–U12 | 36 | 見切った。 / 終わりね。 |
| Ngọc Liệt · jade | 146–1137 | J01–J11 | 45 | 風よ、集え。 / 砕け。 / 静かに眠れ。 |

Ngọc Liệt sử dụng lượt chính. Các lượt lặp và quay chậm dùng để tham khảo. Khung 0 của clip tương ứng với khung đầu của dải nguồn. Hai phim gốc không có tiếng. Giọng Nhật được tạo trên máy qua MCP và AivisSpeech, コハク 1.1.0, ノーマル 1878365376. Chuyển động miệng theo biên độ thoại.

## Tệp sử dụng

- **cinema.mp4** là bản có chuyển động máy quay và đầy đủ âm thanh. **profile.mp4** dùng góc đối chiếu. **side.mp4** cho thấy động tác từ bên cạnh khi tắt VFX. **SFX.mp4** dùng góc điện ảnh và bỏ giọng nói.
- **Hiyuki.glb** có clip liền ở vị trí đầu, các đoạn con, nhân vật, katana, vỏ kiếm và chuyển động mặt. Dùng trình đọc hỗ trợ EXT_texture_webp. Shader, sân, máy quay và âm thanh nằm ở trình xem và mã nguồn riêng. Chỉ chạy một clip trên cùng bộ xương tại mỗi thời điểm.
- **audio/** chứa các âm rời cùng ba bản stereo 48 kHz cùng độ dài gồm mix.wav, sfx.wav và kohaku.wav. Căn theo audio/cues.json với 800 mẫu mỗi khung tính từ đầu clip. **Kohaku.wav** ở thư mục chính để nghe thử.
- Trong workspace, mở **So-sanh.html** cạnh Hiyuki.html hoặc xem **compare.mp4**. Hai tệp này dùng hình từ video người dùng cung cấp và được giữ riêng trên máy.

## Đọc kết quả đối chiếu

MediaPipe Pose Landmarker Heavy trích mốc từ video gốc. Chuyển động thân, hướng kiếm, khoảng bật nhảy và tiếp đất được chỉnh bằng keyframe và IK trên rig Hiyuki. Khi tay hoặc lưỡi kiếm bị che, tư thế là ước lượng. Có khác biệt về dáng người, độ rộng vệt, tâm sáng và mật độ hạt, nhất là cầu sáng Hồng Tinh F196 và vùng bùng sáng Ngọc Liệt F729.

Trong **analysis/**, frames.csv ghép từng khung của góc đối chiếu với bản thu nhỏ của phim nguồn. Đếm vùng sáng và vùng màu, đo thay đổi so với khung trước và tâm vùng sáng trên lưới 240 × 135. Các cột grip và tip là tọa độ 3D của Hiyuki. peaks.csv đo chênh lệch thời điểm diện tích sáng lớn nhất trong từng cửa sổ. Delta dương là bản dựng muộn hơn. Hồng Tinh muộn một khung tại F209. Ngọc Liệt muộn một khung tại F385 và F424, sớm một khung tại F652. Những số liệu này chỉ đo nhịp hình. Chưa xác minh được sai số đầu kiếm dưới 5% chiều cao nhân vật trên toàn bộ phim.

checks.txt ghi kiểm tra GLB, độ trượt chân, khoảng cách với đầu và sai lệch giữa clip liền và đoạn con. playback.log kiểm tra trạng thái hai bộ hiệu ứng đồng thời khi tua, ngắt và lặp ở 30, 60 và 120 Hz. perf.json đo thời gian dựng một cảnh độc lập 1080p bằng Chrome headless trên máy xuất, đơn vị ms. Chưa đo trong Studio hoặc khi có logic va chạm của game.

## Trong Studio

Vào **Hoạt ảnh**, chọn **HIYUKI**, mở nhóm **Kiếm**. Hai clip liền nằm ngay dưới Iai. Cuộn tiếp để xem U01–U12 và J01–J11. Tua hoặc bấm mốc trên thanh thời gian để xem một tư thế. Hai clip dùng 60 hình/giây. Có thể xoay, thu phóng, giảm tốc và lặp. Bật tiếng ở thanh trên để nghe cả hiệu ứng và lời thoại qua kênh SFX.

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
