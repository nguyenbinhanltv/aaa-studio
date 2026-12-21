# HIYUKI · Tuyết Mai — kế hoạch sửa rig và nâng cấp kiếm thuật

**Đã duyệt triển khai ngày 20-12-2026.** Phạm vi là HIYUKI trên sân Studio. “Segment đầu” là phần Head tiếp giáp cổ và thân. Kế hoạch bên dưới ghi lại hiện trạng ở `17ec093` và các mục tiêu ban đầu. Xem [hướng dẫn bản Studio](../../../../pipelines/hiyuki-combat/README.md) để thử bản đã tích hợp, kiểm tra điều kiện dùng mẫu âm thanh và ghi công giọng đọc.

![Tuyết Mai, sáu màu và nhịp A1](./tuyet-mai.svg)

## Kết quả tích hợp trên main

Các số liệu ở phần 1 bên dưới là mốc trước khi sửa. Bản xem mới nằm ở `work/hiyuki-tuyet-mai/index.html` trên máy thực hiện. Bản xem v1 được giữ nguyên để đối chiếu.

| Hạng mục | Phép kiểm và kết quả |
|---|---|
| Cán kiếm | Quét đỉnh có trọng số chính ở xương bàn tay hoặc ngón qua 27 clip. Độ xuyên lớn nhất khoảng 0,053 mm. Lấy thêm mẫu ở ¼, ½ và ¾ của 8.421 cạnh ngón tại bảy tư thế cho cực đại 1,055 mm. Ở A1 cả mười ngón có điểm tì trong 2 mm. |
| Nối đòn | Bài `tests/hiyuki-contacts.mjs` chạy 16 đòn và 95 cặp chuyển tiếp, gồm cửa sớm và muộn. Chân trụ trượt tối đa 1,173 mm. Ở khung gốc mũi kiếm lệch dưới 0,001 mm. C1 giữ đoạn buông tay, A3 khép ngón theo đường vòng khi né sớm. |
| Cổ | 455 đỉnh trên hai phần lưới, 745 tam giác, 59 cặp đỉnh trùng. Đo 13.443 tư thế trong 49 clip kể cả sáu clip diễn mới. Không thấy đỉnh trùng tách nhau hoặc pháp tuyến đảo hướng so với hướng nghỉ đã xoay theo xương. Cạnh dài nhất theo tỉ lệ đạt 1,804 lần lúc nghỉ. |
| Dữ liệu độc lập | `node pipelines/hiyuki-combat/portable.mjs` xuất riêng bản Combat. Nạp lại GLB xác nhận 16 động tác, 26 morph và đầu kiếm lệch khỏi vỏ tối đa 0,104 mm trong đoạn đã tra kiếm. HTML xem riêng dùng chung bộ giải chuyển tiếp. |
| VFX | 16 động tác Combat, Iai, bảy bài Twin, hai biến thể Hồng Nguyệt và ba bài R1. Đã so 67 chương ở 201 mốc với clip toàn phần. Trị tuyệt đối sai khác phần tử ma trận lớn nhất 0,000016. Có 81 bảng ảnh tách hiệu ứng, bản thường, giảm chớp và góc sau nền sáng. |
| Âm thanh | Combat xoay ba biến thể theo đòn, đổi hướng stereo theo đường mũi, hạ đuôi 2,5 dB dưới giọng. Thử lịch ở 9/30/60/120 Hz, kiểm đồng hồ thực ¼×, ½×, 1×. Giữ các bản phối sẵn và cả A/B Hỏa Luân. Tám câu mới dùng VOICEVOX:九州そら (16). |
| Nghe thử | 36 mẫu cục bộ gồm bốn tình huống × ba phương án × ba kiểu loa. Cân bằng ở −27 LUFS, đỉnh cao nhất −5 dBTP. Đây là so sánh bằng số đo, chưa có phiếu chấm của người nghe. Video 1080p dùng CC0 + DSP và kênh giọng, −18,5 LUFS, −3,7 dBTP. Không đóng gói mẫu riêng. |

