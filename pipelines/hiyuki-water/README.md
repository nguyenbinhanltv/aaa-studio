# Hiyuki · Thủy Trảm R2

18 giây đầu của Water Slash (sWmOa9It3bs), 60 hình/giây. Bộ này chạy độc lập, giữ nguyên bản Lightning và Studio.

## Những đoạn nên xem ở tốc độ 0,25×

- F295–342. Đổi trục vai, nâng gối, xoay cổ tay rồi quét thấp trước khi kéo nước lên phía trái.
- F515–560. Nối đường nước chữ S qua hai lượt lướt. Ánh chớp dẫn trước va chạm ở F527 và F551.
- F576–636. Gập một gối, ngả lưng, giữ đầu kiếm chếch xuống trái. Ba dòng nước tụ về chuôi và lóe sáng ở F609.
- F637–715. Xoay qua tư thế ngược, cuốn hai vòng nước theo hai nhịp. Nước chạm sàn F653. Kiếm quét sang trái F656. Cột nước dựng lên rồi tách thành giọt và hơi.
- F865–960. Hạ cổ tay theo đường vòng, đưa kiếm ngang tầm mắt, lật lưỡi kiếm và trả về thế nghỉ.

Giữ các đường tiếng và giọng của R1. Góc gốc dùng các điểm đo từ video 1280 × 720 để tính vị trí camera. Cột r2_bright_error trong frames.csv đo tổng chênh lệch tuyệt đối giữa hai mặt nạ vùng sáng (kênh lục trên 173, ảnh 288 × 162, làm mờ Gaussian). Cột r1_bright_error chỉ có khi còn bản R1. Chỉ số chịu ảnh hưởng của trang phục và ánh sáng. Độ sâu, các đoạn mờ do vận tốc và hướng lưỡi kiếm lúc bị che là ước tính. Hạt nước thủ tục có đường viền rõ hơn nguồn.

## Xem và nghe

- Mở cinema.mp4 để xem cả cảnh với giọng Kohaku. profile.mp4 dùng góc gần với video gốc. Water-SFX.mp4 giữ nguyên hình và bỏ thoại. side.mp4 là bản cận cảnh không có nước và đối thủ.
- Giải nén và mở Hiyuki.html bằng Chrome hoặc Edge hỗ trợ WebGL 2. Bấm **Bật tiếng** rồi **Phát**. Phím cách phát hoặc tạm dừng. Dùng ← và → để bước từng hình. Có năm góc máy, ba tốc độ và các nút bật tắt nước, đối thủ và giọng.
- Kohaku.wav ghép ba câu để nghe thử. Để dựng phim, dùng audio/mix.wav hoặc các đường tiếng audio/kohaku.wav và audio/sfx.wav cùng bắt đầu ở hình 0. Bản phối tự hạ âm hiệu ứng theo giọng. Các tệp WAV còn lại gồm 29 hiệu ứng và ba câu rời. audio/cues.json ghi mốc bắt đầu, độ dài, phiên bản giọng và lời dịch. Các giá trị offset của thoại tính bằng mẫu ở 48 kHz.
- Hiyuki-Water.glb gồm nhân vật, kiếm, vỏ kiếm, nét mặt, một clip Hiyuki_Water và năm đoạn liên tiếp. Trình đọc cần hỗ trợ EXT_texture_webp. Chuyển động di chuyển cả nhân vật trong cảnh. Nước, đối thủ, máy quay và tiếng do trình xem xử lý riêng.

| Đoạn | Khung hình | Chuyển động |
| --- | --- | --- |
| WS01 | 0–294 | Tụ nước lên kiếm |
| WS02 | 295–494 | Bật nhảy, chém vòng, hạ thấp người |
| WS03 | 495–575 | Lướt đổi hướng, chém ở 529 và 555 |
| WS04 | 576–835 | Nhảy cao, lộn người ở 643, đánh xuống ở 656 |
| WS05 | 836–1079 | Xoay kiếm, thu thế |

