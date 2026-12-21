# HIYUKI · Student 10 · Nghiên cứu chuyển động, hiệu ứng và âm thanh

**Dựng thử Lôi giáng trước.** Cảnh F2044–2459 cho thấy đủ thế chờ, chuỗi chém, khoảng treo, cú đáp và bước hồi trong một góc toàn. Thử nghiệm quan trọng nhất là giữ cho người xem nhận ra cú chạm ở F2275 ngay cả khi tắt cột sét. Sấm và chớp lớn đến sau 7 khung. Nếu dồn mọi thứ vào F2282, nhát đáp sẽ trông nhẹ và tiếng kiếm đến muộn.

Mở **Student10.html** cùng thư mục với phim, mặc định dừng tại F2249. Phát lần đầu bắt đầu từ đầu đoạn Lôi giáng. Bấm tên đoạn hoặc mốc bên phải, dùng ← → để soi từng hình. Bỏ Lặp đoạn để xem liên tục. Đường xanh là diện tích sáng, trắng là lõi trắng, cam là RMS bản phối theo khung với sàn hiển thị −48 dBFS. Video có nhiều chớp nhanh. Có thể xem keyframes.jpg trước khi bật phát.

## Bản đồ cảnh

Nguồn do người dùng cung cấp, GnoA5k-ktdM, 2560 × 1440, 60 hình/giây. F0 là hình đầu, các khoảng chứa cả hai đầu. Đã đo đủ 2.873 khung với PTS cách đều 1/60 giây. 47,883 giây hình. Phim xem lại giữ 60 fps ở 1280 × 720. Tên chiêu bên dưới dùng để tra cứu. Các gợi ý về bàn chân, trọng tâm, hiệu ứng và âm thanh dành cho bản HIYUKI dự kiến.

| Đoạn | F nguồn | Bắt đầu (s) | Khung | Điều cần nhìn |
|---|---:|---:|---:|---|
| 01 Ảnh liệt | 0–450 | 0,000 | 451 | Đạn dẫn, sáu vệt xuyên khung, treo rồi giáng |
| 02 Lôi tuyến | 451–779 | 7,517 | 329 | Điện dưới chân chuyển thành tia nhắm hướng |
| 03 Lục trụ | 780–1139 | 13,000 | 360 | Sáu chân sét quét ra ngoài |
| 04 Địa nha | 1140–1536 | 19,000 | 397 | Đánh tâm, chờ, dựng vành đá |
| 05 Hỏa luân A | 1537–1787 | 25,617 | 251 | Cuộn trái, lao phải, nổ dưới đất |
| 06 Hỏa luân B | 1788–2043 | 29,800 | 256 | Lượt lặp để so âm |
| 07 Lôi giáng | 2044–2459 | 34,067 | 416 | Chuỗi kiếm người, nhảy, giáng, hồi |
| 08 Tinh ấn | 2460–2872 | 41,000 | 413 | Trục giữa truyền sáng sang hai bên |

Năm nhóm hình, bảy động tác riêng. F780 và F1140 là mốc chia thuận tiện giữa các pha cùng cảnh thú. Vệt sáng không chứng minh có sát thương, choáng, hồi máu hay khung bất tử. Mốc chạm là cách đọc hình để đặt âm thanh. Không dùng chúng làm luật chiến đấu khi chưa có dữ liệu va chạm.

## 07 · Lôi giáng — đường dựng ưu tiên

Tính khung trong clip bằng F nguồn trừ 2044. Với 416 khung, thời lượng là 6,933 giây. Bản Lôi Trảm R3 ở pipelines/hiyuki-lightning có 326 khung và sáu nhấn tại 38, 58, 80, 104, 130, 158. Ở đây riêng cú đáp đã là khung 231. Cần một clip riêng để giữ khoảng chờ và hồi, tránh kéo đều tốc độ R3.

