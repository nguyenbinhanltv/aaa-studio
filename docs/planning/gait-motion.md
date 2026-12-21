# Nâng cấp kỹ năng animation từ Gait Motion

**Đề xuất ngày 21/12/2026 · main tại 5cecd25.** Bổ sung cho [aaa-combat-animation](../../.agents/skills/aaa-combat-animation/SKILL.md) khả năng giải thích lỗi dáng đi, đo trượt trên giày và chọn thời điểm chuyển bước. Đầu ra đầu tiên là báo cáo có thể tái lập trên bộ mẫu. Đề xuất thử sau đó trên **Xiao · Frostblade · Walk**, giữ nguyên bản đang chơi. Chưa duyệt sản xuất clip hoặc tích hợp.

## Vì sao bắt đầu từ điểm tì

Một chiếc giày có thể chạm sàn đúng từng khung hình mà vẫn rê ngang. Khi đọc lại BVH đi bộ của Nabe, mình thấy **cùng điểm ở gốc ngón trái nằm trên sàn từ F4 đến F10 nhưng lệch ngang 16,17 mm**. Bù chuyển động tiến thẳng dọc Z vẫn để lại phần lệch X đó. Đây là phép đo trên xương mẫu, chưa nói được giày của Xiao trượt bao nhiêu.

Vì thế, mỗi lần đánh giá cần trả lời riêng ba câu hỏi. Chân nào nên chịu lực theo diễn xuất? Phần nào của đế thực sự chạm sàn? Cùng điểm đó trôi bao xa so với mặt sàn khi nhân vật di chuyển? Chỉ dùng IK sau khi biết sai ở nhịp, quãng đường hay hình học đế.

## Bài viết và mã nguồn có phạm vi khác nhau

