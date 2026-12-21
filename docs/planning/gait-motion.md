# Nâng cấp kỹ năng animation từ Gait Motion

**Đã triển khai trong Studio ngày 21/12/2026 · mã khảo sát tại 5cecd25.** Người dùng duyệt các giai đoạn và chọn HIYUKI. [aaa-combat-animation](../../.agents/skills/aaa-combat-animation/SKILL.md) đã có [hướng dẫn, phép đo và kiểm thử gait](../../.agents/skills/aaa-combat-animation/references/gait.md). Người dùng đã duyệt tích hợp ba clip. Xem [hướng dẫn Studio](../studio/guide.md) để phát từng clip trong nhóm **Di chuyển**. Chuyển nhịp theo đoạn dựng sẵn, chưa gắn với điều khiển nhân vật trong trận.

## Kết quả trên HIYUKI

Đo clip đã lưu và nạp lại bằng Three.js ở 60, 120 và 240 Hz. Bảng dưới lấy 240 Hz. Độ lệch là khoảng cách ngang lớn nhất từ đầu đoạn giữ vertex 322 hoặc 2097. Độ hở là giá trị lớn nhất của điểm thấp hơn trong hai đế. Khi chạy, hai chân cùng bay là chủ đích.

| Bản đo | Thời lượng | Khoảng khóa | Lệch neo tối đa | Độ hở tối đa | Xuyên sàn tối đa |
|---|---:|---:|---:|---:|---:|
| Walk C đã duyệt | 11,20 s | 24 | 0,101 mm | 2,290 mm | 0,290 mm |
| Đi bộ thử | 11,20 s | 24 | 0,101 mm | 0,099 mm | 0,145 mm |
| Chạy nhẹ | 2,80 s | 8 | 0,139 mm | 32,467 mm | 0,164 mm |
| Đi → chạy → đi | 6,53 s | 16 | 0,139 mm | 32,467 mm | 0,164 mm |

- **Đi bộ.** Thêm 114 khóa cục bộ cho vị trí hông ở nơi sai lệch từ 0,15 mm. 42/2.688 mẫu có hai đế cùng cao hơn 0,5 mm giảm còn 0. Thử sửa dày hơn đạt khoảng hở 0,049 mm nhưng cần 1.776 khóa thêm. Chọn bản nhẹ hơn. Đối chiếu tự động xác nhận giữ nguyên các track khác, quãng tiến và biểu cảm. Khác biệt khó thấy ở góc toàn thân.
- **Chạy nhẹ.** [Bộ dựng riêng](../../pipelines/hiyuki-iai/gait-jog.mjs) dùng chiều dài xương, đế cao gót và dáng đi của HIYUKI. Một chu kỳ 0,70 s đi 1,58 m. Bốn chu kỳ có tám khoảng bay, gối gập tối đa 99,88°. Giữ kiếm ở hông. Chỉnh khuỷu và cổ tay để giảm giao với thân, giảm độ văng dải áo. Đã so khung trước, nghiêng và chéo sau. Chưa có mô phỏng va chạm toàn bộ tóc, vải và kiếm.
- **Chuyển nhịp.** Ở cả hai chiều, vào nhịp bằng thân trên, đổi chậu và chân khi chân trái đang trụ. Đổi thời gian theo tích phân tốc độ bước và bù vị trí điểm neo theo quãng tiến liên tục. Bản đầu lệch 165,04 mm và có lúc vượt tầm chân 14,23 mm. Bản chọn đạt 0,139 mm, bộ giải không còn báo vượt tầm. Giảm bước dịch lớn nhất của đầu dải áo từ 51,70 xuống 43,14 mm mỗi 1/60 s. Xem kỹ giây 4,67 khi trở lại đi bộ. Hai chiều dùng cùng chân dẫn. Chưa kiểm chuyển ngẫu nhiên theo lệnh người chơi hoặc chuyển trên chân phải.
- **Giới hạn của phép khóa.** Điểm neo có thể rời sàn khi phần khác của giày vẫn chạm. Đo bổ sung vận tốc của cùng vertex thấp nhất qua hai mẫu liên tiếp có Y ≤ 0,5 mm. P95 trái/phải ở đoạn phối là 0,360/0,290 m/s, ở chạy riêng là 0,028/0,025 m/s. Phép đo này bao gồm cả lúc tiếp nhận và rời trụ ngoài khoảng khóa, loại những cặp đổi vertex. Không suy ra cả đế đã đứng yên từ cột lệch neo.
- **Kiểm độ nhạy.** Chưa có đôi giày thứ hai được duyệt. Thử tăng bề dày cục bộ 8 mm trong bộ nhớ rồi hoàn nguyên, phát hiện chênh 7,99–8,00 mm. Đã đo tua, lặp mười lượt mỗi tốc độ 1× và 0,5×, khớp bảo vệ, biên xoay và nối đi với đứng của bộ dựng có sẵn. Bài thử không thay model, trọng số, giao diện, gameplay hay dữ liệu trong public.

