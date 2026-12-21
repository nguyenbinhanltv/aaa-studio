# HIYUKI · Kế hoạch diễn quyến rũ: biểu cảm và giọng

**Kế hoạch · 2026-12-20 · V1, V2, V3 xong và đã duyệt; sáu câu có mặt, giọng và thân trong Studio. V4 xong; user đã duyệt video tổng. Kế hoạch hoàn tất.** Bộ diễn mới gồm 6 câu thoại quyến rũ, mỗi câu có một clip diễn riêng và khuôn mặt khớp với giọng. Dùng cùng đường dựng với bộ diễn hiện có ([hiyuki-performance](../../../../projects/studio-demo/content/characters/hiyuki-performance/index.ts)). Giọng vẫn là 九州そら, nhưng đổi sang kiểu セクシー và ささやき. Mỗi vòng đều dừng lại cho user nghe và xem trước khi làm tiếp.

## 1. Giới hạn nội dung

**Quyến rũ là tự tin, trêu nhẹ, ánh mắt và nhịp chậm. Không có nội dung người lớn.** Điều khoản giọng của 九州そら ([zunko.jp](https://zunko.jp/con_ongen_kiyaku.html)) cho dùng thương mại khi ghi "VOICEVOX:九州そら". Nhưng nó cấm dùng trái 公序良俗 và dùng cho dịch vụ tình dục, và không có câu nào cho phép nội dung người lớn. Chuẩn của bộ này là câu thoại nhân vật gacha cho mọi lứa tuổi:

- Được: cười khẽ, thì thầm, nháy mắt, liếc qua vai, vén tóc, nghiêng người về phía camera, câu thoại trêu chọc.
- Không: tiếng rên, thở dốc gợi dục, lời nói hay động tác tình dục, góc máy soi cơ thể, cởi đồ.
- Video nào có giọng cũng ghi **VOICEVOX:九州そら** trên hình hoặc trong mô tả. Thoại đã duyệt mới vào `src/`.

## 2. Hiện trạng

| Phần | Đang có | Thiếu cho bộ quyến rũ |
|---|---|---|
| Giọng | 6 câu, 九州そら ノーマル (16) dựng bằng [performance-voice.mjs](../../../../pipelines/hiyuki-iai/performance-voice.mjs); VOICEVOX trên máy, cổng 50021 | Engine có sẵn セクシー (17), ささやき (19), あまあま (15), chưa dùng |
| Mặt | 26 morph `EA_*` trong [HIYUKI.glb](../../../../public/assets/hiyuki/HIYUKI.glb); 8 tư thế mặt trong [expressions.mjs](../../../../pipelines/hiyuki-iai/expressions.mjs) | Chưa có mắt lim dim riêng (chỉ có nhắm), cười nhếch một bên, môi hé, má ửng |
| Khẩu hình | Nguyên âm lấy từ truy vấn VOICEVOX, lấy mẫu 60 Hz; miệng chạy theo đồng hồ giọng ([index.ts](../../../../projects/studio-demo/content/characters/hiyuki-performance/index.ts)) | Thì thầm phần lớn không thanh, nên biên độ miệng cần đo theo đường bao chứ không theo nguyên âm |
| Thân | Tư thế dựng bằng code trên mốc Idle C ([performance.mjs](../../../../pipelines/hiyuki-iai/performance.mjs)), nướng ra `acting.json.gz` | Chưa có dáng hông, vén tóc, liếc qua vai, ngón tay lên môi |
| Xem và quay | Studio: Hoạt ảnh → HIYUKI; bộ quay khung ảo `work/hiyuki-reel` | Khung cận mặt chậm, đèn viền ấm |

Đã có sẵn và dùng được ngay: `EA_blink_L` / `EA_blink_R` (nháy một mắt), `EA_relaxed_eye` kèm `EA_blink` khoảng 0,35 cho mắt lim dim, và `EA_happy_mouth` mức thấp kèm `EA_relaxed_mouth` cho nụ cười kín.

## 3. Sáu câu thoại (nháp, user chọn)

Câu tiếng Nhật ngắn, có khoảng ngắt để thở. Kiểu giọng ghi bên cạnh là điểm bắt đầu khi thử.

| Clip | Câu | Nghĩa | Kiểu giọng | Diễn |
|---|---|---|---|---|
| allure_glance | ふふ…見とれてた？ | Hì… mải ngắm mình à? | セクシー | Liếc qua vai, quay nửa người lại, cười kín |
| allure_hair | 近くで見ても、いいのよ？ | Lại gần mà xem cũng được mà. | セクシー | Vén tóc sau tai, nghiêng đầu, mắt lim dim |
| allure_secret | …これは、内緒ね。 | …Chuyện này bí mật nhé. | ささやき | Ngón trỏ lên môi, nháy mắt trái |
| allure_tease | そんなに見つめたら、照れちゃう。 | Nhìn chằm chằm thế, mình ngại đấy. | あまあま | Nhìn đi chỗ khác rồi liếc lại, má ửng |
| allure_lean | ねえ…もう少しだけ、そばにいて。 | Này… ở lại thêm chút nữa nhé. | ささやき | Nghiêng người về camera, tay sau lưng |
| allure_bye | また来てね。待ってるから。 | Lại đến nhé. Mình đợi đấy. | セクシー | Quay đi, ngoái lại, vẫy hai ngón tay |

## 4. Các vòng

Mỗi vòng có một bản xem và một phép đo, và chỉ sang vòng sau khi user duyệt. Không vòng nào tốn tiền (VOICEVOX chạy trên máy).

### V1 · Giọng (1 buổi)

1. Mỗi câu thu 3 kiểu (セクシー, ささやき, あまあま) × 3 bộ tham số, tổng 54 bản. Dùng cùng cách dựng với performance-voice.mjs, nhưng ghi vào thư mục allure mới trong work/voice/hiyuki thay vì `src/`.
   - Tham số bắt đầu: speedScale 0,86–0,95; pitchScale −0,04 đến 0; intonationScale 1,1–1,35; prePhonemeLength 0,12; postPhonemeLength 0,3.
   - Kéo dài `pause_mora` ở dấu "…" lên 0,35–0,6 s để có khoảng thở.
2. Xử lý sau, cùng một chuỗi cho mọi bản: lọc cao 90 Hz, nâng nhẹ 180–250 Hz (giọng gần micro), giảm âm xì quanh 6–8 kHz, reverb phòng nhỏ rất nhẹ. Đỉnh −3 dBFS, đo LUFS từng câu.
3. Tiếng thở trước câu thì thầm: chỉ tổng hợp bằng code (nhiễu lọc dải có đường bao), không dùng file thu, đúng quy ước SFX của dự án. Mức rất thấp, tắt được.
4. **Duyệt:** một trang nghe với 54 bản được đánh số; user chọn một bản cho mỗi câu. Ghi lại kiểu giọng, tham số và SHA-256 của bản đã chọn.

**Tình trạng V1 (2026-12-20): XONG, user đã chọn.** Cả sáu câu là **あまあま (15), nhịp A** (speedScale 0,95, pitchScale 0, intonationScale 1,1; ngắt "…" 0,35 s, "、" 0,22 s, "。" giữa câu 0,4 s): #07, #16, #25, #34, #43, #52. Bản chọn, truy vấn VOICEVOX và SHA-256 ở `work/voice/hiyuki/allure/picked/picks.json`. Vì không chọn bản thì thầm nào: không cần tiếng thở, và khẩu hình ở V2 dùng nguyên âm như bộ cũ, không cần đường bao thì thầm (V2 bước 3 chỉ còn là giới hạn độ mở miệng cho nhịp nhẹ).

Ghi chú lúc thu: Script `work/voice/hiyuki/allure/build.mjs` (gitignore) dựng 54 bản, ghi tham số, độ to và SHA-256 vào `work/voice/hiyuki/allure/takes.json`, và trang nghe `work/voice/hiyuki/allure/HIYUKI-allure-V1-nghe-chon.html` (một file, có sẵn âm thanh). Cả 54 bản ở −18 ± 0,33 LUFS, đỉnh thật ≤ −3,44 dBFS. Bộ giới hạn chạy ở 4× tần số lấy mẫu; bản thì thầm bị nén mạnh hơn (trung vị 11 dB, tối đa 18,5 dB) vì phụ âm của VOICEVOX ささやき có đỉnh nhọn, hai kiểu kia trung vị dưới 3 dB.

### V2 · Mặt (1–2 buổi)

1. **Chỉ dùng 26 morph hiện có.** Thêm 5 tư thế mặt vào bộ tư thế (expressions.mjs):
   - Lim dim: relaxed_eye 0,7 + blink 0,35, mày thả lỏng.
   - Nụ cười kín: relaxed_mouth 0,5 + happy_mouth 0,08.
   - Trêu: happy_eye 0,3 + brow_happy 0,4, nghiêng đầu 6°.
   - Nháy mắt: blink_L 1 kèm happy_mouth.
   - Ngại: brow_sad 0,3 + relaxed_mouth, mắt nhìn xuống.
2. **Mắt nhìn camera:** khóa ánh nhìn vào camera Studio trong các khoảnh khắc chính, giới hạn ±12°. Đầu theo sau 30–40 %, trễ khoảng 0,15 s.
3. **Khẩu hình thì thầm:** độ mở miệng lấy từ đường bao RMS của file WAV (60 Hz) nhân với hình nguyên âm. Giới hạn aa ≤ 0,35 để miệng không há to khi thì thầm.
4. **Duyệt:** tấm ảnh chụp cận mặt 5 tư thế ở góc chính diện và 3/4, cùng một video im lặng ở 1/4 tốc độ.

**Tình trạng V2 (2026-12-20): XONG.** Năm nét mặt ở [allure-face.mjs](../../../../pipelines/hiyuki-iai/allure-face.mjs), trọng số đo trên ảnh chụp thay cho số nháp ở trên:
- Lim dim: relaxed_eye 0,8 + blink 0,48.
- Cười kín: relaxed_eye 0,45 + blink_smile 0,45, relaxed_mouth 0,5 khép kín khe miệng lúc nghỉ.
- Trêu: happy_eye 0,5 + blink_smile 0,4 + brow_happy 0,45.
- Nháy mắt: blink_smile_L 1 (blink_L để lộ một vệt đỏ).
- Ngại: relaxed_eye 0,45 + blink 0,2 + brow_sad 0,35, mắt nhìn xuống.

Mỗi câu có nhịp mặt, ánh nhìn và chớp mắt riêng, canh theo thời điểm nguyên âm của bản đã chọn. Khẩu hình dùng nguyên âm như bộ cũ, nhân 0,85 (aa ≤ 0,39). Đo bằng tương quan đường bao RMS với độ mở miệng: lệch ≤ 1 khung ở 60 fps cả sáu câu (`work/hiyuki-allure/face-v2/out/lipsync.json`). Trong video duyệt, ánh nhìn khóa camera tính đúng hướng máy, giới hạn ±12° ở góc 3/4. Dựng lại: `allure-shots.mjs` → `capture.mjs` (stills.json, lines.json) → `allure-export.mjs`. Với ffmpeg 9.1, không đặt `-b:a` cho AAC mono: bộ mã hóa chạy mãi không xong.

**Studio (2026-12-20, user bảo đưa vào):** [allure-bake.mjs](../../../../pipelines/hiyuki-iai/allure-bake.mjs) thêm sáu clip `allure_*` vào nhóm **Quyến rũ** của acting.json.gz và chép bản giọng 24 kHz cạnh đó. 12 clip cũ giữ nguyên từng byte, và performance-bake.mjs giờ giữ lại các clip allure khi chạy lại. Thân là đoạn cuối vòng Idle nên mỗi clip kết thúc đúng khung đầu của Idle. Mặt và ánh nhìn trả về Idle trong 0,35 s cuối. Đầu theo 35 % ánh nhìn, trễ 0,15 s. Trong Studio, ánh nhìn nhìn thẳng phía trước thay vì bám camera đang dùng. Thân diễn riêng vẫn là việc của V3.

**V2b, tùy chọn, cần user duyệt riêng vì sửa model.** Thêm morph `smirk_L/R`, `lip_part`, `half_lid`, `blush` (lớp màu má bằng shader, không vẽ thẳng vào texture) trong Blender, theo pipeline gốc ở `D:\METAGRIT\charakuru-avatar` ([assets.md](../../assets.md)) và skill `$aaa-character-3d`. Làm vòng này chỉ khi V2 cho thấy 26 morph chưa đủ.

### V3 · Thân và nhịp (2 buổi)

1. Dựng sáu clip trên mốc Idle C bằng cùng kiểu code như performance.mjs: hàm `pulse` / `phase`, xoay xương bằng `aim`. Làm theo skill `$aaa-combat-animation`.
   - Không lấy mocap từ video; cách đó đã bị loại.
   - Nhịp quyến rũ đến từ chuyển động chậm có độ trễ: hông đi trước, vai theo sau 4–6 khung, đầu sau cùng.
   - Ngực và tóc giữ chuyển động lò xo như hiện tại, không cường điệu.
2. Mỗi clip bám câu thoại: ánh mắt đổi trước tiếng khoảng 0,2 s, nụ cười nở trên âm cuối, và giữ yên 0,5 s sau câu.
3. Kiểm tra như bộ cũ: tiếp đất của giày, tay không xuyên qua tóc hay người, vòng lặp khép kín. Xuất bằng performance-bake.mjs vào nhánh riêng `allure` của acting.json.gz, không ghi đè 12 clip đã duyệt.
4. **Duyệt:** video 60 fps có tiếng, mỗi clip quay ở hai góc (cận mặt, nửa người), kèm bản 1/4 tốc độ không tiếng.

**Tình trạng V3 (2026-12-20): XONG, user đã duyệt.** [allure-body.mjs](../../../../pipelines/hiyuki-iai/allure-body.mjs) đặt lớp thân lên đoạn cuối vòng Idle: hông đi trước, ngực trễ 0,08 s, đầu trễ 0,15 s; chân giữ nguyên chỗ Idle đặt bằng IK hai đoạn. Tay kiếm bên trái để yên vì vỏ kiếm ở hông trái, nên cử chỉ dùng tay phải.
- Liếc nhìn: hơi quay đi rồi hông kéo người quay lại, nghiêng đầu ở câu hỏi.
- Vén tóc: tay phải lên vén tóc sau tai ở 近くで, hạ xuống sau いいのよ？
- Bí mật: nghiêng người tới, nhún vai và nghiêng đầu về phía mắt nháy ở 内緒ね。
- Ngại ngùng: quay đi, vai khép, tay đặt lên ngực; nhìn lại ở 照れちゃう.
- Ở lại thêm: nghiêng người chậm về phía máy suốt そばにいて rồi lùi về.
- Hẹn gặp lại: vẫy tay nhỏ ngang vai, nghiêng đầu và nháy mắt ở 待ってるから.

Hai tấm áo dài treo ở cánh tay phải được giữ rủ như lúc Idle (để lọt 5 % chuyển động tay), và tay phải cùng gốc hai tấm áo được khóa ở 60 Hz; phần thân còn lại khóa 30 Hz như Idle. Đo bằng [allure-audit.mjs](../../../../pipelines/hiyuki-iai/allure-audit.mjs): chân trượt ≤ 1,3 mm, cú giật đầu tóc và áo ≤ 3,2 mm (các clip tĩnh đã duyệt ≤ 4,2 mm, Idle 2,2 mm), khung cuối lệch Idle ≤ 0,001 mm. Kiểm thử Studio đạt. Video duyệt dựng bằng [allure-reel.mjs](../../../../pipelines/hiyuki-iai/allure-reel.mjs) từ chính dữ liệu Studio.

### V4 · Hình và tích hợp (1 buổi)

1. Camera: khung cận mặt và nửa người, ống 85–100 mm, đẩy máy chậm 3–5 % trong mỗi câu. Đèn viền ấm sau lưng cho riêng bộ này; nền chung tối của reel giữ nguyên.
2. Studio: một nhóm mới **Quyến rũ** trong danh sách clip của HIYUKI. Thêm các ca kiểm thử vào [tests/hiyuki-performance.mjs](../../../../tests/hiyuki-performance.mjs): mốc giọng, tạm dừng, tắt tiếng, tua lại.
3. Video tổng: quay vòng quanh HIYUKI bằng `work/hiyuki-reel` (render.mjs, mix.mjs), có phụ đề tiếng Nhật và tiếng Việt và dòng ghi công.
4. **Duyệt cuối:** user xem video tổng. Chỉ commit sau khi user bảo, và chỉ commit file của bộ này.

**Tình trạng V4 (2026-12-20): XONG, user đã duyệt video tổng.**
- Khung hình và đèn chỉ ở bộ quay (`work/hiyuki-reel`, kiểu `allure` trong render.mjs, set.js và mix.mjs), không sửa camera Studio. Ống tương đương 90 mm (góc dọc 15°), ba câu cận mặt và hai câu nửa người, đẩy máy 4 % trong mỗi câu (câu Ở lại thêm 5 %). Máy quay chậm quanh cô; cận mặt chỉ lệch tối đa khoảng 7° so với chính diện, vì trong Studio mắt nhìn thẳng phía trước. Đèn viền ấm (#ffb48c) luôn ở sau lưng, phía đối diện máy.
- Kiểm thử Studio thêm cho bộ này: nhóm có đủ 6 clip, giọng bắt đầu đúng mốc, tua lại thì phát lại từ đầu, tạm dừng thì giữ yên miệng; tắt tiếng đã được kiểm cho mọi clip. [tests/hiyuki-performance.mjs](../../../../tests/hiyuki-performance.mjs) và [tests/hiyuki-kohaku.mjs](../../../../tests/hiyuki-kohaku.mjs) đều đạt.
- Video `work/hiyuki-reel/out/HIYUKI-quyen-ru.mp4`: 1920×1080, 60 fps, 27,7 s, phụ đề tiếng Nhật và tiếng Việt có nền mờ, ghi công VOICEVOX:九州そら, −14,5 LUFS, đỉnh −3 dBFS. Từ khi Studio v2 L9 đặt canvas trong ô nhìn, cửa sổ phải rộng hơn 64 × 104 px để canvas đúng 1920×1080.

## 5. Phép đo

| Mục | Cách đo | Ngưỡng |
|---|---|---|
| Đồng bộ môi | Đỉnh đường bao giọng so với đỉnh độ mở miệng | Lệch ≤ 1 khung ở 60 fps |
| Độ to | ebur128 từng câu | −18 ± 1 LUFS, đỉnh ≤ −3 dBFS |
| Ánh nhìn | Góc mắt so với hướng tới camera | ≤ 3° ở các khoảnh khắc khóa |
| Ổn định thân | Độ trượt của bàn chân khi đứng yên | ≤ 4 mm |
| Không phá bộ cũ | Chạy lại [tests/hiyuki-performance.mjs](../../../../tests/hiyuki-performance.mjs) và [tests/hiyuki-kohaku.mjs](../../../../tests/hiyuki-kohaku.mjs) | Qua hết |

## 6. Rủi ro

- **Giọng thì thầm của VOICEVOX nghe máy.** Nếu V1 không đạt, thử AivisSpeech trên máy (cổng 10101, xem [README](../../../../pipelines/voice/aivis/README.md)) với một giọng có điều khoản rõ ràng. Giọng mới sẽ khác 6 câu cũ, nên cần user quyết.
- **26 morph thiếu sắc thái**, chủ yếu là nhếch môi một bên và ửng má. Khi đó cần V2b, tức là sửa model.
- **Điều khoản:** trang riêng về nội dung gợi cảm của zunko.jp không đọc được. Vì vậy giữ đúng giới hạn ở mục 1, và đổi kịch bản nếu user muốn đẩy xa hơn.
- **Phiên khác đang sửa** `projects/studio-demo/content/characters/hiyuki-performance/`. Mỗi vòng chỉ ghi vào nhánh `allure` của mình và không khôi phục cả file.
