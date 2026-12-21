# Nghiên cứu bài viết trên X để nâng cấp kỹ năng hoạt ảnh

**Đề xuất ngày 21/12/2026 · mốc dự án `ab61dc5` · nhân vật thử HIYUKI.** Đã sàng lọc nguồn và đối chiếu với [kỹ năng hiện tại](../../.agents/skills/aaa-combat-animation/SKILL.md). Các thí nghiệm bên dưới chưa chạy. Giữ nguyên [quy trình 00–21](../../.agents/skills/aaa-combat-animation/references/workflow.md), bản diễn xuất đã duyệt và Studio.

## Câu hỏi quyết định

1. **Khi nào có thể đổi đi ↔ chạy?** Hai chiều của `walk_jog` đều đổi khi chân trái trụ. Cần biết chính xác những pha nào đã có dữ liệu và độ trễ nếu phải chờ pha phù hợp.
2. **Người xem có thấy lực đi từ đâu?** Với một cú đáp có kiếm, cần phân biệt lúc chân chống, lúc kiếm chạm và lúc chân còn lại hạ xuống, kể cả khi tắt hiệu ứng.
3. **Có đọc được từng nhát của chuỗi nhanh?** Tách nhịp của thân và kiếm khỏi các mốc âm thanh, ánh sáng. Chỉ đề xuất sửa nếu phát hiện vấn đề ở tốc độ thường.

## Chọn nguồn

Tìm bằng tiếng Anh và Nhật trên X và bản lưu chuỗi bài. Bắt đầu từ các cụm `locomotion transition coverage`, `foot contact phase`, `combat posing weight transfer`, `combo cadence anticipation`, `歩行 走行 切り替え 接地` và `剣 アニメーション 予備動作`. Ưu tiên bài của người thực hiện có mô tả kỹ thuật, hoặc bài phân tích từng tư thế có thể kiểm chứng. Tìm thêm theo tên tác giả, liên kết mã, bài tác giả tự đính chính và ví dụ phản chứng. Đếm một chuỗi là một nguồn. Dừng khi đã có phép thử phân biệt được các giả thuyết hoặc ghi rõ bằng chứng còn thiếu.

Chỉ chọn khi đủ bốn điều kiện. Xác định được tác giả và bài gốc, có nhận định kiểm chứng được, giải quyết khoảng trống cụ thể của dự án, có thể thử cục bộ trên tài sản hiện có. Loại bản đăng lại trùng, đoạn khoe thành phẩm thiếu giải thích, quảng cáo công cụ và mẹo đã có cùng phép thử trong skill. Lượt thích và độ mới không quyết định ưu tiên.

Đã đối chiếu mã bài, tác giả và ngày UTC qua dữ liệu công khai của FxTwitter. Do truy cập trực tiếp X bị hạn chế, phần chữ của các chuỗi được đọc qua Thread Reader. Các liên kết dưới đây dẫn tới cả bài gốc lẫn bản đọc. Chưa xác nhận từng khung video đính kèm. Trước khi dùng một kết luận phụ thuộc hình ảnh, phải kiểm tra được tư liệu gốc, nếu thiếu thì giữ ở mức giả thuyết.