### Dựng lại bản xem riêng

Node 24, Chrome, Git Bash và FFmpeg có drawtext trên Windows. Chạy PowerShell từ gốc dự án. Lệnh đầu tạo thư mục mới, kiểm hash của GLB và gói diễn xuất. Không ghi đè bản cũ.

```powershell
$out = "work/hiyuki-gait-$([guid]::NewGuid())"
node pipelines/hiyuki-iai/gait-study.mjs $out
if ($LASTEXITCODE) { throw 'Lỗi dựng chuyển động' }
node pipelines/hiyuki-iai/gait-check.mjs $out
if ($LASTEXITCODE) { throw 'Lỗi phát lại' }
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node pipelines/hiyuki-iai/gait-capture.mjs $out movie
if ($LASTEXITCODE) { throw 'Lỗi chụp' }
node pipelines/hiyuki-iai/gait-video.mjs $out
```

[Bộ dựng](../../pipelines/hiyuki-iai/gait-study.mjs) sinh bốn gói JSON gzip chứa clip, quãng tiến, biểu cảm và một báo cáo. [Bộ kiểm tra](../../pipelines/hiyuki-iai/gait-check.mjs) mở lại trên rig, xuất CSV, SVG và playback.json. [Bộ chụp](../../pipelines/hiyuki-iai/gait-capture.mjs) phát không tiếng trong Chrome headless, không mở server. [Bộ mã hóa](../../pipelines/hiyuki-iai/gait-video.mjs) tạo ba MP4 và ảnh so đế trong thư mục review. Video đi bộ so một vòng thân đại diện. Video chạy và phối phát trọn clip ở 1× rồi 0,5×. Đường dẫn phiên thử cục bộ là work/hiyuki-gait-lab.

Sau khi duyệt bản xem, chạy `node pipelines/hiyuki-iai/gait-pack.mjs $out` để đóng gói cho Studio rồi `node tools/studio/project-catalog.mjs --write` nếu cần cập nhật danh mục. [Bộ đóng gói](../../pipelines/hiyuki-iai/gait-pack.mjs) đối chiếu hash đầu vào và kiểm tra độ chính xác Float32. Gói mới chứa riêng kênh vị trí hông của bản đi bộ cùng hai clip mới. [Lớp diễn xuất](../../projects/studio-demo/content/characters/hiyuki-performance/index.ts) ghép kênh này với Walk C gốc và giữ mã `walk`. Studio nội suy quãng tiến từ mẫu 60 Hz khi tắt **Tại chỗ**.

## Vì sao bắt đầu từ điểm tì

Một chiếc giày có thể chạm sàn đúng từng khung hình mà vẫn rê ngang. Khi đọc lại BVH đi bộ của Nabe, mình thấy **cùng điểm ở gốc ngón trái nằm trên sàn từ F4 đến F10 nhưng lệch ngang 16,17 mm**. Bù chuyển động tiến thẳng dọc Z vẫn để lại phần lệch X đó. Đây là phép đo trên xương mẫu, chưa nói được giày của HIYUKI trượt bao nhiêu.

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
- SHARE là vị trí nội suy tích lũy giữa hai hướng. Mẫu nội suy các thành phần góc để lập ma trận thế giới rồi xuất xoay tương đối Z–Y–X. Bài gốc mô tả nội suy quaternion. Với HIYUKI, kiểm chuỗi spine → chest → upperChest, nội suy hướng theo chiều dài tích lũy, đổi về local qua parent đã cập nhật và giữ sai khác rest pose. Cộng cả tám tỷ lệ vào tám khớp sẽ xoắn quá mức.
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

## Đối chiếu với HIYUKI và kỹ năng hiện tại

[Quy trình 00–21](../../.agents/skills/aaa-combat-animation/references/workflow.md) đã có bước 09 cho di chuyển. Giữ nguyên quy trình và bổ sung hướng dẫn chuyên biệt ở các điểm sau.

