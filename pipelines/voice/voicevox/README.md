# HIYUKI · VOICEVOX:九州そら

Thoại chiến đấu trong Studio dùng 九州そら, ノーマル, speaker 16, dựng trên VOICEVOX Engine 0.26.2 cục bộ. Giữ ghi công **VOICEVOX:九州そら** trên mọi media dùng các câu này. Bản Kohaku cũ và các bộ xem trước độc lập vẫn còn để so.

Từ gốc dự án, khi VOICEVOX nghe ở 127.0.0.1 cổng 50021, có Python, NumPy, SciPy và hai dự án Foley đã duyệt trong `work/hiyuki-twin`:

```powershell
python pipelines/voice/voicevox/sora.py
```

Lệnh ghi vào `work/voice/hiyuki/sora`: sáu take chiến đấu, một cuộn nghe khô, query tổng hợp, offset mẫu, hai bản phối đầy đủ 48 kHz và đường bao miệng 60 Hz. Câu Iai bắt đầu ở khung 128 trên đồng hồ 30 Hz. Hai chiêu còn lại giữ cửa sổ cue trong voice.json gốc của từng giọng, chỉ rút khoảng lặng trong 風よ、集え。. Studio không chạy Engine.

## Thay một take

1. Kiểm manifest cue mới và WAV trước khi chép `work/voice/hiyuki/sora/sora-freeze.wav` vào `projects/studio-demo/content/characters/hiyuki-katana/`.
2. Khớp offset trong `projects/studio-demo/content/characters/hiyuki-katana/sfx.ts` và metadata mẫu đã kiểm trong `tests/hiyuki-kohaku.mjs` với take đã chọn.
3. Chạy `node pipelines/hiyuki-twin/studio.mjs` để đóng gói hai chiêu còn lại với đường bao miệng mới, rồi chạy riêng từng bài trình duyệt tắt tiếng.

## Nghe thử nhanh qua MCP

Dự án Codex cục bộ có hai mục stdio `voicevox` (50021) và `aivisspeech` (10101). Cả hai chạy `npx -y @kajidog/mcp-tts-voicevox --url` kèm URL Engine. Dùng `voicevox_get_speakers` để lấy ID hiện hành và `voicevox_synthesize_file` với text, speaker, output và speedScale tùy chọn để lưu im lặng. Công thức hàng loạt gọi thẳng Engine để đặt cao độ, ngữ điệu, khoảng ngắt và pre-roll đã duyệt.