**Giới hạn phép đo.** Bài tay đo riêng ngón và lòng bàn tay. Quét cả kiếm còn ghi nhận điểm giao ở vải tay áo, tóc và vạt áo, trong đó có A1 f17, Iai f70 và Ngọc Liệt f790. Xem `work/hiyuki-tuyet-mai/surface-final.json`. Không thay hình học trang phục, mô hình gốc, dữ liệu dùng chung của Tuyết Ly hay mặc định âm thanh.

**Hiệu năng trên RTX 3060 Ti.** Đo riêng 29 bài ở mỗi độ phân giải, DPR 1, thiết lập Full, sau khi làm nóng. Khi phát 1×, P95 cao nhất là 11,1 ms ở 720p và 12,4 ms ở 1080p, đều thuộc Lôi Giáng. Cả hai đạt mục tiêu P95 cho 60 FPS. Vẫn có khung chậm, cao nhất là 28,6 ms ở Thủy Trảm tại 720p và 38,1 ms ở Tử Đoạn tại 1080p. Ước tính bộ nhớ GPU của Studio ở cùng tư thế không tăng sau 20 vòng 8× trong cả 58 lượt. Xem `work/hiyuki-tuyet-mai/perf.csv` để đối chiếu từng bài.

## 1. Hai lỗi cần xử lý trước khi làm hiệu ứng

**Tay xuyên cán ngay cả khi giữ kiếm đứng yên.** Tại G f0 và A1 f16, đỉnh 16160 ở đốt cuối ngón giữa phải nằm sâu **8,579 mm** trong cán. Đỉnh 6159 ở đốt cuối ngón trỏ trái nằm sâu **8,687 mm**. Cặp số lặp lại ở A2 f13, A3 f25, H1 f40, J1 f40. C1 f15 tay trái đã rời kiếm đúng ý đồ, tay phải vẫn xuyên 8,579 mm. Cùng đỉnh phải cũng xuyên ở Iai f15 và mốc đầu trong danh sách hits của từng bài Twin và R1.

- [Bộ dựng Combat](../../../../pipelines/hiyuki-combat/bake.mjs) lấy tư thế ngón từ Iai ở 0,5 giây, phản chiếu cho tay trái và đặt tay phụ lệch 135 mm dọc chuôi. [Phép kiểm cũ](../../../../pipelines/hiyuki-combat/verify.mjs) đo cổ tay trái so với điểm đích khi nắm chặt. Bài đó có thể xanh dù các ngón xuyên thép.
- Hai vị trí tay phụ khác nhau cần hai tư thế riêng. Ở các mẫu R1 đã đo, cùng đỉnh trái ở z cục bộ khoảng 85,75 mm thay vì 114,76 mm như A1 và xuyên 7,776 mm. Không áp một bộ góc ngón cho mọi clip.

**Vùng nối cổ bị kéo giãn mạnh.** `Head` và `Body` dùng chung skin, chuỗi xương là `upperChest → neck → head`. Qua 6.430 mẫu, khoảng cách hai xương cuối là 69,745 mm với độ lệch dưới 0,001 mm. Trên mesh thân `body_00001001`, hai đỉnh kề 12144 và 12151 lần lượt chịu 99,39% trọng số đầu và 99,52% trọng số cổ. Cạnh giữa chúng dài 3,815 mm khi nghỉ.

| Clip | Khung cần soi | Chiều dài cạnh sau biến dạng |
|---|---:|---:|
| A1 | 20 | 20,891 mm |
| S1 | 29 | 24,703 mm |
| Lôi Giáng | 217 | 31,838 mm |
| Tinh Liên | 102 | 33,246 mm |
| Iai | 41 ở 30 Hz | 38,328 mm |

Đây là chiều dài một cạnh ở vùng cổ, **chưa phải bề rộng khe hở**. Cần tách da, cổ áo, tóc và mặt để xác định phần người xem thấy. Ưu tiên kiểm trọng số, giữ nguyên quan hệ cha con và độ xoay tự nhiên của đầu.

