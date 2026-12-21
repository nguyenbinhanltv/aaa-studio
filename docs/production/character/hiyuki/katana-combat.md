# Hiyuki · Bộ kiếm chiến đấu

**Kế hoạch đã duyệt và tích hợp Studio** | Rig HIYUKI hiện tại | 16 clip, 4 đợt | 60 Hz

Xem [hướng dẫn và kết quả tự kiểm](../../../../pipelines/hiyuki-combat/README.md). Trong Studio, mở **Hoạt ảnh → HIYUKI**, tìm **Combat** và chọn **Bài diễn liên hoàn**. Bản dựng độc lập nằm trong `work/hiyuki-combat/`. Các mục dưới đây giữ nguyên giả thuyết và tiêu chí lúc lập kế hoạch.

**Nên bắt đầu bằng một nhát quét có thể dừng giữa chuỗi.** Ở Preview, lưỡi kiếm đổi phía rất nhanh nhưng người xem vẫn nhận ra hướng vì nhân vật giữ thế sau nhát cắt. V3 cho thấy từ thế đó có thể đảo kiếm ngay mà chân trước vẫn đang chịu lực. Kết hợp hai ý này cho A1. Khi bấm tiếp, Hiyuki đánh trả theo đường chéo lên. Khi thả, cô vẫn hoàn tất động tác và về thủ. Đây là phép thử quan trọng nhất của bộ mới.

**Thay đổi từ v1.** Giữ 16 clip và bốn đợt, thêm cách kiểm nhịp, phản ứng hai người, độ lắng sau tiếp đất và tín hiệu hình cho từng nhánh. Hai video mới bổ sung bằng chứng để chỉnh cách diễn. Các pha lộn ngang, buông chuôi và vệt phóng xa vẫn nằm ngoài danh sách, vì chưa có cơ chế tương ứng và dễ che mất tư thế chính. Đọc mục 2 để truy nguồn, mục 5 để xem các thử nghiệm thay đổi quyết định nào.

## 1. Khoảng trống trong bộ hiện tại

Đối chiếu trên máy tại mốc `2a12c9b` cùng các thay đổi cục bộ đang có. Số dưới đây đọc từ file, chưa chạy thử Studio.

- [Avatar](../../../../apps/studio/avatar.ts) đặt Hiyuki ở bệ riêng, hướng +Z. GLB trên máy có một skin 138 khớp, 5 clip gồm idle, walk, cheer, wave_goodbye_01 và ue_katana_iai (9,867 s). SHA-256 của HIYUKI.glb là `06c131c7d3e6df33fb41ba932b5cb6854bc01fa1c3eb71f117844cc23960c68d`.
- [Bộ kiếm Studio](../../../../projects/studio-demo/content/characters/hiyuki-twin/index.ts) đọc năm bộ dữ liệu trên máy. Hồng Tinh 425 khoảng khung, Ngọc Liệt 992, Tử Đoạn 360, Hồng Nguyệt 250 và Tinh Liên 340. Tổng 58 đoạn con là các lát cắt của năm bài. V02 và V03 của Hồng Nguyệt dùng lại track. Tinh Liên còn có góc cận, cần kiểm camera về bệ khi đổi sang G. [Lôi Trảm](../../../../pipelines/hiyuki-lightning/README.md) có bản trình diễn riêng.
- Đã có chiêu dài, xoay, trên không và bổ kết. Còn thiếu đường đi từ thế thủ sang một nhát có thể dừng, nhát trả, kết thấp, né rồi đánh lại. Hàm `play` dừng action cũ và reset action mới. Chọn hai mục liên tiếp trong danh sách chưa chứng minh hai động tác nối được.
- Giữ nguyên clip cũ, ngoại hình, vỏ kiếm bên trái và mốc Iai. Phạm vi là thiết kế chuyển động cho Studio. Chưa đưa Hiyuki vào Phòng tập, gán phím, thay sát thương, âm thanh, VFX hay sửa rig. Các lệnh trong sơ đồ là ý định giả lập để duyệt nhịp.

## 2. Bốn nguồn và cách đọc

| Mã | MP4 người dùng cung cấp | Kích thước | Khung từ 0 | FPS | Thời lượng hình |
|---|---|---|---|---|---|
| V | Cool Katana Sword Combat Animations V3 · qmX7ETjLtuo | 2560 × 1348 | 0–3874 | 60 | 64,583 s |
| P | Cool Katana Sword Combat Animations Preview · Ss47yIYonP4 | 2560 × 1382 | 0–5123 | 60 | 85,400 s |
| B | Epic 3D Katana Fight Animation · Beat Synced Action · ymxQZRC013g | 1080 × 1920 | 0–528 | 30 | 17,633 s |
| X | GhostSamurai Katana FX Skill V1 · 8uH32su3Zx8 | 1920 × 1080 | 0–2622 | 30000/1001 | 87,521 s |

**Đồng hồ.** Đã kiểm dấu thời gian của 12.151 gói hình bằng ffprobe, tất cả bắt đầu ở 0 và đều bước trong từng nguồn. V và P trùng SHA-256 với hai file v1. **F** là khung gốc, **f** là khung Hiyuki. Thời gian tính bằng giây theo F/60 cho V và P, F/30 cho B, F × 1001/30000 cho X. So hai động tác bằng cách chọn mốc hình tương ứng rồi quy đổi chênh lệch ΔF sang 60 Hz, làm tròn một lần. X F2017 ở 67,301 s. Đọc như 30 fps sẽ sớm khoảng 67 ms, hơn bốn khung Hiyuki.

