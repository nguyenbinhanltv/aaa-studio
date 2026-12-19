# Kế hoạch nâng chất lượng SFX bằng ElevenLabs, âm thu và code

**20/12/2026 · Chỉ lập kế hoạch · Đã dùng 0 credit.** Quyết định mới cho phép phối file SFX chất lượng cao với code thay cho giới hạn thuần tổng hợp trong [trạng thái phiên](../SESSION-STATE.md). Giữ nguyên thoại, không thêm nhạc. Chưa tạo âm, chưa nghe, chưa sửa pipeline hoặc duyệt chi phí.

**Đề xuất thử bốn âm trước** gồm xích căng của Rin, đầu ngón rời dây đàn của Xiao, băng rạn của HIYUKI và thân đích chịu đòn trong Phòng tập. Mỗi âm lấy hai bản để chọn. Báo giá MCP cho tám bản là **30 credit**. Dùng lại băng rạn để thử chiêu Hồng Tinh trong Studio. Chỉ mở rộng nhóm mà người nghe nhận ra và thích hơn ở cùng độ lớn.

## 1. Chỗ đáng đầu tư

Phản hồi lần trước là bản thuần synth nghe gần như cũ. Lần này cần trả lời hai câu riêng. Người nghe có nhận ra thay đổi khi nhắm mắt không? Khi chơi, họ có nghe rõ hơn cú nào hụt, cú nào trúng và lúc nào cần né không?

Đối chứng là **bản hybrid 53 mẫu CC0 tại `9f58e6b`**. Mốc này đã gồm kho mẫu (`b125f48`), phối Phòng tập và Iai (`f35db9a`), cùng năm bản phối Studio (`9f58e6b`). Đã đối chiếu mã băm Git của WAV, `recordings.ts` và `studio_foley.py` với cây làm việc. Số đo trong [kế hoạch synth cũ](audio-realism-plan.md) chỉ để tham khảo lịch sử.

| Đường âm đã đọc | Bằng chứng trong mã | Giả thuyết cần kiểm bằng tai |
|---|---|---|
| [Kho mẫu](../tools/audio/pack-foley.py) và [chỉ mục](../src/audio/foley-index.json) | 1.030.654 mẫu PCM mono 48 kHz, 16 bit, khoảng 21,47 giây trong 2.061.352 byte. Có 13 tiếng gió, một khóa thắt lưng, ba tiếng rút dao và năm tiếng băng vỡ. | Kho đã đủ gió để thử. Khóa thắt lưng có thể thiếu sức kéo của cả sợi xích. Tiếng rút dao có thể khiến kiếm bay nghe như kiếm có bao. |
| [Bộ phối](../src/audio/recordings.ts) và [synth](../src/audio/sfxSynth.ts) | `mixFoley` hạ lớp synth, cộng âm thu, cân lại theo đoạn lớn nhất rồi nén mềm. Phá thế, đập đất, Eclipse, hai tuyệt kỹ Xiao và vài điểm nhấn Iai cùng dùng công thức đá + băng + va. | Đổi gain đơn thuần có thể bị bước cân mức triệt tiêu. So khi thay đúng vật liệu ở đầu âm và giữ phần thân, rồi thử rút đuôi chung. |
| [Phòng tập](../src/audio/combatAudioEngine.ts) và [32 slot](../src/audio/combatAudioSlots.ts) | Worker dựng trước. Một giọng phát mang cả âm thu và synth, cùng đổi tốc độ, hướng, khoảng cách và reverb. Có giới hạn số giọng, khoảng chờ và giảm tạm lớp phụ. | Tách được tiếng báo đòn trong combo có giá trị hơn tăng số lớp. Kiểm cả khi nhiều hit cùng khung và khi bộ đệm chưa sẵn sàng. |
| [Iai](../src/studio/hiyuki-katana/sfx.ts) và [năm bản phối](../src/studio/hiyuki-twin/index.ts) | Iai đặt lịch từng âm theo clip 30 fps. Năm chiêu 60 fps phát MP3 đã phối qua `attachStudioAudio`. | Một mẫu tốt ở nhát đơn có thể che thoại khi lặp. Cần so riêng bản phối có thoại và bản sau giải mã MP3. |

