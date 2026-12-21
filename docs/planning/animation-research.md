# Nghiên cứu bài viết trên X để nâng cấp kỹ năng hoạt ảnh

**Đã thực hiện A–E ngày 21/12/2026 · mốc tài sản `ab61dc5` · nhân vật thử HIYUKI.** Người dùng duyệt triển khai cả năm phần để nâng cấp [kỹ năng hoạt ảnh](../../.agents/skills/aaa-combat-animation/SKILL.md). Đã bổ sung công cụ kiểm tra và hướng dẫn. Giữ nguyên [quy trình 00–21](../../.agents/skills/aaa-combat-animation/references/workflow.md), bản diễn xuất, Studio và gameplay.

## Giao cắt giữa tóc, dải áo và cơ thể HIYUKI

**Quyết định.** Đã bổ sung [quy trình kiểm tra giao cắt](../../.agents/skills/aaa-combat-animation/references/cloth-collision.md) cho skill. Giữ nguyên sáu clip, mô hình, Studio, thời điểm ra đòn và hiệu ứng. Ưu tiên kiểm lại Hỏa Luân F67–70 ở vùng đùi và chạy nhẹ F82–90 ở đuôi tóc bên dải áo trái. Đã thấy giao cắt hình học. Ảnh sạch từ hai góc chạy và góc R1 lúc tiếp đất chưa đủ để đánh giá đây là lỗi phải sửa ngay trong cảnh.

### Chọn phương pháp

