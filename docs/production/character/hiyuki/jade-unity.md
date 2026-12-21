# Hiyuki · Kế hoạch hai bộ katana

**Đề xuất dựng Unity trước, Jade sau.** Unity có sáu đỉnh sáng liên tiếp trong 1,30 giây rồi một cú kết riêng. Nếu đường mũi kiếm vẫn đọc được khi tắt VFX, có thể dùng cùng cách lấy mẫu cho năm nhịp đầu của Jade. Phần khó riêng của Jade là giữ rõ nhân vật giữa các vòng sáng và các vết cắt tồn tại độc lập trong không gian.

Hai bản thu **đều im lặng**. FFmpeg astats cho mức đỉnh và RMS âm vô cực trên cả hai tệp AAC gốc. Bảng dưới tách những gì nhìn thấy khỏi đề xuất dựng. Câu thoại, tiếng kiếm và nhịp lực là sáng tác mới. Chưa tạo animation, hiệu ứng hay thu giọng cho hai bộ này.

## Cách đọc số đo

- Đã giải mã **3.972 khung hình**. Cả hai nguồn 60 hình/giây, tính F0 là hình đầu. Đo trên ảnh thu nhỏ 240 × 135, kiểm tra thị giác các đoạn chuyển thế và đỉnh sáng bằng ảnh lớn hơn. Mỗi hình chỉ đếm một lần. Hình sáng là điểm ảnh có kênh lục trên 190 hoặc kênh đỏ hay lam trên 205. Biểu đồ thể hiện tỷ lệ điểm ảnh đó. Trang phục, cỡ cảnh và chớp toàn màn hình cũng thay đổi tỷ lệ này.
- Các cột F dùng đồng hồ video gốc, bao gồm hai đầu. **Mốc xem** là khung đại diện, thường là đỉnh sáng. Cần đặt sự kiện va chạm bằng quỹ đạo và mục tiêu của cảnh thử. Không tự cấp sát thương từ đỉnh sáng. Khoảng hở giữa nhân vật và tia kiếm trong một góc nhìn không xác định được độ sâu.
- Bộ đo lấy cả độ biến thiên ảnh giữa hai hình kề nhau, diện tích sắc lục và hồng, mức âm mono và thay đổi phổ. Đường dẫn tệp và kết quả riêng nằm trong gói nghiên cứu cục bộ. Không đưa khung hình gốc vào tài sản game.

## Jade Guardian’s Rift Execution · Ngọc Liệt

Nguồn PdHngb5xoW4, 3840 × 2160, 3.547 hình, 59,117 giây. Hai góc cận F0–144 giúp đọc tay giữ vỏ. Khung đen ở F145, F1138 và F2008 phân tách các lượt. **Lấy F146–1137 làm bản chính** dài 992 hình, 16,533 giây. Khung cục bộ bằng F nguồn trừ 146. Nếu cần khớp cả phần giới thiệu sẽ đặt riêng trước J01. Bản kế hoạch giữ nguyên đuôi dài để đối chiếu.

| Đặc điểm | Lượt chính | Góc thứ hai | Quay chậm |
| --- | --- | --- | --- |
| Cung đầu | 339 | 1285 | 2163 |
| Cung trả | 385 | 1330 | 2300 |
| Đâm | 424 | 1370 | 2451 |
| Chéo | 471 | 1417 | 2649 |
| Vòng ngang | 500 | 1446 | 2679 |
| Phá tâm | 729 | 1675 | 2908 |
| Chớp xé không gian | 828 | 1774 | 3207 |

Lượt hai lệch khoảng 946 hình tại các mốc này. Lượt chậm giãn không đều, từ cung đầu đến vòng ngang dài 516 hình thay vì 161, còn từ vòng ngang đến phá tâm đều là 229 hình. Đối chiếu theo từng mốc, tránh áp một tỷ lệ chậm cho cả lượt. Góc hai có chớp lớn riêng ở F1805. Giữ nó làm đối chứng khi xem lớp đường cắt, không cộng thêm cú đánh vào lượt đầu.