### Độ tin cậy và cách đo lại

Chạy tại gốc dự án `node work/hiyuki-deepdive-v1/probe.mjs`. Script và `baseline.txt` là bằng chứng cục bộ ngoài git. Hai GLB dùng để đo có SHA-256 bắt đầu bằng `06c131c7d3e6` (HIYUKI) và `4b59fd649b2c` (katana). Bản vỏ kiếm để đối chiếu sau là `ea43e7926095`. Chỉ số đỉnh chỉ có ý nghĩa trên đúng bản mesh.

- Three.js CPU đọc clip Studio, gắn kiếm dưới `katana_gripR` xoay X +90° như [avatar.ts](../../../../apps/studio/avatar.ts). Lấy mẫu cổ 60 lần/giây, tính cả hai đầu của 16 động tác v2, Iai, 7 Twin và 3 R1. Log Iai ghi chỉ số mẫu 60 Hz, chia hai để đối chiếu mốc hiệu ứng 30 Hz.
- Tại các mốc tay đã chọn, đổi đỉnh sau skinning về hệ tọa độ kiếm. Đếm giao với tam giác kiếm theo ±X, ±Y, ±Z. Cả sáu hướng cho số lẻ ở hai đỉnh A1. Đo khoảng cách tới tam giác gần nhất trên toàn kiếm. Đây là các điểm chứng minh lỗi, chưa phải cực đại của cả bàn tay.
- Chưa kiểm trực quan cận cảnh, chuyển đoạn trên mixer Studio, khẩu hình mới, âm thanh hay FPS. Các ngưỡng bên dưới là mục tiêu thử.

## 2. Thứ tự sửa và điều kiện nghiệm thu

| Lượt | Việc làm trên bản sao | Bằng chứng để duyệt |
|---|---|---|
| 1 · A1 | Chụp sạch f0, 8, 12, 16, 18, 20, 24, 28, 42. Máy sát chuôi nhìn dọc và ngang, máy ¾ cổ và toàn thân. Vẽ mặt cắt cán, điểm tiếp xúc ngón, đường biên da và cổ áo. Đối chiếu A1 riêng với A1 trong Tam liên | Cùng tư thế, cùng ống kính, bật/tắt lớp đo. Chọn khung xấu nhất của mỗi lỗi trước khi sửa |
| 2 · Bàn tay | Khóa quỹ đạo kiếm và cổ tay phải trước. Mở đốt cuối, điều chỉnh đốt giữa rồi gốc ngón theo tiết diện cán thật. Ngón cái đối ngón trỏ, ngón áp út và út ôm cán. Giải tay trái độc lập. Chỉ bù lòng bàn tay bằng IK vai–khuỷu–cổ tay nếu ngón không đủ tầm | Khi nắm, các vùng tì chọn trước cách cán 0–2 mm, xuyên tối đa 1,5 mm, không xuyên tsuba, không trượt quá 2 mm dọc cán. Kiểm toàn bộ đỉnh tay và cạnh ngón. Mũi kiếm lệch ≤1 mm so với bản gốc ở nhịp chạm, giữ nguyên kết quả bia |
| 3 · Cổ | So bind pose, cúi, ngửa, xoay riêng và xoay phối hợp. Đo khoảng cách hai bề mặt, diện tích tam giác và hướng pháp tuyến. Thử làm mượt trọng số trên từng vòng cổ, đồng bộ đỉnh trùng ở đường UV, tách ảnh hưởng của vai và cổ áo. Nếu còn lộ lỗ thật mới xem xét làm lại viền mesh | Không lọt nền giữa đầu và thân khi quay quanh, không lật mặt hay kéo nhọn cổ áo. Đánh dấu cạnh dài hơn 2 lần lúc nghỉ để kiểm hình. Bảo toàn 26 morph, mắt, tóc, nơ, áo và socket. Nạp lại GLB kiểm lại cả khung liền kề |
| 4 · Mở rộng | Sau khi duyệt mẫu, kiểm từng clip. G và A2/A3/H1 → D1/C1 → S1/S2 → J1/J2 → EL/ER/EB → IN/OUT → Iai, Twin, R1. So thêm idle, walk và các clip biểu cảm khi đổi trọng số chung | So 1× và ¼×. Kiểm cả 8 chuỗi, Tự nối đòn, hủy sớm/muộn, tua lùi, tại chỗ và tiến thật. Giữ trượt chân trụ dưới 2 mm. Có ảnh trước/sau từng lỗi |