Đây là nhận định từ mã và dữ liệu. Chưa có kết quả nghe mù cho bản hybrid. Trước khi mua mẫu, thử bỏ riêng `buckle`, `draw` và phần băng dùng chung. So từng lần với bản gốc. Nếu bỏ đã đủ rõ và tự nhiên, giữ cách rẻ hơn cho lớp đó.

## 2. Thiết kế từng lớp

Các khoảng thời gian và mức giảm dưới đây là điểm bắt đầu để thử. Ký hiệu **f** chỉ khung hình trong clip. Mọi thay đổi nằm ở âm thanh, giữ nguyên khung trúng, điểm hủy, sát thương, hoạt ảnh và VFX.

### Rin · nghe được sức căng và lúc hãm Xích Kiếm

- **Gió và vải.** Theo [sự kiện swing](../src/studio/arenas/legacy-game-arena/fight/rin.ts) và [bộ chiêu](../src/rin04/kit.ts), giữ gió CC0, hướng từ `bladeSound()` và tốc độ lưỡi. A1 gọn, A5 rộng hơn, có khoảng trống trước nhát cuối. Dùng cùng cú đánh trong và ngoài tầm. Cả hai đều có gió.
- **Xích.** Thử R1 thay `buckle` ở khoảng 52% độ dài âm vung. Cắt phần siết rõ nhất dài 60–120 ms. So với bản dời đầu siết về lúc hãm theo clip. Giảm tiếng xích synth trùng nhịp, giữ phần hồi nhỏ ở cuối. B3 có tám hit nên chỉ nhấn xích ở lần đổi hướng, tránh tám tiếng khóa giống nhau.
- **Va và kết.** Để [combat](../src/combat.ts) xác nhận trúng mới phát thân đích. A5 và E cần nhát chót có sức nặng ngay cả khi lọc bớt bass. Với `Held_Burst` ở `Ultimate_Short`, giữ tiếng hút f88, đáp f101, đỉnh gần f103 ở 60 fps. Thử thay băng bằng lực ép kim loại trầm. Kiếm đứng yên nên bỏ qua R1 ở đây. Giữ `Clash_Finisher` dùng âm riêng của cảnh.

### Xiao · nhận ra dây đàn trước khi thấy kiếm

- **Đàn.** [team.ts](../src/team.ts) đổi cao độ từng nốt. X1 chỉ cung cấp 15–45 ms ma sát đầu ngón. Giữ dây gảy, thùng đàn, glissando và cao độ do code điều khiển. So nốt thấp nhất và cao nhất vì đổi tốc độ cả buffer cũng đổi tiếng ma sát. Bỏ take có cao độ thứ hai hoặc thành câu nhạc.
- **Kiếm hình thành, lao qua rồi rời xa.** Giữ tên slot `sfx_qing_sheathe_draw` để tương thích. Dùng tiếng khí tụ ngắn. Ở `aero_slash` và `flying_sword_volley`, so bỏ lớp `draw0…2` đang lấy từ dao rút, thay bằng X2 nếu cần. Gió lướt mảnh và cộng hưởng ngọc ngắn cho kiếm đơn. Với loạt kiếm, nhấn đầu và cuối, giảm đuôi ở giữa. Giữ vòng gió bay thay đổi theo tốc độ, kiểm điểm nối và lúc đổi nhân vật.
- **Thiên Sương Vạn Kiếm.** Phân biệt `heavens_reckoning` bằng cụm cạnh băng rơi và `liberation_burst` bằng dây trầm 110 Hz sẵn có cùng một nhịp nứt lớn. Thử bỏ đá chung trước. So khi đàn, kiếm và cảnh báo cùng vang. Giữ điều kiện `preview` của từng sự kiện, tránh tạo hit ở bản chỉ xem động tác.

### Phòng tập · ưu tiên tín hiệu để người chơi phản ứng

