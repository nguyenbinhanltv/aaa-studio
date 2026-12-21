# Video tham chiếu kiếm thuật HIYUKI

Phân tích các video người dùng cung cấp, dùng để dựng các bộ kiếm của [HIYUKI](../production/character/hiyuki.md). Video gốc và ảnh so sánh chỉ nằm trên máy, không vào git hay tài sản của Studio. Chuyển động, hiệu ứng và âm của HIYUKI là bản dựng mới bám nhịp và bố cục, không chép hình hay âm của video.

## Quy ước và giới hạn

- **F** là khung của video gốc, F0 là hình đầu; khoảng ghi cả hai đầu. **f** là khung trên clip của HIYUKI. Khung clip = F nguồn trừ khung đầu đoạn.
- Độ sáng đo trên ảnh thu nhỏ: đếm pixel có kênh vượt ngưỡng (ngưỡng ghi trong script đo của từng bộ). Số này gồm cả sàn, trang phục và chớp toàn màn hình: chỉ so trong cùng một cảnh, không coi là diện tích lưỡi, vùng sát thương hay chi phí GPU. Đỉnh sáng, đỉnh âm và lúc chạm có thể lệch nhau.
- Tư thế lấy bằng MediaPipe Pose Landmarker Heavy chạy cục bộ (vai, hông đạt visibility 0,55; cổ tay, cổ chân 0,60). Pha vung, bay và đáp thường không đạt ngưỡng: dùng mốc đứng ở đầu và cuối để căn tỷ lệ, tự đặt khóa cho phần còn lại. Không suy độ xoắn cổ tay, độ sâu hay vị trí chuôi từ điểm 2D, không ghép các góc máy khác lượt thành một quỹ đạo 3D.
- Vệt sáng không chứng minh có sát thương, choáng hay khung bất tử. Không đặt luật chiến đấu từ đỉnh sáng.
- Phần lớn video im lặng (mẫu toàn số 0). Âm của các bộ HIYUKI là tổng hợp mới.

| Video | Mã | Hình | Dùng cho |
|---|---|---|---|
| Student 10 | GnoA5k-ktdM | 2560 × 1440, 60 fps, 2.873 khung | Lôi Giáng, Ảnh Liệt, Hỏa Luân (R1) |
| Unity Sword Slash Skill Effect | aMqSlPjJdoM | 3840 × 2160, 60 fps, 994 khung | Tinh Liên |
| Slash Sword VFX Sound Design | MMSEi_SnSlQ | 1920 × 1080, 60 fps, 360 khung, có âm | Tử Đoạn |
| UE5 Sword Slash VFX | nYz4OSqgwFs | 1728 × 1080, 30 fps, 913 khung | Hồng Nguyệt |
| Jade Guardian’s Rift Execution | PdHngb5xoW4 | 3840 × 2160, 60 fps, 3.547 khung | Ngọc Liệt |
| Unity Katana Slash | cWzdRVobGro | 2560 × 1440, 60 fps, 425 khung | Hồng Tinh |
| Water Slash | sWmOa9It3bs | 60 fps, dùng 18 s đầu | Thủy Trảm ([pipeline](../../pipelines/hiyuki-water/README.md)) |
| Cool Katana Sword Combat Animations V3 | qmX7ETjLtuo | 2560 × 1348, 60 fps | Combat: thứ tự chuyển lực |
| Cool Katana Sword Combat Animations Preview | Ss47yIYonP4 | 2560 × 1382, 60 fps | Combat: thứ tự chuyển lực |
| Epic 3D Katana Fight Animation | ymxQZRC013g | 1080 × 1920, 30 fps | Combat: khoảng dừng, phản ứng hai người |
| GhostSamurai Katana FX Skill V1 | 8uH32su3Zx8 | 1920 × 1080, 30000/1001 fps | Combat: lớp sáng của vệt |

## Student 10

Đo đủ 2.873 khung, PTS đều 1/60 s. Bảy động tác, năm nhóm hình:

| Đoạn | F nguồn | Điều cần nhìn |
|---|---|---|
| Ảnh liệt | 0–450 | Đạn dẫn, sáu vệt xuyên khung, treo rồi giáng |
| Lôi tuyến | 451–779 | Điện dưới chân chuyển thành tia nhắm hướng |
| Lục trụ | 780–1139 | Sáu chân sét quét ra ngoài |
| Địa nha | 1140–1536 | Đánh tâm, chờ, dựng vành đá |
| Hỏa luân A | 1537–1787 | Cuộn trái, lao phải, nổ dưới đất |
| Hỏa luân B | 1788–2043 | Lượt lặp để so âm |
| Lôi giáng | 2044–2459 | Chuỗi kiếm, nhảy, giáng, hồi |
| Tinh ấn | 2460–2872 | Trục giữa truyền sáng sang hai bên |

