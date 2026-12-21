# Hiyuki · Phân tích ba bộ kiếm thuật

Ba tên làm việc dùng để tra cứu. Mốc F0 là hình đầu. Mọi khoảng trong bảng bao gồm cả hai đầu. Các phần mô tả bàn chân, trục vai, lớp vật liệu và nguồn âm là hướng dựng cho rig Hiyuki khi chi tiết không thể nhìn thấy. Không thể khôi phục chính xác không gian 3D hoặc đồ thị shader từ phim đã kết xuất.

| Tên | Mã nguồn được cung cấp | Hình | Phạm vi chính | Âm thanh nguồn |
|---|---|---|---|---|
| Tinh Liên | aMqSlPjJdoM · Unity Sword Slash Skill Effect | 3840 × 2160 · 60 fps · 994 | F0–339 · 5,667 giây | Im lặng |
| Tử Đoạn | MMSEi_SnSlQ · Slash Sword VFX Sound Design | 1920 × 1080 · 60 fps · 360 | F0–359 · 6 giây | Có SFX |
| Hồng Nguyệt | nYz4OSqgwFs · UE5 Sword Slash VFX | 1728 × 1080 · 30 fps · 913 | F0–124 · 4,167 giây, đối chiếu thêm năm lượt | Im lặng |

## Thứ tự đề xuất

1. **Tử Đoạn** là bài kiểm tra khó nhất về đồng bộ. Hất trụ, xoay trên không, nện xuống rồi để trụ rơi tự do. Dựng trước để thử đường kiếm, âm va và giới hạn của MediaPipe trong cảnh bị che.
2. **Hồng Nguyệt** kiểm tra khả năng tái sử dụng một chuyển động với ba kiểu hiển thị. Tách vệt sát kiếm khỏi sóng bay, điểm va trên cầu và vệt cháy trên sàn.
3. **Tinh Liên** cần ba mục tiêu, đường lướt, hai góc máy, cận mặt và đòn trễ. Dựng đường chạy ở góc toàn trước, sau đó mới cắt máy. Chừa lựa chọn giảm chớp, nhất là F153–169.

## Đọc dữ liệu

Các bảng CSV ghép theo thứ tự 0, 1, 2 như bảng trên. Mỗi hàng ứng một hình nguồn. Bản xem dùng phim thu nhỏ 960 × 540 hoặc 864 × 540 đúng tỷ lệ và tốc độ nguồn. Cột sáng đếm điểm có ít nhất một kênh RGB trên 155, cột trắng yêu cầu G trên 190, R trên 188 và B trên 185. Cột màu chọn điểm sáng có chênh kênh lớn nhất và nhỏ nhất trên 40. Cột thay đổi là trung bình trị tuyệt đối chênh RGB hai hình liền nhau. Tâm sáng chuẩn hóa theo vùng đo, trống ghi −1. Tinh Liên đo 256 × 144, Tử Đoạn lấy x từ 35 đến 199 trên cùng lưới, Hồng Nguyệt lấy y từ 27 đến 134 trên lưới 256 × 160 để bỏ tiêu đề. Không so trực tiếp số pixel giữa ba bộ.

Âm gốc được giải mã 48 kHz, hai kênh. Hai tệp im lặng có toàn mẫu 0 trên cả hai kênh. Biểu đồ lấy RMS trung bình mono trên 800 mẫu mỗi hình 60 fps hoặc 1.600 mẫu mỗi hình 30 fps, sàn −120 dBFS. Đỉnh sáng, đỉnh âm và thời điểm chạm có thể khác nhau. SFX thử được tổng hợp từ nhiễu lọc, dao động thay đổi cao độ, âm kim loại và xung ngắn. Không dùng mẫu âm của video. Tệp WAV bám đúng chiều dài hình, không kéo theo phần đệm AAC. Các cue chỉ vị trí nhấn, phần gió dẫn có thể bắt đầu trước mốc.

### Giới hạn bắt chuyển động