Tại IN/OUT, kiểm khớp vỏ và chuôi quanh IN f16–17, OUT f67–68, cùng lúc tay phụ đổi điểm tì. Khi nối đòn, [rig.ts](../../../../projects/studio-demo/content/characters/hiyuki-combat/rig.ts) trộn xương trong 6 khung đầu, trong khi kiếm có kênh biến đổi riêng. Đo lại kiếm thực sau trộn so với dấu vết đã lưu trước khi quy lỗi cho IK. Không khóa tay phụ trong C1 hay khi đang buông.

Giữ nguyên tên xương, thời lượng, cửa nối, hit, camera và chuyển động gốc. Không sửa `kit.mjs` dùng chung với Tuyết Ly. Nếu cần sửa hình học, chuyển riêng phần này sang quy trình model trên bản sao. Việc ghi vào `public/` cần duyệt riêng.

## 3. Mỹ thuật Tuyết Mai

Mắt đi từ **lưỡi kiếm → điểm chạm → dư ảnh**. Trên nền tóc và áo trắng, đặt viền chàm mảnh dưới lõi tuyết. Kéo dài vệt ở phía mũi, thu nét về chuôi để luôn thấy tay. Mép cuối vỡ thành hai hoặc ba nét hình cánh mai, lệch nhau theo chiều chém. Giữ khoảng trống ở giữa đường cong để đọc thế người. Màu nguyên tố tập trung ở rìa và dư ảnh.

| Màu sRGB | Vai trò |
|---|---|
| Tuyết `#F5FCFF` | Lõi thép hẹp, điểm cắt sáng nhất chỉ trong 1–2 khung 60 Hz |
| Lam băng `#82DEFF` | Thân vệt, đọc chiều đi của kiếm |
| Tím sương `#A69AE8` | Đuôi nguội dần và bóng sau chuyển hướng |
| Hồng mai `#FF548C` | Nét nhấn ăn với nơ tóc, dành cho nhát kết hoặc dấu ấn của chiêu hồng |
| Kim sa `#FFD793` | Điểm thép chạm thép, tia đỡ và gạt |
| Chàm đêm `#14192F` | Viền tương phản trên nền sáng, bóng của vết cắt |

Giữ màu trang phục. Kiểm trên nền sáng/tối, với mức sáng nhân vật đang khác nhau giữa Twin, R1, Combat và Iai trong Studio. Thử giảm quầng và diện tích trắng trước khi tăng độ sáng. Tách vai trò màu khỏi shader từng chiêu để cùng chỉnh được mà vẫn giữ bảng màu riêng của nguyên tố.

## 4. Nâng toàn bộ VFX kiếm của HIYUKI

### Mẫu A1 và Combat

Dùng [kit](../../../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs), [phép thử bia](../../../../projects/studio-demo/content/effects/hiyuki-combat/contact.mjs) và [hiệu ứng hiện tại](../../../../projects/studio-demo/content/effects/hiyuki-combat/effects.mjs). Tách kiểu hình của đỡ và gạt, hiện cả hai đi chung nhánh màu. Giữ vệt dựng lại từ bốn khung gần nhất. Kiểm hiệu ứng cả khi tắt bia, trong tầm, ngoài tầm và bị đỡ.