**Lôi giáng** (f = F − 2044, 416 khung). Cú chạm F2275 (f231) phải đọc được cả khi tắt cột sét; sấm và chớp lớn đến sau 7 khung, ở F2282 (f238). Phần trắng tăng gần mười lần trong 117 ms (1,33 % lên 12,91 %).

| F nguồn | f | Trên phim |
|---|---|---|
| 2044–2070 | 0–26 | Đứng bên trái, sân rộng về phải |
| 2071–2111 | 27–67 | Điện đất, chớp nhỏ F2089–2090 |
| 2112–2134 | 68–90 | Nén thấp trước cú tiến |
| 2135–2171 | 91–127 | Chéo phải, đảo F2149, trục tím F2163 |
| 2172–2234 | 128–190 | Gom điện, vòng dài F2198, giao sát đất F2206 |
| 2235–2258 | 191–214 | Nhảy, điện phân nhánh F2249 |
| 2259–2274 | 215–230 | Sao ở đỉnh, khoảng trống rồi cung cong F2273 |
| 2275–2281 | 231–237 | Sét chạm nền trước khi bùng |
| 2282–2327 | 238–283 | Trụ trắng, hồ điện, mảnh vỡ |
| 2328–2459 | 284–415 | Bước về trái, hồi thế, dư vệt tối |

**Ảnh liệt.** Sáu vệt sáng xuyên khung ở F195, 204, 212, 221, 231, 240, cách nhau 133–167 ms, trục lần lượt 135°, 17°, 54°, 72°, 89°, 107° (đo bằng Hough, chiều kim đồng hồ từ trục ngang). Để sáu nhấn trong 0,75 s không dính nhau, mỗi lưỡi sáng chỉ sống 2–3 hình. F254–285 treo cao, F288 va, F290 sáng 27 %.

**Hỏa luân.** F1544 hai cung lửa quét ngược, F1571 dựng vòng nghiêng, chạm F1605, trắng cực đại F1609, quầng rộng nhất F1616, dấu đen F1755. Lượt B (F1788–2043) trùng hình lượt A khi lệch 245 khung (sai khác RGB trung bình 1,5/255): cùng một chuyển động, hai cách phối âm. Studio giữ cả hai (A gió xoáy, B va chạm).

**Lôi tuyến, Lục trụ, Địa nha, Tinh ấn** chưa dựng. Ghi nhận chính: Lôi tuyến báo vòng F514, tia đứng F548, nạp F623–684; Lục trụ đặt sáu điểm F879, cột F882, rút F1035; Địa nha va giữa F1224, vành ngoài nở F1316 (trễ 92 khung, cần hai hình cảnh báo riêng); Tinh ấn sáng rất nhẹ (cao nhất 2,54 %), tín hiệu chính là độ mảnh và nhịp quay.

Đo lại: `pipelines/hiyuki-student10/` (`measure.py`, `pose.py`, `score.py`, `publish.py`), đầu ra ở `work/vfx-ref/hiyuki/student10`.

## Tinh Liên, Tử Đoạn, Hồng Nguyệt

**Tinh Liên** (60 fps). F0–339 là góc chính, F340–652 góc cố định, từ F653 là bảng kỹ thuật. Độ lệch giữa hai góc không đều (379 khung ở đầu, 368–370 về sau): căn theo từng mốc. Đòn đầu dịch thân, chuỗi sau F170 phát từ các điểm đích đã lưu. Chớp đảo sắc F153–169.

| Khoảng | Mốc xem | Pha |
|---|---|---|
| F0–21 | F20 | Dồn lực, ba mục tiêu trên sàn |
| F22–32 | F30 | Lao tới mục tiêu giữa |
| F33–42 | F36 | Va chạm trên cao |
| F43–64 | F51 | Vòng co |
| F65–77 | F74 | Đổi mục tiêu |
| F78–93 | F88 | Trở về tiền cảnh |
| F94–100 | F99 | Hãm đà, quét sát sàn |
| F101–152 | F136 | Cận cảnh |
| F153–169 | F158 | Chớp đảo sắc |
| F170–192 | F188 | Chuỗi đòn trễ ở các mục tiêu xa |
| F193–203 | F198 | Hai cung khóa |
| F204–210 | F204 | Bổ kết |
| F211–339 | F239 | Hồi thế |

**Tử Đoạn** (60 fps, có âm). Hất trụ, xoay trên không, nện xuống rồi để trụ rơi tự do. Trong F61–220, 94/160 hình gần như không đổi so với hình trước: giữ các thế dừng 2–3 hình, đừng coi 60 hình là 60 tư thế. F198–207 đổi đen trắng 10 hình; nhát chém, chớp và tiếng va là ba mốc riêng. Đỉnh âm lớn nhất F210, năng lượng dồn dưới 150 Hz (lõi gần 39 Hz).