Dùng [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/python) Heavy với chế độ video, thời gian tăng dần, cắt vùng quanh thân trên tệp gốc và nâng sáng trước suy luận. Nhóm thân cần hai vai và hai hông đạt visibility 0,55. Hai cổ tay và hai cổ chân được tính theo cặp ở ngưỡng 0,60, nằm trong hình. Đây là số hình vượt ngưỡng, vẫn có thể bắt sai vật hoặc nhầm trái phải. Ô tư thế trong CSV để trống từ F653 của Tinh Liên vì đã chuyển sang phần trình bày. Không sao chép đường tay khi bị che.

| Phạm vi | Số hình | Thân | Hai cổ tay | Hai cổ chân | Cả ba nhóm |
|---|---:|---:|---:|---:|---:|
| Tinh Liên F0–339 | 340 | 238 | 5 | 142 | 5 |
| Tinh Liên F340–652 | 313 | 103 | 0 | 11 | 0 |
| Tử Đoạn toàn phim | 360 | 191 | 45 | 51 | 45 |
| Tử Đoạn F151–208 | 58 | 29 | 0 | 0 | 0 |
| Hồng Nguyệt toàn phim | 913 | 847 | 161 | 754 | 154 |
| Hồng Nguyệt F0–124 | 125 | 112 | 0 | 89 | 0 |

**Cách dựng.** Ưu tiên hướng vai và tâm hông từ những đoạn rõ, khóa chân đang trụ và chỉnh tay bằng IK. Với đoạn xoay, đặt riêng chuôi, mũi, phía lưỡi và độ xoắn cổ tay. Dùng góc tích lũy qua một vòng để phép nội suy không tự rút về cung ngắn. Nội suy giữa hai mẫu theo thời gian, giữ quỹ đạo nhảy riêng cho hông và vật bị đánh. Dùng [BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html) cho dải lưới đi qua các cặp chuôi và mũi. Sau khi sóng rời kiếm, lưu trong hệ tọa độ sân. Khi tua lại, tính trạng thái từ khung đích và hạt giống cố định. Với âm rời, lịch [AudioBufferSourceNode.start](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start) dùng giây và điểm bắt đầu trong mẫu. Khi tua phải dừng nguồn cũ. Các mốc dưới đây lấy từ video, tài liệu kỹ thuật chỉ dùng để chọn cách triển khai.

### Đo âm Tử Đoạn

Trong F61–220 có 94/160 hình mà sai khác trung bình so với hình trước dưới 0,10 mức RGB. Quanh F198 có những thế giữ 2–3 hình. Giữ các khoảng dừng này khi chỉnh nhịp trên 60 fps. Đừng lấy 60 hình làm 60 tư thế khác nhau. F198–207 đổi đen trắng kéo dài 166,7 ms. Tách nhát chém, hình chớp và tiếng va thành ba mốc.

| Cửa sổ nguồn | Đỉnh RMS mono | dBFS | Tỷ trọng năng lượng dưới 150 Hz | Hướng phối |
|---|---:|---:|---:|---|
| F48–84 | 63 | −21,5 | 14,2% | Cạnh thép mảnh, gió ngắn |
| F90–114 | 104 | −19,7 | 23,3% | Gió đổi hướng, tăng thân dưới |
| F116–143 | 122 | −19,8 | 33,0% | Nén cú chéo, giữ khoảng nghỉ sau |
| F145–171 | 158 | −19,1 | 30,7% | Thêm cạnh sáng khi trụ bị nhấc |
| F172–180 | 176 | −28,5 | 7,8% | Hơn nửa năng lượng trên 6 kHz |
| F181–197 | 196 | −19,2 | 37,7% | Chuyển trọng lượng xuống thấp |
| F198–207 | 206 | −18,4 | 57,7% | Lực tích dưới đoạn đen trắng |
| F208–224 | 210 | −14,5 | 47,7% | Đỉnh phổ gần 39 Hz trên cả cửa sổ, giữ cả lớp trung cho loa nhỏ |
| F252–288 | 255 | −39,5 | 8,2% | Mảnh rơi và tiếng rạn |