**Thứ tự thị giác.** Đọc hướng lưỡi ở lượt đầu. Từ F608 đọc điểm tụ ở ngực, đến F729 nhìn hướng bắn ra, rồi đọc các cung bao quanh. Đỉnh trắng F828 chiếm khoảng 65,7% ảnh đo. Giữ một bản tham chiếu có chớp ngắn, một bản dịu hơn dùng để thử trong game. Sau F885 chỉ giữ nét tối bám sàn và dáng kết.

### J01 · Rút kiếm · F146–326

**Mốc xem F295.** Sau hai cảnh cận, nhân vật nhỏ trong góc cao. Thân hạ trước khi tay phải đưa kiếm lên.

- **Animation** — Tách động tác rút khỏi cú chém. Khóa tay trái ở miệng vỏ, mở hông rồi mới nhấc khuỷu.
- **VFX** — Chỉ gợi ánh lưỡi. Giữ nền tối để lần lên màu đầu có lực.
- **SFX** — F223 vải căng, F237 trượt thép, F315 siết chân.

### J02 · Vòng dựng đứng · F327–373

**Mốc xem F339.** Ánh xanh xuất hiện bên phải F327. Vệt cong lướt từ cao xuống và để lại đường thẳng rất hẹp ở mép phải.

- **Animation** — Dẫn bằng vai, gập gối trước, mũi kiếm qua đỉnh rồi hãm ở hông. So F2153–2183.
- **VFX** — Tách dải bám kiếm khỏi tia dọc đứng yên. Phần đuôi đầu đen mỏng, viền sáng tắt sau thân dải.
- **SFX** — F327 gió hút, F335 lướt cao, F339 tiếng thép sáng.

### J03 · Quét trả · F374–423

**Mốc xem F385.** Ánh sàn bật trước. Cung thứ hai kéo từ thấp lên, có một tia phụ ngang mặt đất ở F393.

- **Animation** — Đổi trọng tâm sang chân đối diện, cổ tay dẫn ngược, khuỷu không duỗi khóa. So F2258–2341.
- **VFX** — Đảo mặt cong theo đường quét. Vệt ngang tồn tại độc lập sau đỉnh. Tránh tạo thêm va chạm ở F393.
- **SFX** — F374 dậm chân, F382 gió trầm hơn, F393 tiếng rít mảnh.

### J04 · Đâm xuyên · F424–459

**Mốc xem F424.** Góc cao cho thấy đường nhọn lao xuống phải F428–436, kèm vòng khí và vết tối.

- **Animation** — Ép hông tiến trước, xoay vai dọc trục đâm, trả chân sau khi mũi dừng. So F2447–2520.
- **VFX** — Dựng lõi nhọn có chiều sâu và vòng áp lực vuông góc trục. Vết dưới sàn giữ nguyên khi đổi góc.
- **SFX** — F424 nén ngắn, F429 tiếng xuyên, F438 hơi thoát.

### J05 · Chém xiên · F460–499

**Mốc xem F471.** Vệt sáng chạy từ trên trái xuống dưới phải. Phần đen dày còn lại khi lõi tắt.

- **Animation** — Nhấc tay khỏi cú đâm, đưa qua vai và xoay chéo xuống. Đối chiếu F2628–2658.
- **VFX** — Tách lõi thẳng, thân cong và bụi vàng bắn ở đầu. Hạn chế lóa mặt.
- **SFX** — F461 lấy đà, F471 chém, F480 tiếng kim loại tắt nhanh.

### J06 · Vòng ngang rộng · F500–607

**Mốc xem F500.** Vòng mở vượt khung, còn hạt lơ lửng F548. Dáng chuẩn bị đã đọc được ở F575.

- **Animation** — Một vòng xoay toàn thân, chân trụ đổi sau khi hông qua hướng kiếm. Hãm và thu tay vào tâm.
- **VFX** — Đặt tâm vòng tại điểm chém. Bán kính nhìn thấy là giới hạn dưới do bị cắt khung. Hai nét mảnh chạy sau dải chính.
- **SFX** — F500 quét rộng hai bên, F525 đuôi gió, giảm âm từ F548 cho thoại.

### J07 · Tụ ngọc · F608–727

**Mốc xem F652.** Hai luồng khói chéo cắt nhau dưới chân. Tia ngang giữ ở thân, lá sáng bay qua khi nhân vật co lên.