| Khoảng | Mốc xem | Pha |
|---|---|---|
| F0–50 | F42 | Nâng kiếm |
| F51–65 | F61 | Nhát mở |
| F66–90 | F81 | Giữ cung |
| F91–115 | F99 | Quét trả |
| F116–131 | F120 | Cắt chéo |
| F132–150 | F149 | Nén thấp |
| F151–165 | F156 | Hất trụ |
| F166–180 | F179 | Xoay trên không |
| F181–197 | F191 | Bổ vòng |
| F198–207 | F203 | Đóng hình |
| F208–220 | F210 | Nện xuống |
| F221–262 | F247 | Dư chấn |
| F263–359 | F296 | Đứng lại |

**Hồng Nguyệt** (30 fps, mỗi khung bằng hai khung 60 Hz: F46 là f92). Ba phiên bản V01 (F0–249), V02 (F250–557), V03 (F558–912), mỗi bản hai lượt cùng nhịp. Dùng một rig và ba bộ tham số (màu, độ rách, hướng tia, độ ngân); số tia biến thiên ngay trong một phiên bản.

| Nhãn | Lượt | Xiên | Dựng | Ngang | Thu |
|---|---:|---:|---:|---:|---:|
| V01 | 1 | 21 | 46 | 65 | 110 |
| V01 | 2 | 147 | 172 | 190 | 235 |
| V02 | 1 | 284 | 308 | 327 | 370 |
| V02 | 2 | 438 | 463 | 481 | 524 |
| V03 | 1 | 622 | 647 | 665 | 708 |
| V03 | 2 | 775 | 800 | 818 | 864 |

Đo lại và đối chiếu: `pipelines/hiyuki-twin/` (`slash_pose.py`, `compare.py`, `revision.py`), kết quả ở `work/hiyuki-twin/<bộ>/` (`frames.csv`, `peaks.csv`). Lần đối chiếu cuối: trong 30 cửa sổ đo của `peaks.csv`, cả 30 đỉnh sáng trùng khung; hình dạng, độ rộng và vị trí vùng sáng vẫn khác.

## Ngọc Liệt và Hồng Tinh

Tiêu đề các đoạn dưới đây là tên đoạn con trong Studio: `pipelines/hiyuki-twin/studio.mjs` đọc chúng. Giữ đúng dạng `### <mã> · <tên> · F…` khi sửa.

**Ngọc Liệt.** Hai góc cận F0–144, khung đen F145, F1138, F2008 tách các lượt. Lượt chính F146–1137 (992 khung, f = F − 146); lượt hai lệch khoảng 946 khung, lượt quay chậm giãn không đều nên căn theo từng mốc. Đỉnh trắng F828 chiếm khoảng 66 % ảnh.

### J01 · Rút kiếm · F146–326

Mốc F295. Thân hạ trước khi tay phải đưa kiếm lên; tay trái khóa ở miệng vỏ.

### J02 · Vòng dựng đứng · F327–373

Mốc F339. Vệt cong lướt từ cao xuống, để lại đường thẳng rất hẹp ở mép phải.

### J03 · Quét trả · F374–423

Mốc F385. Ánh sàn bật trước, cung thứ hai kéo từ thấp lên, tia phụ ngang mặt đất ở F393 (không phải va chạm mới).

### J04 · Đâm xuyên · F424–459

Mốc F424. Đường nhọn lao xuống phải F428–436, kèm vòng khí và vết tối dưới sàn.

### J05 · Chém xiên · F460–499

Mốc F471. Vệt từ trên trái xuống dưới phải; phần đen dày còn lại khi lõi tắt.

### J06 · Vòng ngang rộng · F500–607

Mốc F500. Vòng mở vượt khung (bán kính thấy được chỉ là giới hạn dưới), hạt lơ lửng F548.

### J07 · Tụ ngọc · F608–727

Mốc F652. Hai luồng khói chéo dưới chân, hạt bay cong vào tâm.

### J08 · Phá tâm · F728–753

Mốc F729. Trắng ở tâm rồi mảnh xanh tỏa ra rìa F735.

### J09 · Quỹ đạo cầu · F754–825

Mốc F784. Nhiều cung chạy trên các mặt phẳng nghiêng quanh một tâm vẫn đọc được.

### J10 · Xé không gian · F826–885

Mốc F828. Khung trắng F826–828, đường cắt thẳng phủ màn hình, chùm tia mới F852, F873 chỉ còn nét mảnh.

### J11 · Dư chấn · F886–1137