| Sự kiện | Phối thử | Tình huống loại |
|---|---|---|
| Hụt, trúng nhẹ, trúng nặng | Hụt chỉ có chuyển động. Nhẹ giữ `tap` và vải. Nặng thử P1 thay `punch`, giữ cạnh chạm ngay đầu, thân 30–100 ms, ép trầm bằng synth ngắn. Bảo toàn `force` và `distance`. | Hụt nghe như trúng, thêm một cú đập muộn, hoặc mất toàn bộ lực khi nghe mono lọc dưới 180 Hz. |
| Đỡ, phá thế, chí mạng | Một đầu thép cho `parry_clang`, thử P2 nếu tiếng đỡ vẫn giống va thường. Giữ phá thế sau 32 ms, ưu tiên nứt giòn thay vì thêm tiếng đấm. Chí mạng là điểm sáng ngắn. | Đỡ kích thêm `hit_heavy`, nghe nhầm phá thế thành một đòn mới hoặc ngân che nhát sau. |
| [Suhsin](../src/foxboss.ts), né và đổi người | Giữ nguyên hai tín hiệu báo đỡ và né. Phân biệt móng kéo trên đá, khối đá dịch và đập đất bằng độ dài ma sát. Thử hạ riêng đuôi và lớp phụ 2–4 dB trong khoảng 85 ms qua cơ chế hiện có. | Cảnh báo đến muộn, khó phân biệt, hoặc nền phập phồng khi né liên tiếp. |
| Chân, hãm, đáp và UI | Dùng bốn cặp gót–đế, vải khi hãm và nhịp chịu lực riêng khi đáp. Giữ click và báo sẵn sàng ngắn, khô. | Lặp máy móc sau 20 bước, chân lấn tiếng vung hoặc UI nghe như tín hiệu đỡ. |

### HIYUKI · Iai trực tiếp trong Studio

Bám [danh sách cue](../src/studio/hiyuki-katana/sfx-cues.ts) và [mốc vòm, nhát cắt](../src/studio/hiyuki-katana/timing.ts). Ở 48 kHz, mỗi khung 30 fps bằng 1.600 mẫu. Làm tròn một lần sau khi đổi cả mốc lẻ sang mẫu.

1. **f17,5 và f28.** Giữ gió đi trước, tiếng cạnh thép đúng mốc, phản lực hình nộm sau khoảng 4 ms. Thử giảm băng sau 15 ms ở nhát đầu để nghe được vật bị chém. Đổi hướng theo hai nhát.
2. **f72, f88 và f128.** Cho vết rạn nhỏ báo tích băng. Ở f88, đặt H1 vào một trong hai lớp `iai-draw` và `iai-boom`, tránh hai đầu nứt cùng lúc. Giữ tia nhỏ f89. Rút đuôi dải trung cao của âm tụ quanh câu thoại f128. Giữ nguyên bản VOICEVOX:九州そら, điểm bỏ khoảng lặng đầu và cao độ.
3. **f166,5–195 và f201,6–220,4.** Tám đường quét đổi hướng, sau đó 14 nhát trong khoảng 627 ms. Dùng cạnh thép ngắn ở giữa, nhấn ba nhát đầu và nhát cuối theo logic hiện hành. Thử giảm băng ở các nhát giữa trước khi thêm mẫu. Dành tiếng mảng băng tách cho f227,5 và vụn lắng cho f229.
4. **Điều khiển.** Giữ cửa sổ đặt lịch trước 45 ms, chỉ kéo giãn các cue có `followSpeed`. Kiểm dừng, tua ngược, đổi tốc độ, tua qua thoại, lặp và rời phòng. Không để âm đã hẹn phát bù.

### Studio · năm chiêu phối ngoại tuyến

Dùng mốc 60 fps, 800 mẫu mỗi khung. Phân biệt khung đánh trong dữ liệu chuyển động với khung bắt đầu âm trong lịch phối. Mốc lệch có thể là lấy đà hoặc dư chấn có chủ ý. Kiểm đỉnh âm trên hình trước khi dời.

