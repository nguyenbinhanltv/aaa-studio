# Kế hoạch nâng chất lượng âm thanh tổng hợp bằng code

**Mốc khảo sát `6f0452c` · Phòng tập và HIYUKI trong Studio · Đã triển khai các vòng 0–5. Số đo ở mục 1 là bản đối chứng. Xem [kết quả triển khai](../../production/audio.md).**

Mục tiêu đầu tiên là nhắm mắt vẫn phân biệt được kiếm vung hụt, chạm mục tiêu, bị đỡ và phá thế. Khi mở hình, người nghe cảm thấy tiếng gió đi theo đường kiếm, cú chạm đúng lúc mục tiêu chịu lực, và phần ngân cho biết vật gì vừa rung. Giữ màu fantasy của từng nhân vật ở lớp sau.

**Làm thử một cụm trước** gồm chém nhẹ, trúng nhẹ, trúng nặng, đỡ kiếm và đỡ đúng lúc phá thế. Dùng Iai của HIYUKI làm phép thử thứ hai vì có mốc chạm cố định, thoại và chuỗi 14 nhát. Chỉ mở rộng công thức thắng khi nghe cùng độ lớn, trong cả cảnh đánh thật lẫn bản thu gọn về mono.

## 1. Bằng chứng và thứ tự ưu tiên

### Những gì đang chạy

| Đường âm | Nền có thể giữ | Chỗ cần thử |
|---|---|---|
| [Phòng tập](../../../projects/studio-demo/content/audio/sfxSynth.ts) | 32 slot, 58 biến thể và 2 âm phụ. [DSP](../../../packages/audio/dsp.ts) có bộ cộng hưởng, dây gảy, nhiễu lọc, giới hạn đỉnh mềm. [Engine](../../../packages/audio/combatAudioEngine.ts) có worker, tránh lặp liền nhau, giới hạn số tiếng và reverb chung. | [Combat](../../../projects/studio-demo/content/practice/combat.ts) đã biết hướng, đòn nặng, crit và parry. Lệnh phát hit chỉ truyền slot, tốc độ và gain. Hướng trong một số tiếng vung lại phụ thuộc số thứ tự biến thể. |
| [Iai](../../../projects/studio-demo/content/characters/hiyuki-katana/sfx-cues.ts) | Dùng chung DSP, worker riêng, [mốc theo khung](../../../projects/studio-demo/content/characters/hiyuki-katana/timing.ts) ở 30 fps. | [Trình phát](../../../projects/studio-demo/content/characters/hiyuki-katana/sfx.ts) bắt mốc khi khung chạy qua. Một số buffer ghép gió và chạm với khoảng cách tính bằng giây. Cần kiểm riêng khi chạy chậm. |
| [Hồng Tinh và Ngọc Liệt](../../../projects/studio-demo/content/characters/hiyuki-twin/index.ts) | [Python](../../../pipelines/hiyuki-twin/mix.py) dựng SFX ngoại tuyến trên đồng hồ 60 fps, bản phối Studio đi qua `attachStudioAudio`. | Thay đổi DSP của Phòng tập sẽ không tự cập nhật hai bản phối này. So từng lớp trước khi xuất lại. Giữ riêng nguồn thoại của Studio và bản độc lập theo [tài liệu giọng](../../../pipelines/voice/voicevox/README.md). |

### Đo ngoại tuyến tại mốc khảo sát

Đã render im lặng ra `work/audio-plan/6f0452c/`. Bộ Phòng tập dài tổng cộng 49,418 giây, đỉnh mẫu lớn nhất 0,944, cả 60 đầu ra đều hữu hạn. Iai có 42 cue, bản chỉ SFX dài 10,2 giây đạt −17,3 LUFS tích hợp và khoảng −2,0 dBTP. Chưa có thoại, reverb hoặc compressor của trình duyệt trong hai phép đo này.