**Cách xem.** Quét toàn cảnh V, P mỗi 30 khung, B mỗi 5, X mỗi 15. Kiểm dày hơn ở các lần chuyển thế. Đo biến thiên hình B và X trên toàn thời lượng. Bảng ngoại tuyến Hiyuki-Combat-v2.html gồm 24 đoạn với 2.449 mẫu thu nhỏ, có đoạn dùng chung khung biên. Bản v1 có 11 đoạn, v2 thêm 2 đoạn V/P, 5 đoạn B và 6 đoạn X. Hình mờ, quay chậm, góc máy nghiêng hoặc cắt cảnh giới hạn độ chính xác khi suy ra tư thế. Không ghép các góc khác lượt diễn thành quỹ đạo 3D.

### V và P · Đối chiếu cơ học

**Bổ sung cho nhánh A2 → H1.** P F0–120 (0–2 s) cho thấy cách nâng lại chuôi trong không gian hẹp. F25 thấp, F45 trên đầu, F55 thấp rồi F70 lại cao. V F1800–1932 (30–32,2 s) cho thấy cái giá của nhát nặng. F1820 cao, F1830–1850 thân gập khoảng 333 ms rồi F1875 mở dần, F1890 thả một tay. Dùng P để rút ngắn đường vào từ vai phải của A2, dùng V cho khoảng hãm H1. Từ f40 đến cửa né f59 có 317 ms. Hiyuki giữ hai tay trên chuôi và chỉ nhả lực ở vai, tránh mất thế thủ khi quay về G.

| Đoạn | Quan sát được | Cách dùng |
|---|---|---|
| V 00:00–00:18,5 | Camera lướt qua nhiều mannequin, nhãn Root, Combo và Idle, đôi chỗ bị tấm trắng che. | Xem độ đa dạng của thế đứng. Không suy ra mét dịch chuyển từ ô sàn khi máy đang bay. |
| V 00:19–00:21,2 · F1140–1272 | F1158 nâng kiếm, F1175–1179 lưỡi đi xuống ngang thân, F1182 mở chân, F1188 đã vươn ngược, F1200 gần vai, F1272 trở về. | A1 → A2. Hai hình F1182 và F1188 chỉ cách 100 ms. Giữ sức bật nhưng tách quyền chọn nhát thứ hai. |
| V 00:21,3–00:24,1 | Thế cao xuất hiện lại F1290, đường thấp F1320 rồi kiếm dựng ở F1344. | Chọn cách hồi ngắn cho A1 khi không nối. Không đếm mỗi lần trở lại cùng thế là một đòn mới. |
| V 00:24,2–00:26,9 · F1452–1614 | Xoay qua lưng F1500, xuống gần gối F1518–1530, kéo lên đỉnh F1554, bổ xuống F1572. | S1 → S2. Độ nén trước khi vươn làm nhát sau nặng hơn. |
| V 00:28–00:30 · F1680–1800 | F1710–1758 giữ rất thấp, sau đó đứng lên. | So với P F810–846 để rút ngắn hồi A3. |
| V 00:30–00:39,4 và 00:39,4–00:40,9 | Nhiều lần về thế buông một tay. F2382 mở tay trái, F2394–2406 vớt từ thấp lên cao, F2454 lại hạ kiếm. | C1 lấy tay trái làm đối trọng. Không để cổ tay tự dẫn cả thân. |
| V 00:42,7–00:44,5 · F2562–2670 | F2598 chân mở, F2616 quay lưng, F2634 kiếm trên đầu, F2658 hãm ở thế rộng. | S2 dùng bước hãm. Kiểm mắt bắt lại mục tiêu trước nhát kết. |
| V 00:47,5–00:49,6 · F2850–2976 | Hình cao ở F2886, thấp F2904, lại cao F2916, thấp F2928, bật tiếp F2946. | J1 → J2. Chỉ giữ một lần bật lại, để J1 có lối dừng. |
| V 00:50–hết | Lại có bật bổ, thế kiếm cao, nhịp hạ và xoay sát đất tương tự đầu đoạn cận. | Đối chiếu độ lắng. Không cộng thêm biến thể chỉ vì demo chiếu lại. |
| P 00:00–00:06,5 · nhất là F240–390 | Sau các nhát bổ, kiếm giữ sau đầu F264–300, người cuộn trên không F312–330, gập thấp F342–366, đứng lại F390. | H1 lấy tương phản giữa giữ và nhả. Bỏ cú lộn ở bản đầu. |
| P 00:07,4–00:08,7 · F444–522 | F460 xoắn vai, F466–474 mở qua thân trong khoảng 133 ms, F474–492 giữ hướng ngang khoảng 300 ms, F510 thu lại. | A1 dùng khoảng quét ngắn và khoảng hãm dài hơn. F467–473 mờ, không dùng để khóa ngón tay. |
| P 00:08,7–00:10,1 · F522–606 | F540 đã rời sàn, F546–558 nâng kiếm, F564 gập, F576–588 thấp, F606 hồi. | J1 dùng đường bật thẳng, phân biệt mốc kiếm đi qua đích và chân đáp. |
| P 00:12,7–00:14,63 · F762–878 | F786 ngang hông, F802 mở bước, F810–846 giữ gối sát đất khoảng 600 ms, F858 đứng lên rõ. | A3 lấy thân thấp và tay đối trọng. Giữ khoảng hở cho vỏ kiếm. |
| P 00:15–00:25,3 | Lặp lại một số hình thế cao, xoay và bổ. F1458 ở cao, F1482 đã sát sàn. | Kiểm thứ tự nhịp J1, không ghép hai lần diễn thành một cú nhảy. |
| P 00:25,4–00:27,7 · F1524–1662 | F1602–1614 chân cao hơn đầu, kiếm chỉ xuống. F1626 thân lại trên không, F1644 thu thấp. | Dự phòng. Không đủ góc để kết luận dùng kiếm chống sàn. Rủi ro tóc, vỏ và cổ tay lớn. |
| P 00:28–hết | Kết thấp tái hiện, khoảng 00:30 đổi sang toàn cảnh nhiều hàng cùng diễn. | Xem dáng từ xa và sự khác biệt giữa các thế. Không lấy chi tiết bàn tay hay số hit từ cảnh này. |

