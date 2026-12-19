# Hiyuki · Lôi Trảm · R2

Mở Hiyuki.html trực tiếp bằng Chrome hoặc Edge có WebGL2. Nhấn Phát hoặc phím cách. Âm thanh chỉ phát sau khi chọn Bật tiếng. Thanh kéo cho phép xem từng khung. Có bốn góc nhìn, ba tốc độ và lựa chọn từng đoạn. Khi bỏ Bia, chỉ còn tiếng vung và tích điện. Khi bỏ VFX, hình chuyển về hoạt ảnh sạch. Bản trình diễn chạy riêng, giữ nguyên Studio.

- cinema.mp4 là bản điện ảnh 1080p60 có âm thanh.
- side.mp4 là góc ngang cố định có âm thanh, tắt VFX để kiểm tra động tác.
- Hiyuki-Lightning.glb có nhân vật, thanh katana ở tay phải, bao ở hông trái, biểu cảm và chuyển động. Dùng trình đọc hỗ trợ EXT_texture_webp. Hiệu ứng, cảnh, bia và âm thanh nằm trong trình xem Three.js.
- audio/ có bản phối hiyuki-lightning.wav, hai lớp swing-only và contact-only, từng âm riêng và bảng cues.json. Tất cả là âm thanh tổng hợp 48 kHz stereo.

| Clip | Khung nguồn ở 60 Hz | Mốc nhấn | Động tác |
|---|---|---|---|
| Hiyuki_Lightning | 0–325 | 38, 58, 80, 104, 130, 157 | Toàn bộ combo |
| LT01 | 0–50 | 38 | Hạ người rồi chém lên |
| LT02 | 51–93 | 58, 80 | Chém ngang, xoay trụ và bật xoay lần một |
| LT03 | 94–144 | 104, 130 | Hạ tấn, bật xoay lần hai rồi nhảy cao |
| LT04 | 145–325 | 157 | Co gối, bổ hai tay, tiếp đất và quay kiếm về thế thủ |

Các đoạn có thêm khóa cuối trùng đầu đoạn kế để nội suy. Vị trí hông theo sân, không cộng dồn lần nữa khi ghép. Điểm nhấn là mốc trình diễn. Bia là vật thể diễn hoạt theo thời gian. Chưa gắn luật chiến đấu.

## Chỉnh sửa R2

Sau nhát chém ngang, Hiyuki xoay trên chân trái rồi bật xoay hai nhịp ở F81–99 và F105–125. Cú bật cuối từ F131 tới F157 có pha co gối, đưa tay trái lên chuôi và dồn trọng lượng khi bổ. Từ F168 đến F201, cô quay lưỡi kiếm rồi giữ tấn thấp. Ánh xanh bám theo mũi kiếm trong các vòng quay. Mốc âm thanh và sáu lần chạm giữ nguyên.

Hai góc tham khảo bị che bởi sét và nhòe chuyển động. Các vòng xoay và độ cao được đặt bằng tay theo nhịp quan sát được. MediaPipe cung cấp tín hiệu thân người đã lọc từ bản đầu. Chưa đo được góc xoay 3D tuyệt đối từ video.

## Dựng lại trong dự án

Chạy từ thư mục gốc với Node 24, Three.js, esbuild, playwright-core, Chrome và ffmpeg của dự án. Đầu vào gốc ở public/assets/hiyuki/ có HIYUKI.glb (SHA-256 bắt đầu bằng 06C131C7D3E6), katana.glb và saya.glb. Không ghi vào thư mục này. Lấy đường dẫn tuyệt đối của video Lightning Slash Combo đã cung cấp làm $video. Video có hai góc nối tại khung 326, mã SHA-256 bắt đầu bằng FA104C70EF98.

~~~powershell
$s = 'tools/hiyuki-lightning'
$d = 'work/hiyuki-lightning/r2'
New-Item -ItemType Directory -Force $d
Push-Location $d
try {
  & D:/METAGRIT/.venvs/mocap/Scripts/python.exe ../../../tools/hiyuki-lightning/track.py $video
} finally { Pop-Location }
node tools/audio/hiyuki-lightning.mjs
node $s/bake.mjs
node $s/verify.mjs
node $s/render.mjs test cinema 1280
node $s/render.mjs ui cinema 1440
node $s/render.mjs perf cinema 1920
node $s/render.mjs movie cinema 1920
node $s/render.mjs movie side 1920
~~~

Nếu dùng lại motion.json từ gói bàn giao, đặt ở work/hiyuki-lightning/r2/ và bỏ qua lệnh Python. track.py dùng Pose Landmarker Heavy cục bộ, thu độ nghiêng thân, bề rộng vai chiếu lên ảnh, độ dốc vai và khoảng hông tới chân. Mỗi góc có 326 khung, trong đó 115 và 211 khung đủ điều kiện ước lượng thân. Tín hiệu yếu giảm dần về chuyển động dựng tay. score.mjs định nhịp, bước chân và hướng kiếm. bake.mjs kết hợp tín hiệu MediaPipe với khóa tay, giải IK, tạo chuyển động tóc và áo. pack.mjs ghi bản GLB riêng. Kiểm tra bằng verify.mjs sau khi nạp lại.

lightning.mjs dựng hiệu ứng theo khung và quỹ đạo kiếm thật. stage.mjs quản lý sân và bia. viewer.mjs đồng bộ phát, tua và các lớp âm thanh. render.mjs đóng gói HTML độc lập, xuất video và chạy kiểm thử headless tắt tiếng. Lệnh perf đo thời gian dựng kèm đọc một pixel sau làm nóng trên 164 khung đầu, không tính giao diện hoặc bộ mã hóa video.