Bảng tính phổ từ tín hiệu mono nhân cửa sổ Hann theo từng khoảng rồi lấy tỷ lệ tổng bình phương biên độ FFT. Đỉnh phổ của một cửa sổ không phải cao độ cố định cho cả chiêu.

### Tách lượt và đồng bộ

**Tinh Liên.** F0–339 là góc chính. F340–652 là góc cố định. F653 bắt đầu hình lồng và F654 hiện bảng kỹ thuật. Mốc F22→401 và F36→415 lệch 379 hình, nhưng F157→525 lệch 368 và F198→568 lệch 370. Căn cặp mốc theo từng đoạn. Đòn đầu dịch thân, chuỗi sau F170 có thể phát từ các điểm đích đã lưu. Không cho Hiyuki chạy lại đường đầu lần thứ hai.

**Hồng Nguyệt.** Nhãn đổi ở F250 và F558. Mỗi phiên bản có hai lượt diễn. Bảng ghi đỉnh diện tích sáng trong bốn cụm tương ứng. Vệt bám tay nhỏ ở cột cuối là động tác hồi. Cầu bị che không đồng nghĩa với bị phá. Có biến thiên tia ngay trong cùng phiên bản. Chỉ dùng một rig và ba bộ tham số màu, độ rách, hướng tia, độ ngân để dựng thử, chưa thể kết luận ba đồ thị gốc khác nhau thế nào.

| Nhãn | Lượt | Xiên | Dựng | Ngang | Thu |
|---|---:|---:|---:|---:|---:|
| V01 · F0–249 | 1 | 21 | 46 | 65 | 110 |
| V01 | 2 | 147 | 172 | 190 | 235 |
| V02 · F250–557 | 1 | 284 | 308 | 327 | 370 |
| V02 | 2 | 438 | 463 | 481 | 524 |
| V03 · F558–912 | 1 | 622 | 647 | 665 | 708 |
| V03 | 2 | 775 | 800 | 818 | 864 |

**Kiểm tra khi dựng.** Khớp chuôi, cạnh kiếm và chân trong góc sạch trước khi bật sáng. So lại góc nghiêng và nhìn từ trên để loại xuyên thân. Đặt mục tiêu mốc va trong một hình nguồn khi rõ, ghi riêng đoạn bị che. Khi dựng Hồng Nguyệt ở 60 fps, hình nguồn F46 là hình 92 tính từ đầu lượt thứ nhất. Kiểm tra cả tua lùi, dừng giữa vòng, bỏ qua chớp, giảm tốc, chuyển nhân vật, và tắt mọi lớp âm khi dừng. Đây là tiêu chí cho giai đoạn sản xuất.

## Tinh Liên · 60 fps

