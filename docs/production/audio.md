# Âm thanh

Âm chiến đấu là Foley thu sẵn phối với các lớp tổng hợp bằng code. Không có nhạc nền. Thoại HIYUKI trong Studio dùng **VOICEVOX:九州そら** (ノーマル, speaker 16): Iai nạp một WAV mono ngắn và phát câu thoại ở khung 128, năm clip kiếm Studio có bản phối ngoại tuyến cùng giọng. Công thức và ghi công ở [VOICEVOX](../../pipelines/voice/voicevox/README.md). Việc đang chờ quyết định nằm ở [kế hoạch âm thanh](../planning/audio.md).

Agent kiểm bằng số đo, người dùng quyết định bằng tai. Studio phải im lặng khi kiểm: xem [AGENTS.md](../../AGENTS.md).

## Mã nguồn

| Phần | File |
|---|---|
| Bộ công cụ DSP | `packages/audio/dsp.ts` |
| Công thức từng âm | `projects/studio-demo/content/audio/sfxSynth.ts` |
| Dựng âm trong worker lúc tải | `packages/audio/sfxSynth.worker.ts`. Không mở được worker thì engine dựng theo từng lát |
| Phát, giới hạn số giọng, reverb | `packages/audio/combatAudioEngine.ts` |
| Lệnh âm thanh cho Studio | `packages/audio/sound.ts` |
| Mô hình Foley (điểm chạm, xung tiếp xúc, cộng hưởng vật liệu) | `packages/audio/foley.ts` |
| Phối âm thu với lớp tổng hợp | `packages/audio/recordings.ts` |
| 27 slot và gain của slot | `projects/studio-demo/content/audio/combatAudioSlots.ts` |
| Kho Foley và chỉ mục | `projects/studio-demo/content/audio/foley-bank.wav`, `projects/studio-demo/content/audio/foley-index.json` |
| Cue Iai | `projects/studio-demo/content/characters/hiyuki-katana/sfx-cues.ts`, `projects/studio-demo/content/characters/hiyuki-katana/sfx.ts` |
| Thư viện SFX của Studio | `apps/studio/sfx/` |

## Cách dựng một âm

- **Định dạng.** Stereo, 48 kHz, theo lớp: đầu va, thân, đuôi, sub. Kim loại, băng và đá là dãy bộ cộng hưởng tắt dần (`modal`) có cặp lệch tần nhẹ. Gió là nhiễu lọc chạy theo lưỡi kiếm, ba dải nhiễu theo chuyển động. Cổ cầm là vòng dây gảy có delay dời được. Hai kênh khác nhau nhưng gộp mono vẫn sạch.
- **Foley tổng hợp.** Mô hình hóa điểm chạm trên lưỡi, xung tiếp xúc có độ dài hữu hạn, độ hãm của tay cầm và cộng hưởng của thép, băng, đá và vật bị đánh. Kiếm bay của Xiao hình thành trong không khí. Bước chân lấy từ bốn buffer, có âm trượt và âm tiếp đất riêng.
- **Mức.** Bảng `LOUD` đầu `sfxSynth.ts` là bản phối: đặt độ lớn của 100 ms lớn nhất mỗi âm. Gain của slot trong `combatAudioSlots.ts` cộng thêm.
- **Reverb.** Một convolver cho mọi hiệu ứng. `REVERB` trong engine đặt mức gửi theo slot, trả về bus SFX nên thanh SFX điều khiển cả reverb.
- **Điều khiển.** Hai thanh trượt Master và SFX, phím M hoặc nút loa `#mute`. Giá trị `bgm` mà bản build cũ lưu bị bỏ qua.

## Foley thu sẵn

[Kho CC0](../../LICENSES/foley.md) có 53 đoạn mono 48 kHz trong một WAV 2,06 MB. `recordings.ts` khớp đỉnh tiếng vung với chuyển động lưỡi kiếm và mép đầu tiếng chạm với lúc tiếp xúc, rồi phối vào cùng buffer stereo trước khi phát. Bản dựng combat thay 46 trong 67 biến thể và âm phụ, các âm còn lại giữ công thức tổng hợp. Phòng nghe có thêm hai tiếng thép đến muộn, `blade3` và `edge0`, không dùng trong combat. Kho hiện tại không chứa đầu ra ElevenLabs.

Combat và Iai dùng chung một lần tải có cache. Kho thiếu, hỏng hoặc quá 2,2 s thì trang dùng đường tổng hợp cho đến khi tải lại. Không cần tài khoản hay mạng. Năm bản phối Studio dùng [bộ phối ngoại tuyến](../../pipelines/hiyuki-twin/studio_foley.py) trước bước giảm SFX theo thoại.

## Phòng tập và Iai