| Khung cục bộ 60 Hz | Hình | Tiếng |
|---|---|---|
| f0–11 | Đọc vai, cổ tay và hướng lưỡi, chưa có vệt | Giữ khoảng lặng, một nhịp lấy hơi tùy biến thể |
| f12–15 | Nét lam mở dần từ mũi, lõi trắng thuôn | Gió mảnh tăng theo tốc độ mũi kiếm |
| Quanh f16 | Trúng tạo một vết cắt ngắn tại `event.point`. Bị đỡ tạo hình quạt vàng dẹt. Hụt hoặc không bia chỉ còn vệt | Dùng `event.at` có thể lẻ ¼ khung. Trúng có tiếng cắt và lực nén, đỡ có thép khô, hụt chỉ có gió |
| f18–22 | Ngừng vẽ ở 18, vệt tan hết ở 22. Giữ nét vai và lưỡi trong thế hãm | Thu đuôi gió. Hãm cộng hưởng khi chuẩn bị nối |
| f24 / f28 | Nối A2 theo mốc mặc định / có thể né. Không để vệt cũ nối sang tư thế mới | Hủy tiếng chưa phát của nhánh bị bỏ, giữ đúng một lần chạm |

- **A2, A3, H1** giữ mốc dự kiến f13, 25, 40. A2 vớt mảnh, A3 ép vệt thấp sát gối, H1 giữ đỉnh yên trước một đường bổ dày. Chỉ nhấn hồng ở nhát kết.
- **D1 → C1** gạt thành công f11 bật hai tia chéo tại điểm chặn, mở phản ở f17. C1 cắt một tay f15 cục bộ. Gạt hụt không tạo tia, tiếng thép hay câu phản công.
- **S1 → S2, J1 → J2** giữ f24/26 và f40/30 cục bộ. S1 để hở một khoảng trong vòng xoay, S2 khóa bằng nét chéo. J1 dựng cung cao, J2 thu vệt về điểm đáp. Phân biệt tiếp đất và chạm bia.
- **G, EL, ER, EB, IN, OUT** giữ dáng sạch. Chỉ thêm chuyển động ánh thép hoặc tiếng vỏ khi có chuyển động tương ứng. Không sinh va chạm từ mốc timeline.

### Mười một bài kiếm đã có

Mốc dưới đây theo từng clip toàn phần. Các đoạn cắt dùng cùng đồng hồ cộng offset, không phát lại mốc ở cả hai đầu đoạn.

| Bài | Mốc xem | Nâng cấp đề xuất |
|---|---|---|
| Iai · 30 Hz | f128, 166,5–195, 201–220,4 | Giữ khoảng lặng cho 「凍れ。」, chia rõ 8 nhịp trong vòm, giảm màn trắng để thấy giao điểm đầu của 14 đường cắt. So đường mũi ước lượng thẳng 0,8 m trong [Iai](../../../../projects/studio-demo/content/characters/hiyuki-katana/index.ts) với lưỡi cong trước khi chỉnh vệt |
| Tử Đoạn | f61, 196, 208 | Hai mép tím lệch pha, khe chàm mảnh, dồn ánh trắng vào nét cuối |
| Hồng Nguyệt | f30, 140, 220 | Lưỡi liềm khuyết, viền hồng giữ hướng. So riêng bản gốc, V02 và V03 để giữ ba dáng khác nhau |
| Tinh Liên | f22, 99, 157, 204 | Sao sáng nối theo thứ tự cắt, tắt điểm cũ trước cận mặt |
| Hồng Tinh | f87, 134, 209 | Tách hạt hồng khỏi đường thép, gom nhịp cuối thành một tâm rồi vỡ cánh |
| Ngọc Liệt | f193, 354, 583, 682 | Giữ khe ngọc lục, viền tuyết báo hướng nứt, rút quầng sau mỗi đợt |
| Lôi Trảm R3 | f38, 58, 80, 104, 130, 158 | Sáu nét điện mảnh bám quỹ đạo, nhánh phụ tắt sớm để phân nhịp |
| Thủy Trảm R2 | f342, 529, 555, 656 | Nước trong ở tâm, bọt dồn mép. Chừa khe giữa cặp lướt và tách trụ nước khỏi thân |
| Lôi Giáng | f231, 238 | Bổ trước, sét dọc sau 7 khung. Một điểm va và một nhịp sấm trễ |
| Ảnh Liệt | f195–240, 288 | Sáu lát cắt theo thứ tự, bóng tím tan trước đợt tiếp. Giữ nhịp đáp đất riêng |
| Hỏa Luân | f68, 72, 79 | Tách tiếp đất, lóe và sóng lửa. Cam nóng ở vành, lõi tuyết ở lưỡi. Giữ cả hai phương án âm A/B |