| Khoảng | Xem | Pha | Động tác | VFX | SFX |
|---|---|---|---|---|---|
| F0–21 | F20 | Dồn lực | Giữ dáng thấp sau lưng, dồn trọng lượng lên chân dẫn. Đặt ba mục tiêu trước khi cho thân lao đi. | Kiếm chỉ có phản sáng nhỏ. Giữ ba khối cầu tách nhau trên mặt sàn. | Chừa khoảng lặng để tiếng rút nổi rõ. |
| F22–32 | F30 | Lao tới | Chớp tại chỗ rồi dịch trọng tâm về mục tiêu giữa. F28 còn nhìn thấy thân thấp dưới luồng lam. | Điểm trắng F22, quạt lam F28–30, hai vệt song song nối từ vị trí cũ. Khói chân trễ hơn thân. | Chạm kim loại khô F22, gió hẹp F29, chuyển sang phải theo hướng di chuyển. |
| F33–42 | F36 | Va chạm trên cao | Hạ vai khi chạm, xoay hông theo vòng kiếm. Góc rộng F415 giúp đọc bán kính. | Cung vàng thấp và mào bọt lam ở trên, khác tâm. Tia hồng F36 nằm ở mục tiêu, không nằm ở cổ tay. | Cú trầm F36, ngân chuông F40. Không phát tiếng va cho từng đốm sáng. |
| F43–64 | F51 | Vòng co | Giảm vận tốc tiến trong lúc cổ tay đóng vòng. Kiểm tra hướng thân ở F433–445. | Thu bán kính vành cam, tắt phần trước rồi giữ khói tím. Hai đường đen giữ phương lao. | Gió quay F51, rút bớt phần cao trước lần đổi hướng. |
| F65–77 | F74 | Đổi mục tiêu | Bật ngang từ vùng tím, lướt sang phải rồi đảo hướng. Không nội suy thẳng qua cả ba đích. | Nêm trắng mở rộng F74. Đường vàng nối qua điểm sáng và tồn tại sau thân. | Gió F69 dẫn tới thép F74. Dời âm sang phải rồi kéo về trái. |
| F78–93 | F88 | Trở về tiền cảnh | Đưa thân về gần máy. Hông đi trước vai rồi hạ thấp, chân sau trượt ngắn. | Quạt trắng chuyển vàng cam. Cung rộng F82–88, tia lục sát chân, vệt nối cũ mờ dần. | Gió ngược F78, tia kim F85, hạ cao độ ở cuối vòng. |
| F94–100 | F99 | Hãm đà | Chống chân, thân gập và kiếm quét sát sàn. Dùng F485 để đặt hướng quay. | Vòng cam thấp áp sát chân, tàn đỏ phun chếch lên. Không để tàn đi theo xương sau khi bật. | Va ngắn F99, ngắt đuôi trước cảnh cận. |
| F101–152 | F136 | Cận cảnh | Máy cắt vào vai, thân nâng dần và mắt trở về phía trước. Chân bị khuất. Dùng F490–515 cho trục chân và vỏ kiếm. | Nền tối, nét cam đi sau vai. Dựng camera riêng, giữ vị trí sàn của nhân vật. | Để trống đầu cảnh, cho âm ma sát dâng sát chốt. |
| F153–169 | F158 | Chớp đảo sắc | Khóa thế tay gần thân. Không lấy cú đổi độ sáng làm vận tốc kiếm. | F153–157 lóe ngang. F158–162 đen trên trắng, F163–164 trắng trên đen, F165–168 gần tối, F169 trắng. Tách riêng lớp chớp và có chế độ giảm sáng. | Khóa thép F157 rồi để hở một nhịp trước tiếng tách tiếp theo. |
| F170–192 | F188 | Chuỗi đòn trễ | Giữ thế ở tiền cảnh trong lúc mục tiêu phía xa lần lượt nhận đòn. Kiểm tra F541–557. | Chớp xa F170, đường cong từ điểm đã lưu. F188 có nhiều tâm cùng sáng. Tách đồng hồ mục tiêu khỏi tay. | Nốt kim F170, 179, 187 pan theo đích. Giữ mỗi tiếng ngắn. |
| F193–203 | F198 | Hai cung khóa | Duy trì chân trụ. Cú kết đọc được nhờ quỹ đạo hai bên thay vì thêm vòng xoay thân. | Hai cung lớn giao nhau. F568 ở góc cố định cho thấy rõ cặp vòng đối xứng và hai đường chéo. | Hai lớp gió F194 và 198 dẫn vào âm trầm, cho lõi giữa còn chỗ. |
| F204–210 | F204 | Bổ kết | Vai thả xuống sau va. Không xoay thêm nhân vật theo đường rơi của tia. | Tia rơi, dấu chéo trên sàn và bụi ở mục tiêu. F575–582 cho biết hướng mảnh bắn. | Lực trầm F204 và rải mảnh nhỏ dần, không lặp va ở F210. |
| F211–339 | F239 | Hồi thế | Thu tay và đứng lại. Sau F240 giữ dáng chờ đến lúc đổi camera. | Mảng sáng sụp nhanh hơn khói. Đốm nhỏ F219–239 là dư âm. | Đuôi hạt tan trên nền tĩnh. |
| F340–459 | F415 | Lượt kiểm tra góc rộng | Giữ lại để đo đường đi trên sân. F401 ứng F22, F415 ứng F36. Độ lệch khoảng 379 hình chỉ đúng phần đầu. | Đọc ba mục tiêu, độ cao mào lam và hai vệt chạy thẳng. Không tạo thêm một combo. | Bản thử lặp các cue theo góc rộng để đối chiếu. |
| F460–500 | F485 | Đường về | So F470 với đoạn F82–89, F485 với vòng hãm. Chỉnh theo vị trí thân, tránh cộng một độ lệch duy nhất. | Giữ đuôi vòng cam trên mặt sân sau khi thân đã đi qua. | Giảm độ rộng stereo khi đường về gần giữa khung. |
| F501–540 | F525 | Mốc khóa ở góc rộng | Góc rộng còn thấy chân lúc cảnh chính cắt vào mặt. Giữ mũi chân và vai nhất quán. | F525 chớp chốt. F541 mục tiêu xa bắt đầu phát sáng. | Dùng F525 làm mốc thay cho F157. |
| F541–582 | F568 | Đòn trễ ở góc rộng | F549 có một hình trắng. Căn lần lượt F557, 562, 568 theo chính các điểm va. | Đọc trái phải của hai vòng, các vệt xanh chéo và tâm của cặp cung lớn. | Đặt các nốt theo hình ở lượt này, lực kết F575. |
| F583–652 | F620 | Dọn sân | Giữ thế nghỉ và đặt lại vị trí xuất phát ở lần chạy mới. | Trả lại ba mục tiêu và ánh nền. Khung F653 bắt đầu hình lồng. | Ngừng phát khi phần đuôi đã tan. |
| F653–993 | F675 | Bảng kỹ thuật | Từ F653 trở đi là hình lồng và bảng quy trình. Loại khỏi dữ liệu chuyển động. | Dùng làm tham khảo hình dạng mây, tia nhọn và dải màu. Không lấy logo hoặc giao diện làm texture. | Không thêm hiệu ứng âm vào phần trình bày. |