| Chiêu | Mốc để so | Thay đổi cần nghe được |
|---|---|---|
| Hồng Tinh · `unity` | Sáu nhát f87–165, tách f206, lõi f209, tường f212, tinh thể f221 | Giảm vụn ở các nhát giữa. Thử H1 ở tường sau tiếng lõi. Cần nghe rõ cú bổ rồi mới nghe tinh thể mọc. |
| Ngọc Liệt · `jade` | Tụ f462, âm phá tâm f582 gần hit f583, xé f682 | Tách cộng hưởng ngọc khỏi tiếng phá tâm. Để ba vòng gió đi qua hai phía rồi rạn rộng ở kết. Lịch trong Python đã trừ 146 khung, tránh trừ lần nữa. |
| Tử Đoạn · `violet` | Hất f156, khóa f206, nện f208, đá vụn f209 và vỡ f210 | Một nhịp nén khi khóa, thân nện chắc, sau đó mảnh đá nhỏ. Tránh ba tiếng trầm nối đuôi. |
| Hồng Nguyệt · `moon` | Cung f30 và f50, vành kép f91, âm vỡ f130, sóng kết f140 | Dùng hai quỹ đạo gió khác độ rộng, cạnh mảnh ở vành kép. So độ rõ của sóng kết trên bản gốc và hai biến thể V02, V03 dùng chung âm. |
| Tinh Liên · `star` | Chớp f157, chuỗi điểm f170/179/187/194/198, kết f204 | Giữ khoảng trống sau chớp, từng điểm sáng tắt nhanh. `break` và `rubble` cùng f204 nên chỉ một lớp giữ lực trầm, lớp kia giữ vụn. |

[Mix Python](../tools/hiyuki-twin/mix.py) dựng `unity` và `jade` với `--studio`, kiểm đường bao miệng từ cache Sora. [studio_foley.py](../tools/hiyuki-twin/studio_foley.py) nhận sự kiện của hai chiêu này và đọc trực tiếp các stem cùng lịch của ba chiêu còn lại. Lớp âm thu hiện thay tối đa 64% nền tại vùng có sự kiện, sau đó cân năng lượng và giảm SFX theo thoại. Thử thay một lớp trước khi chỉnh mức giảm. Ghi riêng SFX, thoại và bản tổng vào vùng thử cục bộ. Hàm `encode` hiện ghi đè MP3 trong nguồn nên cần chuyển đích thử trước khi chạy.

Giữ một đường phát cho mỗi chiêu. Kiểm sau mã hóa, tua, chuyển mục, ẩn tab và bật lại. Trình phát MP3 chỉnh lại thời gian khi lệch trên 90 ms, cần đo sai số thật kể cả dưới ngưỡng này. Giữ nguyên các cảnh chỉ có thoại và âm sẵn trong video xem riêng. Giữ Master, SFX, mute và cấu hình mặc định.

## 3. Prompt và ngân sách

