# Hiyuki · Lôi Trảm · R3

Mở Hiyuki.html trực tiếp bằng Chrome hoặc Edge có WebGL2. Nhấn Phát hoặc phím cách. Âm thanh chỉ phát sau khi chọn Bật tiếng. Thanh kéo cho phép xem từng khung. Dùng ← và → để dừng và bước từng khung. Có sáu góc nhìn, ba tốc độ và lựa chọn từng đoạn. Khi bỏ Bia, chỉ còn tiếng vung và tích điện. Khi bỏ VFX, hình chuyển về hoạt ảnh sạch. Bản trình diễn chạy riêng, giữ nguyên Studio.

- cinema.mp4 là bản điện ảnh 1080p60 có âm thanh.
- side.mp4 là góc ngang cố định có âm thanh, tắt VFX để kiểm tra động tác.
- Hiyuki-Lightning.glb có nhân vật, thanh katana ở tay phải, bao ở hông trái, biểu cảm và chuyển động. Dùng trình đọc hỗ trợ EXT_texture_webp. Hiệu ứng, cảnh, bia và âm thanh nằm trong trình xem Three.js.
- audio/ có bản phối hiyuki-lightning.wav, hai lớp swing-only và contact-only, từng âm riêng và bảng cues.json. Tất cả là âm thanh tổng hợp 48 kHz stereo.

| Clip | Khung nguồn ở 60 Hz | Mốc nhấn | Động tác |
|---|---|---|---|
| Hiyuki_Lightning | 0–325 | 38, 58, 80, 104, 130, 158 | Toàn bộ combo |
| LT01 | 0–50 | 38 | Hạ người rồi chém lên |
| LT02 | 51–93 | 58, 80 | Chém ngang, xoay trụ và bật xoay lần một |
| LT03 | 94–144 | 104, 130 | Hạ tấn, bật xoay lần hai rồi nhảy cao |
| LT04 | 145–325 | 158 | Co gối, bổ hai tay, tiếp đất và quay kiếm về thế thủ |

Các đoạn có thêm khóa cuối trùng đầu đoạn kế để nội suy. Vị trí hông theo sân, không cộng dồn lần nữa khi ghép. Điểm nhấn là mốc trình diễn. Bia là vật thể diễn hoạt theo thời gian. Chưa gắn luật chiến đấu.

## Chỉnh sửa R3

Hiyuki giữ chuôi bằng cả hai tay khi xoay. Sau nhát ngang, cô xoay trụ, bật thấp hai lần và hạ trọng tâm trước khi tung người. Cô xoay tiếp trên không, co một gối, ngả lưng và chuyển mũi kiếm qua đầu. Cú chém trúng bia ở F158, hai khung trước khi chân tiếp đất. Cô hạ thấp tấn rồi quét kiếm về trước. Vệt kiếm, tiếng gió và nhịp sét dùng cùng đồng hồ với chuyển động.

| Khung | Điểm cần quan sát |
|---|---|
| 58–80 | Xoay trụ, kéo chuôi xuống sát gối |
| 80–104 và 104–130 | Hai vòng chém, giữ mũi kiếm hướng lên trong khi đổi hướng thân người |
| 132–139 | Rời đất, co gối trái và đưa hai tay qua đầu |
| 140–154 | Giữ độ cao, ngả người và xoay chuyển hướng kiếm |
| 155–160 | Mở chân, chém trên không, tiếp đất |
| 161–201 | Hãm đà rồi xoay kiếm về thế thủ thấp |

Hai bản đối chiếu cục bộ nằm ngoài gói ZIP vì có hình từ video tham khảo. So-sanh.html có hai góc quay và phím ← →. compare.mp4 phát chậm 0,5×, mỗi khung nguồn tương ứng với một khung R3. Video bên trái được cắt quanh nhân vật và nâng sáng. Góc máy bên phải được ước lượng. Tệp source/frames.csv ghi 326 khung mỗi góc, khung nguồn bắt đầu từ 0. Các cột light đo cường độ xanh và vùng sáng, change đo thay đổi ảnh trung bình giữa hai khung. Chúng giúp đối chiếu nhịp, không đo sai số khớp xương. Hai cột cuối đo độ cao hông và độ nâng mắt cá thấp hơn trong GLB theo mét.

Hai góc tham khảo bị che bởi sét và nhòe chuyển động. Các vòng xoay và độ cao được đặt bằng tay theo nhịp quan sát được. MediaPipe cung cấp tín hiệu thân người đã lọc từ bản đầu. Chưa đo được góc xoay 3D tuyệt đối từ video.

## Dựng lại trong dự án

Chạy từ thư mục gốc với Node 24, Three.js, esbuild, playwright-core, Chrome và ffmpeg của dự án. Đầu vào gốc ở public/assets/hiyuki/ có HIYUKI.glb (SHA-256 bắt đầu bằng 06C131C7D3E6), katana.glb và saya.glb. Không ghi vào thư mục này. Lấy đường dẫn tuyệt đối của video Lightning Slash Combo đã cung cấp làm $video. Video có hai góc nối tại khung 326, mã SHA-256 bắt đầu bằng FA104C70EF98.

~~~powershell
$s = 'pipelines/hiyuki-lightning'
$d = 'work/hiyuki-lightning/r3'
New-Item -ItemType Directory -Force $d
Push-Location $d
try {
  & D:/METAGRIT/.venvs/mocap/Scripts/python.exe ../../../pipelines/hiyuki-lightning/track.py $video
} finally { Pop-Location }
node pipelines/audio/hiyuki-lightning.mjs
node $s/bake.mjs
node $s/verify.mjs
node $s/render.mjs test cinema 1280
node $s/render.mjs ui cinema 1440
node $s/render.mjs perf cinema 1920
node $s/render.mjs movie cinema 1920
node $s/render.mjs movie side 1920
foreach ($view in 'oblique','profile','obliqueFX','profileFX') {
  node $s/render.mjs movie $view 1920
}
& D:/METAGRIT/.venvs/mocap/Scripts/python.exe -X utf8 $s/review.py $video
node $s/render.mjs review profile 1440
~~~

Nếu dùng lại motion.json từ gói bàn giao, đặt ở work/hiyuki-lightning/r3/ và bỏ qua lệnh Python. track.py dùng Pose Landmarker Heavy cục bộ, thu độ nghiêng thân, bề rộng vai chiếu lên ảnh, độ dốc vai và khoảng hông tới chân. Mỗi góc có 326 khung, trong đó 115 và 211 khung đủ điều kiện ước lượng thân. Tín hiệu yếu giảm dần về chuyển động dựng tay. score.mjs định nhịp, bước chân và hướng kiếm. bake.mjs kết hợp tín hiệu MediaPipe với khóa tay, giải IK, tạo chuyển động tóc và áo. pack.mjs ghi bản GLB riêng. Kiểm tra bằng verify.mjs sau khi nạp lại.

lightning.mjs dựng hiệu ứng theo khung và quỹ đạo kiếm thật. stage.mjs quản lý sân và bia. viewer.mjs đồng bộ phát, tua và các lớp âm thanh. render.mjs đóng gói HTML độc lập, xuất video và chạy kiểm thử headless tắt tiếng. Lệnh perf đo thời gian dựng kèm đọc một pixel sau làm nóng trên 164 khung đầu, không tính giao diện hoặc bộ mã hóa video.
