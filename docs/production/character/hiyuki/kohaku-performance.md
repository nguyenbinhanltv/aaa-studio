# HIYUKI · Chuyển động, biểu cảm và giọng nói

## Bản hiện hành trong Studio

Người dùng đã duyệt đến Wave Goodbye D và giao quyền tự duyệt phần còn lại. Studio đã tích hợp Idle C, Walk C, Cheer D, Wave Goodbye D cùng tám động tác trong bảng vòng 2. Trong **HIYUKI → Hoạt ảnh**, chọn nhóm **Biểu cảm** hoặc **Thế kiếm**. Các động tác dùng chung dáng vào và ra theo bảng. Né ngang di chuyển 35,4 cm khi tắt “Tại chỗ”. Vẫy tay là cảnh ngồi riêng, dùng ghế và bệ kê chân.

Sau khi duyệt [bộ di chuyển](../../../planning/gait-motion.md), **HIYUKI → Hoạt ảnh → Di chuyển** có Đi bộ (Walk C chỉnh độ cao hông), Chạy nhẹ và Đi bộ → Chạy nhẹ → Đi bộ. Gói `gait.json.gz` bổ sung cho `acting.json.gz`. Bản Walk C gốc vẫn dùng làm mốc so sánh.

Sáu câu V01–V06 dùng **VOICEVOX:九州そら**, ノーマル 16 theo lựa chọn mới. Mốc bắt đầu tệp, tính cả khoảng đệm, lần lượt là 0,34 s, 0,20 s, 0,25 s, 1,14 s, 1,73 s và 2,067 s trong từng clip. Câu của Iai vẫn vào ở f128 theo đồng hồ 30 Hz. Bảng âm thanh Iai sau lần tách các tiếng gió, thép và băng tại `d622b30` có 59 cue.

[Hướng dẫn dựng và kiểm tra](../../../../pipelines/hiyuki-iai/README.md) · [Tích hợp](../../../../projects/studio-demo/content/characters/hiyuki-performance/index.ts) · [Kiểm tra chuyển động và giọng](../../../../tests/hiyuki-performance.mjs). Các tài liệu và số đo bên dưới là kế hoạch ban đầu với Kohaku.

## Kế hoạch gốc

Ngày 20-12-2026 · Đề xuất để duyệt · Nhân vật HIYUKI · AivisSpeech コハク 1.1.0, ノーマル, style 1878365376.

**Mục tiêu đầu tiên là thấy HIYUKI lấy hơi, khóa mắt vào mục tiêu và nói trọn 「凍れ。」 trước khi vòm kiếm bật sáng.** Dùng đoạn này để chốt mức biểu cảm ở cận mặt và góc chơi. Giữ nguyên âm thanh, toàn bộ động tác và các mốc chém của Iai.

## Những gì có thể dùng ngay

- Bản build từ `dd64ba5` chứa [mẫu giọng đã chọn](../../../../pipelines/voice/aivis/kohaku-freeze.wav). Khi kiểm tra bản phát hành ở `/?item=hiyuki`, Web Audio ghi nhận giọng phát một lần ở f128,243, dùng đúng tệp và bỏ 7.563 mẫu dẫn ở 44,1 kHz. Đối chiếu được 42/42 SFX với bảng thời gian và độ dài cue. Sai số mốc phát SFX lớn nhất khoảng 0,246 khung.
- GLB có 138 khớp trong skin, gồm `eye.L`, `eye.R`, `head`, `neck`. Mesh `head_00029.001` có 26 morph target với dữ liệu dịch chuyển thật. Có nhắm mắt hai bên, nét mắt, lông mày, khóe môi và các nguyên âm `EA_aa/ih/ou/ee/oh`. Cần xem biến dạng thực tế khi phối nhiều nét.
- Năm clip `idle`, `walk`, `cheer`, `wave_goodbye_01`, `ue_katana_iai` chưa có kênh hoạt họa trọng số của khuôn mặt. [Bộ điều khiển nhân vật](../../../../apps/studio/avatar.ts) đã có thời gian clip, tua và chuyển động xương. Có thể thử lớp diễn mặt trong Three.js trước khi tính đến xuất lại model.
- Các câu của Thủy Trảm thuộc thử nghiệm riêng, chưa đưa vào danh sách thoại của Iai. Không đổi tên nhân vật, bản GLB đang chạy, camera mặc định, VFX hoặc mix chung ở vòng kế hoạch.