- **Animation** — Co gối, nhấc thân có kiểm soát, giữ cánh tay tách khỏi ngực. Mắt khóa hướng đánh. So F2788–2899.
- **VFX** — Dùng hai lớp nhiễu trượt khác tốc độ, vòng co và điểm sáng ngang. Hạt bay cong vào tâm, không phát đều.
- **SFX** — F608 ù thấp, F628 hạt tinh thể, F652 chuông ngọc, F719 ngắt nền.

### J08 · Phá tâm · F728–753

**Mốc xem F729.** Trắng ở tâm, sau đó mảnh xanh tỏa ra rìa F735. Vòng sau chưa hoàn chỉnh.

- **Animation** — Mở ngực, giãn tay, trả thân về trục đứng. So F2908 và F1675.
- **VFX** — Đổi vận tốc hạt từ hút sang phóng. Chớp lõi, quạt mảnh, xung dưới chân, hạ sáng nhanh.
- **SFX** — F728 xung ngắn, F735 mảnh vỡ, không kéo đuôi trầm sang quỹ đạo.

### J09 · Quỹ đạo cầu · F754–825

**Mốc xem F784.** Nhiều cung vàng xanh chạy trên các mặt phẳng nghiêng. Vệt sáng khi đứng khi ngang. Tâm vẫn đọc được.

- **Animation** — Ổn định gốc, chuyển thế cổ tay nhỏ. Không xoay thân theo từng vòng. So F2956–3188.
- **VFX** — Ba quỹ đạo 3D lệch pha có kiểm tra chiều sâu. Giao điểm trước sau đổi theo camera. Cho hạt rơi khỏi đuôi.
- **SFX** — F754, F784, F807 ba tiếng lướt đổi vị trí stereo, F824 rút nhanh.

### J10 · Xé không gian · F826–885

**Mốc xem F828.** Khung trắng F826–828, các đường cắt thẳng chiếm màn hình. F852 có chùm tia mới. F873 chỉ còn nét mảnh.

- **Animation** — Giật vai và khóa tư thế kết. Ghi riêng độ rung máy, không đưa rung vào xương hông.
- **VFX** — Cắt qua nhiều mặt phẳng, lõi trắng và khe tối lệch mép. Giới hạn chớp ở bản dùng trong game. So F3207, F3238, F3250.
- **SFX** — F826 vết nứt, F828 lực chính, F837 và F853 hai nhóm rạn kính lệch cao độ.

### J11 · Dư chấn · F886–1137

**Mốc xem F975.** Các nét tối còn trên sàn rất lâu rồi mất dần. Đến F1138 cắt đen.

- **Animation** — Thả vai, chống chân, thở ra rồi về thế chờ. Giữ đuôi dài ở bản so sánh.
- **VFX** — Tách vết sàn khỏi nhân vật, làm mỏng theo tuổi. Kiểm tra không còn hạt khi phát lại.
- **SFX** — F886 bụi rơi, F934 tiếng vỏ rất nhẹ, đuôi khe nứt tắt trước F1100.

## Unity Katana Slash · Hồng Tinh

Nguồn cWzdRVobGro, 2560 × 1440, 425 hình, 7,083 giây. **Giữ trọn F0–424**. Không có lượt chậm riêng. Bám vị trí tay và vỏ qua thay đổi góc máy F170 và F197, không biến thay đổi cỡ hình thành bước nhảy của nhân vật.

Các đỉnh F87 → 112 → 125 → 134 → 150 → 165 cách nhau 25, 13, 9, 16 và 15 hình. F125–134 chỉ có 9 hình. Cần ưu tiên thấy đường chéo cũ phía sau đường ngang mới. F204 có 0 điểm ảnh vượt ngưỡng, F209 có 5.503 trên 32.400, khoảng 17%. Chính khoảng lặng ngắn giúp cú kết nổi bật. Giữ F301 là một dấu chấm dứt nhỏ, khoảng 3,2% ảnh.

### U01 · Nén và rút · F0–82

**Mốc xem F64.** Nhân vật giữ thế thấp. Điểm hồng nhỏ bật ở chuôi F63–68, còn vòng mờ ở F71.