| F nguồn | F trong clip | Dấu trên phim | Đề xuất cho pose, VFX và SFX |
|---|---|---|---|
| 2044–2070 | 0–26 | Đứng bên trái, rộng sân về phải | Chốt chân, cho mắt đi trước vai. Giữ âm nền trống |
| 2071–2111 | 27–67 | Điện đất, chớp nhỏ F2089–2090 | Nâng đường kiếm, xung điện ngắn gọn, chưa tung sấm lớn |
| 2112–2134 | 68–90 | Nén thấp trước cú tiến | Đưa hông về chân sau, ép vai trước xuống. Hút gió nhỏ trước nhát |
| 2135–2171 | 91–127 | Chéo phải, đảo F2149, trục tím F2163 | Dẫn bằng hông rồi mới mở khuỷu. Vệt kiếm sát lưỡi dứt trước khi đổi hướng. Giữ tia dọc tách khỏi đường kiếm |
| 2172–2234 | 128–190 | Gom điện, vòng dài F2198, giao sát đất F2206 | Chuyển trụ, quét thấp rồi hãm. Bụi bám mặt sàn tới F2227. Hai tiếng cắt đổi cao độ |
| 2235–2258 | 191–214 | Nhảy, điện phân nhánh F2249 | Bật từ cổ chân sau duỗi gối, gom chân trên không. Điện đi sau thân để giữ hình người |
| 2259–2274 | 215–230 | Sao ở đỉnh, khoảng trống rồi cung cong F2273 | Thu thân, dừng âm dày từ F2265. Gió rơi tăng từ F2270. Duỗi đường kiếm về trước chân đáp |
| 2275–2281 | 231–237 | Sét chạm nền trước khi bùng | Khóa điểm tiếp đất, nén gối, hạ hông, tiếng va khô. Đặt vết nứt ở sân |
| 2282–2327 | 238–283 | Trụ trắng và hồ điện, mảnh vỡ | Lõi ngắn, quầng rộng, đá bắn trễ. Đặt sấm tại 238, ngắt ánh trắng trước khi nhân vật rời tâm |
| 2328–2459 | 284–415 | Bước về trái, hồi thế, dư vệt tối | Gỡ khóa chân theo nhịp bước. Tàn tích đứng tại chỗ. Giảm điện và sỏi trước khi trả về chờ |

Ở F2090 vùng sáng chiếm 9,29% khung. F2275 đạt 13,87% sáng và 1,33% trắng. F2282 đạt 34,66% sáng và 12,91% trắng. Phần trắng tăng gần mười lần trong 117 ms. Tâm sáng chuyển từ x≈0,39 ở F2135 sang 0,45 ở F2206 và 0,58 ở F2275. Dùng để căn khoảng trống bên phải ở góc toàn. Chuyển động của ánh sáng có thể lệch đáng kể khỏi xương hông.

**Kiểm tra đề xuất.** Chạy góc ngang tắt hiệu ứng để xem chân trượt và hướng mũi kiếm. Sau đó bật riêng dải kiếm, thêm điện, rồi thêm đá và máy rung cuối cùng. So F2135, 2163, 2206, 2249, 2259, 2275, 2282 và 2328 với cùng trường nhìn. Thử ở 30/60/120 Hz, kể cả khi tua qua mốc và khi hủy giữa combo. Khi giảm chớp, giữ điểm chạm và viền hồ, thu nhỏ phần trắng trước khi giảm tương phản đường kiếm.

## 01 · Ảnh liệt — ba lớp chuyển động độc lập

F76–110 chuyển từ vòng ngang sang điểm tụ. F135–150 đường bay dẫn mắt sang mục tiêu bên phải. F165 có xung trở lại bên trái. F183–192 máy tiến nhanh, nhòe trên cả nền ô vuông. Không suy vận tốc lướt từ độ dịch màn hình. Từ F194, đường hồng mảnh xoay gần tâm đồng thời với dải trắng tím rất dài. Giữ đường hồng đọc được giữa các lần chớp.

| F | Trễ từ nhát trước | Trục sáng trên hình | Hai điểm đo trên lưới 384 × 216 |
|---:|---:|---:|---|
| 195 | — | 135° | (68,215) → (283,0) |
| 204 | 150 ms | 17° | (0,75) → (383,192) |
| 212 | 133 ms | 54° | (221,0) → (378,215) |
| 221 | 150 ms | 72° | (49,0) → (117,215) |
| 231 | 167 ms | 89° | (342,0) → (346,215) |
| 240 | 150 ms | 107° | (88,215) → (152,0) |

Trục đo bằng đoạn Hough dài nhất trên nền ba kênh đều trên 195, bước góc 0,5°, ngưỡng 55, dài tối thiểu 110 px, khe hở tối đa 7 px. Góc theo chiều kim đồng hồ từ trục ngang phải, modulo 180°. Hai điểm chỉ cho hướng đường thẳng. Chiều vung kiếm và tư thế cổ tay vẫn cần dựng. Đỉnh trắng F204 là 5,48%. Thử lưỡi sáng tồn tại 2–3 hình rồi trả nền tối trước vệt kế, để sáu nhấn trong 0,75 giây không dính nhau.