| Đã có | Phần cần bổ sung |
|---|---|
| [Cơ chế đặt chân](../../.agents/skills/aaa-combat-animation/references/mechanics.md) và [trace](../../.agents/skills/aaa-combat-animation/scripts/trace.mjs) đo độ lệch xa nhất từ điểm đầu mỗi lần tì | Phân biệt gót, phần trước đế và đầu ngón. Tự kiểm khoảng trụ, bay, chuyển điểm tì và trụ qua biên vòng. |
| [Studio motion](../../apps/studio/motion.ts) ước lượng vận tốc sàn bằng trung vị, cộng quãng trượt còn lại. [rigaudit](../../tools/audit/rigaudit.py) theo dõi ngón và biên vòng | Báo riêng độ lệch lớn nhất, quãng trượt tích lũy và vận tốc. Đối chiếu vận tốc ước lượng với quãng chạy thật. Trung vị có thể che sai lệch tốc độ đều trên cả hai chân. |
| [sample-glb](../../.agents/skills/aaa-combat-animation/scripts/sample-glb.mjs) đọc transform của node. [motion-kit](../../.agents/skills/aaa-combat-animation/scripts/motion-kit.mjs) có retarget, twoLink và blendRotation | Thêm điểm lệch cục bộ cho đế, kiểm lại bằng vertex đã skin. Xử lý pole thẳng hàng trước khi gọi twoLink. Dùng lại [hướng dẫn IK 3D](../../.agents/skills/aaa-combat-animation/references/procedural.md). |
| [Walk C](../../pipelines/hiyuki-iai/walk.mjs) có bốn mốc khóa bằng vertex, hiệu chỉnh hông và giữ đế thấp nhất ở mặt sàn. [Bài kiểm hiện hành](../../pipelines/hiyuki-iai/walk-audit.mjs) lấy mẫu bộ dựng ở 60 Hz | Đọc lại bản đã nướng sau nội suy giữa khóa trên đủ sáu vòng. Tách chuyển điểm tì khỏi trượt thực. Giữ diễn xuất, nhịp thở, mắt, cổ, tóc, áo choàng và ruy băng. |

### Đo thử HIYUKI · Walk C

**Chọn đúng nguồn.** Theo [bàn giao HIYUKI](../production/character/hiyuki/kohaku-performance.md), Walk C đã được duyệt. [avatar.ts](../../apps/studio/avatar.ts) ưu tiên clip cùng tên từ [lớp diễn xuất](../../projects/studio-demo/content/characters/hiyuki-performance/index.ts). GLB cung cấp rig và hình học. Clip walk gốc trong GLB chỉ dài 1,8667 s. [Bản nướng](../../pipelines/hiyuki-iai/performance-bake.mjs) trong gói diễn xuất dài 11,2 s, 672 khoảng ở 60 Hz. Tại thời điểm khảo sát, cả hai nguồn đều chưa có clip chạy riêng.

**Phương pháp.** Dùng GLTFLoader, fitCollar và AnimationMixer trên CPU, chọn walk từ acting.json.gz. Không phát tiếng, không dựng clip mới. SHA-256 rút gọn của public/assets/hiyuki/HIYUKI.glb là 06c131c7d3e6, của gói diễn xuất là 9f1731529384. Đo các vertex đã skin trên body_00001001_1 theo tập điểm của walk-audit, lấy Y gốc dưới 0,13 m và chia theo dấu X. Có 1.912 điểm bên trái và 1.925 bên phải. Tọa độ sàn Y = 0. Các số là kết quả phát cô lập, chưa đánh giá bằng mắt trong Studio.

| Thuộc tính | Kết quả và hệ quả |
|---|---|
| Chuỗi chân | GLB dùng upper_leg.L → lower_leg.L → foot.L → toes.L và bên R tương ứng. GLTFLoader bỏ dấu chấm. Chiều dài đùi khoảng 374,36 mm và cẳng 392,31 mm mỗi bên. Dùng số đo rig khi giải IK. |
| Nhịp | Một vòng thân 56 khung nguồn 30 Hz có **4 bước**, tức hai chu kỳ trái → trái và khoảng 128,57 bước/phút. Toàn bài có 6 vòng thân, 24 bước. Không đặt một chu kỳ Nabe bằng một vòng thân HIYUKI. |
| Tiến và tại chỗ | Khi tiến, Studio cộng 2,48675 m mỗi vòng thân dọc +Z, tương đương 1,3322 m/s. Đo với dịch chuyển liên tục qua biên, tổng 14,9205 m. Khi tại chỗ, bù đúng quãng này một lần trong phép đo. |
| Tư thế | Tâm hai hông cao 863,32–911,40 mm. Gập gối 3D trái 6,08–65,51°, phải 4,03–70,86°. Cách đo 3D khác góc chiếu nghiêng trong bài gốc. Không tự ép hai bên đối xứng. |