### B · Đọc khoảng dừng, đối trọng và phản ứng

| Khung và giây | Bằng chứng trên hình | Quyết định cho Hiyuki |
|---|---|---|
| F0–120 · 0–4,00 | Cận người mặc xanh. F30 chuôi ngang ngực, F35 lưng xoay về máy, F70 tay tự do mở, F100 kiếm trên đầu, F105–120 giữ thế mở trong 0,50 s. Mũi và chân nhiều lần ra khỏi hình. | C1 mở tay trái **sau** khi rời chuôi f4. A3 cho tay áo đuổi sau cánh tay, giữ nhát kết thấp nhưng vẫn kịp lấy lại chuôi trước f50. Không suy tầm kiếm từ khuôn dọc. |
| F121–219 · 4,03–7,30 | Cắt sang góc cao. F181 kiếm ở eo, F186 thấy lưng, F191–196 mở rộng trụ, F206 bật người. | S1 xoay trên chân đã giảm tải. Dùng góc cao để kiểm chéo chân. S2 giữ mặt đất, chuyển sang bổ thay vì thêm cú nhảy. |
| F220–321 · 7,33–10,70 | F225 thấp, F235–245 cả thân ngang trên không, F250 hạ một chân, F260–275 mới lắng ở thế thấp. F305–321 đứng gần yên. | Lấy thứ tự đáp → chịu lực → hồi cho J1. Khoảng F250–260 là 333 ms. Nhánh J1 → J2 chỉ có 133 ms từ lần đặt chân phải f44 đến f52. Cần so hai cách hãm bên dưới. |
| F322–387 · 10,73–12,90 | Cắt sang hai người màu xám. F337 vũ khí nằm giữa hai thân, F353 tay đối diện sát chuôi, F362–380 máy nghiêng khi thân người xoay. | D1 kiểm đường kiếm đối diện có thực sự lệch khỏi mặt, rồi C1 mới vớt vào khoảng trống. Không mô phỏng bắt lưỡi hoặc suy ra đòn gạt thành công từ một góc bị khuất. |
| F388–528 · 12,93–17,60 | F410 bàn tay mở cách chuôi, F420 tay duỗi, F462 kiếm còn trên đầu, F469 đã hạ. Đến F493 người bên trái hạ rõ xuống và F505–528 giữ hình kết. | H1 tách phản ứng đầu tiên của bia khỏi phần đổ muộn. Không để tuột kiếm khỏi socket, không dùng cú ngã muộn làm mốc trúng. |

**Đo nhịp âm của B.** Giải mã AAC thành mono 44,1 kHz trên máy. Đo tổng phần tăng của biên độ phổ giữa hai cửa sổ Hann 2.048 mẫu, bước 147 mẫu. Chọn 35 đỉnh mạnh nhất cách nhau ít nhất 32 bước. Từ F337,4 đến F524,2 có 26 đỉnh, 25 khoảng. Chia tại 7 khung nguồn, hai trung vị xấp xỉ 5,25 và 10,4 khung, tương ứng **175 và 347 ms**. Đây là nhịp nhấn của bản âm thanh đã trộn, không đủ để kết luận BPM, số lần chạm hay âm nào là tiếng kiếm. Cửa sổ phân tích dài 46 ms, các mốc lẻ chỉ phục vụ đối chiếu.

**Đối chiếu có kiểm chứng.** F462 có một đỉnh khi kiếm còn giơ. F469 lưỡi đã hạ, đỉnh kế tiếp khoảng F472,2. Các đỉnh F493,2 và F503,7 vẫn xuất hiện khi hình đang kết. Trong nhánh nhanh của Hiyuki, f16 → f37 cách 350 ms, gần nhóm 347 ms. Dùng sự tương đồng này để thử cảm giác nhịp. Không khóa điều khiển hay phát thêm đòn theo nhạc. F37 → f72 cách 583 ms cho động tác hạ gối. Khi chọn H1, f37 → f87 kéo dài thành 833 ms, giúp đọc rõ nhánh nặng.

### X · Đọc ánh sáng, hướng kiếm và độ lắng