F248 kết bằng vệt hồng hẹp. F254–285 treo cao giữa các đường nứt tối, F286 bắt đầu giáng, F288 va và F290 sáng 27,13%. Sau F310 lộ tàn cam, tới F353 gần như chỉ còn vết đen. Dành dải trầm cho cú cuối, xen âm cắt kim loại ngắn định vị theo vị trí từng vệt. Giữ trục chém xuyên hình thành lớp riêng ở góc điện ảnh để khi đổi máy chơi vẫn nhìn rõ mục tiêu.

## 02–04 · Ba cơ chế dùng chung chất điện

**Lôi tuyến.** Vòng báo F514 có 34 khung trước tia đứng F548. F558 trắng 11,23%, sau đó chớp phân bậc F566, 572, 583. Từ F623 tới F684 có 61 khung nạp cho phát bắn. Chỉ hai khung sau tia đã chạm mép phải. Khi chuyển động tác thú sang người, giữ hướng nhìn, mũi kiếm và đường ngắm trùng nhau trước F684. Cho thân tia hẹp và sáng hơn quầng. Điện mất trước bụi và đường cháy F721. Dùng tiếng nạp có cao độ rồi một nhát phóng cùng tiếng xẹt chạy sang phải.

**Lục trụ.** Hạt xanh F801, khe đỏ F831, sáu điểm đặt F879 rồi cột từ trên F882. Tạo sáu đường riêng với gốc và hướng cố định khi phát. Mỗi đường dùng cùng một tọa độ đang chạy cho chân cột, nguồn bụi và đầu vết nứt. Lưu phần đã quét vào sân. F969 trắng 14,50%, F988 và F1018 sáng khoảng 49,04%. F1035 rút cột, F1047–1119 cho thấy rõ cấu trúc rãnh. Khi thiếu ngân sách, giảm nhánh phụ và bụi trước. Giữ đủ sáu chân, tiếng dội chung ở F879 và tiếng điện kéo dài lệch pha.

**Địa nha.** Điểm đặt lệch thân bắt đầu F1154. Đĩa mở trước phát đánh giữa F1224 khoảng 1,17 giây. F1225 trắng 16,73%, sét bổ sung F1242. Vành ngoài mở F1251, hiện nút sáng F1316, trễ 92 khung so với va giữa. F1320 trắng 27,48%. Từ F1326 chuyển cực tính thị giác sang gai tối, F1430–1466 vỡ thành bụi. Cần hai hình học cảnh báo độc lập để tâm và vòng không bị hiểu thành cùng vùng tác động. Đổi âm từ sét sắc giữa sân sang tiếng đá vỡ trải ngang.

## 05–06 · Hỏa luân — cùng chuyển động, hai cách phối

Hai cung lửa quét ngược F1544, thu thân F1561, dựng vòng nghiêng F1571, tăng tốc F1593. Tâm sáng chuẩn hóa dịch từ (0,358 / 0,445) ở F1574 sang (0,537 / 0,476) tại F1604 rồi nhảy đến (0,632 / 0,569) ở F1605 do điểm nổ mới. Khóa điểm nổ vào mặt sân, tách khỏi bánh lửa đang quay. Chạm F1605, trắng cực đại F1609 ở 7,77%, quầng sáng rộng nhất F1616 ở 45,46%. Lửa lộ hạt rời F1628, tàn than F1655 và dấu đen F1755.

Căn 245 cặp F1788–2032 với F1543–1787. Sai khác RGB tuyệt đối trung bình 1,537 trên thang 255, trung vị theo khung 1,546, lớn nhất 2,540. Thử lệch 244 và 246 khung trên cùng cửa sổ cho 2,655 và 2,613. B bỏ sáu khung đầu, thêm mười một khung cuối. Mốc chạm, trắng và quầng ở B lần lượt là F1850, F1854, F1861. Dùng một chuyển động. A làm rõ gió và tốc độ, B đẩy trầm ở phần đáp. So khi giữ nguyên âm lượng phát.

## 08 · Tinh ấn — giữ hai nhân vật biên

F2546 ấn vàng đầu, F2571 trục nghiêng, F2590 vuông lồng tròn, F2605 hai đế phụ. Chia rõ hệ quy chiếu của ba nhân vật. Trục giữa xoay quanh người phát trong lúc dấu chân cố định trên sàn. Vùng sáng cao nhất chỉ 2,54% tại F2655, trắng 0,60% tại F2668. Độ mảnh và nhịp quay là tín hiệu chính. Tránh tăng độ sáng ngang cảnh sét. F2690 thu tâm, F2703 chóp sao, F2718 phóng chéo, F2727 chuyển lục nhạt, F2749 hai điểm nở, tới F2872 vẫn còn sáng. Dùng chuông cách quãng rồi hai nốt ở hai bên. Cần thiết kế đuôi tắt riêng nếu chuyển thành clip có thể ngắt.