- **Animation** — Gối trước chịu lực, tay trái giữ vỏ, khóa mắt. Cho ngón cái nhả ở F62.
- **VFX** — Đặt lóe nhỏ đúng chuôi, vòng tắt trước lần mở dải. Tách thay đổi cỡ cảnh cuối pha.
- **SFX** — F28 vải, F62 chốt vỏ, F64 âm kính nhỏ.

### U02 · Cung mở · F83–107

**Mốc xem F87.** Dải rộng quét ngang mép trước. Chớp bên trái rồi dải rỗng ở F94.

- **Animation** — Bật khỏi thế nén, hông dẫn tay, chốt hướng lưỡi trước khi vệt tắt.
- **VFX** — Lõi trắng hẹp, vành hồng, đuôi tím trong. Sao va chạm ở một điểm riêng.
- **SFX** — F83 gió quét, F85 đánh ngắn, F87 lóe kính.

### U03 · Chéo lên · F108–120

**Mốc xem F112.** Đường dốc lên bên phải thay thế cung ngang, lóe thấp bên trái.

- **Animation** — Bật vai theo đường chéo từ thấp lên, vặn hông ngược lần đầu.
- **VFX** — Nghiêng mặt phẳng dải, giữ nhánh thẳng thêm vài khung sau đỉnh.
- **SFX** — F108 gió, F112 sắc thép bên trái.

### U04 · Cắt ngược · F121–129

**Mốc xem F125.** Tia từ trên trái xuống dưới phải cắt ngang vệt cũ.

- **Animation** — Xoay cẳng tay khi khuỷu thu vào, không đặt lại dáng giữa hai nhát.
- **VFX** — Giữ đuôi lần trước đủ mỏng để đọc dấu giao nhau. Tách mảnh theo hướng chém.
- **SFX** — F121 lướt ngắn, F125 điểm gắt, bỏ đuôi trầm.

### U05 · Vòng thấp · F130–146

**Mốc xem F134.** Cung gần ngang xuất hiện khi đường chéo còn sáng. Hai đỉnh F125 và F134 cách nhau 150 ms.

- **Animation** — Chuyển trụ ngay ở F130. Dẫn vai liên tục, tránh đảo cổ tay qua lưỡi kiếm.
- **VFX** — Dải ngang quấn quanh thân. Giảm độ sáng vệt cũ ở phần giao, giữ chân trụ rõ.
- **SFX** — F130 gió thấp, F134 lực nhẹ, F140 đuôi mảnh.

### U06 · Xiên trả · F147–160

**Mốc xem F150.** Vệt xuyên lên phải, mảnh sáng tỏa từ phía dưới trái.

- **Animation** — Đẩy chân sau, siết bụng và kéo kiếm qua đường giữa.
- **VFX** — Tăng chiều dài tia, giảm bề rộng. Hạt sinh tại giao điểm thay vì đi theo bàn tay.
- **SFX** — F147 lấy gió, F150 tiếng cắt cao, F157 mảnh xa.

### U07 · Quét tới máy · F161–170

**Mốc xem F165.** Vành hồng áp sát máy. Tỷ lệ nhân vật đổi mạnh quanh F170.

- **Animation** — Hạ thấp trọng tâm, chém qua tiền cảnh rồi khép khuỷu. Chuyển máy riêng.
- **VFX** — Bù phần dải bị cắt khỏi khung bằng hình học 3D. Không suy ra bán kính từ biên ảnh.
- **SFX** — F161 gió dày, F165 tiếng chém nặng, ngắt ở F170.

### U08 · Ép lực lần hai · F171–205

**Mốc xem F196.** Cận cảnh hạ gối, bụi vòng và khối trắng hồng phía trước thân. Máy lùi lại F197. F204 gần như tắt.

- **Animation** — Đặt bàn chân trước, lùi vai rồi nén sát đầu gối. Giữ khoảng im ảnh trước cú kết.
- **VFX** — Vòng áp lực dưới chân, quả cầu tăng dần với sợi quay. Thu sáng sát F204.
- **SFX** — F175 hãm chân, F183 nén, F196 rung ngắn rồi ngắt F203–205.

### U09 · Bổ kết · F206–220