- **Phòng tập.** 27 slot sinh 50 biến thể và 7 âm phụ. Tiếng chạm lấy độ nặng từ sát thương guard, mức, lọc và reverb từ khoảng cách tới người nghe. Tốc độ lưỡi và hướng so với camera lấy từ chuyển động mũi kiếm. Đỡ đòn có tiếng va riêng, vỡ guard đến sau 32 ms. Một đường bao gain ngắn hạ âm phản xạ và hiệu ứng phụ trong lúc nhấn.
- **Iai.** 59 cue. Trình phát nhìn trước 45 ms, kéo giãn tiếng gió theo tốc độ clip, đặt lịch riêng cho thép, hình nộm, băng và vòm. Dừng, tua, đổi tốc độ hoặc thoát thì nhả các nguồn đang chờ. Câu thoại giữ cao độ tự nhiên.
- **Hồng Tinh và Ngọc Liệt.** Bộ phối ngoại tuyến kiểm cả đường bao miệng với các take Sora đã cache trước khi mã hóa. Các lệnh dưới thay MP3 tương ứng. Bộ đóng gói chuyển động Studio tự chạy chúng cho hai bộ này. Cần cache giọng cục bộ gốc, FFmpeg, NumPy và SciPy.

```powershell
python pipelines/hiyuki-twin/mix.py unity --studio
python pipelines/hiyuki-twin/mix.py jade --studio
python pipelines/hiyuki-twin/studio_foley.py violet moon star
```

## Nghe và đo

Trong Studio: workspace **Thư viện SFX** liệt kê 146 âm (slot tổng hợp, kho Foley, cue HIYUKI), phát qua `#mute` và đo dạng sóng, phổ, độ lớn ngoại tuyến. Ngoài Studio:

```powershell
node pipelines/audio/render-sfx.mjs
python pipelines/audio/spectro.py
node pipelines/audio/check-runtime.mjs <thư mục build>
```

Lệnh đầu ghi mọi âm vào `work/audio-preview/` kèm `index.html` để nghe, in độ dài, đỉnh, độ lớn và tương quan trái/phải. Lệnh thứ hai vẽ phổ. Lệnh thứ ba kiểm trong Chrome tắt tiếng rằng worker chạy, kho Foley nạp một lần và một âm đã phát tới bus và reverb.

### Kiểm lặp lại được

```powershell
node tests/audio-clock.mjs
node tests/audio-foley.mjs
node pipelines/audio/compare.mjs
node pipelines/audio/foley-lab.mjs
node pipelines/audio/bench.mjs
```

`foley-lab.mjs` dựng `work/hybrid/index.html` để nghe, đánh dấu và xuất 53 đoạn. Liên kết A/B mở `work/hybrid/compare/index.html`. Bản so dùng Chrome headless tắt tiếng, OfflineAudioContext và FFmpeg: sáu cặp nghe mù cùng biến thể đòn, cân mức qua ba lần lặp, kèm bản phối chưa cắt và lớp khô. Cặp thứ bảy là cảnh 30 giây với 20 bước và 12 nhát mỗi đấu sĩ. Log JSON ghi thời điểm phát thật, biến thể, tốc độ và gain. Bench xen kẽ năm lần dựng mỗi bản, tính cả thời gian tổng hợp IR.

`compare.mjs` và `bench.mjs` mặc định so với bản thuần tổng hợp `62b02b3`. Để so với bản hybrid có kho Foley, truyền `9f58e6b` làm tham số đầu. `pipelines/audio/reference.mjs` đọc kho và chỉ mục của mốc đó từ Git. Truyền thư mục đầu ra riêng làm tham số thứ hai để giữ trang A/B cũ.

### Số đo hiện có

Sáu bản phối đầy đủ có đỉnh ≤ −9,5 dBTP. SFX Iai đo −19,1 LUFS và −1,6 dBTP. Hai bản Studio đã mã hóa đo −3,4 dBTP. Bài đồng hồ khung thử thiết bị giả lập 60 và 120 Hz ở tốc độ 1×, ½× và ¼×, không gồm độ trễ đầu ra thật. Các số này không thay cho nghe thử: chưa có kết quả nghe mù hay so thời gian khung trước/sau.

## Thử giọng AivisSpeech

[Cầu nối MCP](../../pipelines/voice/aivis/README.md) cho Codex gọi AivisSpeech Engine trên máy (cổng 10101) qua ba công cụ: `engine_status`, `list_voices`, `render_take`. Take lưu trong `work/voice/`, không phát loa, không ghi đè take cũ. Bản thử HIYUKI 「凍れ。」 giọng Kohaku được lưu làm tham khảo. Studio dùng VOICEVOX:九州そら.