## Tử Đoạn · 60 fps

| Khoảng | Xem | Pha | Động tác | VFX | SFX |
|---|---|---|---|---|---|
| F0–50 | F42 | Nâng kiếm | Thân nhỏ ở bên trái trụ. Dùng chiều cao trụ làm mốc, theo gốc kiếm, không lấy quầng tím làm mũi. | Nâng dần độ sáng sân từ đen. Ánh tím đầu tiên chỉ bám lưỡi. | Gần im đến F49. Giữ sạch nền để nghe rõ tiếng kim đầu tiên. |
| F51–65 | F61 | Nhát mở | Kiếm từ cao về ngang F57, hạ thấp tiến gần trụ F60 và quét vòng qua chân. | Vệt tím mở F61–64, mép trắng, chân vòng tối. Giữ bóng trụ nguyên vị trí. | Tiếng kim nổi từ F54, đỉnh F63. Lớp thép tới trước khi vòng mở hết. |
| F66–90 | F81 | Giữ cung | Hãm vai, đưa kiếm lên để đổi mặt phẳng. Giữ chân trước đến gần F87. | Dải thấp đi qua trước thân rồi co về một bên. Có vệt sáng phản trên nền. | Hạ âm hơn 20 dB tới F80. Không đặt một cú mới ở mỗi hình giữ. |
| F91–115 | F99 | Quét trả | Đảo cổ tay, vai đi ngược vòng trước. Không đẩy trụ đi sớm. | Vuốt cong thứ hai sáng nhất gần F99. Đầu dải dài hơn đuôi. | Đợt mới từ F93, đỉnh RMS F104. Đặt tiếng trầm sau cạnh rít. |
| F116–131 | F120 | Cắt chéo | Hạ vai qua đường chém trước, chuyển trọng lượng về chân sau. | Hai đường tím giao chữ X. Cho nhánh cũ tan khi nhánh mới xuất hiện. | Đỉnh F122, thêm tiếng va ngắn. Chừa đuôi đến F145. |
| F132–150 | F149 | Nén thấp | Co người và thu kiếm sát đất để lấy đà lên. Không xoay ngược cả thân theo vệt cũ. | Đuôi thấp tắt dần. Giữ một ít phản sáng sát chân. | Để lộ khoảng trống giữa hai cụm âm, bắt đầu gió lên F149. |
| F151–165 | F156 | Hất trụ | Duỗi chân, nâng hông và kéo chuôi từ dưới lên. Trụ bắt đầu nghiêng, nhân vật theo lên sau. | Cung tím đổi sang mặt phẳng gần đứng, đầu dải nhấc trụ. Bóng dưới đất tách khỏi vật. | Cụm F156–163, đỉnh F158. Có năng lượng cả dải trầm lẫn rìa cao. |
| F166–180 | F179 | Xoay trên không | Kéo gối, xoay vai và cổ tay quanh trục nghiêng. Trụ nằm gần ngang F175. Kiểm tra khoảng cách giữa kiếm và trụ. | Vòng chữ J mở thành ellipse F179. Giữ khoảng trống tâm để đọc thân đang bay. | Đỉnh mảnh F176 chủ yếu ở dải cao. Dẫn gió vào vòng kế. |
| F181–197 | F191 | Bổ vòng | Đầu kiếm vòng lên rồi về phía trước. Cho thân và trụ rơi theo hai đường khác nhau. | Lõi chạy quanh vòng, phần trống ở giữa chuyển sang bên phải. F193–197 vòng rơi chạm nền. | Cụm trầm tăng tới F196, bớt ngân thép. |
| F198–207 | F203 | Đóng hình | Giữ hướng bổ xuyên qua khoảng che đen. Nội suy giữa F197 và F208, khóa điểm chạm. | F198–200 vòng trắng, F201–202 đứt vành, F203–205 mở thêm nhánh, F206–207 kéo dọc. Nền đen đúng 10 hình. | Trầm nén tới F206. Không đồng nhất lúc chuyển đen với cú va mạnh nhất. |
| F208–220 | F210 | Nện xuống | Gối hấp thụ lực khi chạm. Trụ văng sang phải và nằm lại. Tay kéo qua điểm chạm. | F208 trở màu, diện tích sáng lớn nhất F209. Sóng rộng tách đôi, khe tím chạy sang phải và mảnh rơi sau. | Đỉnh RMS lớn nhất F210. Ghép lõi 39 Hz, lớp thân trung và đá vụn kéo dài. |
| F221–262 | F247 | Dư chấn | Giữ thế chùng đến khoảng F247 rồi mới nâng thân. Trụ vẫn nằm ngang. | Vòng rời hình, khe sáng giữ trên sàn, mảnh có độ trễ. F296 gần hết phát sáng. | Từ F225 giảm nhanh rồi còn tiếng mảnh nhỏ tới gần F290. |
| F263–359 | F296 | Đứng lại | Trả kiếm về bên thân, kiểm tra vị trí hai bàn chân. F318 bắt đầu tối dần. | Giữ rãnh đen khi lõi đã tắt. Cuối phim về đen. | Đuôi rất nhỏ gần F310, không tạo va chạm mới. |