[GameSlash](https://gameslash.app/item/physiotherapist-3d-character-walk-run-anatomy-free-blender-code) giới thiệu quy trình Blender và dịch prompt từ README. [Bài gốc của Nabe](https://x.com/nabe_ai_dev_pt/status/2134499594671366246) gồm 16 mục về cách dựng và đo một nhân vật cụ thể. Đã đọc phần chữ tiếng Nhật qua [bản công khai của bài đăng](https://api.fxtwitter.com/nabe_ai_dev_pt/status/2134499594671366246). Các số trong bài là số tác giả công bố, chưa đo lại video. [Gait Motion 0.1.0](https://github.com/na-bey/gait-motion/tree/2612fc64a7327f8a0c5cfdbe87585b9b916298c5) tạo xương tổng hợp 27 khớp, chạy cục bộ bằng Python. Nếu đưa mã nguồn vào dự án, giữ [LICENSE](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/LICENSE). README tách riêng quyền đối với bài, ảnh, video và nhân vật.

| Mục của [bài viết](https://x.com/i/article/2134484442400067584) | Cách đưa vào kỹ năng |
|---|---|
| 01, 10–11 · Chu kỳ và nhịp | Đánh dấu chân trái chạm → chân phải chạm → chân trái chạm. Đọc riêng thời gian hai chân cùng trụ và cùng bay. Đánh dấu đỉnh gập gối và đỉnh đưa đùi tới trước riêng biệt. |
| 02–03 · Hông và chậu | Kiểm tâm khớp ở chính diện và nghiêng, bỏ qua viền váy. Đo chiều dài 3D mỗi bên. Tách dịch ngang, nhấp nhô, nghiêng và xoay chậu. Cho phép lệch pha giữa các đỉnh. |
| 04–05 · Thân trên | Đặt đích hướng chậu và lồng ngực, phân bổ chênh lệch theo chuỗi sống lưng có thật. Giữ hướng nhìn độc lập. Xem tay từ trước, bên và chéo để giữ khoảng hở với thân, tay áo và kiếm. |
| 06, 08–09 · Chân và giày | Đặt hướng giày, xác định điểm tì, suy ra cổ chân rồi mới giải chậu và gối. Đo góc bàn chân bằng trục chuẩn trong mặt phẳng chuyển động. Độ cong mũi giày dễ làm sai góc nếu lấy đường cổ chân → đầu ngón. |
| 07, 12–13 · Bề mặt | Nếu gối bị nhọn, so tư thế đứng, nhận trọng lượng và gập sâu từ bên và chếch sau. Tắt từng lớp hiệu chỉnh rồi kiểm trọng số và gấu váy. Chỉ nghiên cứu xương phụ hoặc biến dạng cơ khi có lỗi nhìn thấy. |
| 14–16 · Nối và kiểm | Ghép theo chân trụ chung, đo lại đế sau pha trộn. So cả vận tốc qua biên vòng. Ghi hệ trục, mốc thời gian, quy tắc nhận tiếp xúc và độ xuyên sàn riêng. |

### Đọc thuật toán trước khi chuyển sang Three.js

- [gait.py](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/gait.py) có phép tính cao độ hông, giao hai đường tròn để giải gối trong mặt phẳng và phép đọc lại góc. Hàm timing tìm ngược pha từ thời gian tích lũy của một chu kỳ thay đổi độ dài. Hai đường chuyển thân trên và thân dưới cùng đọc pha này. Các mốc 136–162 và 282–308 thuộc kịch bản 396 mẫu.
- [generate.py](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/generate.py) nội suy bậc ba các khóa đùi, gối và bàn chân, triệt tiếp tuyến tại điểm đổi chiều. Chân phải đọc lệch nửa vòng. Hàm pose tự tính cao độ từ chân dẫn và chuyển trụ, dùng đường cao độ riêng cho chạy, giới hạn tầm với rồi gọi solve_knee. Vì vậy góc CSV có thể khác khóa đầu vào. Sửa riêng hip_height sẽ không đổi BVH.
- SHARE là vị trí nội suy tích lũy giữa hai hướng. Mẫu nội suy các thành phần góc để lập ma trận thế giới rồi xuất xoay tương đối Z–Y–X. Bài gốc mô tả nội suy quaternion. Với Xiao, kiểm chuỗi Spine → Spine1 → Spine2, nội suy hướng theo chiều dài tích lũy, đổi về local qua parent đã cập nhật và giữ sai khác rest pose. Cộng cả tám tỷ lệ vào tám khớp sẽ xoắn quá mức.
- Mẫu chỉ ước tính đáy bằng gót, gốc ngón và đầu ngón. Không có mesh giày, khóa ngang, đo lực, cơ, vải hay công cụ retarget tự động. Chỉ lấy quan hệ pha và quy trình đo làm chuẩn thử. Các hệ số thẩm mỹ, độ dày giày và biên độ chậu cần hiệu chỉnh từng rig.

### Kiểm chứng độc lập trên dữ liệu xuất

Đã chạy Python 3.14.0, đạt **5/5** kiểm thử [hình học và nhịp](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/test_gait.py) cùng [tư thế](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/test_generate.py). Đã sinh và đọc lại 3 BVH cùng 3 CSV, tổng 448 mẫu ở 30 Hz. F là frame0 của CSV, Blender bắt đầu ở F + 1.

| Chỉ số | Đi bộ | Chạy nhẹ |
|---|---|---|
| Chu kỳ | 32 mẫu, 112,5 bước/phút | 20 mẫu, 180 bước/phút |
| Hai chân trụ | F0–3 và F16–19 | Không |
| Hai chân bay | Không | F8–9 và F18–19 |
| Gối trái F0 → F3 | 5,00° → 15,88° | 19,01° → 43,99° |
| Đỉnh gập trái của mẫu | F22, 61,98° | F13, 98,00° |
| Chênh Y gốc F3 trừ F0 | +1,30 mm | −20,00 mm |
| Chênh tương ứng tác giả báo cáo trên nhân vật hoàn chỉnh | khoảng +2 mm | khoảng −31 mm |

Đối chiếu các hàng MOTION theo thứ tự khớp BVH, dùng cây và hàm ma trận của mẫu để dựng lại tọa độ thế giới, tính góc từ ba tâm khớp và độ cao nhỏ nhất trong ba điểm đế. Sai khác lớn nhất so với CSV dưới 0,000006 mm và 0,000001°. Đây là kiểm tra nhất quán số học dùng chung thư viện nguồn. Với walk, tọa độ X tại khớp toe.L đi từ 111,235 tới 95,069 mm ở F4–10. Ngưỡng kiểm mẫu là độ cao dưới 0,001 cm theo test của tác giả. Khi đo mesh phải đặt ngưỡng riêng.

Ở mix, F143 thân trên đã chuyển 17,27%, thân dưới còn 0%. F150 đạt 67,43% và 48,68%. Chân phải có độ cao đáy bằng 0 trong cả 13 mẫu đang pha thân dưới, F147–153 và F290–295. Chưa có bằng chứng chân phải đứng yên theo XZ. Độ nâng 12,7 mm ở F150 trong [bài gốc](https://x.com/i/article/2134484442400067584) phụ thuộc đôi giày của tác giả.

**Bảng nhịp để đọc Walk** theo chân trái của mẫu. Với rig mới, tìm biên bằng sự kiện tiếp xúc thực tế.

| F | 0 | 1–3 | 4–10 | 11–15 | 16–19 | 20–24 | 25–27 | 28–31 |
|---|---|---|---|---|---|---|---|---|
| Pha | Chạm gót | Nhận trọng lượng | Giữa trụ | Cuối trụ | Chuẩn bị rời | Đầu vung | Giữa vung | Cuối vung |
| Quan sát | Gót | Hạ mũi | Cẳng chân tiến | Nhấc gót | Chuyển trụ | Co gối | Khoảng hở mũi | Hãm cẳng chân |

## Đối chiếu với Xiao và kỹ năng hiện tại

[Quy trình 00–21](../../.agents/skills/aaa-combat-animation/references/workflow.md) đã có bước 09 cho di chuyển. Giữ nguyên quy trình và bổ sung hướng dẫn chuyên biệt ở các điểm sau.

| Đã có | Phần cần bổ sung |
|---|---|
| [Cơ chế đặt chân](../../.agents/skills/aaa-combat-animation/references/mechanics.md) và [trace](../../.agents/skills/aaa-combat-animation/scripts/trace.mjs) đo độ lệch xa nhất từ điểm đầu mỗi lần tì | Phân biệt gót, phần trước đế và đầu ngón. Tự kiểm khoảng trụ, bay, chuyển điểm tì và trụ qua biên vòng. |
| [Studio motion](../../apps/studio/motion.ts) ước lượng vận tốc sàn bằng trung vị, cộng quãng trượt còn lại. [rigaudit](../../tools/audit/rigaudit.py) theo dõi ngón và biên vòng | Báo riêng độ lệch lớn nhất, quãng trượt tích lũy và vận tốc. Đối chiếu vận tốc ước lượng với quãng chạy thật. Trung vị có thể che sai lệch tốc độ đều trên cả hai chân. |
| [sample-glb](../../.agents/skills/aaa-combat-animation/scripts/sample-glb.mjs) đọc transform của node. [motion-kit](../../.agents/skills/aaa-combat-animation/scripts/motion-kit.mjs) có retarget, twoLink và blendRotation | Thêm điểm lệch cục bộ cho đế, kiểm lại bằng vertex đã skin. Xử lý pole thẳng hàng trước khi gọi twoLink. Dùng lại [hướng dẫn IK 3D](../../.agents/skills/aaa-combat-animation/references/procedural.md). |
| [Bản Walk dựng tay](../../pipelines/blender/qingxiao_polish.py) đã có lăn gót, giày trái phải khác nhau, chậu và ngực xoay đối ứng | Đo lại trên thân Frostblade sau khi ghép track. Giữ tay trái sau lưng và dáng kiếm của Xiao. Tránh ghi đè diễn xuất bằng tay vung đối xứng của mẫu. |

### Ba khác biệt cần thử trước khi sửa

1. **Rig được đo.** [stringblade](../../projects/studio-demo/content/vfx/stringblade.ts) điều khiển rig cũ ẩn và có cửa sổ trụ dự phòng. [frostblade](../../projects/studio-demo/content/vfx/frostblade.ts) có clip riêng, ghép thêm track diễn xuất và bỏ qua ba vòng di chuyển khi tính khoảng khóa. Ghi chú trong mã báo lần thử khóa trước làm vận tốc trượt trung vị khi chạy tăng từ 0,27 lên 0,56 m/s. Đây là số cũ, cần đo lại. Dùng kết quả trên thân hiển thị để quyết định.
2. **Pha khi vào vòng.** [team](../../projects/studio-demo/content/practice/team.ts) đặt gaitP bằng 0,5 khi chuyển đi ↔ chạy. playClip dùng p khi khởi tạo vòng mới. Đồng bộ Run_Loop với Sprint_Loop đã có riêng. Thử chuyển tại bốn pha khác nhau để kiểm xem có đổi chân trụ ngoài ý muốn hay không.
3. **Ba đồng hồ.** Đọc trực tiếp metadata sự kiện, thời điểm khóa cuối lớn nhất của hai GLB và tốc độ đích trong team. Các giá trị dưới đây giúp tái hiện thử nghiệm. Chênh thời lượng cỡ vài mili giây là giả thuyết cần kiểm qua nhiều vòng, chưa đủ để kết luận nguyên nhân trượt.

| Clip | Metadata (s) | GLB ẩn và hiển thị (s) | Tốc độ ghi trong clip (m/s) | Đích điều khiển (m/s) | Sải danh định (m/vòng) |
|---|---:|---:|---:|---:|---:|
| Walk | 1,05 | 1,05000 | 1,266 | 1,65 | 1,3293 |
| Run_Loop | 0,62 | 0,61667 | 3,985 | 4,50 | 2,4707 |
| Sprint_Loop | 0,48 | 0,48333 | 7,253 | 7,70 | 3,4814 |

Sải danh định bằng tốc độ metadata nhân thời lượng metadata. Bộ phát đã đổi tốc độ phát theo chuyển động. Khi kiểm, ghi thời gian thực của action, pha sự kiện, trọng số, tốc độ phát và quãng đường nhân vật đi được sau va chạm. SHA-256 rút gọn theo thứ tự GLB ẩn, GLB Frostblade và JSON sự kiện là FDCDFC8F8794, 4F4CC8140AAA và 9D2FE697F1F1. Chỉ đọc file ở lần nghiên cứu này, chưa đo trượt trong Phòng tập.

## Kế hoạch triển khai

Các lô dưới đây là thứ tự phát triển công cụ. Khi đi vào sản xuất, vẫn duyệt từng bước và từng clip theo quy trình hiện hành.

| Lô | Thay đổi dự kiến | Điều kiện kết thúc |
|---|---|---|
| A · Kỹ năng và mẫu chuẩn | Thêm chỉ dẫn trong SKILL.md đến tài liệu gait trong references. Liên kết từ mechanics, audit và motion-sources. Thêm trình đọc CSV + BVH và test tổng hợp trong scripts của kỹ năng. Không yêu cầu mạng hoặc Blender khi chạy test thường. | Nhận đúng hai khoảng trụ kép, hai khoảng bay, 13 mẫu chuyển thân dưới, đỉnh gối và ca lệch X. Test âm phát hiện nhầm cm/m, đảo trái phải, thiếu mẫu, chân bị kéo xuống khi đang bay. |
| B · Đo rig đích | Mở rộng bộ lấy mẫu với cấu hình tùy chọn. Giữ nguyên cấu trúc đầu vào cũ của trace. Thêm báo cáo từng chân, ảnh đồ thị điểm tì và tệp số liệu. | Mẫu đứng yên, băng chuyền đều, gót chuyển sang mũi, chân trụ xuyên biên vòng và dịch ngang có chủ ý đều cho kết quả đã biết. Test cũ vẫn đạt. |
| C · Thử Xiao, chỉ Walk | Bước 00 và 08 xác minh rig, danh sách và nhịp. Ở 09 đo bản hiện hành trước, rồi thử từng nguyên nhân trên bản sao. Đo lại sau xuất ở 19 và khi phát cô lập ở 20. | Video khớp camera trước/sau ở 1× và 0,5×, chính diện, nghiêng, góc chơi, cận đế ở khung xấu nhất. Có bảng sai số và quyết định riêng cho Walk. |
| D · Chạy và chuyển bước | Sau duyệt từng clip, lần lượt Run_Loop, Walk ↔ Run_Loop, rồi kiểm Run_Loop ↔ Sprint_Loop. Chỉ thử sửa runtime khi có bằng chứng lỗi còn sau xuất và được phép tích hợp. | Đúng chân trụ, duy trì khoảng bay có chủ đích, không trễ điều khiển, không thêm hoặc mất bước. So với bản cũ khi dừng, xoay, né, bị ngắt và vào đòn. |
| E · Mở rộng có điều kiện | Kiểm trên rig thứ hai có giày hoặc chuỗi lưng khác, đề xuất HIYUKI nếu có clip và nguồn đã duyệt. Chỉ mở rộng hiệu chỉnh bề mặt khi ảnh chỉ rõ lỗi. | Phân biệt quy tắc dùng chung với cấu hình từng đôi giày. Chưa áp tỷ lệ của Xiao lên rig thứ hai. |

### Dữ liệu và phép đo cho lô B

- Lưu mã rig, hash, clip, tần số, đơn vị mét, trục Y lên, chiều tiến và chế độ di chuyển. Mỗi chân khai báo đùi, cẳng, bàn chân, gốc ngón, vị trí gót và đầu ngón theo hệ cục bộ của xương tương ứng. Trên Xiao bắt đầu từ Left/Right + UpLeg, Leg, Foot, ToeBase. Khi thiếu xương ngón, dùng điểm ảo và ghi rõ giới hạn đo gập mũi.
- Ghi từng mẫu theo giây, pha liên tục, pha trong vòng, tư thế root, hai tâm hông, gối, cổ chân, ba điểm đế, khoảng trụ dự kiến và trạng thái quan sát. Tách nhãn dự kiến khỏi phát hiện để việc mất một bước không làm đẹp số đo. Dùng ngưỡng vào và ra khác nhau để tránh nhấp nháy. Ghi riêng độ xuyên lớn nhất và khung tương ứng.
- Với clip tại chỗ và chuyển động thẳng, cộng dịch chuyển tiến dự kiến vào XZ của điểm tì. Với runtime, lấy tọa độ thế giới sau tất cả lớp và đổi về hệ sàn. Nếu đã chứa dịch chuyển thật thì không cộng lần nữa. Thiếu vận tốc thì chỉ báo ước lượng. Khi đổi điểm tì, đóng đoạn cũ và mở đoạn mới. Khi qua biên vòng mà chân vẫn trụ, giữ cùng mốc.
- Với mỗi đoạn, báo độ lệch XZ lớn nhất so với đầu đoạn (mm), tổng chiều dài đường trượt (mm), P50/P95 vận tốc (m/s), số mẫu và phần thời gian trụ quan sát được. Một mẫu không đủ đo trượt. Đối chiếu các điểm đại diện với cụm vertex cố định ở gót và mũi sau biến dạng. Chỉ dùng điểm thấp nhất toàn đế để đo độ cao.

### Thứ tự thử trên bản sao

1. **A/B nhịp và sải.** Phát ít nhất 10 vòng với cùng đầu vào và camera, lặp lại baseline để đo dao động. So ở tốc độ tác giả và tốc độ điều khiển. Thử riêng hiệu chỉnh pha và tốc độ phát hình ảnh theo sải đo được. Giữ nguyên quãng đường gameplay. Nếu đã đạt thì dừng.
2. **Giải chân còn sai.** Từ tâm hông đã xoay và điểm tì của giày, suy ra đích cổ chân. Với chiều dài a, b và góc gập θ, khoảng cách bình phương là a² + b² + 2ab cos θ. Trừ bình phương hai độ lệch ngang rồi lấy căn để tìm chênh cao. Trừ tiếp độ lệch hông do nghiêng chậu. Nếu vượt tầm, báo sai số và chỉnh sải hoặc chậu trước. Dùng pole theo chân và giữ hướng gập trước khi gần duỗi thẳng. Không kéo dài xương.
3. **Lăn bàn chân.** Cho gót làm trụ lúc hạ mũi, để cẳng tiến khi đế phẳng, chuyển sang phần trước đế lúc nhấc gót. Giảm dần ảnh hưởng khi rời đất. Khi hai chân bay, tắt lực kéo xuống sàn. Đo lại sau pha trộn và [IK hiện có](../../packages/animation/secondary.ts), tránh giải hai lần.
4. **Nối bước.** Căn pha theo chạm trái/phải thực tế. Tìm giao các khoảng cùng trụ một chân ở hai clip, thử cả chân trái và phải. Cho ngực đổi trước, chậu và chân đổi trong giao đó. Nếu không có giao phù hợp, giữ phản hồi điều khiển tức thì và thử đoạn chuyển riêng hoặc cách làm mượt hiện tại. Không đợi nửa vòng mới nhận lệnh.
5. **So biên.** Đọc hai mẫu cuối và hai mẫu đầu, so vận tốc theo thời gian thực, kể cả bước cuối ngắn. Khi phát vòng dùng khoảng [0,T), giữ khóa kết thúc cần cho nội suy mà tránh hiển thị trùng một nhịp. Thử 30/60/120 Hz, một khung bị bỏ, tua và đặt lại.

**Tiêu chí đề xuất cho lần thử đầu.** Ở mỗi chân, P95 tốc độ trượt giảm ít nhất 30% so với baseline có lỗi và vượt độ dao động khi chạy lặp. Nếu sai số ban đầu sát độ phân giải đo, ưu tiên giữ nguyên. Độ lệch lớn nhất, xuyên sàn, bật gối và giật qua biên không xấu thêm ngoài sai số đo. So cùng khoảng trụ, giữ đủ bước và khoảng bay đã duyệt. Kiểm 0 lần đổi mốc trúng, hủy, sức mạnh, đầu vào hoặc dịch chuyển gameplay. Bất kỳ lỗi mới nào ở tay, kiếm, gấu váy hay góc chơi đều cần xem lại. Đây là mục tiêu nội bộ dự kiến, cần hiệu chuẩn bằng baseline. Nếu không đạt, bỏ riêng thay đổi thử nghiệm và giữ bản cũ.

## Lệnh và prompt dùng lại

PowerShell từ gốc dự án, Python 3.10 trở lên. Lệnh tải nguồn công khai vào thư mục riêng. Đọc mã trước khi chạy. Sau lần tải, các lệnh Python chạy ngoại tuyến.

```powershell
$study = New-Item -ItemType Directory -Path (Join-Path 'work' ('gait-' + [guid]::NewGuid()))
git clone https://github.com/na-bey/gait-motion.git "$study/source"
if ($LASTEXITCODE) { throw 'Không tải được nguồn' }
git -C "$study/source" checkout --detach 2612fc64a7327f8a0c5cfdbe87585b9b916298c5
if ($LASTEXITCODE) { throw 'Sai phiên bản' }
Push-Location "$study/source"
try {
  python -B -m unittest -v
  if ($LASTEXITCODE) { throw 'Kiểm thử lỗi' }
  python -B generate.py --out ../sample
  if ($LASTEXITCODE) { throw 'Lỗi tạo mẫu' }
  Import-Csv ../sample/mix.csv | Where-Object { [int]$_.frame0 -in 143,150,293 }
} finally { Pop-Location }
node .agents/skills/aaa-combat-animation/scripts/check-motion.mjs
node .agents/skills/aaa-combat-animation/scripts/test-sampling.mjs
```

Theo [README của Nabe](https://github.com/na-bey/gait-motion#readme), mở cảnh Blender mới ở 30 fps, nhập BVH với Scale 0,01, Forward −Z, Up Y, Start 1, Quaternion, tắt co giãn thời gian. Dữ liệu trước nhập dùng cm, +Z tiến và +X bên trái nhân vật. Xác nhận bằng tư thế và chân dẫn sau nhập trước khi đổi trục thêm lần nào.

**Prompt kiểm nguồn cho lô A**

> Dùng $aaa-combat-animation ở chế độ nghiên cứu. Đọc README và mã Gait Motion tại commit đã ghi trong kế hoạch. Chạy test, sinh ba cặp BVH/CSV vào thư mục mới trong work. Đọc lại dữ liệu xuất. Báo các khoảng trụ kép, bay, gối cực đại và lệch ngang của cùng điểm ở gốc ngón trái F4–10. Với mix, tách pha thân trên và dưới, đánh dấu từng mẫu chuyển chân trụ. Phân biệt số đo trên bộ mẫu với số tác giả nêu cho nhân vật. Dừng ở báo cáo, không sửa rig.

**Prompt khảo sát Xiao cho bước 00, sau khi chọn thử trên nhân vật**

> Dùng $aaa-combat-animation kiểm kê chỉ đọc Xiao Frostblade cho Walk. Đối chiếu GLB điều khiển, GLB hiển thị, lớp performance và metadata. Xác nhận trục, rest pose, tỷ lệ, chuỗi xương, chiều dài hai chân và khả năng đặt ba điểm đo trên từng đế. Xuất bảng ánh xạ, ảnh trước và nghiêng có tâm khớp, danh sách phần đo được và phần chỉ ước lượng. Giữ bản gốc, tay trái sau lưng và mọi mốc gameplay. Dừng ở bước 00 để duyệt.

**Prompt thử Walk khi đã duyệt đến bước 09**

> Chỉ làm Xiao Frostblade · Walk trên bản sao trong work. Dùng ảnh và bản đồ xương đã duyệt. Đo baseline sau bù dịch chuyển, xác định điểm tì nào trượt mạnh nhất. Kiểm nhịp và độ dài sải trước, chỉ giải lại chậu, cổ chân và gối khi còn sai. Mỗi lần đổi một yếu tố. Gửi video cùng góc, bảng trước/sau theo chân, khung xấu nhất và phần chưa kiểm. Không đổi public, runtime hoặc clip khác. Dừng để duyệt Walk.