MediaPipe ước lượng độ nghiêng thân, vai và độ co chân từ một góc máy. Quỹ đạo kiếm, đường di chuyển, các đoạn khuất trong nước và động tác trên không được dựng bằng tay với khóa chân và IK. Bốn đối thủ mặc giáp tập thay cho mục tiêu gốc. Máy quay và nước được dựng lại gần đúng. frames.csv so sánh biến động hình và diện tích vùng sáng của từng cặp hình, không đo độ khớp tuyệt đối của tư thế. Bản so sánh chứa video tham chiếu chỉ lưu tại máy, bên ngoài ZIP.

## Giọng Kohaku cục bộ

Codex → MCP aivis_local qua stdio → AivisSpeech Engine 1.3.1 tại 127.0.0.1 → WAV → phối tiếng và tạo đường mở miệng. kohaku.py gọi engine_status, list_voices và render_take qua pipelines/voice/aivis/server.py. Dùng コハク 1.1.0, ノーマル, ID 1878365376. Không cần chạy engine khi xem. Các lần thu mới nằm trong work/voice/hiyuki/water_slash. Bộ nguồn không kèm trọng số giọng.

| Khung phát âm | Lời | Nghĩa |
| --- | --- | --- |
| 120–211 | 水よ、刃となれ。 | Nước ơi, hãy hóa thành lưỡi kiếm. |
| 450–484 | 斬り裂け！ | Chém xuyên! |
| 594–632 | 弾けろ！ | Vỡ tung đi! |

Độ mở miệng theo âm lượng giọng, chưa tách từng âm vị. Tắt Kohaku trong trình xem chỉ đổi đường tiếng, biểu cảm vẫn nằm trong GLB.

## Dựng lại trong dự án gốc

Chạy PowerShell ở thư mục gốc dự án. Cần các tài sản HIYUKI.glb, katana.glb và saya.glb ở public/assets/hiyuki, các gói three, esbuild, playwright-core, Chrome, FFmpeg với NVENC và môi trường Python hiện có. Nếu dùng ZIP, chép source/tools về tools, motion.json và mouth.json từ source cùng thư mục audio vào work/hiyuki-water/r2. Dùng lại các tệp này có thể bỏ qua bước lấy chuyển động và tạo giọng.

```powershell
$d = 'work/hiyuki-water/r2'
$s = 'pipelines/hiyuki-water'
$py = 'D:/METAGRIT/.venvs/mocap/Scripts/python.exe'
New-Item -ItemType Directory -Force $d | Out-Null
# Tùy chọn lấy lại chuyển động từ bản 1280 × 720, đúng 60 hình/giây.
$video = (Get-Item "$HOME/Downloads/*sWmOa9It3bs*.mp4").FullName
ffmpeg -y -i $video -vf scale=1280:720 -frames:v 1140 -an -c:v h264_nvenc -cq 15 -preset p3 "$d/original.mp4"
Push-Location $d
try { & $py -X utf8 ../../../pipelines/hiyuki-water/track.py original.mp4 } finally { Pop-Location }

# Tùy chọn tạo lại thoại và phối âm khi AivisSpeech đang mở.
& work/voice/.venv/Scripts/python.exe -X utf8 "$s/kohaku.py"
& $py -X utf8 "$s/mix.py"

node "$s/bake.mjs"
node "$s/verify.mjs"
node "$s/render.mjs" ui cinema 1440
foreach ($view in 'cinema','profile','side') { node "$s/render.mjs" movie $view 1920 }
ffmpeg -y -i "$d/cinema.mp4" -i "$d/audio/sfx.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -movflags +faststart "$d/Water-SFX.mp4"

# So sánh tại máy khi có original.mp4 và profile.mp4.
& $py -X utf8 "$s/review.py"
node "$s/render.mjs" review profile 1440
```

Trong So-sanh.html, bật VFX để xem cả nước. Mặc định mở ở tốc độ 0,5×, hiển thị cả hai cảnh có nước. Bỏ chọn VFX để soi dáng. Các lệnh kiểm tra trình xem chạy Chrome ẩn và tắt tiếng.