Kiểm đủ [7 bài Twin](../../../../projects/studio-demo/content/characters/hiyuki-twin/index.ts), 67 đoạn con, hai biến thể Hồng Nguyệt và [3 bài R1](../../../../projects/studio-demo/content/characters/hiyuki-r1/index.ts). Huyết Hoa là phòng thư viện riêng. Chỉ đưa vào phạm vi các hiệu ứng thực sự được HIYUKI gọi. Không thay thư viện chung hay thêm chiêu vào Phòng tập.

## 5. Katana và giọng chiến đấu

**Chất âm.** Đầu nhát gọn, tiếng thép có cao độ rõ, sau đó nhường cho dư âm nguyên tố. A1 nghe một đường chém ngang nhanh. A2 sắc hơn, A3 có lực nén thấp, H1 có khoảng im trước khi bổ. Gạt D1 vang sáng và ngắn hơn tiếng đỡ. Tiếng lưỡi trượt vỏ chỉ đi theo IN/OUT.

1. So mù cùng độ lớn ba phương án trên A1 hụt, A1 trúng, D1 và H1. A là bản CC0 + DSP hiện có của Iai làm chuẩn chất âm, B dùng mẫu katana đơn tại máy, C ghép phần đầu của mẫu thật với gió theo vận tốc và tiếng ngân tổng hợp. Dùng [bộ nghe thử Iai](../../../../pipelines/audio/pilot/iai.mjs) và `work/sfx-pilot/` cục bộ. Kiểm quyền sử dụng trước khi đóng gói bất kỳ mẫu riêng nào. Giữ phương án CC0 + DSP nếu không thể phát hành mẫu đó.
2. Tách gió, tiếng cắt, va, ngân, môi trường và giọng. Mỗi loại nhát thử ba biến thể, tránh lặp liên tiếp. Chỉ một âm trầm chính ở nhịp kết. Dồn vị trí stereo theo đường lưỡi, giữ thoại giữa. Hạ đuôi hiệu ứng 2–3 dB dưới phụ âm, giữ nguyên đầu nhát. So cả loa nhỏ và mono. Mục tiêu đỉnh thật ≤ −1 dBTP, các bản A/B lệch ≤0,5 LU khi đo cùng đoạn.
3. Combat đang im lặng. Thử tiếng trong bản nghe riêng trước. Khi tích hợp, lấy nhịp từ phát liên tục, không phát từ hàm vẽ khi kéo timeline. Xử lý mọi sự kiện qua khoảng thời gian vừa đi qua theo mã lượt, đoạn, nhát. Khi tua, đổi bài, đổi nhân vật hoặc rẽ nhánh, bỏ lịch còn treo. Tôn trọng mute và bộ trộn Studio.
4. Iai giữ kênh giọng riêng và đồng hồ 30 Hz. Twin và R1 đang phát MP3/OGG phối sẵn. Kiểm từng bản có giọng, lấy lại lớp âm riêng trước khi phối. Nếu thiếu nguồn tách lớp, giữ nguyên bản đó đến khi có nguồn sạch. Giữ các mốc chương và A/B Hỏa Luân. Không phát chồng hai giọng.

### Kịch bản giọng thử