| Âm khô | Năng lượng dưới 180 Hz | RMS giảm khi lọc bớt trầm |
|---|---:|---:|
| Trúng nhẹ, 3 biến thể | 55,0–65,2% | 2,9–3,4 dB |
| Trúng nặng, 2 biến thể | 85,3–85,5% | 6,7–7,3 dB |
| Thép đỡ kiếm, 2 biến thể | 24,6–25,5% | 1,1–1,2 dB |
| Boss đập đất | 84,2% | 7,6 dB |
| Bước chân | 72,2% | 4,3 dB |

Đo toàn bộ WAV stereo, cộng bình phương biên độ phổ hai kênh dưới 180 Hz chia cho tổng phổ. So RMS trước và sau bộ lọc thông cao Butterworth bậc 2 ở 180 Hz. Đây là phép thử khi thiếu bass. Cần nghe trên loa nhỏ thật để biết cảm giác lực còn bao nhiêu.

**P0 · Lực đòn nặng.** Với biến thể 1, chênh lệch độ lớn giữa nhẹ và nặng ở cửa sổ 100 ms mạnh nhất chỉ khoảng 2,8 dB trước gain của slot. Phần trầm của đòn nặng lại bị suy giảm nhiều hơn. Thử chuyển một phần năng lượng sang tiếng thân vật rung và vết va ngắn ở dải trung. So lực sau khi cân âm lượng.

**P0 · Đỡ kiếm.** `parry` gọi `hit(..., "parry", true, ...)` rồi phát `sfx_parry_clang`. Nếu vừa phá thế còn có `sfx_stagger_break`. Cộng đồng thời 100 ms đầu của WAV với gain danh định, tắt biến thiên, cho đỉnh khoảng 1,59–1,60 khi đỡ và 2,17–2,40 khi đỡ kèm phá thế. Đây là tổng trước bus ở dạng số thực. Chưa thể kết luận đầu ra bị vỡ tiếng. Cần đo độ nén và nghe xem đuôi trầm có che giây đầu của đòn sau hay không. Các trường `duckDb` và `duckReleaseSec` trong [bảng slot](../../../projects/studio-demo/content/audio/combatAudioSlots.ts) hiện không được engine đọc.

**P0 · Đồng bộ Iai.** `iai-draw` bắt đầu ở f85,54, đặt tiếng thép sau 82 ms để chạm f88. `iai-boom` chạy riêng ở f88. Khi chạy 0,5×, hai mốc hình cách nhau 164 ms nhưng buffer vẫn phát ở tốc độ 1×. Theo công thức này tiếng thép có thể sớm 82 ms, ở 0,25× là 246 ms, chưa tính sai số khung. Cần ghi thời điểm phát thực để xác nhận. Tương tự với `cut1`, `cut2`, cụm vòm và chuỗi cắt cuối.

**P1 · Độ lặp.** `step` dùng một buffer 130 ms cho bước đi và một số lần chạm đất. Hai biến thể đòn nặng với luật tránh lặp ngay sẽ luân phiên A–B–A–B trước khi đổi pitch và gain. Trong 14 nhát cuối Iai, nhiều nhất 7 cue đồng thời theo thời lượng khai báo, dưới giới hạn 18 tiếng. Ưu tiên sửa cách nhấn nhịp và kiểm tra che lấp trước khi tăng giới hạn.

## 2. Thiết kế âm mẫu

### E1 · Vung kiếm qua không khí

Thử ba điểm dọc lưỡi kiếm ở gốc, giữa và mũi. Lấy đường tốc độ từ quỹ đạo có sẵn hoặc đường cong soạn trước cho từng đòn. Làm mượt trước khi lấy vận tốc, bỏ đoạn dịch chuyển tức thời khi tua. Chuyển tốc độ và bề rộng tương đối thành tần số trung tâm, độ rộng dải nhiễu và biên độ. Tách phần gió dày quanh thân khỏi luồng rít hẹp ở mũi. Thử tắt riêng tiếng rít để tránh mọi nhát đều giống tiếng huýt.