- Trong [bài về Sync Bone](https://x.com/pafuhana1213/status/2009065463192650056), Pafuhana giới thiệu cách xử lý chân xuyên váy. [Tài liệu của tác giả](https://pafuhana1213.github.io/KawaiiPhysics-Portal/docs/features/sync-bone) mô tả truyền độ dịch của xương dẫn sang chuỗi phụ. [Bài trước về ràng buộc từng cặp](https://x.com/pafuhana1213/status/1755599549337633205) và [bản tường thuật](https://gamemakers.jp/article/2024_02_12_60610/) giúp phân biệt giãn chuỗi với giao cắt. Đối chiếu chữ qua FxTwitter. Chỉ xem đây là các phương án thử sau khi xác định nguyên nhân.
- [Magica Cloth](https://magicasoft.jp/en/mc2_collision_setup/) nêu hạn chế khi chỉ kiểm các điểm trên lưới đại diện. [Tài liệu về va chạm giữa hai lớp](https://magicasoft.jp/en/mc2_selfcollision/) giúp tách tóc–áo khỏi áo–thân. [Baraff, Witkin và Kass](https://graphics.pixar.com/library/UntanglingCloth/paper.pdf) phân tích giao cắt trong các vùng cơ thể bị ép. [Bridson, Fedkiw và Anderson](https://www.cs.ubc.ca/~rbridson/docs/cloth2002.pdf) xét va chạm trong khoảng thời gian giữa hai trạng thái. Kiểm tra cục bộ dưới đây lấy mẫu rời rạc và không triển khai bộ giải của các tác giả.

### Phạm vi và cách đọc

Dùng cùng bốn tệp nguồn và mã băm như nghiên cứu quán tính bên dưới. [Bộ đọc](../../pipelines/hiyuki-iai/study-input.mjs) ghép chuyển động đi bộ, đặt UUID riêng cho từng clip như Studio, áp dụng fitCollar và fitGrip cho đúng trường hợp. Khi kiểm tra va chạm còn lấy trọng số biểu cảm từ gói di chuyển. Tính sau biến dạng trong hệ tọa độ chung. Bỏ quãng tiến chung của hai vật khi đo giao cắt. Lượt thử ban đầu đã bị loại vì bộ nhớ đệm của mixer dùng lại clip đi bộ khi các UUID rỗng. Công cụ hiện xác nhận danh tính clip và phát lại theo thứ tự ngược.

[Quét 32 cặp](../../pipelines/hiyuki-iai/contact-study.mjs) gồm tám lưới Spring 01–08 đối chiếu với hai lưới Body và Head, cộng bốn lưới tóc 01–04 đối chiếu với hai dải áo 07–08. Body gồm cả trang phục liền thân. Không xét tóc cố định như nguồn va chạm, tóc tự cắt, hai dải áo với nhau, kiếm, vỏ kiếm hay sàn. Mỗi tam giác được gán xương có tổng trọng số lớn nhất ở ba đỉnh. Giữ riêng phần gần gốc trong dữ liệu. Bảng chỉ tính mặt nguồn do xương thứ hai trở đi chi phối. Tóc–áo dùng tóc làm nguồn và toàn bộ dải áo làm đích. Trường `freshMm` chỉ cộng các mặt nguồn chưa hề cắt nhóm đích ở tư thế nghỉ. Một mặt đã có giao cắt ở tư thế nghỉ vẫn có thể gây vấn đề mới.

| Clip | Mẫu 60 Hz | Tóc–thân | Áo–thân | Tóc–áo | Ruy băng–thân |
|---|---:|---:|---:|---:|---:|
| Đi bộ | 673 | 670 | 0 | 192 | 0 |
| Chạy nhẹ | 169 | 169 | 0 | 169 | 0 |
| Đi → chạy → đi | 393 | 390 | 0 | 226 | 0 |
| Lôi Giáng | 417 | 417 | 372 | 258 | 39 |
| Ảnh Liệt | 452 | 452 | 409 | 334 | 0 |
| Hỏa Luân | 252 | 252 | 246 | 205 | 0 |

Mỗi ô đếm mẫu có ít nhất một giao cắt ngang, kể cả mẫu cuối vòng. Tổng cộng 2.356 tư thế và một tư thế nghỉ riêng. [Công cụ](../../.agents/skills/aaa-combat-animation/scripts/surface-crossings.mjs) lọc bằng hộp bao phân cấp, cắt hai tam giác bằng mặt phẳng của nhau rồi lấy phần chung của hai đoạn. Bỏ tiếp xúc đồng phẳng, chạm cạnh, mặt suy biến và trường hợp không vượt dung sai 0,0001 mm. Một lớp nằm hoàn toàn trong vật khác có thể không cắt biên. Tổng chiều dài theo từng cặp tam giác cộng dồn cả lớp chồng nhau. Không dùng đại lượng này để suy ra độ sâu, diện tích, số lỗi nhìn thấy hay so độ nặng giữa các kiểu lưới.

### Mẫu đối chứng và góc nhìn

- **Đi và chạy.** Giao tóc–thân của ba clip di chuyển nằm ở hai lọn mai. Đuôi tóc vẫn có thể cắt dải áo dù không cắt thân. Tư thế nghỉ không có giao tóc–áo. Ở F86 chạy nhẹ, tam giác 5458 trên Spring 01 và tam giác 109 trên Spring 08 cắt nhau theo đoạn dài 25,48 mm. Từ máy quay trước và nghiêng của [bản thử di chuyển](../../pipelines/hiyuki-iai/gait-view.mjs), tia tới được khoảng 0,6% và 4,3% tổng chiều dài giao tóc–áo. Ở F87,5 tổng chiều dài lớn hơn nhưng tỷ lệ từ góc nghiêng giảm còn 2,5%.
- **Tiếp đất và xoay.** Với Hỏa Luân, tỷ lệ đường giao áo–thân không bị che theo góc hoa-film là 9,4% tại F67, 1,7% tại F68 và 15,3% tại F70. Ở F70 có đoạn 34,91 mm giữa mặt 561 của dải áo phải và mặt 3109 vùng đùi phải. Cùng clip, tổng giao tóc–thân lớn nhất ở F41. Với Lôi Giáng và Ảnh Liệt, ưu tiên các cặp mốc áo–thân và tóc–thân lần lượt F233/F235 và F290/F292 trên lưới thời gian 60 Hz.
- **Che khuất.** [Phép thử tia](../../pipelines/hiyuki-iai/contact-visibility.mjs) chia đều mỗi đoạn thành ba phần và thử trung điểm từng phần, đối chiếu thêm với một mẫu. Tính tỷ lệ theo chiều dài 3D. Coi 13 lưới nhân vật là vật cản hai mặt đục, kể cả tóc cố định, bỏ qua kiếm, sàn, hiệu ứng và mọi khoảng che dưới 0,01 mm. Đối chiếu ma trận máy quay R1 bằng hông, đầu và hai tay trên trong sai số 0,1 mm. Kết quả không phải tỷ lệ điểm ảnh hay xác nhận khả năng nhận ra lỗi.
- **Kiểm lại.** [Phát lại](../../pipelines/hiyuki-iai/contact-review.mjs) 85 mốc nguyên theo thứ tự clip đảo và thêm 183 mốc giữa khung ở 240 Hz trong sáu đoạn. Khi tăng dung sai mười lần, chênh lệch tổng theo nhóm ở các mốc nguyên dưới 0,041 mm. Đỉnh áo–thân Lôi Giáng trong F228–240 chuyển từ F233 sang F230,25 khi lấy mẫu dày hơn. Đợt kiểm tra chỉ bao phủ những thời điểm đã thử. [Bài kiểm hình học](../../.agents/skills/aaa-combat-animation/scripts/test-surface-crossings.mjs) đối chiếu 4.800 cặp tam giác với cách bắn tia dọc các cạnh.

### Chạy lại phép đo

Từ gốc dự án dùng Node 24. Có thể bỏ đối số cuối ở lệnh kiểm tra che khuất nếu chỉ cần hai góc chạy. Tệp máy quay R1 do đợt nghiên cứu trước tạo trong work, không lưu vào Git.

```powershell
$out = "work/hiyuki-contact-$([guid]::NewGuid())"
node .agents/skills/aaa-combat-animation/scripts/test-surface-crossings.mjs
node pipelines/hiyuki-iai/contact-study.mjs $out
node pipelines/hiyuki-iai/contact-review.mjs $out
node pipelines/hiyuki-iai/contact-visibility.mjs $out work/hiyuki-research/capture/review.json
```

## Chuyển động phụ và quán tính trên HIYUKI

**Quyết định.** Đã bổ sung [hướng dẫn đo](../../.agents/skills/aaa-combat-animation/references/secondary-motion.md) và [công cụ phân tích](../../.agents/skills/aaa-combat-animation/scripts/secondary-trace.mjs) cho bước 06, 17, 18 và 20. Giữ chuyển động nướng sẵn trên cả sáu clip. Mỗi clip có 68 kênh xoay cho 13 chuỗi. Bảy cụm tóc và hai ruy băng gắn vào đầu. Bốn dải áo gắn vào hai cánh tay trên. Dùng model có SHA-256 bắt đầu bằng 06c131c7, gói diễn xuất 9f173152, gói di chuyển 155405f3 và gói R1 982116f2. Không gắn thêm mô phỏng vào Studio.

### Nguồn và phạm vi

- [Juni Kodama](https://x.com/JuniKodama/status/1565025482315563008) phân nhóm tóc theo vị trí và nhấn mạnh kiểm tra điểm neo trong [chuỗi bài về VRoid](https://threadreaderapp.com/scrolly/1565025482315563008). Đối chiếu với phân cấp xương và trọng số thật của HIYUKI. Không giả định tóc dài và ruy băng cần cùng độ trễ.
- [m_sigepon](https://x.com/m_sigepon/status/1260541960181280770) mô tả thay đổi tâm tính chuyển động phụ khi avatar di chuyển. [Đặc tả VRM](https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_springBone-1.0/README.md) giải thích lịch sử vị trí đầu chuỗi và hệ tọa độ tâm. Bản GLB đang dùng chỉ khai báo EXT_texture_webp. Không suy ra có VRM Spring Bone đang chạy từ tên mesh.
- [Pafuhana](https://x.com/pafuhana1213/status/1300454762542817280) phối hợp Control Rig và KawaiiPhysics để hạn chế xuyên váy. [Tài liệu dự án](https://github.com/pafuhana1213/KawaiiPhysics) tách bảo toàn độ dài, giới hạn góc và va chạm. Đợt này đo chiều dài và theo dõi một điểm lưới, chưa kiểm xuyên vải. Bài đăng được đối chiếu qua dữ liệu công khai FxTwitter. Không dùng video trên X làm nguồn thông số.
- [Bước thời gian cố định của Glenn Fiedler](https://gafferongames.com/post/fix_your_timestep/) định hướng phương pháp phát lại. Phần đo và thí nghiệm dưới đây là cách áp dụng cục bộ của dự án.

### Tách chuyển động của xương gắn

Tại mỗi khung, giữ hình dạng ở khung trước và đưa nó theo điểm neo cùng độ xoay của xương gắn hiện tại. So vị trí thật với vị trí dự báo đó. Độ dài các vectơ không cộng trực tiếp được vì các hướng có thể đối nhau. Đo lần nữa với cùng điểm neo nhưng thay hướng cánh tay hoặc đầu bằng hướng ngực. Mỗi chuỗi có một đỉnh lưới cố định gần đầu mút với trọng số ít nhất 0,5 cho xương cuối. Đây là mẫu đối chứng cục bộ.

| Clip | Đuôi tóc giữa | Dải áo trước trái | Ruy băng trái |
|---|---:|---:|---:|
| Đi bộ | 9,4 · F128 | 32,1 · F502 | 8,2 · F3 |
| Chạy nhẹ | 12,5 · F96 | 82,9 · F68 | 10,5 · F3 |
| Đi → chạy → đi | 12,5 · F124 | 95,3 · F264 | 10,5 · F199 |
| Lôi Giáng | 85,2 · F90 | 523,2 · F230 | 9,0 · F90 |
| Ảnh Liệt | 78,2 · F135 | 543,6 · F287 | 8,7 · F181 |
| Hỏa Luân | 94,9 · F68 | 613,0 · F67 | 11,6 · F68 |

Mỗi ô ghi độ dịch tương đối lớn nhất của đầu chuỗi (mm trong 1/60 giây) và khung kết thúc khoảng đo. Đọc từng chuỗi trên chiều dài của nó. Ba chuỗi minh họa lần lượt dài khoảng 779, 1.156 và 112 mm.

- **Tăng và giảm tốc.** Tại F264 của đoạn phối, dải áo trái dịch 95,3 mm theo tay nhưng chỉ 4,7 mm theo hướng ngực. [Bộ dựng chạy](../../pipelines/hiyuki-iai/gait-jog.mjs) giữ hướng rủ khi đổi góc tay. F280 dịch 68,9 mm khi cộng quãng tiến, còn 43,14 mm trong phép đo tại chỗ trước đây. Hai kết quả thuộc hai hệ quy chiếu.
- **Lướt và xoay.** Tại F188 của Ảnh Liệt, đuôi tóc giữa dịch 1.373,1 mm trên sân, chỉ 18,4 mm so với đầu. Không dùng ngưỡng dịch trên sân để tự động kết luận tóc giật.
- **Tiếp đất.** Tại F67 của Hỏa Luân, dải áo trái dịch 449,7 mm trên sân, 613,0 mm so với tay và 322,4 mm theo hướng ngực. Đỉnh 326 trên Spring_08_cape_l dịch 584,5 mm so với tay. Đây là đoạn cần soi bằng mắt trước khi sửa. F68 đuôi tóc giữa dịch 94,9 mm so với đầu, còn đỉnh 2906 trên Spring_01_ponytail dịch 95,7 mm. Ở Lôi Giáng, trong cửa sổ F221–243, đỉnh dịch chuyển do đầu mang theo nằm tại F231 và đỉnh tương đối tại F235, lệch 66,7 ms. Không coi độ lệch này là hằng số vật lý.

### Thời gian ổn định và biên vòng

Thử yêu cầu sáu khoảng liên tiếp ở 60 Hz có tốc độ do xương gắn mang theo ≤ 0,6 m/s và tốc độ tương đối ≤ 0,3 chiều dài chuỗi mỗi giây. Sau F68 của Hỏa Luân, ruy băng trái được xác nhận ở F85, tóc giữa ở F87, dải áo trái ở F91. Với tóc, F82 là khoảng đầu tiên đạt điều kiện, F87 là lúc đủ sáu khoảng, tương đương 317 ms kể từ mốc. Sau F231 của Lôi Giáng, cùng thứ tự đạt ở F245, F249, F253. Khi siết hệ số từ 0,3 xuống 0,2, dải áo Lôi Giáng chưa đủ thời gian ổn định tới F267. Các ngưỡng trên dành cho thí nghiệm này.

Ba clip lặp có sai lệch vị trí tương đối ở biên dưới 0,001 mm. Với dải áo trước phải khi chạy nhẹ, chênh vectơ vận tốc một phía ở biên là 1,227 m/s theo tay ở 60 Hz và 0,947 m/s ở 480 Hz. Ở 480 Hz, chênh theo hướng ngực là 0,307 m/s và tại đỉnh lưới trên sân là 0,589 m/s. Đây là tín hiệu để soi điểm nối, chưa xác nhận lỗi thị giác. Lấy mẫu 30, 60, 120 Hz bằng cách tua trên cùng đồng hồ cho vị trí trùng ở các thời điểm chung. Hai lượt độc lập cho tám tệp JSON giống từng byte.

### Đối chứng quán tính

Chạy [chuỗi điểm độc lập](../../pipelines/hiyuki-iai/inertia-control.mjs) với đầu vào là quỹ đạo neo đo từ đoạn phối. Dùng [settle](../../.agents/skills/aaa-combat-animation/scripts/motion-kit.mjs) ở 120 Hz với hệ số giữ 0,9 mỗi bước, so ở các mốc chung 30 Hz khi phát 30, 60 và 120 Hz. Tạo bước nhảy gốc tọa độ 3 m dọc Z ở F280. Nếu giữ lịch sử cũ, sai lệch lớn nhất sau khi trừ dịch gốc là 1.503 mm ở tóc, 2.247 mm ở dải áo và 158 mm ở ruy băng. Nếu dời cả trạng thái hiện tại và trước đó hoặc dùng tâm theo quãng tiến, sai lệch dưới 0,0001 mm. Đây là lỗi cố ý trong mô hình kiểm thử. Chuỗi điểm không có lực trở về dáng gốc, giới hạn góc hay va chạm. Không dùng làm bản thay thế trực tiếp cho chuyển động đã duyệt.

Chạy từ gốc dự án bằng Node 24. [Bộ đọc](../../pipelines/hiyuki-iai/secondary-study.mjs) dùng trực tiếp các gói Studio và thư mục mới. Có thể truyền thêm đường dẫn tới **review.json** của R1 sau `$out` để kiểm đăng ký khớp với ảnh.

```powershell
$out = "work/hiyuki-inertia-$([guid]::NewGuid())"
node pipelines/hiyuki-iai/secondary-study.mjs $out
node pipelines/hiyuki-iai/inertia-control.mjs $out
node .agents/skills/aaa-combat-animation/scripts/test-secondary-trace.mjs
```

## Độ che khuất trong Ảnh Liệt

**Quyết định sau khi đo.** Giữ máy quay, tư thế và cả sáu mốc đã duyệt. Ưu tiên xem F228–231 khi cần làm rõ nhát thứ năm. Kết quả phân biệt hiện tượng giáp che một phần thân ở F201 với hiện tượng giáp che kiếm từ F204. Quan sát bằng mắt ở đợt trước chưa tách hai trường hợp này.

**Nguồn bổ sung.** [Jason de Heras](https://x.com/jasondeheras/status/1341627560505921538) đề cập việc giữ hai nhân vật trong tầm nhìn và tránh che nhau trong [danh sách về chiến đấu cận chiến](https://threadreaderapp.com/thread/1341627560505921538.html). [Bài về máy quay](https://x.com/jasondeheras/status/1385104062157254660) phân tích [cách đổi khung hình để nhấn hành động](https://threadreaderapp.com/thread/1385104062157254660.html). Từ [Jude Morey](https://x.com/jude_morey/status/1581685116786864128), chỉ dùng [cách khớp máy quay giữa hai môi trường](https://threadreaderapp.com/thread/1581685116786864128.html). Phần căn vị trí bằng Motion Warping vẫn tạm gác. Xác nhận tác giả và mã bài qua FxTwitter, đọc chữ qua Thread Reader. Phép đo bên dưới do dự án xây dựng.

**Thử nghiệm.** Dùng lại 126 ảnh sạch F185–247 ở hai góc 880 × 704 và ma trận ghi trong cùng khung. Khôi phục vị trí máy theo hông rồi kiểm tra phép chiếu các khớp. Cập nhật 40 khối của [bộ giáp](../../projects/studio-demo/content/effects/hiyuki-anh-liet/sentinel.mjs) theo khung. Dùng [tia nhìn](https://threejs.org/docs/pages/Raycaster.html) tới 128 mẫu cách đều trên hình, hiệu chỉnh khoảng cách theo phối cảnh. Đo riêng bốn đoạn thẳng gồm tay cầm tới đầu kiếm, vai phải tới tay cầm, hông tới đầu và đường nối hai vai.

| Nhát | Trước mốc, máy chiêu | Đúng mốc, máy chiêu | Trước mốc, góc rộng | Đúng mốc, góc rộng |
|---|---:|---:|---:|---:|
| F195 | 7,3% | 60,2% | 7,0% | 60,9% |
| F204 | 0% | 89,1% | 0% | 78,9% |
| F212 | 12,2% | 32,0% | 11,7% | 32,8% |
| F221 | 7,1% | 24,2% | 7,6% | 24,2% |
| F231 | 49,8% | 100% | 38,2% | 97,7% |
| F240 | 0% | 49,2% | 0% | 50,0% |

Tỉ lệ đường kiếm bị giáp che trước mốc bằng tổng chiều dài bị che chia cho tổng chiều dài trong hình từ F−4 đến F−1. Không có phần đường kiếm ra ngoài ảnh trong hai góc đo. F210 ở máy chiêu chỉ dài 19,2 px dù giáp không che, góc giữa trục kiếm và tia nhìn là 9,1°. Ở F229, giáp che 99,2% đoạn vai phải tới tay cầm trong góc chiêu. F231 che đủ 128 mẫu kiếm, F232 không còn mẫu bị che.

**Thử thay một yếu tố.** Xoay quỹ đạo máy chiêu quanh trục Y qua tâm giáp ở −20°, −10°, 0°, +10° và +20°. Giữ ống kính, thời gian và tư thế. Trong bốn khung trước F212, chiều dài kiếm ngoài giáp trung bình tăng từ 26,6 lên 52,7 px ở −20°. Đổi lại, trước F204 phần kiếm bị giáp che tăng từ 0 lên 11,5 px mỗi khung. Đây là dự báo hình học cho góc thử, chưa dựng lại cảnh ở góc đó.

**Kiểm tra chéo.** Hai lượt cho cùng số đo. Bỏ giáp thì số pixel bị che trở về 0. Khi tăng từ 64 lên 128 mẫu, chênh lệch chiều dài kiếm bị che tối đa 1,57 px ở máy chiêu và 1,08 px ở góc rộng. Phép tính độc lập nội suy độ sâu tam giác trên màn hình khớp 64.512/64.512 mẫu ở hai máy gốc. Cả hai cách dùng cùng mô hình giáp. Chưa xét độ cong và bề rộng kiếm, tự che bởi cơ thể, tóc, áo, hiệu ứng, độ tương phản hay khả năng nhận biết của người chơi.

Từ thư mục có kết quả của [bộ chụp R1](../../pipelines/hiyuki-student10/review-r1.mjs), chạy các lệnh dưới đây với biến `$out` như ở mục tái kiểm tra. [Bộ đo](../../pipelines/hiyuki-student10/sightline-r1.mjs) tạo **sightline.json**. [Bộ đối chiếu](../../pipelines/hiyuki-student10/check-sightline.mjs) dùng đầu làm mốc thay cho hông. Lưu cùng phiên bản hình học và thời gian của giáp khi tái kiểm tra.

```powershell
node .agents/skills/aaa-combat-animation/scripts/test-sightline.mjs
node pipelines/hiyuki-student10/sightline-r1.mjs "$out/capture"
node pipelines/hiyuki-student10/check-sightline.mjs "$out/capture"
```

## Kết quả và quyết định

**A · Bằng chứng.** Đọc bốn chuỗi bên dưới. Đã xem sơ đồ của Lee và lấy mẫu 12 hình mỗi video mở đầu của de Heras và Turnbull. Các hình cho thấy cách đặt chân, xoay thân, dàn nhịp và báo đòn trong ví dụ của từng tác giả. Không dùng số khung từ video nén. Với Lowe, chỉ dùng phần chọn dữ liệu theo nhu cầu. [Tài liệu Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-matching-in-unreal-engine) mô tả truy vấn chọn tư thế. HIYUKI hiện có một đoạn phối, chưa có cơ sở để so hiệu năng tìm kiếm hoặc huấn luyện. Hai cách nhấn nhịp ở 3a và 3b phục vụ mục tiêu khác nhau. Kiểm trên chuỗi thực tế trước khi đổi thời gian.

**B · Độ phủ chuyển nhịp.** Đã so gói vừa dựng với gói Studio, khớp toàn bộ khóa Float32, độ dài, biểu cảm và quãng tiến. Hai lần phát đo ở 240 Hz cho cùng SHA-256 của **playback.json** bắt đầu bằng `e938462935dc`. Mỗi chiều có một mốc thân trên bắt đầu đổi. Đo từ pha 0 tại khung nguồn 0, chu kỳ 28 khung nguồn. Khi thân trên bắt đầu đổi ở pha 50%, chân phải đang trụ. Cả 42 mẫu trong khoảng chuyển thân dưới ở mỗi chiều đều có đế trái cách sàn tối đa 0,5 mm và đế phải ở trên ngưỡng này.

| Chiều | Bắt đầu thân trên (s) | Chuyển thân dưới (s) | Chờ trung vị / lớn nhất trong 8 pha (ms) | Chờ nếu muộn 1 mẫu 240 Hz (ms) |
|---|---:|---:|---:|---:|
| Đi → chạy | 1,400 | 1,764–1,938 | 408 / 817 | 929 |
| Chạy → đi | 4,317 | 4,596–4,769 | 306 / 613 | 696 |

Các số chờ là **mô phỏng** khi giữ nhịp nguồn và chỉ được phản ứng ở pha 50%. Chỉ 1/8 yêu cầu mỗi chiều khớp ngay. Cộng lần lượt 364 và 279 ms từ khi thân trên phản ứng tới khi chân bắt đầu đổi. Chưa chứng minh có thể cắt vào clip ở pha đó. Chưa có nhánh chuyển thân dưới trên chân phải để so A/B. Nếu cần chuyển theo lệnh, ưu tiên thử một đoạn bổ sung với chân phải và kiểm tay cầm kiếm trước khi mở rộng. Chưa dựng đoạn này.

Đo lại đoạn phối cho lệch neo lớn nhất 0,139 mm, xuyên sàn 0,164 mm và vận tốc P95 cùng điểm thấp ở đế trái/phải 0,360/0,290 m/s. Không có mẫu vượt tầm chân. Đầu dải áo dịch tối đa 43,14 mm mỗi khung 60 Hz ở giây 4,67. Đây là khoảng dịch, chưa phải bằng chứng va chạm.

**C · Hỏa Luân.** Bản R1 có hash bắt đầu bằng `982116f28e11`. Chụp sạch hai góc 880 × 704, từ F60 đến F80 ở 60 Hz. Trong F66–74, F68 đế trái ở 0,60 mm và phải ở 139,49 mm so với Y = 0. F72 hai đế ở 0,60 và 0,61 mm. Dùng biên 1 mm cho quan sát gần sàn của clip này. Mũi kiếm ở 15,49 mm tại F68 và gần sàn nhất tại F69 với 5,26 mm. Góc chiêu cho thấy chân trước hãm và thân hạ, góc rộng khó phân biệt bàn chân sau với vạt áo. Hình học không xác nhận lực hoặc va chạm vật lý. Giữ mốc dựng F68.

**D · Ảnh Liệt.** Tua F185–247 hai lần ở hai góc. Đối chiếu toàn bộ các điểm đo của cả hai chiêu cho sai lệch bằng 0 khi tua lại cùng góc. Sáu mốc dưới đây khớp dữ liệu R1. Lấy sai phân đối xứng tại 60 Hz, cửa sổ ±3 khung, trừ vị trí hông trong cùng hệ trục sân. Đỉnh tương đối vẫn giữ khi mở rộng từ ±2 sang ±3, kể cả F214 nằm sát biên cũ.

| Mốc dựng | 195 | 204 | 212 | 221 | 231 | 240 |
|---|---:|---:|---:|---:|---:|---:|
| Đỉnh tốc độ mũi kiếm so hông | 196 | 203 | 214 | 220 | 232 | 239 |
| Đỉnh tốc độ mũi kiếm so sân | 196 | 202 | 213 | 219 | 232 | 238 |
| Dịch trên hình so hông (px phải, lên) từ F−1 đến F+1 ở góc chiêu | 14, 123 | −147, 3 | −26, 96 | −31, −164 | −14, 116 | 173, −58 |

Tự xem dải hình xáo thứ tự, mỗi đoạn từ F−4 đến F−1. Ở F204 và F231, giáp đối phương che một phần tư thế chuẩn bị. Tại F240, hướng nhìn trước mốc dễ khác hướng dịch qua mốc. Phép đo cho thấy nhịp lặp xen kẽ đường kiếm hướng lên với các nhát khác. Giữ sáu mốc. Chưa có đánh giá mù từ người chơi hoặc dữ liệu trúng đích. Video xem lại được ghép từ ảnh tua chính xác, phát 1×, 0,5× và 0,25×. Chưa đo tốc độ kết xuất trực tiếp bằng video này.

**E · Phần đưa vào kỹ năng.** [Công cụ đo](../../.agents/skills/aaa-combat-animation/scripts/coverage.mjs) tách thời gian chờ với thời gian chuyển và đo đỉnh vận tốc trong cửa sổ riêng từng nhát. [Kiểm thử](../../.agents/skills/aaa-combat-animation/scripts/test-coverage.mjs) có ca thiếu bên trụ, yêu cầu qua biên, lỗi số thực, đỉnh bằng nhau, khung bị thiếu và chuyển động gốc. Hướng dẫn dùng lại trên các nhánh và chiêu khác. Các số đo của HIYUKI chỉ lưu tại đây.

### Tái kiểm tra

PowerShell từ gốc dự án, Node 24, Chrome và FFmpeg có drawtext. Cần model và nội dung Studio Demo đã cài. Dùng thư mục mới bên dưới `work/`. Dừng nếu một lệnh báo lỗi.

```powershell
$out = "work/hiyuki-research-$([guid]::NewGuid())"
node pipelines/hiyuki-iai/gait-study.mjs $out
node pipelines/hiyuki-iai/gait-check.mjs $out
$first = (Get-FileHash "$out/playback.json").Hash
node pipelines/hiyuki-iai/gait-check.mjs $out
if ((Get-FileHash "$out/playback.json").Hash -ne $first) { throw 'Hai lượt đo khác nhau' }
node pipelines/hiyuki-iai/phase-check.mjs $out
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node pipelines/hiyuki-student10/review-r1.mjs "$out/capture"
node pipelines/hiyuki-student10/measure-r1.mjs "$out/capture"
node .agents/skills/aaa-combat-animation/scripts/test-coverage.mjs
```

[Đo pha](../../pipelines/hiyuki-iai/phase-check.mjs) xuất **phase.json**. [Bộ chụp](../../pipelines/hiyuki-student10/review-r1.mjs) chỉ gắn điểm đọc rig vào phản hồi trình duyệt thử nghiệm, xuất ảnh và **review.json**. [Bộ đo](../../pipelines/hiyuki-student10/measure-r1.mjs) xuất **timing.json**, `hoa.mp4` và `anh.mp4`. Thêm `--metrics-only` nếu chỉ cần tính lại số đo. Không lưu tư liệu X vào kho nguồn.

## Câu hỏi quyết định

1. **Khi nào có thể đổi đi ↔ chạy?** Hai chiều của `walk_jog` đều đổi khi chân trái trụ. Cần biết chính xác những pha nào đã có dữ liệu và độ trễ nếu phải chờ pha phù hợp.
2. **Người xem có thấy lực đi từ đâu?** Với một cú đáp có kiếm, cần phân biệt lúc chân chống, lúc kiếm chạm và lúc chân còn lại hạ xuống, kể cả khi tắt hiệu ứng.
3. **Có đọc được từng nhát của chuỗi nhanh?** Tách nhịp của thân và kiếm khỏi các mốc âm thanh, ánh sáng. Chỉ đề xuất sửa nếu phát hiện vấn đề ở tốc độ thường.

## Chọn nguồn

Tìm bằng tiếng Anh và Nhật trên X và bản lưu chuỗi bài. Bắt đầu từ các cụm `locomotion transition coverage`, `foot contact phase`, `combat posing weight transfer`, `combo cadence anticipation`, `歩行 走行 切り替え 接地` và `剣 アニメーション 予備動作`. Ưu tiên bài của người thực hiện có mô tả kỹ thuật, hoặc bài phân tích từng tư thế có thể kiểm chứng. Tìm thêm theo tên tác giả, liên kết mã, bài tác giả tự đính chính và ví dụ phản chứng. Đếm một chuỗi là một nguồn. Dừng khi đã có phép thử phân biệt được các giả thuyết hoặc ghi rõ bằng chứng còn thiếu.

Chỉ chọn khi đủ bốn điều kiện. Xác định được tác giả và bài gốc, có nhận định kiểm chứng được, giải quyết khoảng trống cụ thể của dự án, có thể thử cục bộ trên tài sản hiện có. Loại bản đăng lại trùng, đoạn khoe thành phẩm thiếu giải thích, quảng cáo công cụ và mẹo đã có cùng phép thử trong skill. Lượt thích và độ mới không quyết định ưu tiên.

Đã đối chiếu mã bài, tác giả và ngày UTC qua dữ liệu công khai của FxTwitter. Do truy cập trực tiếp X bị hạn chế, phần chữ của các chuỗi được đọc qua Thread Reader. Các liên kết dưới đây dẫn tới cả bài gốc lẫn bản đọc. Các nhận định phụ thuộc hình ảnh ngoài phần đã lấy mẫu vẫn là giả thuyết.

| Ưu tiên và bài | Điều tác giả mô tả hoặc phân tích | Phần đề xuất thêm cho dự án |
|---|---|---|
| 1 · [Dan Lowe, 06/02/2019](https://x.com/danlowlows/status/1093209026563895301) · [bản đọc](https://threadreaderapp.com/thread/1093209026563895301.html) | Thu chuyển động phù hợp với đường đi thực tế, để dư chuyển động hai đầu khi dùng clip ngắn. | Lập bảng độ phủ theo chân, pha và hướng đổi tốc độ trước khi quyết định cần thêm clip nào. Giữ cách chọn clip thủ công làm mốc. |
| 2 · [Richmond Lee, 07/02/2020](https://x.com/Richmond_Lee/status/1225886892320641024) · [bản đọc](https://threadreaderapp.com/thread/1225886892320641024.html) | So dáng chân đẩy, hướng nghiêng, độ xoắn và vị trí đầu để phân tích cảm giác lực trong hai tư thế đánh. | Bổ sung cách chấm riêng chân chịu lực, hướng truyền lực và đường kiếm ở nhiều góc. Bài gốc phân tích cú đấm, cần kiểm lại khi áp dụng cho kiếm. |
| 3a · [Jason de Heras, 18/02/2021](https://x.com/jasondeheras/status/1362294053841215494) · [bản đọc](https://threadreaderapp.com/thread/1362294053841215494.html) | Phân tích khoảng cách thời gian giữa đòn, dáng chuẩn bị và nhấn nhịp kết thúc. | Đo độ phân biệt giữa các nhát khi giữ nguyên mốc dựng. Kiểm giả thuyết nhấn nhịp cuối có cần thiết cho chuỗi này hay không. |
| 3b · [Adam Turnbull, 10/04/2019](https://x.com/animturnbull/status/1116028893125677057) · [bản đọc](https://threadreaderapp.com/thread/1116028893125677057.html) | Trong ví dụ của tác giả, mẫu nhịp ổn định và dáng báo trước giúp người chơi học chuỗi. | Dùng làm đối chiếu với 3a. Kiểm khả năng đọc nhịp lặp và hướng kế tiếp. Không suy diễn từ đòn của đối thủ sang độ khó của HIYUKI. |

**Nguồn đối chứng.** [Nabe](https://x.com/nabe_ai_dev_pt/status/2134499594671366246) và [mã Gait Motion](https://github.com/na-bey/gait-motion/tree/2612fc64a7327f8a0c5cfdbe87585b9b916298c5) đã được [phân tích và đo trên HIYUKI](gait-motion.md). Dùng lại kết quả, tránh tính như một phát hiện mới.

**Tạm gác.** [Jude Morey](https://x.com/jude_morey/status/1581685116786864128) mô tả [căn vị trí hai nhân vật trước tiếp xúc](https://threadreaderapp.com/thread/1581685116786864128.html). [Cơ chế chỉnh quỹ đạo](../../.agents/skills/aaa-combat-animation/references/mechanics.md) đã có. Mở lại khi có cặp tấn công và nhận đòn được duyệt với lỗi sai cự ly. Chưa đầu tư hệ thống tìm kiếm chuyển động, huấn luyện, mô phỏng vải toàn thân hay sửa VFX trong đợt này.

## Phương pháp và tiêu chí quyết định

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

## Track 2 · transitions, secondary motion, stroke timing, idle and face

**Sources read and all four pilots run on 2026-12-21, followed the same day by a second round on how strokes end, the fastest frames of a swing and eye timing; the findings of both are in the skill.** The user limited every experiment to HIYUKI on 2026-12-21, so T2-2 and T2-4 below were re-aimed at her. Track 1 above (sections A–E) covers gait phase coverage, landing poses and the rhythm between strokes. Track 2 takes four questions it leaves open. It uses the same selection rule and the same decision table (section E). Written in English because project documents are moving to English; the sections above will follow when the file is translated.

### What was read and how far it can be trusted

Four reading passes, one per question, searched X in English, Japanese and Korean, then read each post through the public FxTwitter data and each thread through Thread Reader. All 56 post links in the evidence notes were checked again afterwards: 55 resolve to the stated author and date; two Richmond Lee ids returned 404 and were withdrawn. The 30 posts cited below are all in the 55. The second round added three passes with the same method, reading threads through the FxTwitter thread data because Thread Reader now asks for a login. After it, all 53 X links in this file and in the skill were confirmed again: each post exists and belongs to the named author. A single 404 from that service proved temporary for one of the two withdrawn ids, so a failed lookup is retried before a post is dropped.

Limits that apply to every row: attached videos and images were not viewed, replies were counted but not read, and blog posts were read as text only (no linked code was run). A claim that depends on a picture stays a hypothesis until the picture is checked. Evidence notes are in `work/x-research/claude/` (not in git); no X media is stored in the repository.

### Corrections to the starting assumptions

- **HIYUKI has no runtime springs.** Her hair, cape and ribbon are baked into the clips ([avatar.ts](../../apps/studio/avatar.ts)). Runtime chains exist on Qingxiao ([secondary.ts](../../packages/animation/secondary.ts): Verlet, step at most 1/120 s, capsules tested against chain tips only) and on Xueli (three-vrm, one update per frame, no substeps). The spring pilot therefore runs on those two, and for HIYUKI the question becomes when to bake and when to simulate.
- **Clip switching today is a plain crossfade.** Weight easing in the practice opponent and in Xueli, and a six-frame bone lerp after a cancel in [HIYUKI's combat rig](../../projects/studio-demo/content/characters/hiyuki-combat/rig.ts). Nothing inertializes. The Studio walk and jog transition was not traced.
- **Blink and breathing are driven only on the character display stand** ([home.ts](../../apps/studio/vrm/home.ts)): blink every 2–6 s, 20 % double blinks, a 4.2 s breathing sine. Nothing produces eye darts, leads a head turn with the eyes, or arbitrates blink against an expression that already closes the eyes.

### Question 1 · Which blend survives an interrupted clip?

| Source | What the author states | Limit |
|---|---|---|
| Daniel Holden, [26/02/2023](https://x.com/anorangeduck/status/1629912955058888706) and [10/10/2023](https://x.com/anorangeduck/status/1711758390710378838), with his two blog posts | Dead blending extrapolates the outgoing pose from its velocity with decay, then crossfades into the live clip. He presents it as often better than inertialization when clips are not synced or transitions are frequent. | The blog posts were read in summary; they are reported to admit overshoot and damped detail. Re-read before any wording enters the skill. |
| Daniel Holden, [03/06/2022](https://x.com/anorangeduck/status/1532709955819782152) and [10/08/2024](https://x.com/anorangeduck/status/1822280109941801301), with [his article](https://theorangeduck.com/page/inertialization-transition-cost) | The cost of a transition can be measured as the total displacement an inertialized blend adds: the area under the decaying offset of a critically damped spring. Checked directly in the article. | His follow-up says the cost under-penalises some large offsets. It is per joint and says nothing about feet. |

Parked: あかさき, [08/06/2026](https://x.com/akasaki1211/status/2063965192011305144) and [09/06/2026](https://x.com/akasaki1211/status/2064360291820069240), a view of source, offset and result curves; useful as a debug plot, not as a rule. Dropped: a 2019 post crediting the Gears team, with no technical claim. No source compares foot sliding between the three methods, and two failure reports seen in search results (feet under the floor, legs breaking) could not be traced to a post.

**Pilot T2-1.** Offline, on sampled HIYUKI clip data. Take interrupt pairs (attack recovery into jog, jog into a draw cut, a reaction into idle) at several source phases. Run crossfade, inertialization and dead blending with the same blend time. Measure the angular velocity jump at the switch, support-foot slide, foot sink below the floor, the remaining deviation after 0.4 s, and that authored event counts are unchanged. Then test whether Holden's cost ranks the entry frames. **Reject** a method that moves a contact or delays control. **Reject** the cost as an entry-frame rule if its rank correlation with the measured jump is below 0.6. Keep the crossfade if the differences cannot be seen at normal speed.

**Result of T2-1 (21/12/2026).** Run offline on four clips in HIYUKI's GLB (walk, idle, the iai draw performance, cheer): 6 interrupt pairs and 328 cases, with a 0.2 s blend and with the 0.1 s blend her cancel uses today. Each cell for 0.2 s is median / 90th percentile / worst.

| Measure | Crossfade | Inertialization | Dead blending |
|---|---:|---:|---:|
| Joint rate change across the switch (deg/s) | 186 / 672 / 830 | 148 / 348 / 468 | 101 / 192 / 236 |
| Peak kick of the correction (deg/s²) | 20 290 / 72 949 / 1 316 998 | 14 771 / 26 368 / 32 828 | 13 718 / 20 721 / 1 283 652 |
| Toe travel while the destination has that foot planted, both feet (mm) | 224 / 751 / 2623 | 230 / 577 / 1282 | 227 / 587 / 1382 |
| Sink below the floor (mm) | 3.0 / 19.6 / 109 | 1.4 / 11.1 / 123 | 1.9 / 10.7 / 130 |
| Growth of a joint's offset after the switch (deg) | 3.7 / 20.1 / 33.0 | 2.3 / 11.3 / 17.4 | 3.5 / 16.9 / 29.6 |

- **Feet are not decided by the blend method.** Toe travel is within 20 mm between the three methods in 223 of 328 cases, and the medians differ by 3 %. Every method sinks more than 100 mm in its worst case (the iai performance interrupted into a walk). A foot solve after the blend decides this; HIYUKI's combat rig already has one.
- **A per-frame shortest-arc blend can flip.** In 32 crossfade cases and 16 dead-blending cases the right upper arm kicks by more than 200 000 deg/s². In every one of them the two clips hold that joint 160–178° apart, so the shortest arc changes side during the blend. Inertialization fixes the offset once at the switch and had no such case.
- **The Hermite prototype lets the offset grow.** A joint's offset grows by up to 17.4° at 0.2 s and 36.7° at 0.1 s before it decays.
- **The transition cost does not rank entry frames here.** Its rank correlation with what was measured afterwards reaches 0.6 in 7 of 68 comparisons (highest 0.75; the guarded method below is counted too). By the rule set before the run it is rejected as an entry-frame rule on this data.
- At 0.1 s the order is the same and every method kicks harder: the median rate change across the switch is 474, 390 and 365 deg/s.

Limits. No render was reviewed, so "visible at normal speed" is not judged. The clips are the raw ones in the GLB, not the approved gait pack or the combat move set. Feet are measured at the toe joints, not on the sole mesh. Inertialization is the unguarded Hermite prototype the skill describes, and dead blending uses one fixed 0.1 s half-life rather than the author's per-joint fit. The cost uses the rotations of 22 body joints only.

**Follow-up on the combat kit (21/12/2026).** The same comparison on HIYUKI's baked combat motion: the 226 switches a player or an authored sequence can reach (chain windows, dodge windows, openers out of guard, returns to guard, sequence joins), with the six-frame window her rig uses. Her rig freezes the outgoing pose and fades it out, so that is the baseline. Median rate change of the fastest body joint across the switch, in deg/s:

| Switches | Frozen fade (today) | Inertialization | Guarded inertialization | Dead blending |
|---|---:|---:|---:|---:|
| Outgoing move still faster than 200 deg/s (136: chains and dodges) | 325 | 183 | 264 | 149 |
| Outgoing move slower than 60 deg/s (76: guard, move ends) | 30 | 111 | 323 | 26 |
| All 226 | 188 | 142 | 270 | 80 |

- **Each method loses a different side.** A frozen or faded source drops the rate the outgoing move still has. Inertialization carries that rate but shows the incoming move at full rate from its first frame, which costs it when the incoming move starts fast from a still pose. Dead blending carries the outgoing rate and eases the incoming move in, and had the smallest rate change in both groups.
- **A guard against offset growth is the wrong fix.** A guarded quintic (drop a rate that points away from the destination, shorten the window, never push) keeps the offset from growing at all, and its rate change is as large as the frozen fade or larger. Most of the growth measured above is the incoming move departing from a pose that is still catching up, not an overshoot.
- **The flip has a tested fix.** Keeping each joint on the side of the arc it took on the frame before removes every flip in the raw-clip study: 32 crossfade cases and 16 dead-blending cases at 0.2 s, 24 and 17 at 0.1 s, all to 0. Daniel Holden [describes the same failure and the same fix](https://theorangeduck.com/page/dead-blending) for dead blending, which makes this the second case the decision table asks for.
- **The combat kit has no flip today, and one narrow margin.** No reachable switch changes side inside the six frames. Four come within 30° of opposite: the heavy chop (H1) cancelled into the right dodge (ER) at frames 59–62 leaves the left hand 168° to 151° from the pose it blends into.

Limits of the follow-up: rotations of 22 body joints only. The rig's foot and grip solve, its finger rules and the root travel are not included, and no render was reviewed.

**Decision (21/12/2026).** HIYUKI's cancel blend is not changed: a runtime change needs a paired render at normal speed first, and hit timing, cancel windows and hit-stop stay with gameplay. Recorded for her: dead blending is the candidate to render against the frozen fade on chain and dodge cancels, and the H1 into ER left hand is the switch to watch if either clip is re-authored. Into the skill, in [its section on switching clips](../../.agents/skills/aaa-combat-animation/references/continuity.md): choose the method by which side is moving at the switch, check joints close to opposite before any per-frame blend, keep the arc side, do not expect the blend to fix feet, and do not rank entry frames by the transition cost alone.

```powershell
node .agents/skills/aaa-combat-animation/scripts/test-blend.mjs
node pipelines/hiyuki-iai/blend-study.mjs work/x-research/claude/t2-1 0.2
node pipelines/hiyuki-combat/cancel-blend.mjs work/x-research/claude/t2-1
```

[The blend methods and measurements](../../.agents/skills/aaa-combat-animation/scripts/blend.mjs) are pure functions with [their own checks](../../.agents/skills/aaa-combat-animation/scripts/test-blend.mjs). [The raw-clip study](../../pipelines/hiyuki-iai/blend-study.mjs) and [the combat-kit study](../../pipelines/hiyuki-combat/cancel-blend.mjs) each write a table and a JSON file.

### Question 2 · Do hair, skirt and sash stay stable?

| Source | What the author states | Limit |
|---|---|---|
| まじかる☆しげぽん, [13/05/2020](https://x.com/m_sigepon/status/1260541960181280770) | Setting the spring-bone centre stops chains from going wild when the avatar travels through the world. | The default stays world space; neither project solver uses a centre today. |
| すのー, [22/04/2020](https://x.com/snow_mil/status/1252984489476669440) | Colliders push bones, so the mesh between two bones still passes through. | Matches the code: only chain tips are tested. |
| kano_kenaz, [01/06/2024](https://x.com/kano_kenaz/status/1796754383289417848) | Sway grows at lower frame rates, and a stall or freeze makes chains jump. | Hearsay by the author's own account. The skill already names a 30/60/120 Hz test but gives no pass value. |
| Iker J. de los Mozos, [23/09/2025](https://x.com/soyposmoderno/status/1970622806061932905) | Simulation should reinforce the animator's pose and be blended back per region. | Full cloth simulation is out of scope; only the per-bone blend idea is kept. |
| 安田現象, [06/04/2020](https://x.com/gensho_yasuda/status/1247109690871271425) | Keys all secondary motion by hand, because simulation breaks on directed motion and ends up baked and edited anyway. | Counter-example: Live2D, [01/12/2017](https://x.com/Live2D/status/936498710153797633), simulate, bake, then hand-edit. Two opinions, so this is a starting rule to test. |

Parked: シドウミツキ, [01/12/2020](https://x.com/V_sdmk/status/1333708367412424706) (thread body could not be read). Dropped: tips that only exist in VRChat PhysBones, tool advertising, showcases.

**Pilot T2-2.** One fixed body path (fast dash, two-frame stop, fast turn, teleport) through both solvers at 30, 60 and 120 Hz. Report per chain the peak tip excursion on the teleport frame, the settle time to 2 cm, the RMS difference between rates, and penetration counted along chain segments rather than at tips only. **Reject** the centre-space advice if the existing carry and re-seed logic already keeps the teleport excursion within the settle tolerance. For HIYUKI, record which baked chains would have failed these checks if simulated; that decides bake or simulate per chain.

**Result of T2-2 (21/12/2026), re-aimed at HIYUKI.** She has no runtime solver. Track 1 has since covered frame rate, centre space and teleport on a point-chain control, and relative tip motion in her gait and sword-skill clips ([section above](#chuyển-động-phụ-và-quán-tính-trên-hiyuki)); segment penetration is still untested. This pilot takes what that leaves open: her 16 combat clips and the 226 reachable switches between them. The measure is the skill's jump test, the second difference of a tip's position over three 60 Hz frames, on her 13 chain tips (7 hair, 2 ribbon, 4 cape).

- **The jump test needs a control, and with one her bakes pass.** The same tip carried rigidly by the body (chain joints frozen at the clip's first frame) jumps more than the baked tip in all 15 moves: the worst baked cape tip per move is 14 to 181 mm, the same tip carried rigidly 55 to 484 mm. In the guard stance nothing moves and both stay under 2 mm. The largest baked value, 181 mm in the closing spin (S1), sits under 257 mm for the rigid tip. Without the control those numbers read as faults.
- **The switches add almost nothing.** With today's blend (chains fade with the body over six frames) a tip jumps more than 20 mm beyond what the two clips do alone in 8 of 226 switches. All eight are the rising cut (A2) cancelled into a side dodge at frames 27–28: cape tips reach 50–64 mm where the clips alone reach 15–27 mm.
- **A blend of their own makes baked chains worse.** Giving only the chain joints a longer window or a carried rate, while the body keeps its six-frame fade, raises those 8 switches to between 43 and 132, with cape tips up to 250–449 mm. Baked chain rotations fit the body pose they were baked with. Her cape hangs from the upper arms and its keys cancel arm motion, so on another schedule it swings with arms it was not solved for.

Limits: joint tips only, not the cape mesh; positions are relative to the hips' rest position, so root travel is excluded. No render was reviewed.

**Decision (21/12/2026).** Into the skill: [the jump test](../../.agents/skills/aaa-combat-animation/references/acting.md) is read against what the carrier alone does and, across a switch, against the two clips alone; [the section on switching clips](../../.agents/skills/aaa-combat-animation/references/continuity.md) says to switch baked chains with the body. Recorded for HIYUKI: A2 into a side dodge is the only switch that adds a cape jump. Hand-keyed versus simulated-then-edited secondary motion (安田現象 against Live2D) is not decided by this data.

```powershell
node pipelines/hiyuki-combat/chain-switch.mjs work/x-research/claude/t2-2
```

### Question 3 · How is one stroke timed inside?

| Source | What the author states | Limit |
|---|---|---|
| ねこまたや, [18/02/2021](https://x.com/info_nekomataya/status/1362304602415067136) and [the spacing chart](https://x.com/info_nekomataya/status/1362419662026207235) | A hold (タメ) is a dwell between motions; spacing (ツメ) is how the travel is divided. Four patterns: even, both ends, late, early. | 千葉高雪, [20/02/2021](https://x.com/takayuki_chiba/status/1362976581191303168), uses the two words differently. The terms are disputed; the measurable parts are not. |
| Black Beard Design Studio, [13/06/2025](https://x.com/BlackBeardDS/status/1933404874299093497), with the linked article | Game motion often shortens the wind-up for light attacks, dodges and jumps, and pays for it with stronger key poses, a stronger impact pose and a longer follow-through. | No frame counts. The article also warns that enemy attacks become unreadable. |
| Richmond Lee, 04/05/2021, [first frame](https://x.com/Richmond_Lee/status/1389662246477783041) and [the hold](https://x.com/Richmond_Lee/status/1389662252005937154) | In one 2D fighting-game attack the first frame lasts 0.02 s and the wind-up pose is held longest, 0.07 s. | 2D sprite timing, and the rest of the thread could not be read. Use the pattern, not the values. |
| ニカイドウレンジ, [30/04/2020](https://x.com/R_Nikaido/status/1255864975337254914) | After a hit-stop of N frames, skip N later frames so the attack does not end late. | Hit-stop belongs to gameplay. Hand-off note only. |
| Jason de Heras, 22/04/2021, [part 1](https://x.com/jasondeheras/status/1385103490670731272) and [part 2](https://x.com/jasondeheras/status/1385104062157254660) | Hit pause is chosen per stroke and affects attacker and victim. | Design context; no values adopted. |

Parked: Masahiro Emoto, [26/01/2024](https://x.com/masahiroemotion/status/1750763554020659317) (the claim is in an image), and stepped playback on twos or threes, which is a style decision for the user. No source gives frame counts for a 3D sword wind-up.

**Pilot T2-3.** Build a spacing and dwell descriptor from the same rows track 1 already captures (`frame`, `tip`, `root`): tip travel per frame, runs of frames below 10 % of peak speed, where the longest run sits, and one of the four spacing labels. Run it on strokes the user approved and on strokes the user rejected. **If it does not separate them, drop all five sources.** Hit timing, cancel windows and hit-stop values stay read-only; anything found about them goes to gameplay as a note.

**Result of T2-3 (21/12/2026).** No HIYUKI stroke is on record as rejected, so the planned test (separate approved from rejected strokes) could not run. In its place the descriptor had to pass tip paths with known timing, separate the kit's heavy moves from its light ones, and show a difference against a reference performance on the same rig. It did all three. The swing is the run of frames above 10 % of the peak tip speed; frames are at 60 Hz.

| Stroke | Hit frame | Peak frame | Peak tip speed (m/s) | Held before release | To peak | Peak to rest | Spacing |
|---|---:|---:|---:|---:|---:|---:|---|
| A1 · sweep | 16 | 17 | 28.1 | 1 | 7 | 3 | even |
| A2 · rising cut | 13 | 12 | 28.1 | 1 | 5 | 7 | slow both ends |
| A3 · low cut | 25 | 27 | 24.4 | 1 | 11 | 6 | slow both ends |
| H1 · heavy chop | 40 | 38 | 32.4 | 15 | 7 | 5 | slow start |
| C1 · one-hand counter | 15 | 14 | 23.7 | 1 | 5 | 5 | even |
| S1 · closing spin | 24 | 22 | 42.2 | 0 | 21 | 6 | slow start, swing starts on the first frame |
| S2 · diagonal chop | 26 | 28 | 23.5 | 1 | 12 | 3 | slow both ends |
| J1 · leaping chop | 40 | 38 | 33.7 | 10 | 6 | 8 | slow both ends |
| J2 · leaping return | 30 | 28 | 26.7 | 1 | 8 | 9 | slow both ends |
| Iai clip, final cut | – | 175 | 36.1 | 12 | 6 | 17 | slow end |
| Iai clip, three earlier strokes | – | 47, 86, 125 | 13.2–14.7 | 1–3 | 2–24 | 8–20 | slow both ends |

- **Only the two heaviest moves hold before release.** H1 holds 15 frames and J1 10; the other seven strokes hold 0 or 1. The iai clip's final cut holds 12. This is the pattern Richmond Lee times in 2D, and it separates the kit's weight classes as authored.
- **The kit's blades stop two to three times sooner than the reference.** Tips fall below a tenth of their peak speed 3 to 9 frames after the peak (median 6); the iai strokes take 8 to 20 (median 16). A1 and S2 fall below that line in 3 frames from 28 and 24 m/s; round 2 below shows A1 does not stop there. Whether that is the intended snap or a missing follow-through is a direction call; Black Beard Design Studio's note says a short wind-up is paid for with a longer follow-through.
- **Every tip speed peak sits within 2 frames of its hit frame.** Nothing here asks for a change to hit timing.
- The four spacing labels were all produced, but two sets of 9 and 4 strokes cannot say which label reads better.

Limits: tip positions are in the character's own space without runtime travel. The reference is one mocap-based performance with one clear cut; it was not made for cancels. No render was reviewed and no stroke was retimed.

**Decision (21/12/2026).** The five sources stay as questions to ask of a stroke, not as numbers. [The stroke descriptor](../../.agents/skills/aaa-combat-animation/scripts/stroke.mjs) and [its checks](../../.agents/skills/aaa-combat-animation/scripts/test-stroke.mjs) go into the skill's [pose blocking](../../.agents/skills/aaa-combat-animation/references/choreography.md). HIYUKI's kit is not retimed. Recorded for her: A1 and S2 are the strokes to look at first if follow-through is reviewed, and S1 has no still pose before its swing.

```powershell
node .agents/skills/aaa-combat-animation/scripts/test-stroke.mjs
node pipelines/hiyuki-combat/stroke-study.mjs work/x-research/claude/t2-3
```

**Round 2 (21/12/2026) · how a stroke ends.** A second reading pass looked for what animators say about the end of an attack. Kept, all read as text:

| Source | What it says | Limit |
|---|---|---|
| [Richmond Lee](https://x.com/Richmond_Lee/status/1389663024584151043), a heavy punch drawing by drawing | The fastest drawing comes right before the full extension, which is held; three slower settle drawings follow, then a held pose where the arms reverse, then the return. | 2D, no weapon, a heavy attack. The drawings were not viewed. |
| [Richmond Lee](https://x.com/Richmond_Lee/status/1431687391601778689), a 2D intro | A controlled strike goes barely past its impact pose; the body then holds still while hair and cloth carry the follow-through. | Not a cancellable attack. |
| [Yudou](https://x.com/Yudou/status/1492213645530521600), pixel animator | Quick moves pass their end position and come back. | No amount given; disagrees with the row above. |
| [Jason de Heras](https://x.com/jasondeheras/status/1358654467898417152), combat designer | Cancel rules are set against the hit frames, so the part after them can be cut. | His own tests of two shipped games. |
| [Jonathan Cooper](https://x.com/GameAnim/status/983012396166856704) relaying Takahisa Taura | Response is tuned with each animation's cancel timing and start-up (about 10 frames to the hit in one attack). | One attack in one game. |

No source gives a tip speed, an overshoot distance or a settle count for a 3D sword at 60 Hz, and none calls a short stop a fault. Each expects something to continue after it. [stroke-end.mjs](../../pipelines/hiyuki-combat/stroke-end.mjs) asks that of her nine strokes.

- **Correction to round 1: A1 does not stop.** Its tip is under a tenth of the peak for one frame (9 %) and is back at 39 % two frames later, heading the other way. A2 and C1 do the same and carry on forward. Two of the four reference strokes in the iai clip also turn within one frame. The count "3 frames from peak to rest" hangs on the 10 % line: sampling the tip relative to the hips turned A1's 3 into 18. Read a short stop from the speed profile after the peak, not from one count.
- **Every stop is a moving hold.** The tip stays under 10 % for 1 frame in A1, A2 and C1, 3 in S2, J1 and J2, 7 in S1, 11 in A3 and 13 in H1. In none of those frames is it under 2 %: it drifts 28 to 381 mm.
- **Little overshoot.** The tip runs past the place where its stop ends by 96 mm in H1, 59 in A3, 51 in S2, 32 in A2 and under 8 mm in the other five.
- **Hair and cape never stop with the blade.** Three frames after the swing ends the fastest cape tip is still at 13 to 91 % of its own peak in eight strokes, and a group takes 19 to 29 frames to fall under a tenth. The exceptions are S1 (cape at 7 %, hair quiet after 5 frames) and H1's hair (7 frames).
- **Nothing cuts a swing.** The earliest chain or dodge comes 4 to 17 frames after the swing ends, with the tip at 3 to 30 % of its peak, and always after the hit frame. The hit comes 13 to 40 frames into the move (A2 13, C1 15, A1 16).
- Frames after the swing over frames of the swing run from 0.86 (S1) to 2.69 (H1); the punch in the first row works out at about 1.4. A reference point only.

Limits: the same tip data as round 1, no render, and no stroke the user rejected to compare with. The cape and hair shares are against each tip's own peak in that clip.

**Decision (21/12/2026).** `settle` and `arc` join [the stroke descriptor](../../.agents/skills/aaa-combat-animation/scripts/stroke.mjs), and the skill's [pose blocking](../../.agents/skills/aaa-combat-animation/references/choreography.md) now reads the end of a stroke in four parts: the speed profile after the peak, the length of the stop and what follows it, whether hair and cloth still move, and the tip speed at the earliest cut. The kit is not retimed. Recorded for HIYUKI, replacing the round 1 note: A1, A2 and C1 have no held end pose; a hold of a few frames on a copy, with hit frame and gates unchanged, is the version to render beside them.

```powershell
node pipelines/hiyuki-combat/stroke-end.mjs work/x-research/claude/t2-3
```

**Round 2 (21/12/2026) · the fastest frames of a swing.** A third pass asked how a swing stays readable when the tip travels half a metre in a frame. Kept, read as text:

| Source | What it says | Limit |
|---|---|---|
| [Avery Adams](https://x.com/Adams_Animator/status/1783843473465991434), gameplay animator | A weapon trail lets an attack travel further per frame; it does the job of a smear. | The clip was not viewed. |
| [Blockbench](https://x.com/blockbench/status/1616060074031517696), a tool maker's tips | The largest part of an attack may pass in one or two frames if the eases are long; without motion blur, stretch the object along its motion. | Not a studio animator; frame rate not stated. |
| [Dan Root](https://x.com/DanRoot_VGAS/status/1651209384469381122) | A smear must stay between the two frames it stands in for. | Stated for 2D. |
| [Robert Morrison](https://x.com/RobertAnim8er/status/1652780167671033856), cinematic animator | 60 frames a second is often 30 keyed and the rest interpolated, which adds no detail and can change spacing. | Describes studio practice, not a rule. |

No verified post says where the fastest frame belongs against the hit frame, or how the hand's path should relate to the tip's. `arc` in the stroke descriptor measures the path of each swing.

- **Her arcs are clean.** Seven of the nine kit swings never bend the other way; H1 and J1 do once. The direction of travel changes by at most 21 to 34° between frames (62° in J2).
- **Steps are large and spread out.** The tip moves up to 0.40 to 0.74 m in one frame and the blade turns up to 21 to 38°. The largest step is 8 to 17 % of the swing's travel and the largest two together 17 to 32 %, so the travel is not packed into one or two frames.
- **Every long frame has a trail.** Frames where the tip moves more than half the blade length number 0 (S2) to 7 (S1) per stroke, and all lie inside the kit's trail window.
- **The trail joins frames with straight lines.** A straight join cuts 20 to 48 mm inside the arc at these steps, and [the ribbon](../../projects/studio-demo/content/effects/hiyuki-combat/effects.mjs) places its points by straight interpolation between frame samples. This is a note for the effects work; nothing was changed.
- **The blade turns about the hand.** The tip travels 2.7 to 4.6 times as far as the hand in the kit and 1.0 to 1.8 times in the iai clip, where the arm carries the blade. No source gives a rule for this.
- **The reference is keyed at 30 Hz.** The iai clip's keys are 33.3 ms apart, and its steps come in pairs (pattern 1.8 to 9.1, against 1.0 to 1.6 in the kit). Sampled at 60 Hz every second frame is an in-between, so its peak frames are known to within a frame and round 1's comparison with it carries that slack.

Limits: the 20 to 48 mm is the sagitta estimated from three consecutive samples, not a measured trail. Readability against the camera was not tested here; track 1's sightline tools cover it. No smear or stretched blade exists to test Dan Root's rule on.

**Decision (21/12/2026).** The skill's [pose blocking](../../.agents/skills/aaa-combat-animation/references/choreography.md) reads the swing itself with `arc`: bends, largest step, long frames against the trail window, the straight-join error to hand to effects, and the key rate of any reference. Recorded for HIYUKI: the ribbon's straight joins are a candidate for the effects work, and the iai clip is a 30 Hz reference.

### Question 4 · Does the idle face read as alive?

| Source | What the author states | Limit |
|---|---|---|
| TOAnimate, [18/04/2022](https://x.com/TOAnimate_/status/1515909810834837507) | An eye dart takes about one frame; vary timing and distance; the lids follow the cornea. | Feature-film framing; values need checking at game camera distance. |
| PT_CROW, [15/01/2022](https://x.com/PT_CROW/status/1482333361037524992) | In a head turn the eyes move first and one blink falls mid-turn. | Order only, no lag value. |
| gend_VR, [28/02/2019](https://x.com/gend_VR/status/1101090589527793664) | A blink that overlaps an expression is cancelled after 0.1 s and stays off while the expression holds. | One tool's behaviour, but it is deterministic and cheap to check. |
| hinzka, [21/02/2021](https://x.com/hinzka/status/1363277481130610691) | The iris can pierce the lid in a blink; the fix must cover every eye-closing clip. | Extends a check the skill already names. |
| 平松禎史, [28/07/2024](https://x.com/Hiramatz/status/1817468189451960410) | Blinking is performance and should vary; not blinking can show tension. | Only the interval-variation part can be measured. |
| telbo2_design, [16/05/2025](https://x.com/telbo2_design/status/1923376186505249032), and enu_001, [06/12/2023](https://x.com/enu_001/status/1732240308279386336) | Automatic eye motion of ±10° looks unsettled; about ±3° and a lower rate calm it. | VRChat-specific and low confidence. A starting bound to test. |

No source gives blink frame counts, a double-blink rate, a breathing period or a way to hide an idle loop seam for a 3D character. Repeated searches returned the same 2D, VRChat and AI-video posts.

**Pilot T2-4.** Sample the lid morphs while the automatic blink runs over an eye-narrowing expression and a wink. **Fail** if the lid sum exceeds 1.0 or the lids reopen while the expression holds them shut. Then check eye-before-head order in the existing turns and the spread of blink intervals. This runs on the display-stand driver, the only place a blink is produced today. Lowest priority of the four.

**Result of T2-4 (21/12/2026), re-aimed at HIYUKI.** The display-stand driver belongs to another character, so it was not run. HIYUKI's blinks, expressions and eye turns are baked into her 20 packed performance and gait clips (60 Hz), and those were measured.

- **Lid closing has to be measured on the mesh.** The planned test added eye-shape weights. It flags 6 clips (sums of 1.07 to 1.28). Measured as the gap between paired upper-lid and lower-lid vertices, with the full blink as "closed", only 3 clips push the lids past each other: An tâm by 7 % for 10 frames, Bí mật and Hẹn gặp lại by 3 % during the wink. The three clips at 1.28 never pass 1.00, because a relaxed eye at full weight closes 7 % of the gap and a surprised eye opens it by 32 %. The smiling blink closes the eye fully by raising the lower lid, which an upper-lid measure reads as 74 %.
- **Blinks.** 30 blinks, one per 3.2 s of clip. Closing takes 50–683 ms (median 100), the hold 50–300 ms (median 83), reopening 83–683 ms (median 133). Reopening is slower than closing in 16 of 30. Gaps inside a clip run 1.2–4.7 s with none under 1 s, so there is no double blink anywhere. The three loops repeat one fixed schedule every 3.2 to 12.3 s.
- **Eyes glide more than they dart.** 37 eye movements in 13 clips: median 6°, median 117 ms, median peak 52 deg/s. Four finish within 50 ms, the length TOAnimate gives for a dart. The eye turns up to 25° from rest (Liếc nhìn), and nine clips pass the ±10° that the VRChat posts call unsettled, so that bound does not describe authored acting.
- **Eyes lead the head in 3 of 8 turns.** In 3 they start after it, in 2 nothing moves within a third of a second, and a blink falls inside 2 turns. PT_CROW's order is a choice this set makes less than half the time.

Limits: one character and baked data, so nothing is said about a runtime blink driver. The iris-through-lid fault (hinzka) needs the eye mesh against the lid and was not measured. The 3–7 % lid overlap is under a millimetre on a 10 mm blink and was not looked at in a render. Eye movement is taken on the left eye bone.

**Decision (21/12/2026).** Into the skill's [facial acting section](../../.agents/skills/aaa-combat-animation/references/continuity.md): measure lid closing on the mesh, time each blink in three parts, list eye movements by size and length, and record the eye and blink order of each head turn. The sources stay questions to ask of a performance. No HIYUKI clip is changed. Recorded for her: An tâm, Bí mật and Hẹn gặp lại are the three clips to look at for lid overlap, and her eye movements are candidates for a shorter, dart-like version if the acting is revised.

```powershell
node pipelines/hiyuki-iai/face-study.mjs work/x-research/claude/t2-4
```

**Round 2 (21/12/2026) · eye movements and the shape of a blink.** A second pass looked for frame counts. X has few: the only numbers are in two blogs reached from [a Sega motion animator's post](https://x.com/tsubaki995/status/1933000085228621825), [Ryo Wakasugi's note on eye darts](https://ryowaks.com/quicktips-eye-darts/) and [an attendee's notes of a master class by the Pixar animator Michal Makarewicz](https://inopoa.com/animation-master-class-01/). The second is second-hand, and neither states its frame rate; 24 per second is assumed below.

| Source | What it says | Limit |
|---|---|---|
| The two blogs | A tiny dart takes 1 frame (42 ms), a slightly larger one 2 to 3 (83–125 ms), a large eye move 5 to 6 (208–250 ms). Darts move directly and the lids move with them. The closed pose of a blink lasts 1 or 2 frames and the lid eases into the open pose. 7 to 15 blinks a minute. | Feature film, realistic eyes, no sizes in degrees. |
| [紬](https://x.com/tsubaki995/status/1934554884197797889), Sega motion team | Copy the gaze keys onto the lid and scale them: the lid moves on the same frames as the eye. | No number. |
| [Mike Safianoff](https://x.com/mslackinoff/status/1340002629586460673), feature animator | The whole socket moves with a dart. | Shown in a video that was not viewed. |
| [ゼロ](https://x.com/zer0_base/status/1976215567922233469), hobbyist | Open, closed, half, open: no in-between on the way down, one on the way up. Vary the holds. | 2D portrait, own method. |
| [Etherington Brothers](https://x.com/EtheringtonBros/status/2041827962190737590) on another artist's clip | The eyes change direction while the lids are closed. | Commentary on a clip that was not viewed. |

Nothing verified covers overshoot, an offset between the two eyes, how many frames the eyes lead the head, or large anime irises. The face study was extended with a test for each row.

- **Correction to round 1: blink timing.** Round 1 timed closing from the first frame the lid moved, which counted expressions easing in before the blink (up to 683 ms). Timed between a tenth and nine tenths of the lid's travel, and with 5 smiles that close the eyes set apart, the 25 plain blinks close in a median 55 ms (37–161), stay shut 83 ms (50–217) and reopen in 77 ms (55–162). Reopening is the longer side in 18 of 25. The smiles close in 78 ms, hold 167 ms and reopen in 115 ms.
- **The reopening is close to a straight ramp.** The first half of the travel takes 0.42 of the time and the last fifth 0.33 (a ramp gives 0.50 and 0.20), so there is a mild ease into the open pose. The hold varies (spread 0.57 of its mean) and so do the gaps (0.35). The two lids never differ.
- **Length follows size, and only the small movements are slow.** Rank correlation 0.81 over 37 movements. The smallest third (1.0–4.3°) takes a median 100 ms, the middle third (4.5–9.6°) 117 ms and the largest (9.9–33.3°) 167 ms. Against the blogs the middle and large ones fit and the small ones take more than twice the one film frame. This replaces round 1's "eyes glide".
- **Movements are direct.** Peak speed over mean speed has a median of 1.13 (1 for a ramp, 1.5 for a smoothstep) and 4 of 37 run more than a tenth past their end, by about a degree.
- **The lids do not follow the eyes.** Her clips drive no lid shape from the gaze. Of 6 up or down movements of 2° or more outside a blink, the lid gap changes in 3, each time because an expression changes on the same frames. This is a gap in the rig's controls before it is a fault in the acting.
- **Blinks sit on eye movements more than chance.** 11 of 30 touch one, against 6.2 if they fell anywhere in their clip. Two of the 8 movements of 10° or more are made under closed lids.
- 18.5 blinks per minute of clip, above the 7 to 15 of the notes; these are short acting beats, so the rate says little about an idle.

Limits: 37 movements on one eye bone, two of them counted twice because the walk appears in two clips. A movement is a run above 30 deg/s, so slow starts and ends are cut. Whether a lid that follows the gaze reads better on a painted iris was not rendered.

**Decision (21/12/2026).** The skill's [facial acting section](../../.agents/skills/aaa-combat-animation/references/continuity.md) now times a blink on the lid's own travel with closed-eye expressions set apart, reads the length of an eye movement against its size, asks whether the lids follow, and compares blinks on gaze shifts with chance. No clip is changed. Recorded for HIYUKI: no lid control follows her gaze, and her small eye movements take about 100 ms.

### Order and ownership

All four pilots ran offline on HIYUKI only, changed no playable asset, used no paid service and needed no build. On 2026-12-21 the user asked for the research and the skill upgrade to continue without stopping, so each skill change was committed on its own with its evidence above. Track 2 changed `continuity.md`, `runtime.md`, `acting.md`, `choreography.md` and `tool-recipes.md` and added `blend.mjs` and `stroke.mjs` with their checks. It did not edit the files track 1 owns (`mechanics.md`, `direction.md`, `gait.md`, `selection.md`, `visual-loop.md`, `secondary-motion.md`, `SKILL.md`).

Open after track 2, all needing a render or a direction call: dead blending against the frozen fade on chain and dodge cancels; a held end pose on A1, A2 and C1; a trail that follows the arc between frames; the lid overlap in three acting clips; shorter small eye movements and lids that follow the gaze; segment penetration of cape and hair.