Đo trên từng khung X thu về RGB 480 × 270 bằng lọc diện tích. **Lam** là phần trăm pixel B ≥ 225, B − R ≥ 40 và G ≥ 130. **Trắng** dùng R ≥ 215, G ≥ 225, B ≥ 240. Hai mặt nạ có thể giao nhau và gồm cả sàn, bầu trời, lóe máy. Không cộng hai tỷ lệ, không xem chúng là diện tích lưỡi, bán kính sát thương hay chi phí GPU.

| Khung X · thời gian xấp xỉ | Quan sát và số đo | Ứng dụng |
|---|---|---|
| F0–404 · 0–13,48 s | Logo rồi sân ô vuông, nhiều lần sáng ngắn và về thế. F164 lam 3,04%, F168 còn 0,75%. | Dùng sàn để kiểm tương phản. Có thể thấy vùng sáng dù chưa đọc rõ hướng lưỡi. |
| F405–460 · 13,51–15,35 s | F408 cung dựng, F417 cong trên đầu, F432–444 quét rộng sát nền, F450 còn hạt. | S1 cho đuôi rời đường lưỡi, giảm sáng gần chân trụ. Không đếm các nét đồng tâm là nhiều đòn. |
| F521–556 · 17,38–18,55 s | F535 lam 0,00%, F536 lên 8,06%, F541 còn 0,31% nhưng thấy rõ cung sau 167 ms. F547 lam 6,93%, F551 còn 0,58% và đường chéo đổi hướng. | A1 và A2 cần hai đường khác hướng. Thử nét hẹp trước, không dùng độ phủ sáng làm mốc giao bia. |
| F578–635 · 19,29–21,19 s | Ba đỉnh lam F585, F596, F612 lần lượt 7,09%, 7,98%, 3,72%. Các khoảng là 367 và 534 ms. | So với 350 và 583 ms của A1–A3. Nếu căn đỉnh đầu tại f16, hai đỉnh còn lại ở f38 và f70, lệch +1 và −2 so với mốc chạm đề xuất. Đây là phép so tiết tấu, chưa chứng minh tiếp xúc. |
| F636–1139 · 21,22–38,00 s | Nhiều bài tách bằng thế đứng, các nhịp lam sít hơn ở F1049, 1063, 1074, 1095. | Chọn một cụm để đối chiếu. Không nối các lần reset thành combo. |
| F1140–1245 · 38,04–41,54 s | F1144 cung trên đầu, F1168 sát sàn, F1184 nét thẳng. F1217 lam 11,41%, F1224 nét chéo mạnh, F1232 còn hạt. | S1 → S2 đổi mặt phẳng. Kiểm đuôi cũ không che lần lên kiếm mới. |
| F1246–1665 · 41,57–55,56 s | Nét ngang lặp ở F1290 và F1365. F1545 xuất hiện vệt vươn lên, F1605 người ở cao và F1620 có nét dọc tới sàn. | Đối chiếu cách tách bay lên và rơi. Để ngoài bộ cơ bản phần đường thẳng kéo xa như đạn. |
| F1666–1728 · 55,59–57,66 s | F1678 lam 1,07%, F1693 còn 0,01%. F1698 lam 2,89%, F1701 trắng 1,21%, F1711 lam về 0,00%. | J1 tách hai pha bằng khoảng yên ở đỉnh. Tập trung nhấn đường rơi. Lần bật lên không tự tạo hit. |
| F1729–1989 · 57,69–66,37 s | Các vệt mảnh và mảnh sáng rời. F1860 nhiều mảnh chiếm tiền cảnh và sàn mờ. | Loại rung và nhòe toàn cảnh khỏi bản kiểm động tác. |
| F1990–2044 · 66,40–68,20 s | F2017 trắng 8,76%, F2018 còn 0,09%. F2023 cung vàng, F2025 cung lam, F2032 còn hạt. | Dùng F2017 làm mẫu cảnh báo mất dáng. H1 thử một màu và giữ mặt, tay cùng đích rõ trước khi tăng sáng. |
| F2045–2622 · 68,23–87,49 s | Các bài rời, ánh kéo ngang và cung hẹp, trở lại tư thế nghỉ rồi mờ dần và logo. | Xác định đoạn bỏ qua khi đo hồi, không tính phần logo vào thời lượng chiêu. |

**Kết luận từ bốn nguồn.** V và P quyết định thứ tự chuyển lực. B giúp chọn khoảng dừng và dựng người nhận. X giúp kiểm tra nét nào còn nhìn được khi hai nhát sát nhau. Khi các mốc xung đột, ưu tiên bàn chân, đường lưỡi thật và xác nhận giao bia trên Hiyuki. Chỉ căn ánh sáng và phản ứng sau đó.

## 3. Chất chuyển động

1. **Thủ gọn.** Chân phải trước, kiếm chếch khỏi đường mắt, vai thả, tay phải gần tsuba, tay trái cuối chuôi. Mắt chọn đích trước khi vai xoay.
2. **Đường kiếm có đầu và đuôi.** Chân sau đạp, hông xoay rồi ngực, khuỷu và cổ tay mới đuổi theo. Hãm bằng chân trước. Không tăng tốc đồng đều cả clip.
3. **Ba độ cao khác nhau.** A1 cắt ngang sườn, A2 vớt chéo lên vai, A3 chém xiên xuống và hạ sát gối. Giữ khoảng âm giữa cánh tay, mặt và lưỡi ở góc 3/4.
4. **Hai dấu riêng.** Khi nhát trả lên cao, chuôi dừng cạnh vai, mắt vẫn theo đích. Khi kết thấp, tay trái mở ngắn để cân rồi tìm lại chuôi, không quét xuyên vỏ.
5. **Hồi có chủ đích.** Không bấm tiếp vẫn có đoạn hãm, lấy thăng bằng và nhìn lại. Tóc và vạt áo lắng sau thân. Chỉ tra kiếm khi ra khỏi chuỗi.