Dùng màu giọng hiện tại **VOICEVOX:九州そら**, kiểu 16, tiếng Nhật. Đã tổng hợp trên máy hai cách diễn cho mỗi câu và chọn tám bản WAV cho Studio. Giữ câu Iai và sáu câu diễn hiện có.

| Tình huống | Lời thử | Cách diễn và nhịp |
|---|---|---|
| A1 hoặc A2 | 「はっ！」 | Bật hơi ngắn trước đỉnh vung, tối đa một lần trong chuỗi nhẹ |
| D1 gạt thành công | 「そこっ！」 — Ngay đó! | Bật gọn từ khi xác nhận gạt. Nếu nối C1 thì cho âm cuối chạy sang thế phản |
| C1 đánh riêng | 「遅い！」 — Chậm quá! | Lạnh và dứt. Bỏ câu này nếu D1 đã lên tiếng |
| H1 | 「断つ！」 — Chém đứt! | Nén hơi khi nâng kiếm, nhả chữ trước f40 để nghe rõ cú bổ |
| J1 → J2 | 「逃がさない！」 — Đừng hòng thoát! | Tăng lực lúc bật lên, chừa đoạn hạ kiếm cho tiếng cắt |
| Lôi Giáng | 「轟け！」 — Hãy gầm vang! | Đi lên theo cú bật f191, kết trước cú bổ f231 |
| Ảnh Liệt | 「これで、終わり！」 — Đến đây là hết! | Ngắt sau vế đầu, dồn chữ cuối trước loạt trảm f195, giữ yên qua sáu nhát |
| Hỏa Luân | 「咲け！」 — Nở đi! | Giọng sáng gắt khi xoay, dứt trước f68. Thử trên cả A và B |

Mỗi chuỗi ngắn có tối đa một câu rõ lời. Ưu tiên câu kết nếu đã biết nhánh. Khi tự nối, không đoán trước hành động kế tiếp. Đo thời lượng âm thật rồi chỉnh chữ và khoảng nghỉ nếu không vừa. Khẩu hình theo mẫu giọng ở tốc độ chậm, sai lệch lúc 1× ≤1 khung theo đồng hồ clip. So với bản chỉ có SFX ở cùng độ lớn.

## 6. Kiểm và bàn giao

1. **Trước mỗi lượt** lưu bản gốc, hash, camera, chế độ bia, seed và mốc khung. So không VFX / bản hiện tại / bản sửa cùng góc. Tách hai nền, chế độ giảm chớp, góc sau lưng và góc rộng. Khi che màu vẫn phân biệt được trúng, đỡ và gạt qua hình.
2. **Hiệu năng** thử lịch sự kiện tại 30/60/120 FPS, cả khung bị bỏ qua. Đo riêng FPS thực ở 720p và 1080p cùng máy, DPR, camera. Ghi p95, khung chậm nhất, draw calls, tam giác, hạt và bộ nhớ sau 20 lần phát. Mục tiêu p95 ≤16,67 ms ở 60 FPS, ≤8,33 ms nếu nhắm 120 FPS. Giảm hạt và quầng trước khi giảm độ rõ của lưỡi.
3. **Hồi quy** dùng `npx tsc --noEmit`, các bài `tests/hiyuki-combat.mjs`, `hiyuki-twin.mjs`, `hiyuki-r1.mjs`, `hiyuki-performance.mjs`, `hiyuki-kohaku.mjs` trong cùng thư mục. Bổ sung kiểm ngón, cổ, khớp vệt, số lần phát âm và đồng bộ khi lặp, dừng, tua, đổi tốc độ. Chạy headless tắt tiếng qua khóa test, đóng tab và server khi xong.
4. **Mốc duyệt** Chủ dự án đã duyệt kế hoạch và giao tự triển khai, tự sửa lỗi cho toàn bộ phạm vi trên. Giữ bản so trước/sau và mẫu nghe riêng trong `work/hiyuki-deepdive-v1/` trên máy thực hiện. Mỗi thay đổi một commit. Không build `dist/`.