Trong Phòng tập, dựng trước hai hoặc ba mức tốc độ và chọn mức gần nhất khi bắt đầu vung. Dùng dấu hướng trên màn hình khi có dữ liệu, đảo kênh nếu cần, giữ giữa khi chưa biết hướng. Không đọc trước kết quả hit. Hụt mục tiêu chỉ có gió, chuyển động tay và rung tự thân rất nhỏ. Cách chia lưỡi và điều khiển theo chuyển động dựa trên [nghiên cứu của Selfridge, Moffat và Reiss](https://joshreiss.github.io/documents/2017/Selfridge%20Moffat%20Reiss%20SMC17.pdf). Ba điểm là lựa chọn thử để đo chi phí.

### E2 · Chạm, truyền lực, tắt rung

Giữ `modal()` làm bộ cộng hưởng. Bổ sung một hàm tạo xung tiếp xúc có độ dài thay đổi và một bảng vật liệu. Với mỗi tần số cộng hưởng, tính trọng số theo phổ xung và vị trí chạm. Cùng một lưỡi giữ bộ tần số riêng qua nhiều nhát. Đổi lực, vị trí, độ chặt tay cầm và thời gian tắt rung. Với cú sượt, cho một chuỗi xung ma sát ngắn, thưa dần. Ý tưởng tách xung tiếp xúc và đáp ứng của vật dựa trên [nghiên cứu mô hình hóa va chạm](https://pmc.ncbi.nlm.nih.gov/articles/PMC3155581/).

| Mốc tính từ chạm | Thử nghiệm | Cách phát hiện làm quá |
|---|---|---|
| 0–4 ms | Xung đầu ngắn cho thép, dài và mềm hơn cho mục tiêu có độ nhún. Cùng thời điểm giữa hai tai. | Nghe như tiếng bấm chuột khi tắt lớp thân. |
| 3–45 ms | Cho vật bị đánh lên tiếng. Thử thân 180–650 Hz, thêm nhám ngắn ở 0,8–3 kHz. So ba mức giữ nguyên, giảm lớp sub 3 dB hoặc 6 dB rồi cân lại toàn cú. | Mọi chất liệu đều có cùng tiếng trống hoặc cùng vết xé. |
| 15–180 ms | Tách tiếng lưỡi bị ghì khỏi vật còn rung. Đỡ kiếm giữ hai bộ cộng hưởng sẵn có, giảm thân của hit chung. | Thép ngân thành nốt đều ở cả cú chém hụt. |
| Sau 80 ms | Mảnh băng, bụi đá chỉ xuất hiện khi có nguyên nhân. Giảm độ dày và thời gian ngân khi combo dồn. | Nhát tiếp theo mất đầu âm, stereo rõ nhưng mono mất lực. |

Các mốc và dải tần trên là điểm bắt đầu để chỉnh bằng tai. Điều chỉnh tương quan các lớp trước khi chuẩn hóa. `render()` hiện chia theo đỉnh rồi đưa từng âm về RMS 100 ms mục tiêu. Nếu chỉ nhân biên độ toàn bộ tín hiệu trước bước này, khác biệt lực sẽ bị triệt tiêu. Với bản thử, cộng các lớp cùng sự kiện rồi cân một lần, giữ riêng gain biểu đạt lực sau khi dựng buffer.

### E3 · Đỡ và phá thế

So ba bản cùng seed. A giữ nguyên đường gọi. B để tiếng đỡ đảm nhiệm cả lực và thép, bỏ riêng phần âm hit chung của parry. C giữ lớp thân ngắn của hit, giảm 6 dB và rút đuôi. Nếu đồng thời phá thế, ưu tiên tiếng tiếp xúc ngay tại mốc và đưa phần nứt vỡ theo sau 20–40 ms. So thêm trường hợp chỉ phá thế. Không sửa sát thương, hit-stop, trạng thái chiến đấu hoặc hình.

Chỉ thử giảm tạm lớp nền nếu vẫn còn che tiếng. Tách nhóm gió, đuôi và mảnh vụn dưới thanh SFX, hạ thử 2–4 dB trong 80–160 ms, trả về mềm. Không hạ thoại, báo đòn, đầu va, UI hoặc cả master. Đo lại khi nhiều sự kiện nối nhau để tránh âm lượng phập phồng.

## 3. Lộ trình triển khai

Mỗi vòng có một bản nghe và một phép kiểm riêng. Giữ bản cũ để đối chiếu trong `work/`. Mỗi thay đổi độc lập có commit riêng để có thể quay lại bằng `git revert`.

| Vòng | Công việc theo thứ tự | Đầu ra và điều kiện chuyển vòng |
|---|---|---|
| 0 · Đối chứng | Mở rộng [render-sfx](../../../pipelines/audio/render-sfx.mjs) bằng công cụ so sánh riêng trong `pipelines/audio/`. Ghi seed, biến thể, gain, rate, thời điểm, lý do bị bỏ vì cooldown hoặc chưa có buffer. Dựng cả tiếng khô và bản đi qua cùng sơ đồ bus. | Trang nghe A/B cục bộ không tự chạy, có nút đổi ngẫu nhiên, nghe từng lớp, mono, cắt trầm và xem kết quả sau khi chọn. Phát lại cùng lịch cho cùng đầu ra trong cùng môi trường. |
| 1 · Mẫu Phòng tập | Làm E2 và E3 trước, sau đó E1. Đặt công thức thử trong module dùng được từ worker và Node. Dùng chung timeline cho các bản thử. | Bộ sáu cảnh ở mục 4. Chọn công thức cho từng nhóm. Nếu đòn nặng vẫn mất lực, thử lại phần thân và độ dài xung trước khi đụng compressor. |
| 2 · Tích hợp | Giữ 32 slot và chữ ký cũ. Mở rộng tùy chọn của `playSlot` cho hướng, mức lực, kiểu tiếp xúc. Lấy dữ liệu sẵn có ở điểm gọi. Tách lựa chọn âm khỏi phép tính damage. | Trận thật không báo trúng khi đánh hụt, không có tiếng kép ngoài chủ ý. Kiểm bị ngắt đòn, nhiều hit cùng khung, lần phát đầu khi worker còn bận. |
| 3 · HIYUKI Iai | Tách gió, thép, đáp ứng hình nộm và băng ra theo mốc clip. Chốt đồng bộ trước khi chỉnh màu âm. | Nghe f17,5, f28, f88, câu thoại f128, nhịp vòm f166,5–195, 14 nhát f201,6–220,4 và vụn rơi f229. Có bản SFX riêng và bản cùng thoại. |
| 4 · Nhân vật và bước chân | Mở rộng công thức đã chọn sang Xiao, chuyển động, boss. Tách bước thường, hãm và đáp đất, thay đổi khoảng gót–mũi, lực và độ trượt theo nhịp. | Bản lặp 20 bước, 12 nhát mỗi nhân vật và 30 giây giao đấu. Nhận ra nhân vật và tín hiệu né/đỡ trong hỗn hợp. |
| 5 · Không gian và bản xuất | Kiểm tra gần/xa bằng tỷ lệ âm trực tiếp và reverb, giảm dải cao nhẹ ở xa. Giữ một convolver, thử trước trên các nguồn có khoảng cách thật. Dùng cùng tham số vật liệu cho bản dựng ngoại tuyến của hai chiêu HIYUKI nếu kết quả tốt. | So tai nghe, mono, loa nhỏ, nghe lại sau mã hóa. Không phối chồng SFX trực tiếp lên file đã chứa SFX. Chạy bộ kiểm hồi quy và cập nhật tài liệu âm thanh. |

### Quy tắc đồng bộ vòng 3

- Giữ các mốc trong bảng thời gian gốc. Tại 48 kHz, một khung Iai bằng 1.600 mẫu, một khung hai chiêu 60 fps bằng 800 mẫu. Làm tròn một lần ở chỉ số mẫu cuối cùng, kể cả mốc lẻ.
- Trong Studio, khi biết trước mốc thì lập lịch theo `AudioContext.currentTime + (frameĐích − frameHiệnTại) / (fps × tốcĐộ)` trong cửa sổ ngắn. Khi đổi tốc độ, tua, dừng, lặp hoặc rời phòng, hủy các nguồn đã hẹn còn chờ và tính lại từ vị trí mới. Tránh phát bù hàng loạt khi quay lại tab. Dùng [tham số thời điểm và offset của Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start).
- Giữ tiếng chạm ngắn ở cao độ tự nhiên, điều chỉnh độ dài phần gió theo thời lượng chuyển động. Giữ mốc, cao độ và cách tiếp tục câu thoại hiện có. Trong Phòng tập, phát phản hồi khi combat xác nhận hit, không thêm thời gian chờ để đoán trước cú đánh.
- Với băng, phân biệt vết nứt đầu, mảng lớn tách và vụn rơi. Cho mảnh nhỏ tắt nhanh, mảnh lớn rơi muộn theo cụm. Thử rút lớp ngân của các nhát giữa để giữ rõ nhát mở và kết. Không biến cả 14 nhát thành 14 vụ nổ.

### Màu âm vòng 4

| Nguồn | Dấu hiệu muốn nghe | Hạn chế |
|---|---|---|
| Xiao · kiếm bay và đàn | Gió mảnh chạy qua vị trí nghe, tiếng gảy có ma sát đầu ngón và cộng hưởng thùng đàn đang có. | Không thêm tiếng vỏ kiếm khi hình không có vỏ. Giảm mật độ đuôi đàn trong loạt kiếm. |
| HIYUKI · katana | Thép ngắn, phản lực hình nộm, vỏ băng rạn rồi vỡ. | Dành khoảng trống cho phụ âm và điểm dừng của câu thoại. |
| Chân, vải và nền | Gót chịu lực rồi đế trượt, quần áo theo gia tốc, tiếp đất có lực riêng. | Bám sự kiện chân hiện có, tránh tiếng phụ lặp theo từng khung. |
| Boss và môi trường | Móng cào, vật nặng dịch chuyển, đá nứt và vụn rơi theo kích thước. | Giữ tín hiệu báo đòn khác nhau và có thể nhận ra giữa combo. |

## 4. Cách quyết định bản nào tốt hơn

**Sáu cảnh nghe vòng đầu** gồm vung hụt, cùng đường vung trúng nhẹ, trúng nặng, đỡ thường, đỡ kèm phá thế và combo có báo né chen giữa. Với mỗi cảnh, giữ cùng diễn biến, đổi đúng một yếu tố mỗi lượt. Dùng [OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext) để đưa cả A và B qua cùng reverb, bộ lọc, compressor và gain mặc định. Đối chiếu thêm bằng ghi tín hiệu trong Chrome headless tắt tiếng.

1. **Cân độ lớn.** Với đoạn đủ dài, cân A/B trong ±0,5 LU. Với âm rất ngắn, lặp cùng nhịp và khoảng lặng thành đoạn 8–10 giây rồi cân cả đoạn. Giữ nguyên chênh lệch nhẹ/nặng trong bản combo. Lưu cả bản mức gốc để kiểm tra cân bằng khi chơi.
2. **Nghe mù.** Trộn thứ tự, cho phép chọn ngang nhau. Lượt đầu giấu hình, ghi nghe thấy hụt, chạm nhẹ, nặng hay đỡ. Lượt sau bật hình, chấm 1–5 cho độ giống thật, lực, khớp hình, dễ tách lớp và mức dễ chịu khi lặp. Ghi một mốc gây khó chịu nếu có. Agent chỉ đo im lặng, người nghe quyết định chất âm.
3. **Ngưỡng thử đề xuất.** Nhận diện đúng ít nhất 8/10 tình huống ngẫu nhiên. Bản mới thắng ít nhất 4/6 cảnh về độ giống thật và giữ được khả năng nghe báo đòn. Nếu chỉ thắng khi to hơn, quay lại thiết kế âm. Đây là tiêu chí chọn mẫu nội bộ, không phải kết luận thống kê.
4. **Kiểm âm và thời gian.** Không mẫu lỗi, không cắt đỉnh đầu ra, đỉnh thực bản phối thử tối đa −1 dBTP. Ghi cả số mẫu bị thay bằng 0 trước bước bảo vệ trong `render()`. So đầu âm với mốc sau bù độ trễ cố định của đường phát. Mục tiêu p95 sai số ≤ 1 khung hiển thị ở 60 và 120 FPS, đo riêng 1×, 0,5×, 0,25×, tua và lặp. Báo riêng sai số lập lịch và độ trễ thiết bị nếu đo được.
5. **Giữ hiệu năng.** Mốc Node một lượt là 2.361 ms cho 60 âm và 1.088 ms cho Iai. Dữ liệu PCM float stereo tương ứng khoảng 18,1 và 9,2 MiB, chưa kể IR, bản sao và thoại. Đo lại 5 lượt cùng máy, tách lần đầu và khi đã nóng. Mục tiêu thử tăng tối đa 15% trung vị thời gian dựng và 20% bộ nhớ PCM, p95 thời gian khung không tăng quá 0,5 ms trong cùng cảnh. Nếu vượt, dùng chung phần đuôi, giới hạn số biến thể dài, ưu tiên dựng âm cần đầu tiên. Không tạo bộ cộng hưởng trong vòng vẽ.

## 5. Tái lập và giới hạn phạm vi

Chạy ở thư mục gốc trên đúng phiên bản cần khảo sát và đặt thư mục đầu ra mới cho từng lượt. Lệnh dưới đây chỉ ghi bản đo ngoại tuyến.

```powershell
$out = Join-Path 'work' 'audio-plan/recheck'
node pipelines/audio/render-sfx.mjs "$out/combat"
node pipelines/audio/hiyuki-katana.mjs "$out/iai"
ffmpeg -hide_banner -nostats -i "$out/iai/hiyuki-katana-sfx.wav" -af ebur128=peak=true:framelog=verbose -f null -
```

Để tái lập phép cộng parry, lấy 4.800 mẫu đầu mỗi kênh của từng cặp biến thể, cùng điểm bắt đầu. Tính `0.96 × heavy + 1.04 × 1.05 × clang`, rồi thử cộng thêm `1.08 × break`. Lấy trị tuyệt đối lớn nhất hai kênh. Đo riêng qua bus sau đó, không ép tổng thô về WAV 16 bit trước khi đo.

Khi đã tích hợp, chạy [team](../../../tests/team.mjs), [Iai](../../../tests/hiyuki-kohaku.mjs) và [hai chiêu](../../../tests/hiyuki-twin.mjs) theo cấu hình headless tắt tiếng. [check-runtime](../../../pipelines/audio/check-runtime.mjs) cần thư mục build khớp phiên bản, chỉ dùng nếu đã có. Kiểm tra Phòng tập không tải file SFX, tách khỏi các bản thoại và bản phối Studio có sẵn.

Giữ SFX tổng hợp bằng code, không tải thư viện âm mẫu hay giọng mới, không thêm nhạc. Giữ nguyên hai thanh âm lượng, mute, hành vi lưu cài đặt, animation, VFX và luật chiến đấu. Không ghi `public/` hay build `dist/` trong kế hoạch này.