Đo từ 0 đến ngay trước 11,2 s, lấy độ cao thấp nhất trong hai đế ở mỗi mẫu. Đo độ lệch XZ từ đầu mỗi khoảng khóa đã khai báo, xét 24 khoảng. Ghép khoảng đầu qua biên vòng và trừ hành trình của vòng trước. Dùng 0,5 mm làm ngưỡng khảo sát theo mục 16 của bài viết. Ngưỡng này chưa là tiêu chuẩn nghiệm thu.

| Tần số | Mẫu | Khoảng Y thấp nhất (mm) | Mẫu cả hai đế cao hơn 0,5 mm | Lệch XZ lớn nhất của điểm khóa (mm) |
|---|---:|---:|---:|---:|
| 60 Hz | 672 | −0,0016 đến +0,0026 | 0 | 0,0034 |
| 120 Hz | 1.344 | −0,290 đến +2,290 | 18 | 0,101 |
| 240 Hz | 2.688 | −0,290 đến +2,290 | 42 | 0,101 |

**Ưu tiên kiểm chuyển trụ ở F34,75 trong vòng thân.** Đỉnh toàn bài ở F90,75 tức 3,025 s, giữa hai khóa 60 Hz. Hai đế cùng cao hơn sàn khoảng 2,29 và 2,41 mm. Kiểm thêm F7,125–7,25 và F21,625–21,75 trong mỗi vòng. Sai lệch xuất hiện giữa các mẫu nướng. Chưa thấy lý do sửa toàn dáng hoặc siết khóa ngang. Đã chạy lại bindWalk ở 240 Hz trên 2.688 mẫu. Bộ dựng giữ ít nhất một đế sát sàn suốt bài. Ở giây 3,025, Y trái/phải của bộ dựng xấp xỉ 0 và 0,113 mm, trong khi bản phát là 2,290 và 2,410 mm. Bộ dựng đưa đế thấp nhất về sàn sau mỗi lần giải. Bản phát nội suy các khóa đã giải mà không áp lại bước này. Cần kiểm góc cận đế và toàn thân. Nếu sai lệch không nhìn thấy hoặc không ảnh hưởng chuyển động, giữ Walk C và bổ sung phép thử.

**Bảng nhịp HIYUKI** dùng F ở 30 Hz theo [contacts](../../pipelines/hiyuki-iai/walk.mjs). Đây là lúc giữ điểm neo XZ, khác thời gian thật đế chạm sàn.

| Mốc | F−5 đến 4 | F10–19 | F25–32 | F37–47 |
|---|---|---|---|---|
| Chân và vertex | Trái 322 qua biên | Phải 2097 | Trái 322 | Phải 2097 |
| Điểm cần soi tiếp | F7,125 | F21,625 | F34,75 | Biên 56 → 0 |

Đỉnh cao độ của riêng vertex 2097 trong khoảng khóa cuối đạt 3,92 mm. Phần khác của đế vẫn có thể chạm sàn. Cần theo dõi cả gót, gốc ngón và đầu ngón trước khi kết luận trượt.

## Phạm vi từng giai đoạn

Các lô dưới đây là thứ tự phát triển công cụ. Khi đi vào sản xuất, vẫn duyệt từng bước và từng clip theo quy trình hiện hành.