## Dữ liệu chuyển động và giới hạn

MediaPipe Pose Landmarker Heavy chạy cục bộ trên bốn vùng có người ở bản 1440p. Cửa sổ bám theo điểm ước lượng, hiệu chỉnh gamma rồi thu về 448 × 448. Bảng đếm số khung cả nhóm khớp nằm trong hình với visibility ít nhất 0,55 cho hai vai và hai hông, 0,60 cho cổ tay và cổ chân. Khi bật Khớp 2D, trình xem chỉ vẽ các khung đạt cả ba nhóm. Đây là kiểm tra khả năng quan sát. Dù đạt ngưỡng vẫn có thể nhận nhầm bên trái, bên phải hoặc vệt hiệu ứng.

| Đoạn | Đã thử | Thân | Hai cổ tay | Hai cổ chân | Đủ cả ba |
|---|---:|---:|---:|---:|---:|
| Ảnh liệt | 451 | 296 | 30 | 81 | 6 |
| Hỏa luân A | 251 | 171 | 13 | 9 | 7 |
| Lôi giáng | 416 | 330 | 187 | 263 | 187 |
| Tinh ấn | 413 | 277 | 186 | 194 | 168 |

Trong 187 khung đạt của Lôi giáng, riêng đoạn hồi F2328–2459 đã chiếm 122. F2172–2234 đạt 0/63, F2235–2281 đạt 0/47. Tinh ấn chỉ đạt 27/230 trong F2520–2749. Vì vậy nên dùng mốc đứng đầu và cuối để căn tỷ lệ, tự đặt khóa cho pha vung, bay, hãm và đáp. Không suy góc xoắn cổ tay, độ sâu hay vị trí chuôi từ các điểm 2D. Bỏ qua thú bốn chân và lượt lặp khi chạy nhận diện.

## Âm thanh và cách ghép

AAC 44,1 kHz giải mã thành 2.114.560 mẫu mỗi kênh. Cả hai kênh toàn số 0. Student10.wav là bản tổng hợp mới, stereo PCM 16 bit 48 kHz, 800 mẫu mỗi hình, 2.298.400 mẫu mỗi kênh. 133 sự kiện gồm cả lớp con. Không có nhạc hay thoại. Bản có tiếng giữ nguyên luồng hình của bản im lặng. Mức đo sau mã hóa AAC khoảng −15,2 LUFS tích hợp, đỉnh thực −0,9 dBTP.

- Đọc chapters.json để lấy mốc quan sát, cues.json để lấy từng lớp âm. frame là thời điểm bắt đầu lớp, có thể là số lẻ cho điện lệch pha. sample là chỉ số mẫu nguyên trên WAV. Khi cắt clip trừ first × 800. Tiếng gió thường bắt đầu sớm hơn mốc va.
- Nếu đưa vào Three.js, lấy thời gian clip làm đồng hồ chung, lấy mẫu vị trí và hướng kiếm sau cập nhật xương. Phát sự kiện khi đi qua mốc, kể cả khi bỏ hình. Khóa điểm va theo sân, ngừng nguồn phát khi hủy và dọn đuôi khi tua. Chỉ phát lớp va theo xác nhận va chạm khi có luật chiến đấu.
- frames.csv đo RGB 384 × 216. delta_rgb là trung bình trị tuyệt đối chênh kênh hai khung liên tiếp. light_pct yêu cầu ít nhất một kênh trên 175, white_pct yêu cầu cả ba từ 208. cx, cy là tâm vùng sáng tính từ trái trên. Nền ô vuông cũng đóng góp vào số đo. Chỉ so trong cùng cảnh. Các cột màu là bộ lọc gần đúng ghi ở measure.py.

## Tái tạo cục bộ

Từ thư mục gốc của dự án, dùng Python có NumPy, SciPy, Pillow, FFmpeg và ffprobe trong PATH. Thay $ref bằng đường dẫn video gốc. Dòng pose.py dùng môi trường có OpenCV và MediaPipe, có thể bỏ khi chỉ cần phân tích sáng và âm.

```powershell
python pipelines/hiyuki-student10/measure.py $ref
D:/METAGRIT/.venvs/mocap/Scripts/python.exe pipelines/hiyuki-student10/pose.py $ref D:/METAGRIT/.venvs/pose_landmarker_heavy.task
python pipelines/hiyuki-student10/score.py
python pipelines/hiyuki-student10/publish.py
```

Đầu ra nằm ở work/vfx-ref/hiyuki/student10. Giải nén Student10.zip trước khi mở Student10.html. Bộ nghiên cứu độc lập với Studio và không thay đổi động tác đang duyệt.
