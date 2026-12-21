# Twin Casts

Mở `work/twin-casts/Twin-Casts.html` bằng Chrome hoặc Edge có WebGL 2. Hai cảnh và âm tổng hợp của chúng đã nhúng sẵn. Bấm **Enable SFX** để nghe. Kéo để xoay, cuộn để phóng, C đặt lại góc nhìn, Space dừng, R phát lại, M bật tắt tiếng, phím mũi tên bước từng khung. Mỗi cảnh lặp 192 khung ở 24 fps.

Hiệu ứng thời gian thực là bản dựng lại không có nhân vật. Độ sâu camera, đường bay hạt, dáng lửa và bề mặt được ước lượng từ một góc nhìn. Camera mặc định nhắm theo khung hình gốc 1280 × 720. Hiệu ứng ống kính là screen-space.

Thư mục đầu ra còn có:

- video **3D**: hiệu ứng thủ tục với âm stereo tổng hợp mới;
- video **1to1**: giữ nguyên luồng hình được cung cấp, kể cả nhân vật. Âm mới phát mặc định, track âm thứ hai là bản phối gốc;
- video **compare**: bản tham chiếu bên trái, bản dựng lại bên phải;
- WAV: riêng âm mới, 48 kHz.

## Dựng lại từ gốc dự án

Cần Node.js với dependency của dự án (Three.js, esbuild, playwright-core), Chrome và FFmpeg.

```powershell
node pipelines/twin-casts/export.mjs render
./pipelines/twin-casts/compare.ps1 -References "$HOME/Downloads"
```

Đầu ra nằm ở `work/twin-casts`. Bỏ `render` nếu chỉ cần trang xem, WAV và bài kiểm headless im lặng. Script so sánh cần crystal-prism-slash.mp4 và crimson-starburst-leap.mp4 trong thư mục `-References`, và kiểm mã băm luồng hình sau khi ghép lại.