**Mốc xem F209.** Chùm sáng mọc ở sàn F206, đỉnh F209. Dải vòng rất rộng, bắt đầu thấy mảnh đặc F212.

- **Animation** — Đẩy hông và vươn kiếm qua cung cuối. Khóa bàn chân ngay sau khi chuyển trọng lượng.
- **VFX** — Phát từ sàn, quét ra vành. Sáng hồng đạt vùng phủ lớn ở F212 sau đỉnh trắng.
- **SFX** — F206 nổ đầu, F209 lực chính, F212 vỡ pha lê.

### U10 · Mọc tinh thể · F221–277

**Mốc xem F229.** Mảnh hồng đứng dọc cung trước ở F229–248. Hạ thấp ở F263, còn vệt sàn F278.

- **Animation** — Hãm tay, đứng dần lên và nhìn dọc vòng. Tránh che bàn tay bằng mảnh lớn.
- **VFX** — Dựng lăng trụ bất đối xứng theo vành, lệch thời gian mọc và rút. Giữ gốc bám sàn khi nhân vật đi.
- **SFX** — F221, F229, F246 cụm kính khác cao độ. F263 tiếng vụn mờ dần.

### U11 · Thu kiếm · F278–324

**Mốc xem F301.** Nâng chuôi, lóe ngang sát tay F300–303, hạt nhỏ tỏa rồi tắt.

- **Animation** — Đưa tay trái lên vỏ. Đo lại vị trí mũi trước khi quyết định đoạn tra kiếm bị khuất.
- **VFX** — Một sao ngang nhỏ tại điểm tay và vỏ, giảm thời gian sáng. Không thêm đòn.
- **SFX** — F294 thép trượt, F301 chốt vỏ khô, F311 chuông rất mảnh.

### U12 · Hồi thế · F325–424

**Mốc xem F354.** Thân về tư thế đứng, giữ yên tới hết đoạn.

- **Animation** — Hạ vai, thở ra và chuyển về dáng chờ của Hiyuki.
- **VFX** — Tắt hệ phát, dọn vệt sàn, kiểm tra vòng lặp sạch.
- **SFX** — F338 vải và thở nhẹ. F365 trở đi để yên.

## Voice · Kohaku tự nhiên

Giữ luồng Codex → MCP aivis_local → AivisSpeech trên máy → コハク 1.1.0 ノーマル, style 1878365376. Đây là thoại dự kiến cho Hiyuki. Bản không thoại dùng chung nhịp và hiệu ứng. Không thêm lời vào sáu nhát liên hoàn. Đo từng take trước khi khóa khớp miệng.

| Bộ | Cửa sổ ở nguồn 60 Hz | Cửa sổ MCP 30 Hz theo clip | Lời Nhật dự kiến | Sắc thái |
| --- | --- | --- | --- | --- |
| Unity | F4–55 | 2–27 | 見切った。 | Đã nhìn thấu. Bình tĩnh, nói gọn trước chốt vỏ. |
| Unity | F326–393 | 163–196 | 終わりね。 | Kết thúc rồi. Hạ giọng, tùy chọn ở đoạn hồi thế. |
| Jade | F218–303 | 36–78 | 風よ、集え。 | Gió ơi, hội tụ. Lấy hơi nhẹ trước khi nâng kiếm. |
| Jade | F550–603 | 202–228 | 砕け。 | Vỡ đi. Dứt trước khi luồng ngọc bật. |
| Jade | F914–1003 | 384–428 | 静かに眠れ。 | Hãy yên nghỉ. Nhẹ dần ở đuôi, tùy chọn. |

MCP hiện nhận hai đầu tính cả khung cuối ở 30 Hz. Đổi đồng hồ sau khi trừ đầu clip. Cắt khoảng im theo first_sample, đo kết thúc thực và giữ biên trước tiếng thép. Khởi đầu ở tốc độ 1,0 và sắc thái 1,0. Nếu tràn khung, rút lời hoặc bỏ câu phụ trước khi tăng tốc. Dùng nhịp thở, mắt và các nguyên âm có sẵn trên đầu Hiyuki. Kiểm tra môi ở góc cận, không suy đoán âm vị từ độ lớn WAV.

## Kế hoạch thực hiện và tiêu chí duyệt