| Lô | Phạm vi | Điều kiện kiểm tra |
|---|---|---|
| A · Kỹ năng và mẫu chuẩn | Thêm chỉ dẫn trong SKILL.md đến tài liệu gait trong references. Liên kết từ mechanics, audit và motion-sources. Thêm trình đọc CSV + BVH và test tổng hợp trong scripts của kỹ năng. Không yêu cầu mạng hoặc Blender khi chạy test thường. | Nhận đúng hai khoảng trụ kép, hai khoảng bay, 13 mẫu chuyển thân dưới, đỉnh gối và ca lệch X. Test âm phát hiện nhầm cm/m, đảo trái phải, thiếu mẫu, chân bị kéo xuống khi đang bay. |
| B · Đo rig đích | Mở rộng bộ lấy mẫu với cấu hình tùy chọn. Giữ nguyên cấu trúc đầu vào cũ của trace. Thêm báo cáo từng chân, ảnh đồ thị điểm tì và tệp số liệu. | Mẫu đứng yên, băng chuyền đều, gót chuyển sang mũi, chân trụ xuyên biên vòng và dịch ngang có chủ ý đều cho kết quả đã biết. Test cũ vẫn đạt. |
| C · HIYUKI, chỉ Walk C | Dùng kết quả trên để kiểm lại bản đã duyệt. So bộ dựng, dữ liệu nướng và nội suy. Chỉ thử chỉnh trên bản sao nếu có lỗi thấy rõ. Đo lại sau xuất ở 19 và khi phát cô lập ở 20. | Video khớp camera trước/sau ở 1× và 0,5×, chính diện, nghiêng, góc chơi, cận đế ở khung xấu nhất. Có bảng sai số và quyết định riêng cho Walk C. |
| D · Chạy và chuyển bước | Thiết kế riêng một vòng chạy nhẹ cho HIYUKI tại bước 08. Sau khi duyệt, thử từng clip ở 09, rồi mới nối đi → chạy và chạy → đi trên sân Studio. Giữ lớp diễn xuất độc lập với nhịp chân. | Đúng chân trụ, duy trì khoảng bay có chủ đích, không trễ điều khiển, không thêm hoặc mất bước. Kiểm tại chỗ, đi tới, tua, lặp và chuyển về idle. |
| E · Mở rộng có điều kiện | Trên HIYUKI, thử lại với giày khác nếu có đầu vào đã duyệt. Chỉ mở rộng hiệu chỉnh bề mặt khi ảnh chỉ rõ lỗi. | Phân biệt quy tắc dùng chung với cấu hình từng đôi giày. Không dùng lại chỉ số vertex nếu topology đổi. |

### Dữ liệu và phép đo cho lô B

- Lưu mã rig, hash, clip, tần số, đơn vị mét, trục Y lên, chiều tiến và chế độ di chuyển. Mỗi chân khai báo đùi, cẳng, bàn chân, gốc ngón, vị trí gót và đầu ngón theo hệ cục bộ của xương tương ứng. Trên HIYUKI dùng chuỗi đã đo ở trên. Khi thiếu xương ngón, dùng điểm ảo và ghi rõ giới hạn đo gập mũi.
- Ghi từng mẫu theo giây, pha liên tục, pha trong vòng, tư thế root, hai tâm hông, gối, cổ chân, ba điểm đế, khoảng trụ dự kiến và trạng thái quan sát. Tách nhãn dự kiến khỏi phát hiện để việc mất một bước không làm đẹp số đo. Dùng ngưỡng vào và ra khác nhau để tránh nhấp nháy. Ghi riêng độ xuyên lớn nhất và khung tương ứng.
- Với clip tại chỗ và chuyển động thẳng, cộng dịch chuyển tiến dự kiến vào XZ của điểm tì. Với runtime, lấy tọa độ thế giới sau tất cả lớp và đổi về hệ sàn. Nếu đã chứa dịch chuyển thật thì không cộng lần nữa. Thiếu vận tốc thì chỉ báo ước lượng. Khi đổi điểm tì, đóng đoạn cũ và mở đoạn mới. Khi qua biên vòng mà chân vẫn trụ, giữ cùng mốc.
- Với mỗi đoạn, báo độ lệch XZ lớn nhất so với đầu đoạn (mm), tổng chiều dài đường trượt (mm), P50/P95 vận tốc (m/s), số mẫu và phần thời gian trụ quan sát được. Một mẫu không đủ đo trượt. Đối chiếu các điểm đại diện với cụm vertex cố định ở gót và mũi sau biến dạng. Chỉ dùng điểm thấp nhất toàn đế để đo độ cao.

### Thứ tự thử trên bản sao

Với Walk C, kiểm hình trước. Nếu thấy hở khi chuyển trụ, thử thêm khóa cục bộ ở thời điểm đổi đế thấp nhất rồi đo lại ở 240 Hz, giữ nguyên mốc diễn mặt. Không tăng mật độ khóa toàn thân theo mặc định. Các phép thử sau dành cho lỗi sải, trượt hoặc chuyển bước còn lại.