## 4. Danh sách 16 clip và đường nối

ID đầy đủ dùng tiền tố **HYK_**. G là thế thủ đã tuốt kiếm, I là idle cũ có kiếm trong vỏ. N là số khoảng khung, lấy mẫu từ f0 đến fN, thời lượng N/60 giây. Chỉ G lặp. Hàng khác phát một lần, mặc định kết ở G trừ OUT. Δ là dịch chuyển gốc dự kiến tính bằng mét, +Z hướng tới đích, +X theo trục ngang của bệ. Trái/phải theo người diễn. Δ0 giữ vị trí gốc nhưng hông vẫn chuyển trọng lượng. Tầm là khoảng cách từ gốc nhân vật lúc vào đòn tới tâm bia, cần đo lại theo rig.

| Đợt · ID | Vào và công dụng | N · Δ | Nhịp chính và trụ | Tiếp xúc thử | Nối sớm hoặc hồi |
|---|---|---|---|---|---|
| 1 · G | Mở bản xem với kiếm sẵn trên tay, chờ lệnh | 120 · 0 | f0 phải trước, f60 thở ra, f120 khớp đầu | 0 | Nhận lệnh mọi lúc, giữ hai bàn chân |
| 1 · A1 | G, quét mở ở 1,25 m | 42 · +0,22 Z | Nén f8, nhả f12, phải hãm f20 | 1 ngang f16 | A2 f24, né f28, về G f42 |
| 1 · A2 | A1, đánh trả ở 1,05 m | 40 · +0,10 Z | Từ bên trái vớt lên phải, giữ chân phải, gót trái xoay f10 | 1 chéo lên f13 | A3 hoặc H1 f23, né f27, G f40 |
| 1 · A3 | A2, kết thấp ở 0,95 m | 66 · +0,08 Z | Kéo cao f12, phải chịu lực, gối trái gần sàn f32–43, đứng lên f48 | 1 xiên xuống f25 | Né f50, G f66 |
| 1 · H1 | G hoặc A2, bổ nặng ở 1,10 m | 78 · +0,15 Z | Đỉnh f16–31, chân trái đạp, phải hãm f46 | 1 dọc f40 | Né f59, G f78. Không giữ vô hạn |
| 2 · EL | G hoặc cửa né, bước trái | 32 · trái 0,55 | Trái mở f5, trụ f13, phải khép f23 | 0 | A1 f24 hoặc G f32 |
| 2 · ER | G hoặc cửa né, bước phải | 32 · phải 0,55 | Phải mở f5, trụ f13, trái khép f23, bảo vệ vỏ | 0 | A1 f24 hoặc G f32 |
| 2 · EB | G hoặc cửa né, rút tầm | 38 · −0,72 Z | Trái lùi f6, phải đạp, hãm f22 | 0 | S1 f30 nếu còn tầm, G f38 |
| 2 · D1 | G, gạt đường kiếm giả lập ở 0,9 m | 34 · 0 | Hông lùi, chân trái nhận lực f10, giữ mũi ngoài mặt | 1 lần đỡ f10–13, 0 đòn gây sát thương | C1 f17 nếu gạt trúng, hụt về G f34 |
| 2 · C1 | D1 thành công, phản ở 1,10 m | 46 · +0,20 Z | Tay trái nhả f4, chân phải nhận lực f14, bắt lại chuôi f32 | 1 vớt một tay f15 | Né f34, G f46 |
| 3 · S1 | G hoặc EB, áp sát từ 1,75 m | 52 · +0,68 Z | Bước phải f9, đổi trụ trái f18, xoay rồi hãm phải f32 | 1 vòng thấp f24 | S2 f35, né f40, G f52 |
| 3 · S2 | S1, kết vòng ở 1,10 m | 60 · +0,12 Z | Từ thấp kéo cao f15, mở bước, chân phải hãm f31 | 1 bổ chéo f26 | Né f46, G f60 |
| 3 · J1 | G, bật bổ từ 1,65 m | 68 · +0,55 Z | Hai chân đạp f12, đỉnh f28, phải đáp f44 rồi trái f47 | 1 rơi f40 | J2 f52 sau nén, né f58, G f68 |
| 3 · J2 | J1, bật lại ở 1,08 m | 58 · +0,10 Z | Bật f8, mở tay f18, chân trái đáp f35, phải ổn định f39 | 1 chéo f30 | Né f48, G f58. Không lặp lại J2 |
| 4 · IN | I, tuốt kiếm | 70 · 0 | Hông trái lùi, phải chạm chuôi f16, mũi thoát vỏ khoảng f43, chân phải mở | 0 | G f70, khóa đổi trạng thái giữa đường |
| 4 · OUT | G, thu và tra kiếm | 84 · 0 | Chân phải thu, tay trái định miệng vỏ f24, vào vỏ f36, vào khít f68 | 0 | I f84, tay phải buông sau f68 |