1. **Khóa mốc và máy.** Dựng hai cảnh thử độc lập, giữ model Hiyuki hiện có, katana_gripR và katana_hipL. Không thay trang phục theo nhân vật gốc. Đặt các dấu trụ chân, vai, chuôi, mũi, vị trí cắt máy. Tách góc nguồn khỏi góc điện ảnh. Làm Unity U02–U07 trước, rồi U08–U12 và U01. Với Jade, làm J02–J06 trước khi ghép J07–J11 và J01.
2. **Dựng chuyển động sạch.** Chạy MediaPipe Pose Landmarker trên vùng nhân vật từng cảnh, bắt lại sau cắt máy. Dùng hông, vai, gối và cổ chân khi tin cậy. Bỏ đoạn khuất thay vì kéo khớp về gốc. Dựng tay bằng IK, đo mũi theo chiều cong kiếm, đặt khóa xoay theo cổ tay. Nội suy nhiều mẫu giữa hai hình trong đoạn F121–134 của Unity. Giữ áo tóc trễ theo hông. Xem 1× và 0,25× ở góc nguồn, bên hông và trên cao. Kiểm trượt chân dưới 1 cm trong khoảng khóa, không xuyên sàn hay đầu, không giật ở đường nối.
3. **Tách lớp VFX.** Dựng dải bằng các cặp điểm chuôi và mũi có dấu thời gian. Khi dải rời kiếm, lưu điểm trong không gian sân. Kiểm riêng lõi, vành, hạt, vết sàn, ánh phản chiếu. Unity dùng lăng trụ chung hình học nhưng thay hướng và tỷ lệ. Jade dùng quỹ đạo có chiều sâu và vết rạn tọa độ thế giới. Chụp lại khi tắt toàn bộ video gốc. So hướng cong, vị trí hai đầu, độ dày tại 25%, 50% và 75% chiều dài. Ghi riêng phần bị cắt khung.
4. **Âm thanh và diễn xuất.** Tổng hợp thủ công lớp gió theo vận tốc đầu kiếm, âm thép, lực trầm, chất liệu và tiếng thu vỏ. Unity ưu tiên rìa kính cao, Jade ưu tiên gió dài và chuông ngọc. 48 kHz stereo tương ứng 800 mẫu mỗi hình. Ghi riêng FX, thoại và mix. Đặt theo một đồng hồ, không phát lại cue khi tua. Đo đỉnh thật không quá −1 dBTP, kiểm tra chồng tiếng ở F125–134, ưu tiên độ rõ của Kohaku.
5. **Đối chiếu và xuất.** Ghép từng cặp hình theo khung nguồn. Mục tiêu ở các đoạn nhìn rõ là lệch khởi phát và đỉnh có chủ ý tối đa hai hình, sai vị trí chuôi hoặc mũi dưới 5% chiều cao nhân vật trong ảnh. Ghi riêng hình không xác định. Chạy kiểm tra 30/60/120 Hz, tua lùi, ngắt, hụt, lặp và hai hiệu ứng đồng thời. Đo p95 ở 1080p trên máy đích, mục tiêu dưới 16,7 ms ở 60 fps. Báo riêng chi phí cảnh thử và Studio nếu tích hợp sau.
6. **Bàn giao mỗi bộ.** Một GLB có clip liền và đoạn con, mã Three.js, bảng cue, WAV tách lớp, video sạch, video có tiếng, bản không thoại, trình xem 3D và trang so sánh cục bộ. Giữ độc lập với Iai, Lightning và Thủy Trảm. Các tiêu chí trên là mục tiêu sản xuất, chưa phải kết quả chạy thử hai bộ.

## Nguồn kỹ thuật

Phân tích động tác, nhịp và màu dựa trên hai tệp người dùng cung cấp. Các lựa chọn triển khai dựa trên [Pose Landmarker của Google](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/python) cho mốc cơ thể, [BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html) cho dải có lưới chỉnh sửa được, [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) cho mảnh dùng chung hình học và [Web Audio start](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start) cho lịch phát và khoảng cắt đầu. Khớp với luồng voice trong pipelines/voice/aivis/server.py và tài liệu hiyuki-kohaku-performance.md.