1. **A/B nhịp và sải.** Phát ít nhất 10 vòng với cùng đầu vào và camera, lặp lại baseline để đo dao động. So tại chỗ có bù và đi tới ở 0,5× và 1×. Thử riêng hiệu chỉnh pha và tốc độ phát hình ảnh theo sải đo được. Giữ 2,48675 m mỗi vòng thân khi đi. Nếu đã đạt thì dừng.
2. **Giải chân còn sai.** Từ tâm hông đã xoay và điểm tì của giày, suy ra đích cổ chân. Với chiều dài a, b và góc gập θ, khoảng cách bình phương là a² + b² + 2ab cos θ. Trừ bình phương hai độ lệch ngang rồi lấy căn để tìm chênh cao. Trừ tiếp độ lệch hông do nghiêng chậu. Nếu vượt tầm, báo sai số và chỉnh sải hoặc chậu trước. Dùng pole theo chân và giữ hướng gập trước khi gần duỗi thẳng. Không kéo dài xương.
3. **Lăn bàn chân.** Cho gót làm trụ lúc hạ mũi, để cẳng tiến khi đế phẳng, chuyển sang phần trước đế lúc nhấc gót. Giảm dần ảnh hưởng khi rời đất. Khi hai chân bay, tắt lực kéo xuống sàn. Đo lại sau pha trộn. Giới hạn phép đưa đế thấp nhất xuống sàn trong bindWalk cho đoạn có trụ, không dùng nó trong pha bay của clip chạy.
4. **Nối bước.** Căn pha theo chạm trái/phải thực tế. Tìm giao các khoảng cùng trụ một chân ở hai clip, thử cả chân trái và phải. Cho ngực đổi trước, chậu và chân đổi trong giao đó. Nếu không có giao phù hợp, giữ phản hồi điều khiển tức thì và thử đoạn chuyển riêng hoặc cách làm mượt hiện tại. Không đợi nửa vòng mới nhận lệnh.
5. **So biên.** Đọc hai mẫu cuối và hai mẫu đầu, so vận tốc theo thời gian thực, kể cả bước cuối ngắn. Khi phát vòng dùng khoảng [0,T), giữ khóa kết thúc cần cho nội suy mà tránh hiển thị trùng một nhịp. Thử 30/60/120 Hz, một khung bị bỏ, tua và đặt lại.

**Tiêu chí đề xuất cho lần thử đầu.** Với Walk C, giữ phép thử nguồn của walk-audit, kiểm lại 24 khoảng trên bản nướng. Mốc so sánh ở 240 Hz là 0,101 mm lệch ngang và 2,29 mm hở sàn. Chỉ nhận bản sửa khi cải thiện lỗi thấy rõ mà giữ chuyển trụ tự nhiên. Độ lệch lớn nhất, xuyên sàn, bật gối và giật qua biên không xấu thêm ngoài sai số đo. So cùng khoảng trụ, giữ đủ bước và khoảng bay đã duyệt. Kiểm 0 lần đổi mốc trúng, hủy, sức mạnh, đầu vào hoặc dịch chuyển gameplay. Bất kỳ lỗi mới nào ở tay, kiếm, áo choàng hay góc toàn thân đều cần xem lại. Đây là mục tiêu nội bộ dự kiến, cần hiệu chuẩn bằng baseline. Nếu không đạt, bỏ riêng thay đổi thử nghiệm và giữ bản cũ.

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

**Prompt đo lại HIYUKI · Walk C**

> Dùng $aaa-combat-animation ở chế độ kiểm tra chỉ đọc. Đọc walk từ gói diễn xuất HIYUKI và dùng skin của GLB đã kiểm hash. Đối chiếu bộ dựng với AnimationMixer ở 60, 120 và 240 Hz. Tách bốn lần chuyển trụ mỗi vòng, sáu vòng liên tiếp. Đo các vertex 322 và 2097 sau bù tiến cùng điểm thấp nhất của mỗi đế. So F34,5–35 ở từng vòng, ưu tiên giây 3,025. Gửi ảnh chính diện và nghiêng có tâm khớp, cận đế, số liệu và phần chưa xác minh. Giữ Walk C nguyên vẹn.

**Prompt thiết kế chạy nhẹ khi được yêu cầu đến bước 08**

> Dùng $aaa-combat-animation lập bảng nhịp chạy nhẹ riêng cho HIYUKI từ số đo chiều dài chân, giày và phong cách Walk C. Đánh dấu chạm, nén, đẩy, bay, thu chân, hai hướng chuyển bước và phương án giữ lớp diễn mặt. Không suy ra nhịp từ nguyên vòng 56 khung. Chỉ dùng mẫu Nabe để kiểm quan hệ pha. Bảo toàn Walk C, các động tác kiếm, biểu cảm và giọng. Dừng ở bảng nhịp để duyệt trước khi dựng.