## Cách HIYUKI diễn

1. Khi chú ý, hướng mắt đi trước đầu khoảng 2–3 khung ở 30 fps. Khi ra đòn, giữ mắt trên mục tiêu, hạn chế đảo mắt theo hạt sáng.
2. Bình thường thả lỏng mí và vai. Khi quyết ý, hạ mày nhẹ, thu mắt, không nghiến răng suốt chiêu.
3. Dùng hai cử chỉ riêng của kiếm sĩ. Ngón cái trái chạm miệng vỏ khi vào thế. Sau trận, bàn tay rời chuôi rồi mới thở ra. Kiểm tra ngón tay và khoảng cách thật trước khi khóa dáng.
4. Nụ cười rõ nhất dành cho lời cảm ơn. Lúc chào chỉ nâng nhẹ khóe môi. Khi bị thương dùng nhíu mày ngắn, không giữ nét đau qua vòng chờ.
5. Giữ Kohaku tự nhiên, lời ngắn và có quãng nghỉ. Không phát câu thoại theo mỗi vòng thở, bước chân hoặc mỗi nhát của combo.

## Vòng 1 · Một câu Iai có diễn mặt

Dựng bảng thử ở 0%, 50%, 100% cho từng nhóm mắt, mày và môi. Kiểm tra hướng nhìn, hàng mi có khép kín, mép môi có tách hoặc xuyên nhau và vùng má khi đổi nguyên âm. Ánh xạ theo tên morph, không gắn cố định vào số thứ tự mesh. Chụp cùng một góc trước và sau để duyệt.

| Khung 30 fps | Thân và nét mặt dự kiến | Âm thanh |
| --- | --- | --- |
| 118–123 | Giữ dáng đã có, đưa mắt về mục tiêu. Kiểm tra cận góc ¾. | Để đuôi âm rút kiếm tự tắt. |
| 124–127 | Chân mày thu, môi chuẩn bị tròn ở f126–127. Không đổi chân hoặc đường kiếm. | Giữ khoảng lấy hơi trước thoại. |
| 128–134 | Khép gọn khi bật phụ âm rồi tròn môi cho コ・オ. Giữ một chuyển động liên tục. | Giữ nguyên điểm vào f128, khoảng 4,267 giây. |
| 135–141 | Nới khóe môi cho レ, giảm dần độ mở. | Mốc chuyển nguyên âm dự kiến, phần tiếng thực kết thúc gần f140,77. |
| 142–159 | Miệng về trung tính, còn nét quyết tâm ở mắt. | Không thêm thoại trước cú nổ. |
| 160–221 | Giữ ánh mắt ở đích qua đợt cắt. | Giữ nguyên 42 cue, tám cung và 14 đường chém. |
| 222–296 | Thả lỏng mày, chớp mắt sau chuỗi cắt, khép biểu cảm theo dáng kết. | Để nghe rõ tiếng băng vỡ. |

Dữ liệu Aivis của câu này ghi độ dài âm vị bằng 0. Biên tiếng và vùng âm mạnh f130–136 đo từ WAV. Mốc đổi môi ở f135 là đề xuất cần căn lại khi nghe xem cận mặt. Ưu tiên đường cong tay cho câu ngắn này. Không dùng âm lượng để đoán nguyên âm.

**Bản duyệt đầu** gồm đoạn f118–161 cận mặt và góc ¾, cùng một lượt đủ chiêu ở camera chơi. Xuất bản có giọng và bản im lặng. Xem ở 1× và ¼×. Chỉ chuyển sang bộ động tác mới khi người dùng chốt nét mặt và mức mở môi.

