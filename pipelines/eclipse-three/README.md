# Eclipse · Three.js

Mở Eclipse.html trong Chrome hoặc Edge có WebGL2. Bản HTML đã gói Three.js, shader và âm thanh tổng hợp. Không cần máy chủ hoặc video nguồn. Bật SFX bằng nút trên cùng hoặc phím M. Chiêu có bốn đoạn chớp sáng đảo sắc ngắn. Bỏ chọn **Chớp đảo sắc** để tắt.

- Kéo trái xoay 360°, kéo phải dịch tâm, cuộn để thu phóng. C chuyển giữa góc dựng và góc tự do.
- Space dừng hoặc chạy, R phát lại. ← và → bước từng khung. Nhấn tên pha để tới đầu pha.
- Điều chỉnh kích thước khối sáng, số hạt, độ bão hòa và âm lượng. Chế độ Nhẹ dùng 896×504 và 16 mẫu dọc tia. Chuẩn dùng 1280×720 và 30 mẫu. Chi tiết dùng 46 mẫu.
- Bản dựng có sáu pha, 780 mẫu từ f0 đến f779 ở 60 Hz. SFX stereo 48 kHz do audio.mjs tổng hợp bằng dao động, nhiễu và phản hồi trễ. Trình xem và bản xuất dùng chung hàm synth.

## Dựng lại từ mã nguồn

Đặt thư mục này ở pipelines/eclipse-three trong dự án có three 0.180.0 và esbuild. Chạy từ gốc dự án.

```sh
node pipelines/eclipse-three/build.mjs
node pipelines/eclipse-three/test-ui.mjs
node pipelines/eclipse-three/check.mjs bench
node pipelines/eclipse-three/check.mjs Eclipse
node pipelines/eclipse-three/check.mjs Orbit
```

Kết quả nằm ở work/vfx-ref/standalone/eclipse-13. Các lệnh kiểm tra cần playwright-core và Chrome. Xuất MP4 cần thêm FFmpeg. Các kiểm tra chạy ẩn, tắt âm. Chỉ dùng tệp nguồn của người dùng để đối chiếu bên ngoài bản dựng.

## Phạm vi

effect.mjs tạo một cảnh độc lập. Gọi create với THREE và đối tượng chứa fragmentShader đọc từ volume.glsl. Gắn root vào scene, gọi seek(frame) trước mỗi lần render và dispose khi đóng. Camera phối cảnh dùng near 0.025 và far 260 theo công thức ghi chiều sâu trong shader. cameraShot dựng góc theo video ở tỷ lệ 16:9. Shader tích phân khối sáng theo tia trong không gian thế giới và vẽ cả nền. Vì vậy cần tách phần môi trường trước khi ghép vào sân khấu khác. Hiệu ứng chưa gắn nhân vật, sát thương hoặc Studio.

Các góc khuất và khoảng cách thế giới được ước lượng. Vân lửa, cây, quỹ đạo đá, độ dày tia và màu khói còn khác nguồn. Video Compare đặt nguồn bên trái và bản Three.js bên phải. Orbit là đường quay mẫu quanh tâm.