**Phần tự thiết kế.** V và P dẫn nhịp cho A1–A3, H1, C1, S1–S2 và J1–J2. G tổng hợp các thế sẵn sàng. EL, ER, EB, D1, IN và OUT lấp khoảng trống của Hiyuki. Không thấy đủ bằng chứng để gán luật né, gạt hay chuyển socket cho hai video V và P. B bổ sung cách diễn của cặp đấu, X bổ sung cách phân lớp hình. D1 và C1 chỉ làm sau khi có đối tác thử đường kiếm.

```text
I ── IN ── G ── A1 ── A2 ── A3
           │          └──── H1
           ├── H1
           ├── EL / ER ── A1
           ├── EB ── S1 ── S2
           ├──────── S1
           ├── D1 ── gạt trúng ── C1
           ├── J1 ── đã đáp ── J2
           └── OUT ── I
```

- Trở về G khi hết hành động, trừ OUT. Nhánh né trong bảng cho phép EL, ER hoặc EB. Không cho vào thẳng A2, A3, S2, C1 hay J2 từ G khi thử chuỗi. Vẫn xem riêng từng clip với đúng thế và vị trí bắt đầu.
- Lệnh lưu tối đa 6 khung trước mốc nối. Thử cửa nhận trực tiếp từ mốc đến hết 3 khung kế. Ví dụ A2 nhận f18–27 của A1, bắt đầu sớm nhất f24. Lệnh sớm hơn bị bỏ, lệnh muộn không tự khởi động A1 mới. Khi lệnh trùng nhau trước khi chuyển, ưu tiên né hợp lệ rồi mới tới đòn tiếp. Không đổi lại khi đã rời clip.
- A1 và A2 cho đánh tiếp cả khi hụt, không tự kéo bia về phía kiếm. Gạt hụt khóa C1. Không né trên không, không hủy lúc kiếm đi qua người hoặc đang trong vỏ. Bấm dừng trình xem luôn được. Chưa có luật dùng tài nguyên hoặc miễn thương.
- Dùng thế ra ở đúng khung nối làm đầu vào clip sau. Với H1, A1 và S1 có nhiều ngả vào, chốt chân trước và đường chuôi chung, bù thân trên tối đa 4–6 khung nếu cần. Nếu hai chân không khớp, sửa tư thế trước hoặc đề xuất đoạn nối riêng và cập nhật số clip. Không kéo chân tới đích bằng pha trộn.
- Nhánh nhanh A1 → A2 → A3 dài **113 khoảng khung (1,883 s)**, các mốc dự kiến trên đồng hồ chung f16, f37, f72. Khoảng cách 21 rồi 35 khung giữa các lần chạm tạo nhịp nhanh, nhanh, nặng. Thử thêm A1 → A2 → H1 để so nhịp cuối ở f87. Đo khoảng tiến thật tới cửa nối, không cộng cả đoạn hồi đã bị cắt.

## 5. Phép thử đầu tiên · HYK_A1

Bản nháp để duyệt lựa chọn clip. Dùng bia đứng yên trước +Z ở 1,25 m, thử thêm 0,90 m và 1,65 m. Tâm sườn theo chiều cao bia. Góc chính 3/4 sau vai, góc bên cố định và chính diện kiểm bàn tay. Tắt hiệu ứng, không rung máy. G và đầu A2 chỉ là tư thế tạm nếu chưa có bản được duyệt.

| Khung | ms | Hiyuki | Phép kiểm |
|---|---|---|---|
| 0 | 0 | Chân phải trước, hai tay giữ kiếm, mắt đã chọn sườn bia | Bắt đầu từ G, không nhảy chuôi |
| 5–8 | 83–133 | Dồn lên chân trái, đưa chuôi về bên phải, chân phải nhẹ đi | Dáng báo hướng đọc được khi thu nhỏ |
| 12 | 200 | Chân phải đặt xuống, hông mở trước vai | Đánh dấu khóa chân phải f12–28, không đẩy toàn thân sau khi đặt |
| 14–18 | 233–300 | Lưỡi đi ngang phải sang trái, tâm dự kiến f16 (267 ms) | Quét cạnh kiếm từng khoảng. Đúng một lần xác nhận trên một bia nếu thực sự giao nhau |
| 20 | 333 | Chân trước hãm, khuỷu còn mềm, lưỡi ra ngoài sườn trái | Kiểm mũi với vỏ, tay áo và đùi trái |
| 24 | 400 | Chuôi còn thấp bên trái, đủ đà trả lên | Đo A2 vào ngay, so với bản tiếp tục hồi |
| 28 | 467 | Dịch tải để chân có thể bước né | Phân biệt chân nhấc có ý thức với trượt |
| 42 | 700 | Về G ở vị trí mới | Không bật về gốc, không nhân đôi độ tiến |

Nếu trúng, bia xoay theo chiều quét từ thời điểm xác nhận, thử trễ 1–2 khung và giữ nguyên đồng hồ đòn khi so sánh. Nếu đỡ, giữ điểm gặp hai vũ khí và thử độ bật cổ tay nhỏ. Nếu hụt, tiếp tục theo quán tính, không phản ứng bia. Chưa giả định dừng hình. Nếu lưỡi trượt qua ngoài cửa f14–18, chỉnh khoảng cách và tư thế, ghi lại sai lệch trước khi đổi mốc.

### V2 · Các phép thử quyết định cách dựng

