# Ba chiêu kiếm R1 của HIYUKI

Chọn **HIYUKI → Hoạt ảnh → Kiếm · R1** và chọn **Toàn thân** để xem máy điện ảnh. Chuyển sang **Góc rộng** để so quỹ đạo. Bỏ chọn **VFX** để xem chuyển động và phản ứng của giáp. Tùy chọn **Tại chỗ** dịch cả sàn, giáp và hiệu ứng theo gốc nhân vật để giữ đúng tương quan. Có chớp sáng nhanh.

| Chiêu | Tên clip | Số khung ở 60 Hz | Mốc xem |
|---|---|---:|---|
| [Lôi Giáng](../../../tools/hiyuki-loi-giang/README.md) | Hiyuki_Loi_Giang | 416 | Bổ ở 231, sét ở 238 |
| [Ảnh Liệt](../../../tools/hiyuki-anh-liet/README.md) | Hiyuki_Anh_Liet | 451 | Sáu nhát từ 195 đến 240, chạm đất ở 288 |
| [Hỏa Luân](../../../tools/hiyuki-hoa-luan/README.md) | Hiyuki_Hoa_Luan | 251 | Chạm ở 68, lóe ở 72, sóng lửa ở 79 |

Cả ba dùng mixer, kiếm và rig trên sân HIYUKI. Ánh sáng, vật liệu và vùng nhìn theo thiết lập Studio. Các mốc trên thanh thời gian phục vụ xem lại. Chưa gán sát thương hay phím ra đòn trong Phòng tập. SFX chạy qua bộ trộn của Studio. Hỏa Luân mặc định dùng B (va chạm), có thể đổi sang A (gió xoáy) khi xem.

## Tái tạo và kiểm tra

Sau khi dựng GLB, arc.json và WAV của ba chiêu theo tài liệu trên, chạy từ thư mục gốc với Node và FFmpeg có libopus.

~~~powershell
node tools/hiyuki-student10/studio.mjs
node tests/hiyuki-r1.mjs
node tests/hiyuki-twin.mjs
~~~

Bước đóng gói kiểm tra từng mũi kiếm với arc.json, nén kênh xương, biểu cảm và quỹ đạo vào motion.bin.gz rồi mã hóa bốn bản âm thanh. Chỉ tải bộ này khi chọn HIYUKI. Hiệu ứng dùng chung set.mjs với bản dựng đối chiếu và được tạo lần đầu khi chọn từng chiêu. Có thể truyền đường dẫn thư mục build cho tests/hiyuki-r1.mjs để kiểm tra bản đóng gói.