| Ưu tiên và bài | Điều tác giả mô tả hoặc phân tích | Phần đề xuất thêm cho dự án |
|---|---|---|
| 1 · [Dan Lowe, 06/02/2019](https://x.com/danlowlows/status/1093209026563895301) · [bản đọc](https://threadreaderapp.com/thread/1093209026563895301.html) | Thu chuyển động phù hợp với đường đi thực tế, để dư chuyển động hai đầu khi dùng clip ngắn. | Lập bảng độ phủ theo chân, pha và hướng đổi tốc độ trước khi quyết định cần thêm clip nào. Giữ cách chọn clip thủ công làm mốc. |
| 2 · [Richmond Lee, 07/02/2020](https://x.com/Richmond_Lee/status/1225886892320641024) · [bản đọc](https://threadreaderapp.com/thread/1225886892320641024.html) | So dáng chân đẩy, hướng nghiêng, độ xoắn và vị trí đầu để phân tích cảm giác lực trong hai tư thế đánh. | Bổ sung cách chấm riêng chân chịu lực, hướng truyền lực và đường kiếm ở nhiều góc. Bài gốc phân tích cú đấm, cần kiểm lại khi áp dụng cho kiếm. |
| 3a · [Jason de Heras, 18/02/2021](https://x.com/jasondeheras/status/1362294053841215494) · [bản đọc](https://threadreaderapp.com/thread/1362294053841215494.html) | Phân tích khoảng cách thời gian giữa đòn, dáng chuẩn bị và nhấn nhịp kết thúc. | Đo độ phân biệt giữa các nhát khi giữ nguyên mốc dựng. Kiểm giả thuyết nhấn nhịp cuối có cần thiết cho chuỗi này hay không. |
| 3b · [Adam Turnbull, 10/04/2019](https://x.com/animturnbull/status/1116028893125677057) · [bản đọc](https://threadreaderapp.com/thread/1116028893125677057.html) | Trong ví dụ của tác giả, mẫu nhịp ổn định và dáng báo trước giúp người chơi học chuỗi. | Dùng làm đối chiếu với 3a. Kiểm khả năng đọc nhịp lặp và hướng kế tiếp. Không suy diễn từ đòn của đối thủ sang độ khó của HIYUKI. |

**Nguồn đối chứng.** [Nabe](https://x.com/nabe_ai_dev_pt/status/2134499594671366246) và [mã Gait Motion](https://github.com/na-bey/gait-motion/tree/2612fc64a7327f8a0c5cfdbe87585b9b916298c5) đã được [phân tích và đo trên HIYUKI](gait-motion.md). Dùng lại kết quả, tránh tính như một phát hiện mới.

**Tạm gác.** [Jude Morey](https://x.com/jude_morey/status/1581685116786864128) mô tả [căn vị trí hai nhân vật trước tiếp xúc](https://threadreaderapp.com/thread/1581685116786864128.html). [Cơ chế chỉnh quỹ đạo](../../.agents/skills/aaa-combat-animation/references/mechanics.md) đã có. Mở lại khi có cặp tấn công và nhận đòn được duyệt với lỗi sai cự ly. Chưa đầu tư hệ thống tìm kiếm chuyển động, huấn luyện, mô phỏng vải toàn thân hay sửa VFX trong đợt này.

## Cách thực hiện sau khi duyệt kế hoạch

### A · Lập hồ sơ bằng chứng

Với mỗi bài, ghi liên kết, tác giả, ngày, phần đã xem, ý chính, điều kiện áp dụng, một phản ví dụ, hướng dẫn tương ứng trong skill và phần còn thiếu. Phân biệt nhận xét của tác giả, số đo dự án và đề xuất mới. Kiểm tra lại tài liệu kỹ thuật hoặc mã nguồn nếu có khẳng định về thuật toán. Không suy ra bộ giải từ video. Lưu bảng đo và hình thử trong `work/`, giữ liên kết đến nguồn gốc. Chỉ đưa bài qua bước tiếp khi có tiêu chí bác bỏ rõ ràng.

### B · Thử trước trên di chuyển, bước 09 và 18–20

- Tái lập [mốc đã duyệt](gait-motion.md) bằng đúng model và gói diễn xuất. Dùng [phép kiểm hiện có](../../pipelines/hiyuki-iai/gait-check.mjs). Chạy hai lượt cùng điều kiện để biết độ dao động. Lấy mẫu hình học ở 240 Hz và kiểm phát ở 30, 60, 120 Hz.
- Đặt thời điểm yêu cầu giả lập tại 8 pha cách đều một chu kỳ cho mỗi chiều đi → chạy và chạy → đi. Ghi chân thực sự trụ, pha bay hoặc trụ đôi. Xét riêng khả năng nối bằng chân trái và phải cho từng yêu cầu. Ghi ô thiếu khi không có đoạn nối hợp lệ. Không nhân đôi dữ liệu bằng cách lật gương vì kiếm và trang phục bất đối xứng.
- So phương án chờ điểm nối đã duyệt với phương án chọn điểm nối theo pha có sẵn. Đo thời gian chờ riêng với thời gian pha trộn. Ghi số yêu cầu có đường nối, độ trễ trung vị và lớn nhất, vận tốc trượt P95 khi tì, lệch neo, xuyên sàn, vượt tầm và bước nhảy ở biên. Nếu chỉ có một đường nối thì báo thiếu độ phủ, không dựng kết quả so sánh giả.
- Mốc của đoạn phối ở 240 Hz là lệch neo tối đa 0,139 mm và xuyên sàn tối đa 0,164 mm. Đây là hai phép đo khác nhau. So lại ở cùng cửa sổ tiếp xúc, giữ pha bay và kiểm dải áo tại giây 4,67. Không áp các số này làm ngưỡng chung cho rig khác.
- **Đầu ra** gồm bảng pha, biểu đồ độ trễ và đoạn xem yếu nhất ở 1× và 0,5×. Nếu chờ điểm nối đã đủ, giữ giải pháp hiện tại. Nếu thiếu chân phải, trình đề xuất một đoạn bổ sung riêng. Chỉ sửa [gait](../../.agents/skills/aaa-combat-animation/references/gait.md) hoặc [selection](../../.agents/skills/aaa-combat-animation/references/selection.md) khi bảng pha phát hiện được trường hợp mà kiểm từng clip bỏ sót.

### C · Kiểm tư thế chịu lực, bước 11–14 và 18

Chọn [Hỏa Luân](../../pipelines/hiyuki-hoa-luan/README.md). Xem F66–74 ở 60 Hz từ góc rộng và máy quay của chiêu, tắt hiệu ứng và âm thanh. F68 chân trái chống, kiếm chạm sát sàn. F72 chân phải hạ. Chấm riêng khả năng nhận ra chân trụ, hướng thân và hướng kiếm trước khi bật lớp hiển thị khớp và quỹ đạo kiểm chứng. Không lấy hình chiếu 2D làm phép đo lực vật lý.

**Đầu ra** gồm dải ảnh cùng khung, bảng nhận định đúng, sai hoặc chưa rõ theo góc và vị trí bị che. Nếu chỉ một máy quay gây nhầm, ghi vấn đề góc nhìn. Nếu hai góc cùng khó đọc, đề xuất chỉnh một dáng trên bản sao. Bổ sung [hướng dẫn biên đạo](../../.agents/skills/aaa-combat-animation/references/direction.md) nếu phép thử phân biệt được hai nguyên nhân.

### D · Kiểm nhịp chuỗi kiếm, bước 11, 13, 15 và 18

Với [Ảnh Liệt](../../pipelines/hiyuki-anh-liet/README.md), đánh dấu sáu mốc F195, 204, 212, 221, 231 và 240. Khoảng cách lần lượt là 9, 8, 9, 10, 9 khung. Đây là mốc dựng cần đối chiếu với quỹ đạo kiếm. [R1 trong Studio](../production/character/hiyuki/r1.md) chưa gán sát thương.

Xem một lượt nguyên tốc độ để đếm nhát rồi xem các đoạn cắt xáo thứ tự, dừng trước từng mốc để dự đoán hướng. Xem chậm sau khi ghi nhận định. So với chuyển hướng thân và đường mũi kiếm. Ghi dấu hiệu đầu tiên đọc được, nhát lẫn nhau và độ chắc chắn. Ghi rõ nếu chỉ tự đánh giá. Nếu đọc được chuỗi đều, giữ nhịp. Nếu bị lẫn, thử thay đổi độ tương phản giữa các dáng trên bản sao được duyệt trước khi cân nhắc đổi thời gian.

**Đầu ra** gồm bảng nhịp, dải tư thế và kết luận giữ hoặc chỉnh. Không đổi mốc sự kiện, xử lý sát thương, điều kiện hủy đòn hay hiệu ứng. Chỉ thêm vào [quy trình xem lại](../../.agents/skills/aaa-combat-animation/references/visual-loop.md) phần đo từng nhát mà bài kiểm hướng đòn đơn hiện có chưa bao phủ.

### E · Quyết định nâng cấp sau từng bài thử

| Kết quả | Quyết định |
|---|---|
| Chỉ có nhận định từ X hoặc trùng kỹ thuật đã có | Giữ làm tham khảo, dừng ở hồ sơ nguồn. |
| Phát hiện lỗi cụ thể nhưng chỉ đúng với HIYUKI | Lưu tại hồ sơ nhân vật, ghi rõ phiên bản và điều kiện. |
| Phép thử lặp lại được, phân biệt mẫu đúng và sai, có ích trên tình huống thứ hai | Đề xuất sửa đúng tài liệu chuyên môn. Nếu tự động hóa được, thêm ca kiểm thử có chủ ý gây lỗi và ca đối chứng. |
| Bản sửa gây trượt, giật, sai mốc hoặc làm thay đổi phần đã duyệt | Hoàn nguyên ứng viên và ghi lý do loại. |

Khi sửa công cụ, chạy các bài kiểm liên quan trong `.agents/skills/aaa-combat-animation/scripts/` gồm `test-gait.mjs`, `check-motion.mjs` và `test-sampling.mjs`. Trình bảng bằng chứng, bản xem trước/sau, khung yếu nhất, phần chưa kiểm và đề xuất thay đổi cụ thể sau từng đợt. Duyệt riêng từng clip hoặc thay đổi sản xuất theo quy trình hiện hành. Việc cập nhật kỹ năng và đưa chuyển động vào Studio là hai quyết định riêng.