Mốc F975. Nét tối còn trên sàn rất lâu rồi mờ dần, F1138 cắt đen.

**Hồng Tinh.** Dùng trọn F0–424, không có lượt chậm. Đổi góc máy F170 và F197 không phải bước nhảy của nhân vật. Sáu đỉnh F87, 112, 125, 134, 150, 165 cách nhau 25, 13, 9, 16, 15 khung; F204 tối hẳn rồi F209 sáng khoảng 17 %: khoảng lặng ngắn làm cú kết nổi bật.

### U01 · Nén và rút · F0–82

Mốc F64. Thế thấp, điểm hồng nhỏ ở chuôi F63–68.

### U02 · Cung mở · F83–107

Mốc F87. Dải rộng quét ngang, chớp bên trái rồi dải rỗng ở F94.

### U03 · Chéo lên · F108–120

Mốc F112. Đường dốc lên bên phải thay cung ngang.

### U04 · Cắt ngược · F121–129

Mốc F125. Tia từ trên trái xuống dưới phải cắt ngang vệt cũ.

### U05 · Vòng thấp · F130–146

Mốc F134. Cung gần ngang khi đường chéo còn sáng, cách đỉnh trước 150 ms.

### U06 · Xiên trả · F147–160

Mốc F150. Vệt xuyên lên phải, mảnh sáng tỏa từ dưới trái.

### U07 · Quét tới máy · F161–170

Mốc F165. Vành hồng áp sát máy, cỡ nhân vật đổi mạnh quanh F170.

### U08 · Ép lực lần hai · F171–205

Mốc F196. Cận cảnh hạ gối, bụi vòng, quả cầu trắng hồng trước thân; gần như tắt ở F204.

### U09 · Bổ kết · F206–220

Mốc F209. Chùm sáng mọc từ sàn F206, đỉnh F209, mảnh đặc từ F212.

### U10 · Mọc tinh thể · F221–277

Mốc F229. Mảnh hồng đứng dọc cung trước F229–248, vệt sàn còn đến F278.

### U11 · Thu kiếm · F278–324

Mốc F301. Lóe ngang sát tay F300–303 khi tra kiếm.

### U12 · Hồi thế · F325–424

Mốc F354. Thân về thế đứng, giữ yên đến hết.

## Bốn video Combat

V và P (60 fps) quyết định thứ tự chuyển lực; B (30 fps) cho khoảng dừng và phản ứng của người nhận; X (30000/1001 fps, đọc như 30 fps sẽ sớm khoảng 67 ms ở F2017) cho cách phân lớp sáng. Khi các mốc xung đột, ưu tiên bàn chân, đường lưỡi thật và xác nhận giao bia trên HIYUKI.

| Nguồn và khung | Quan sát | Dùng cho |
|---|---|---|
| V F1140–1272 | Lưỡi xuống ngang thân F1175–1179, vươn ngược F1188 chỉ sau 100 ms | A1 → A2 |
| V F1452–1614 | Xoay qua lưng, xuống gần gối, kéo lên đỉnh F1554, bổ F1572 | S1 → S2 |
| V F1800–1932 | Thân gập khoảng 333 ms sau nhát nặng, thả một tay F1890 | Khoảng hãm H1 |
| V F2382–2454 | Mở tay trái, vớt từ thấp lên cao | C1 lấy tay trái làm đối trọng |
| V F2850–2976 | Cao, thấp, cao, thấp rồi bật tiếp | J1 → J2, chỉ một lần bật lại |
| P F444–522 | Mở qua thân trong 133 ms rồi giữ hướng ngang khoảng 300 ms | A1: quét ngắn, hãm dài |
| P F522–606 | Rời sàn F540, gập F564, thấp F576–588 | J1: bật thẳng, tách lúc kiếm qua đích và lúc đáp |
| P F762–878 | Gối sát đất khoảng 600 ms | A3: thân thấp, tay đối trọng |
| B F220–321 | Đáp → chịu lực → hồi, F250–260 là 333 ms | J1 |
| B F322–387 | Hai người, vũ khí giữa hai thân F337 | D1 → C1 |
| B F388–528 | Phản ứng đầu của người nhận tách khỏi cú ngã muộn | Phản ứng bia của H1 |
| X F578–635 | Ba đỉnh lam cách 367 và 534 ms | So nhịp A1–A3 (350 và 583 ms) |
| X F2017 | Trắng 8,8 % trong một khung làm mất dáng | Giới hạn độ sáng của H1 |

Nhịp nhấn của bản âm B (đo đỉnh thay đổi phổ, F337–524): hai trung vị khoảng 175 và 347 ms. Đây là nhịp của bản đã trộn, không đủ để suy BPM hay số lần chạm.