Đã gọi hướng dẫn miễn phí `creative_plan_game_assets`, `creative_get_model_guide` và `creative_get_model_schema` qua MCP ElevenLabs. Công cụ phù hợp là `creative_generate_in_flow` với `node_type=sfx`, `model_id=eleven_text_to_sound_v3`. Schema cho phép prompt tối đa 450 ký tự, `duration_seconds` 0,5–30, `prompt_influence` 0–1 (mặc định 0,3), `loop` mặc định tắt. Xem [hướng dẫn SFX v3](https://elevenlabs.io/docs/overview/capabilities/sound-effects).

Mỗi prompt tả một âm khô, thu gần, dành khoảng trống cho không gian của engine. Bốn dòng đầu đã được **báo giá riêng** với `estimate_only=true`, `generations_count=2`, `prompt_influence=0.5`, `loop=false`. Chưa chạy sinh âm.

| Mã | Prompt dùng thử | Giây mỗi bản | Credit cho hai bản |
|---|---|---:|---:|
| R1 | A short steel chain snapping taut, dry close mic, tight metallic chatter. | 1,0 | 10 |
| X1 | One fingertip releasing a muted silk guqin string, dry close mic, brief fibrous scrape. | 0,5 | 5 |
| H1 | One stressed sheet of clear ice cracking, sharp low split, dry close mic. | 1,0 | 10 |
| P1 | A heavy padded leather target struck once, compact woody knock, dry close mic. | 0,5 | 5 |
| X2 · dự phòng | A narrow blade whistling past once, thin airy hiss, close and dry. | 0,5 | ~5 |
| P2 · dự phòng | Two hand-damped steel blades binding once, sharp contact, very short dull ring, close mic. | 1,0 | ~10 |
| H2 · dự phòng | A small cluster of loose ice chips settling on stone, sparse dry ticks, close mic. | 1,5 | ~15 |

- **Vòng 0 · 0 credit.** Chốt đối chứng, nghe lớp CC0, bỏ thử từng lớp trùng và kiểm đường phát. Có thể dừng ở đây nếu đã đạt.
- **Vòng 1 · 30 credit.** Bốn prompt × hai bản, tổng 6 giây đầu ra. Các báo giá lần lượt trả về 0,2 + 0,1 + 0,2 + 0,1 cent Mỹ, tổng **0,006 USD** theo trường `price_cents`. Đây là quy đổi từ báo giá MCP, không bao gồm phí gói hay cam kết số tiền trừ trên hóa đơn.
- **Vòng 2 · thêm tối đa 30 credit theo dự toán.** Chỉ dùng X2, P2 hoặc H2 nếu bài nghe chỉ ra thiếu đúng lớp đó. Tạm tính 5 credit/giây đầu ra theo các báo giá có thời lượng cố định trong phiên. Nếu dùng đủ hai vòng, 14 bản dài tổng cộng 12 giây, khoảng **60 credit**. Tính cả bản bị loại. Không ngoại suy sang chế độ tự chọn thời lượng hoặc kênh API khác.
- **Trước khi chi.** Kiểm `account_get_usage` một lần trước lô, đối chiếu số dư, quyền sử dụng và báo giá mới cho từng prompt. Trình tổng chi phí và chờ duyệt lô. Không tự chạy lại khi lỗi hoặc mất kết nối. Xác minh lượt trước đã tạo kết quả hoặc phát sinh phí chưa. Nếu giá thay đổi vượt trần đã duyệt, dừng lô.

### Quyền sử dụng và cách giữ nguồn

Theo [ElevenCreative Terms, Exhibit 4, mục 2](https://elevenlabs.io/creative-terms), SFX có thể kết hợp với nội dung khác trong game theo điều kiện của gói. Việc cung cấp mẫu rời hoặc thư viện âm bị hạn chế. Kiểm lại điều khoản và quyền thương mại tại thời điểm sinh và phát hành.

- Giữ file gốc, đoạn cắt, bản nghe tách lớp và thông tin lượt tạo ở vùng riêng ngoài Git. Ghi mã mẫu, prompt, model, tham số, ngày, chi phí, mã băm, nguồn, quyền sử dụng và lý do chọn. Không lưu khóa hay liên kết tải có chữ ký trong repo.
- Không gộp đầu ra ElevenLabs vào kho CC0, trang nghe 53 mẫu, gói tải stem, `public/` hoặc repo công khai. Kho WAV có bảng offset cho phép tách từng mẫu. Đổi đuôi, nén hay ghép nối đơn thuần vẫn để lộ âm rời.
- Thử cục bộ bằng cách phối trước với vật liệu khác. Chỉ xét phát hành bản phối trong sản phẩm khi đã xác minh cách đóng gói phù hợp. Nếu cần phân phối mẫu rời hoặc chưa rõ quyền với buffer tách được trên web, giữ đường CC0 + synth cho bản công khai và tìm bản thu có quyền phân phối tương ứng.

## 4. Quy trình thử và quyết định

### Chuẩn bị bản so sánh

1. **Khóa A.** Chốt WAV, chỉ mục, công thức, lịch, thoại và năm bản phối Studio ở `9f58e6b`. Khi triển khai, dùng [compare.mjs](../tools/audio/compare.mjs) phiên bản có `reference.mjs` để lấy cả PCM và mã nguồn của mốc này. Truyền `9f58e6b` vào tham số đầu và thư mục thử riêng vào tham số thứ hai. Mặc định `62b02b3` là mốc thuần synth, chỉ dùng làm đối chứng phụ. Kiểm cả hai phía đều nạp đúng 53 mẫu và chạy cùng lịch hai lần để kiểm độ trùng.
2. **Tạo B miễn phí, C có mẫu mới.** B thay cách phối CC0, C thay đúng một lớp của B bằng mẫu được duyệt. So A/B trước, B/C sau, cuối cùng so bản thắng với A. Nếu B và C ngang nhau thì chọn B. Chọn take trên cảnh đơn, chấm trên combo khác để tránh chỉ tối ưu đúng cảnh mẫu.
3. **Chuẩn hóa nguồn.** Lưu bản tốt nhất ở định dạng gốc, giải mã một lần, xử lý float 48 kHz, kiểm mono. Cắt khoảng lặng, tránh mất đầu va, đánh dấu đỉnh gió và mép đầu tiếp xúc riêng. Đặt fade ngắn chống click, kiểm đuôi có lọt vào nhát kế. Loại bản có giọng, nhạc, nhiều cú ngoài ý muốn, tiếng phòng dài hoặc méo rõ. Không lấy một bản phối hoàn chỉnh làm lớp chồng lên bản cũ.
4. **Giữ cùng điều kiện.** Dùng cùng seed, biến thể, lực, hướng, khoảng cách, tốc độ, thứ tự hit, reverb và compressor. Lưu cả log cue bị bỏ, âm khô, bản qua bus và bản đúng mức khi chơi. Cân bản nghe mù trong ±0,5 LU tích hợp theo cảnh. Với tiếng ngắn, lặp cùng khoảng nghỉ thành 8–10 giây. Chỉ đổi gain cả cảnh để giữ tương quan nhẹ/nặng và thoại.
5. **Tránh tăng chi phí lúc chơi.** Dựng trước trong worker hoặc ngoại tuyến. Không gọi dịch vụ từ trình duyệt, không tải theo từng hit. Giữ một giọng cho mỗi sự kiện và đường dự phòng khi thiếu nguồn. Kho hiện tại có bộ nhớ đệm dùng chung, kiểm header và thời hạn tải 2,2 giây. Nếu lớp thử lỗi, trở về hybrid. Nếu cả kho CC0 lỗi, giữ synth như hiện tại.

### Nghe mù do người dùng thực hiện

Trang thử riêng trên máy, mặc định im lặng, ẩn tên file, dạng sóng, chi phí và đáp án. Agent chỉ đo ngoại tuyến hoặc headless tắt tiếng. Người nghe tự khởi động khi thuận tiện, giữ nguyên âm lượng. Chia hai lượt ngắn để giảm mệt.

| Lượt | Cách làm | Mốc duyệt đề xuất |
|---|---|---|
| 1 · Có nghe ra khác biệt? | ABX không hình. Cho nghe A và B ẩn nguồn, X là một trong hai, chọn X trùng bản nào. Đảo ngẫu nhiên độc lập từng lượt, lưu đáp án kín. Làm 8 lượt cho mỗi lớp định giữ, trải trên ít nhất hai cảnh. | Đúng ít nhất 7/8. Nếu kém hơn, dừng mua thêm cho lớp đó và xem lại vị trí trong bản phối. |
| 2 · Có hiểu đúng hành động? | 10 đoạn giấu hình, hai lần mỗi loại hụt, nhẹ, nặng, đỡ, đỡ kèm phá thế. Thêm 10 cảnh báo né/đỡ chen giữa combo và 9 đoạn nhận diện Rin, Xiao, HIYUKI không thoại, mỗi người ba đoạn. Chấm riêng từng bản. | Đúng ≥8/10 hành động, ≥9/10 cảnh báo và ≥7/9 nhân vật. Điểm cảnh báo không giảm so với A. |
| 3 · Có thích hơn? | Đảo trái/phải theo cặp, cho phép chọn ngang. Sáu cảnh Phòng tập gồm năm loại trên và liên kích có báo đòn. Chấm 1–5 về vật liệu, lực, khớp hình, rõ lớp và dễ chịu. Xem lại Iai và từng chiêu Studio có thoại. | Bản cuối thắng A ở ≥4/6 cảnh Phòng tập khi duyệt cả bộ. Với từng lớp, phải thắng ở cảnh dùng lớp đó. Với Studio, duyệt từng chiêu riêng, khớp hình và rõ thoại ≥4/5, không giảm so với A. |
| 4 · Có mệt khi lặp? | Cảnh 30 giây với 20 bước, 12 nhát Rin và 12 nhát Xiao. Nghe lại trên tai nghe, mono, mô phỏng loa nhỏ bằng lọc thông cao 180 Hz và loa nhỏ thật nếu có. | Không mất báo đòn, không có tiếng lặp gây khó chịu, không mất lực nhát cuối. Nếu có lỗi, ghi đúng mốc và lớp cần bỏ. |

Phiếu mỗi lượt ghi mã cảnh, thiết bị, chế độ nghe, lựa chọn, điểm, mốc gây khó chịu và mô tả ngắn. Chỉ mở khóa đáp án sau khi nộp. Đây là ngưỡng quyết định nội bộ cho dự án. Nếu chỉ có một người nghe, báo kết quả của người đó, tránh suy rộng. Thắng ABX chỉ cho biết nghe ra khác biệt. Người dùng quyết định chất âm cuối cùng.

### Kiểm kỹ thuật trước khi nhận từng thay đổi

| Kiểm | Điều kiện chuyển vòng |
|---|---|
| Tín hiệu | Không NaN, vô cực, cắt đỉnh hay mất đầu va. True peak bản tổng và MP3 giải mã ≤ −1 dBTP. Đo cả mono, mức gốc và mức đã cân. Ghi riêng độ suy giảm sau lọc 180 Hz của đòn nặng. |
| Đồng bộ | Với Iai, p95 sai số lập lịch ≤ một khung hiển thị ở 60 và 120 Hz, thử 1×, 0,5×, 0,25×. Đo riêng đầu va thực tế sau khi cắt mẫu. Với năm MP3, so đỉnh đã chọn với lịch gốc sau giải mã, mục tiêu lệch thêm ≤ một khung clip 60 fps. Ghi riêng độ trễ thiết bị nếu đo được. |
| Hành vi | Không phát hit khi hụt, không hai đầu va khi đỡ, không mất tín hiệu đầu tiên, không phát bù sau tua hoặc đổi tab. So đường bao miệng với bản gốc. Kiểm mute, hai thanh âm lượng, đổi nhân vật và thoát phòng. |
| Hiệu năng | So cùng máy, xen kẽ ít nhất năm lần mỗi bản, tách tải lạnh và nóng. Mục tiêu giữ 60–120 FPS, p95 thời gian khung tăng ≤0,5 ms, trung vị thời gian dựng tăng ≤15%, PCM tăng ≤20% so với hybrid. Ghi thêm byte tải, số request, số giọng bị cắt và thời gian sẵn sàng lần đầu. |
| Hồi quy | Khi triển khai, dùng [audio-foley](../tests/audio-foley.mjs) cho tải đúng, lỗi, hỏng và timeout, [audio-clock](../tests/audio-clock.mjs) cho lịch, [bench](../tools/audio/bench.mjs) cho chi phí. Bổ sung kiểm có kho thật vì bài clock đang tiêm `null`. Kiểm [team](../tests/team.mjs), [Iai](../tests/hiyuki-kohaku.mjs), [năm chiêu](../tests/hiyuki-twin.mjs) và [thoại](../tests/hiyuki-performance.mjs) ở chế độ headless tắt tiếng. Chỉ dùng [check-runtime](../tools/audio/check-runtime.mjs) nếu có bản build khớp. |

**Thứ tự bàn giao** là đối chứng và phiếu nghe → bản phối CC0 tối ưu → bốn lớp thử nếu được duyệt chi → những cảnh thắng trong Phòng tập và Iai → từng MP3 Studio đạt chuẩn. Mỗi bước lưu bảng chi phí thực, log đo và lựa chọn nghe. Nếu chỉ một lớp thắng, chỉ giữ lớp ấy. Nếu đều hòa hoặc thua, giữ hybrid, dừng chi và ghi lại lý do. Khi triển khai, tách commit theo thay đổi để có thể hoàn tác riêng. Không tự build `dist/` hay ghi `public/`.