## Vòng 2 · Biểu cảm và chuyển động thường ngày

Tạo tám nét phối được với thân người gồm thư thái, chú ý, cười nhẹ, vui rõ, cảnh giác, quyết tâm, đau thoáng qua và nhẹ nhõm. Tách chớp mắt, hướng mắt và khẩu hình. Khi có lời, giảm trọng số miệng của nét cảm xúc để nguyên âm vẫn rõ. Trả toàn bộ trọng số do lớp diễn mặt quản lý về nền khi đổi clip.

Bổ sung diễn mặt cho năm clip hiện có trước. `idle` và `walk` giữ im lặng. `cheer` thử câu cảm ơn ở đỉnh cử chỉ, `wave_goodbye_01` thử câu tạm biệt ở nhịp vẫy đầu sau khi xác định đúng dáng ngồi và thời điểm tay nâng lên. Iai dùng bản vòng 1.

### Tám clip mới đề xuất

Mốc dưới đây tính theo giây từ đầu từng clip. Lấy mẫu động tác ở 60 fps. Bốn clip đầu là gói đầu tiên. Bốn clip sau dùng dáng thủ chung để có thể thử nối trong Studio. Chưa gán hành vi chiến đấu tự động.

| ID · thời lượng · lặp | Bốn mốc diễn | Biểu cảm và thoại | Đạo cụ / chuyển tiếp |
| --- | --- | --- | --- |
| `greet` · 2,4 s · không | 0 nhìn lên → 0,35 gật → 1,1 mỉm cười → 2,4 về chờ | Chú ý → cười nhẹ · V01 | Kiếm trong vỏ, từ và về idle |
| `idle_saya` · 4,8 s · không | 0 thở → 1,1 chạm vỏ → 2,8 nhìn xa → 4,8 buông tay | Thư thái → chú ý · im lặng | Vỏ kiếm bên trái, idle → idle |
| `listen` · 2,0 s · không | 0 mắt đổi hướng → 0,25 nghiêng đầu → 1,1 gật nhẹ → 2,0 trở lại | Chú ý · V02 | Kiếm trong vỏ, idle → idle |
| `ready` · 1,6 s · không | 0 hạ trọng tâm → 0,3 đặt tay → 0,9 xoay hông → 1,6 thủ | Cảnh giác · V03 | Idle → thủ, giữ kiếm trong vỏ |
| `guard_idle` · 3,2 s · có | 0 trụ → 0,8 hít → 1,7 dồn lực → 3,2 nối vòng | Cảnh giác · im lặng | Tay trái giữ vỏ, tay phải gần chuôi |
| `evade_side` · 0,9 s · không | 0 nén → 0,15 đạp → 0,43 né ngang → 0,9 tái trụ | Quyết tâm · im lặng | Thủ → thủ, đo dịch chuyển và chân trụ |
| `hit_light` · 0,85 s · không | 0 chạm → 0,1 co vai → 0,35 ghìm → 0,85 thủ | Đau thoáng qua · im lặng | Thủ → thủ, giữ vỏ tránh xuyên hông |
| `victory` · 3,6 s · không | 0 quét mắt → 0,6 buông chuôi → 1,4 thở ra → 3,6 đứng yên | Nhẹ nhõm · V04 | Thủ → idle, kiếm vẫn trong vỏ |

Đo loop từ tư thế đầu đến cuối, giữ chân trụ không trượt và kiểm tra tóc, tay áo, vỏ kiếm khi chuyển dáng. Cho tóc và vải lắng sau thân 0,3–0,6 giây nếu động tác cho phép. Không ép Iai nối thẳng vào thế thủ khi chưa kiểm tra vị trí kiếm trên tay và trong vỏ.

## Vòng 3 · Sáu câu Kohaku mới