| Câu hỏi | Phương án cần so trên cùng góc máy | Dấu hiệu để chọn |
|---|---|---|
| A1 dừng có bị cụt khi nối A2? | Chạy riêng tới f42 và chạy nối f24. So với P F474–492 giữ 300 ms, A1 f16–24 chỉ có 133 ms trước nhánh. | Cả hai bản đều thấy lưỡi ra bên trái ở f20. Nếu mờ hướng, sửa đường cổ tay và tương phản nền trước khi thử lùi cửa nối. |
| A3 và H1 có khác nhau khi bỏ hiệu ứng? | Cùng điểm vào A2 f23, so A3 thấp và mở tay như B F105, H1 giữ hai tay và hãm như V F1830. | Xem hình bóng lúc chuôi rời vai, lúc qua đích và sau đó 8 khung. Nếu giống, thay đường hông và tay đối trọng. |
| D1 có thật sự mở đường cho C1? | Dựng kiếm đối diện đi chéo tới, lấy thời điểm gần nhất trong f10–13. Thử lệch đích trái, phải và gạt hụt. Góc bên để nhìn khoảng hở như B F337–353. | Chỉ nhận C1 nếu xác nhận gạt. Chậm nhất f17 mũi đối phương phải ra khỏi đường phản. Nếu còn cắt tay, sửa góc gạt hoặc đề xuất lùi f17. |
| J1 có bật lại quá sớm? | Bản cơ sở nối f52. Thử riêng f58 khi chân sau đã chịu lực lâu hơn, giữ các mốc chạm J1. Nếu thử f58, ưu tiên né khi hai lệnh trùng. | Xem nghiêng f44, 47, 52, 58 và J2 f8. Chỉ mở nhánh khi thấy cả hai chân chịu tải rồi đạp. Không kéo dài bằng giữ hình giữa không trung. |

**Lớp hình tùy chọn sau duyệt chuyển động.** Thử trên cùng take sạch. Các khoảng sau là giả thuyết A/B, không sửa thời lượng trong bảng clip.

| Cụm | Mốc thử cục bộ ở 60 Hz | Lúc dừng và tình huống hụt |
|---|---|---|
| A1 → A2 → A3 | Nét bám cạnh ở A1 f12–18, A2 f9–15, A3 f20–28. Tắt phát rồi để đuôi mờ tối đa 4 khung. | A1 hết đuôi ở f22 trước cửa nối f24. Nếu hụt vẫn có đường vung, không có chớp trên bia. |
| H1, D1 → C1 | H1 chỉ nhấn lúc hạ f35–43. D1 dùng điểm gặp hai đường kiếm khi gạt đúng. C1 chỉ phát đường vớt f10–18 sau khi chuyển clip. | Không lóe khi H1 còn trên đầu. Gạt hụt không tạo tia và không để sự kiện C1 chạy trễ. |
| S1 → S2 | S1 f18–27 giữ nét thấp, S2 f21–29 dựng nét chéo. | Đuôi S1 hết trước f35. S2 không kế thừa mẫu mũi kiếm cũ. |
| J1 → J2 | J1 để trống quanh đỉnh f28, nhấn đi xuống f35–42. J2 nếu đã vào mới quét f24–32. | Bụi chân theo mốc đáp, tách khỏi chạm bia. Không sinh chớp thứ hai khi tiếp đất. |
| G, EL, ER, EB, IN, OUT | Bản đầu chỉ thấy dáng, tay và vỏ. | Không tạo điểm trúng khi bám lại chuôi hoặc đổi socket. |

Lấy gốc, giữa và mũi sau khi giải tư thế và cập nhật ma trận thế giới. Giữ dấu kiếm cũ trong không gian thế giới. Lóe và phản ứng chỉ theo xác nhận tại điểm giao. Khi tua, tính lại các mẫu trong tuổi thọ đuôi của đúng lần phát. Khi hủy, đóng cửa va chạm và bỏ sự kiện chưa phát. So bản sạch với bản có lớp hình tại cùng khung ở 30/60/120 Hz, ghi p95 thời gian khung và phần tăng số lệnh vẽ. Nếu mất dấu mặt, bàn tay hoặc bia, giảm sáng nền trước khi rút ngắn đường kiếm.

## 6. Cách thực hiện và kiểm chứng sau khi duyệt

**Chuẩn bị.** Kiểm lại hash GLB và bản rig nguồn, kết quả duyệt biên độ khớp. Ưu tiên các thế hai tay qua đầu, khuỷu gập, chùng sâu, quỳ, xoay đủ vòng và chống chân khi đáp. Dùng bản sao để dựng tay theo tư thế quan sát và IK chân, tay phụ. Các đoạn mờ, khuất và góc toàn chỉ dẫn nhịp. Không suy ra tọa độ 3D chính xác từ một camera.

**Kiếm và bàn tay.** Dùng katana_grip.R làm gốc khi đã rút, katana_hip.L cho vỏ. Sau khi nạp qua Three.js kiểm tên katana_gripR và katana_hipL. Theo [phép đo hiện có](../../../../pipelines/hiyuki-twin/verify.mjs), điểm mũi trong hệ grip xấp xỉ (−0,00026, 0,79422, −0,16047) m. Lấy thêm điểm giữa theo độ cong thật. Đoạn thẳng từ cổ tay đến mũi chỉ để sàng lọc. Tay trái bám điểm phụ trên chuôi, thả có chủ đích rồi bắt lại. EL và ER cần kiểm riêng vì vỏ nằm bên trái.