## Hồng Nguyệt · 30 fps

| Khoảng | Xem | Pha | Động tác | VFX | SFX |
|---|---|---|---|---|---|
| F0–12 | F11 | V01 · Lấy đà | Giữ nhân vật bên trái, cầu phía phải. Chân trụ đặt trước khi vai nâng kiếm F11. | Ánh tím nhỏ dưới chân. Cầu lơ lửng, bóng độc lập. | Một hơi hút ngắn trước khi cạnh kiếm rời vai. |
| F13–23 | F21 | Cung xiên | Chùng gối, vai dẫn đường xiên. Đổi trọng lượng trong lúc cung đầu đi xa khỏi tay. | Lưỡi mỏng gần người, sóng lớn tách ra hướng cầu. F18 tia xiên, F21 lõi chạm. | Gió F16 và tiếng chạm F21, định vị tại cầu. |
| F24–32 | F27 | Quét ngang nối | Hạ khuỷu, quay ngang thân sang bên, giữ chân sau ổn định. | F24 tia xiên, F27 vành thấp bao quanh thân và sóng ngang tới cầu. F31 vẫn còn đầu dải ở xa. | Va phụ F26, không nhấn bằng cú kết. |
| F33–41 | F39 | Vòng đứng | Nhún gối rồi mở cung từ dưới lên. Giữ khoảng hở giữa tay và mặt. | Vệt ngắn đỏ đậm áp sát kiếm. Vành lớn xuất hiện xa hơn, điểm tiếp tuyến sáng sát sàn. | F39 gió nâng dài, hạ phần trầm trước khi hai vành gặp nhau. |
| F42–54 | F46 | Vành kép | Đẩy vai qua chân trụ. Hãm cổ tay khi sóng ngoài vẫn đang tiến. | F46 thấy đồng thời hai màng cong. Vệt chân thẳng, tia F51 ở cầu. Giữ độ trong bên trong từng màng. | Chạm kim F46, thân trầm trễ F50. Tránh nhân đôi tiếng va do có hai vành. |
| F55–62 | F61 | Đổi trục | Hạ thấp hông F58, nhả vai để quét ngang. Cầu còn ở phía xa. | Cung đứng tắt trước khi tia ngang F61 và vòng mỏng gần tay xuất hiện. | Tiếng gió thứ ba thấp và rộng. |
| F63–77 | F71 | Sóng kết | Đẩy thân về trước và giữ chân bám đất đến khi sóng rời nhân vật. | F65 tâm va dày, F69–71 quạt ngang mở rộng. Tắt dần từ biên rách, cầu lộ lại F80. | Lực kết F65, đuôi sáng F70. Hướng âm di chuyển về phải. |
| F78–102 | F90 | Hãm thế | Giữ lưng nghiêng và tay kéo sau trong một đoạn đủ dài trước lúc đứng lên. | Tắt màn sóng trước khi bắt đầu nhát thu kiếm. | Giữ khoảng nghỉ cho tiếng hồi kiếm. |
| F103–118 | F110 | Thu kiếm | Kéo tay lên F107, xoay kiếm sát người rồi hạ F114. Không thêm bước tiến. | Cung đỏ nhỏ gần chân có viền tím. Không có va mới ở cầu. | Một gió ngắn nhẹ, không thêm lõi trầm. |
| F119–249 | F147 | V01 · Lặp | Kiểm tra các mốc F147, 172, 190, 235 với F21, 46, 65, 110. Căn từng nhát. | Góc tia thay đổi khi phát lại. Giữ đường bao sóng và điểm chạm. | Lặp cùng tiết tấu, đổi nhẹ âm sắc. |
| F250–406 | F284 | V02 · Lượt một | Dùng F284 đối chiếu thế tấn F21. Không đoán một bộ xương mới chỉ vì thay nhãn. | So F308 với F46 và F327 với F65. Tia dài đổi hướng, vành đỏ sát tay đậm ở F370. | Giữ cấu trúc, đổi độ sáng lớp thép khi cần. |
| F407–557 | F463 | V02 · Lượt hai | Dùng các đỉnh F438, 463, 481, 524 để kiểm tra độ lặp. | Giữ trục cung đứng riêng với sóng ngang. Không dùng một decal phẳng cho cả hai. | Nhịp gió theo tay, tiếng chạm theo mục tiêu. |
| F558–749 | F647 | V03 · Lượt một | Căn F622, 647, 665, 708. Dùng góc tay và trục chân làm chuẩn. | Ở F647 có hai màng lớn và quầng tím tại mục tiêu. F665 tia tỏa dày. So bằng hình cùng pha. | Ưu tiên lõi trầm tại nhát ngang cuối. |
| F750–912 | F818 | V03 · Lượt hai | F775, 800, 818, 864. Đối chiếu hồi thế tới hết F912. | Giữ kết cấu hai vành và pha tan riêng. Số tia có thể biến thiên giữa các lượt. | Cho đuôi cuối tự tan trước khi lặp. |