Đây là bản nháp lời Nhật. Chưa chạy tạo tiếng. Giữ một giọng ノーマル, ưu tiên duyệt ba câu V01, V03, V05 để kiểm tra thái độ thân thiện, sẵn sàng và vui. Chỉ render câu mới sau khi chốt danh sách. Cửa sổ tính từ đầu clip, cần đo độ dài tiếng thật trước khi khóa.

| Mã | Nhật ngữ · nghĩa | Nơi đặt dự kiến | Cách đọc |
| --- | --- | --- | --- |
| V01 | おかえり。 · Mừng bạn trở về. | greet · 0,35–1,65 s | Ấm và nhẹ |
| V02 | うん、聞いてる。 · Ừ, mình đang nghe. | listen · 0,25–1,75 s | Gần gũi, ngắt sau うん |
| V03 | 行きます。 · Tôi lên đây. | ready · 0,25–1,3 s | Gọn, chắc, không hét |
| V04 | もう、大丈夫。 · Ổn rồi. | victory · 1,2–2,9 s | Thở nhẹ, dịu dần |
| V05 | ありがとう。 · Cảm ơn nhé. | cheer · căn theo cử chỉ | Tươi, rõ âm cuối |
| V06 | またね。 · Hẹn gặp lại. | wave_goodbye_01 · căn theo nhịp tay | Thân thiện, ngắn |

Giữ 「凍れ。」 riêng cho Iai. Nếu một câu dài, ưu tiên sửa lời hoặc tăng khoảng giữ dáng ở clip mới. Không tăng tốc giọng hàng loạt. Lưu WAV, thông tin take, điểm vào, điểm ra, độ lớn và đường cong miệng trong vùng thử. Chỉ đóng gói những câu đã duyệt.

## Vòng 4 · Tích hợp và kiểm thử

- Đặt dữ liệu theo tên clip, mốc thời gian, đường cong mặt, ID câu, mẫu âm đầu, mức âm và điều kiện phát. [Đồng hồ của avatar](../../../../apps/studio/avatar.ts) điều khiển dáng, nét mặt và mốc kích hoạt tiếng. Dùng lại [cơ chế phát Kohaku](../../../../projects/studio-demo/content/characters/hiyuki-katana/sfx.ts) và đường thoại của [combatAudio](../../../../packages/audio/combatAudioEngine.ts). Không gọi TTS trong lúc chơi.
- Ở 1×, khẩu hình và âm đầu lệch tối đa một khung 30 fps. Khi giảm tốc, giữ cao độ tự nhiên như Iai hiện tại và chạy khẩu hình theo vị trí mẫu đang phát. Khi tua im lặng, xem đường cong mặt theo thời gian clip. Tạm dừng giữ vị trí, phát tiếp đúng mẫu. Đổi clip hoặc nhân vật phải dừng giọng và xóa nét cũ.
- Tải thiếu WAV hoặc thiếu morph vẫn phát được động tác và SFX. Một câu chỉ phát một lần trong mỗi lượt. Không phát bù khi tua qua. Mute và các thanh âm lượng hiện tại vẫn có hiệu lực.
- Kiểm cận mặt, góc ¾ và toàn thân. So chân trụ, hướng mắt, độ xuyên của tay và kiếm, điểm nối vòng, tóc và vải. Ghi khung cụ thể nếu còn lỗi. Đo 30/60/120 FPS, cả lần đầu và khi cache đã nóng. Mục tiêu giữ tối thiểu 60 FPS trên máy thử.
- Chạy TypeScript và [bài kiểm Kohaku](../../../../tests/hiyuki-kohaku.mjs), mở rộng kiểm thử cho câu mới. Đối chiếu lại 42/42 SFX và mốc f128 trên Iai, không đổi kịch bản chiêu. Test headless tắt tiếng và dừng server sau khi xong. Giữ bản build hiện có để người dùng thử trong lúc duyệt kế hoạch.

**Quyết định đề nghị duyệt trước** là vòng 1 với câu đã có. Bản thử này đủ để quyết định cảm xúc, mức mở miệng và góc xem trước khi đầu tư vào tám clip và sáu câu mới.