**IN và OUT.** Avatar hiện chuyển cha của kiếm khi chọn clip. Muốn rút thật, đồng bộ tay với chuôi trước khi đổi cha, giữ biến đổi thế giới tại khung chuyển và cho vỏ lùi cùng hông để đủ tầm với. Khi tra, kiểm đầu kiếm đi qua miệng vỏ, đổi về socket hông chỉ sau khi vào hết. Tua trực tiếp tới từng phía của mốc phải ra cùng kết quả với phát từ đầu. Nếu rig thiếu biên độ, giữ G làm điểm mở và hoãn cả cặp.

**Chuyển động gốc và thời gian.** Lưu đường tiến và dấu chân ở 60 Hz. Bản xem theo đường thật cộng độ dời đúng một lần, lấy vị trí tại khung nối làm gốc kế. Chế độ tại chỗ chỉ trừ đường tiến trên mặt phẳng, giữ nhún hông và độ cao cú nhảy. Hàm `hold` hiện bù XZ theo hips cho clip thường, cần kiểm riêng để tránh xóa cả chuyển trọng lượng. Xác nhận trượt chân ở không gian thế giới của bản có dịch chuyển. Ghi sự kiện theo khung clip, xử lý mọi khoảng đã đi qua khi màn hình chạy 30 Hz, không phát lại sự kiện khi chỉ tua.

**Bàn giao theo đợt.** Duyệt riêng từng clip và phiên bản. Với A1 đi từ bảng nhịp chính thức qua tư thế chính, chuyển động thân, kiếm, nối, phản ứng, tóc áo và sửa lỗi (11–18). Chỉ mở rộng sau khi A1 đạt yêu cầu và được duyệt. Thay thế các tư thế tạm bằng G, A2 rồi kiểm lại đường nối thật. Mỗi đợt sau cần qua điều kiện của đợt trước.

| Đợt | Kết quả cần xem | Điều kiện để sang đợt sau |
|---|---|---|
| 1 · 5 clip | A1 riêng, G lặp, chuỗi ba đòn và nhánh nặng | Đọc được cả ba hướng, dừng ở A1 hoặc A2 không giật, nhát nặng có báo trước rõ |
| 2 · 5 clip | Né cả ba hướng, gạt trúng và hụt, phản kiếm một tay | Đổi trụ đúng, vỏ không xuyên người, gạt hụt không sinh phản công |
| 3 · 4 clip | Áp sát rồi xoay bổ, một lần đáp và hai lần đáp | Đích không bị mất sau lưng khi chém, hết đà mới bật lại, không bước trên không |
| 4 · 2 clip | I → IN → G → OUT → I | Không nhảy kiếm khi tua qua điểm đổi cha, không hỏng idle và Iai cũ |

**Bộ kiểm tra chung**

- Ghi hình sạch 1× và 0,5× cùng camera, thêm 0,25× khi soi lỗi. Vẽ dấu bàn chân, cổ tay, gốc, giữa và mũi kiếm, đánh dấu ±2 khung quanh tiếp xúc. Lưu khung yếu nhất, ảnh trước/sau và kết quả đo lại.
- Cảnh báo trượt trên 2 mm trong khoảng khóa chân, nhảy tóc hoặc vạt áo bất thường trên 50 mm mỗi khung, sai lệch tay phụ trên 5 mm khi đang bám. Phân biệt xoay trên mũi chân với trượt. Kiểm cả cổ tay lật, mũi xuyên đầu, vỏ, áo và sàn. Đây là ngưỡng khởi điểm, chưa có số đạt trên clip mới.
- Kiểm f17/18, f23/24, f27/28 cho A1 → A2 và f21/22, f27/28, f31/32 cho A1 → né. So không bấm, bấm dồn, hụt, bị đỡ, ngắt, tua lùi, tua trực tiếp và phát lại. Không tính đường nối với tư thế tạm là đã đạt.
- Khi tới xuất và phát thử (19–21), mở lại GLB độc lập, so với bản dựng nguồn ở cùng khung, giữ nguyên tên xương và socket. Xuất bảng sự kiện, quỹ đạo và báo cáo kèm video. Thử 30/60/120 Hz, so số lần trúng và sai số thời gian, đo thời gian khung với mục tiêu 60–120 FPS. Đo tải khi mở Hiyuki, tránh buộc các đòn cơ bản tải thêm sân, âm thanh hoặc toàn bộ hiệu ứng của chiêu dài.
- Chỉ tích hợp Studio sau duyệt riêng. Thử lại tất cả bài cũ, chuyển avatar và bật/tắt tại chỗ. Không ghi public hoặc build dist trong giai đoạn lập kế hoạch.

**Kết quả sau duyệt** · HYK_A1 chạm bia ở f16 tại 1,25 m, nối A2 ở f24 hoặc về thủ ở f42. Đã dựng đủ bốn đợt, kiểm tra trên GLB nạp lại và xuất tám bài phối hợp trong bản xem độc lập. Bia sử dụng phản ứng mô phỏng. Sau khi duyệt bản độc lập, đã tích hợp vào Studio với cùng rig, 16 clip, tám bài phối hợp và chế độ tự nối. Kiểm tra chuyển bài, tua, nối và vị trí kiếm bằng [bài kiểm thử Studio](../../../../tests/hiyuki-combat.mjs).
