# Âm thanh · việc còn mở

**Đã có:** Foley CC0 phối với âm tổng hợp, thoại VOICEVOX:九州そら, cầu nối AivisSpeech và Thư viện SFX trong Studio. Xem [âm thanh](../production/audio.md). Quyết định chung trong [trạng thái hiện hành](../overview/current-state.md) cho phép phối file SFX chất lượng cao với code. Không thêm nhạc, giữ nguyên thoại.

Việc còn lại là **chọn có thay lớp CC0 nào bằng mẫu ElevenLabs hay không**. Mọi bản thử đã dựng sẵn trên máy. Chưa thay âm nào trong sản phẩm.

## Bản nghe đang chờ người dùng

Hướng dẫn mở, dựng lại và kiểm ở [phòng nghe cục bộ](../../pipelines/audio/pilot/README.md). Ba trang đều trong `work/sfx-pilot/`, mặc định im lặng, mỗi trang có khóa lưu phiếu riêng.

| Trang | So gì | Trạng thái |
|---|---|---|
| `work/sfx-pilot/index.html` | Bản hybrid `9f58e6b`, bản CC0 chỉnh lại miễn phí và hai take ElevenLabs đã sinh (a, b) cho X1 (ma sát đầu dây cổ cầm của Xiao), P1 (thân đích chịu đòn), H1 (băng rạn của HIYUKI) | Chờ phiếu |
| `work/sfx-pilot/library.html` | Hai ứng viên tải miễn phí từ thư viện công khai ElevenLabs mỗi lớp: [Strings](https://elevenlabs.io/sound-effects/strings) cho Xiao, [Punch](https://elevenlabs.io/sound-effects/punch) cho đòn nặng, [Ice](https://elevenlabs.io/sound-effects/ice) cho HIYUKI. Chín cặp, gồm từng ứng viên với bốn bản của trang đầu | Chờ phiếu |
| `work/sfx-pilot/katana.html` | Bốn mẫu [Samurai](https://elevenlabs.io/sound-effects/samurai) với bốn WAV Explore do người dùng gửi, đối chứng CC0 | Đã có phiếu: Samurai ở hai cảnh rút kiếm, Explore ở tám cảnh còn lại. Nghe cùng hình bằng bộ chọn Iai trên Vite dev |

R1 (xích kiếm) trong trang đầu không còn đích vì Xích Kiếm đã gỡ ngày 20/12/2026. Bỏ qua khi chấm.

## Cách quyết định

Mỗi lần chỉ đổi một lớp, cùng lịch, cao độ, hướng, reverb và giới hạn số giọng. WAV so sánh cân trong ±0,5 LU mỗi cảnh, true peak ≤ −1 dBTP.

1. So hai ứng viên với nhau, cho phép bỏ cả hai.
2. So bản thắng với bản CC0 tốt hơn giữa bản hiện tại và bản chỉnh lại. Nếu ngang, giữ CC0.
3. Đề xuất thay khi ABX đạt ít nhất 7/8, được thích hơn CC0 ở cả hai cảnh của nhóm, chất liệu ít nhất 4/5 và không giảm độ rõ của báo đòn hay thoại. Thắng ABX chỉ cho biết nghe ra khác biệt.

Bàn giao bảng theo lớp: **giữ CC0**, **mẫu thư viện**, **mẫu đã sinh** hoặc **tìm tiếp**. Chỉ thay âm trong sản phẩm sau khi người dùng duyệt.

## Nếu cần thêm mẫu

- **Thư viện miễn phí, 0 credit.** Ưu tiên 2 và 3 chỉ mở khi phiếu chỉ ra nhóm còn yếu: gió kiếm bay và đỡ kiếm ([Sword](https://elevenlabs.io/sound-effects/sword), thay `wind1–13`, `draw0–2`, `blade0–3`, `edge0–2`), vải ([Cloth](https://elevenlabs.io/sound-effects/cloth)), chân ([Footstep](https://elevenlabs.io/sound-effects/footstep)), đá ([Destruction](https://elevenlabs.io/sound-effects/destruction)). Chỉ dùng nút Download của mẫu có sẵn, không Generate hay remix. Loại bản có giọng, nhạc, nhiều cú dính liền hoặc tiếng phòng dài.
- **Sinh thêm, có phí.** Ba prompt dự phòng đã báo giá: X2 (gió lướt mảnh, khoảng 5 credit cho hai bản), P2 (hai lưỡi thép bị tay hãm, khoảng 10), H2 (vụn băng lắng, khoảng 15). Chỉ chạy khi phiếu chỉ ra thiếu đúng lớp đó. Trước lô: kiểm số dư một lần, báo giá lại từng prompt, trình tổng chi phí và chờ duyệt. Không tự chạy lại khi lỗi.

## Quyền sử dụng

Theo [ElevenCreative Terms, Exhibit 4](https://elevenlabs.io/creative-terms), SFX được kết hợp vào sản phẩm theo điều kiện của gói, nhưng việc cung cấp âm rời hoặc thư viện âm bị hạn chế. Điều này áp dụng cả mẫu cộng đồng tải miễn phí.

- Lưu mẫu và bản thử ngoài Git, trong `work/sfx-pilot/private/`. Ghi URL hoặc ID, tác giả, ngày lấy, gói và điều khoản lúc lấy, SHA-256, điểm cắt và lớp đích.
- Không đưa mẫu ElevenLabs vào kho CC0, trang nghe 53 mẫu, `public/`, gói stem hay repo công khai. WAV có bảng offset cho phép tách từng mẫu, đổi đuôi hay nén vẫn lộ âm rời.
- Trước khi tích hợp, kiểm quyền theo cách đóng gói thật. Còn vướng thì giữ thử nghiệm trên máy và dùng CC0 cộng âm tổng hợp trong bản phát hành.

## Khi tích hợp một lớp thắng

- Dựng trước trong worker hoặc ngoại tuyến, không gọi dịch vụ từ trình duyệt. Lớp thử lỗi thì về hybrid, kho CC0 lỗi thì về âm tổng hợp như hiện nay.
- Iai: p95 sai số lập lịch ≤ một khung hiển thị ở 60 và 120 Hz, tốc độ 1×, 0,5×, 0,25×. Năm MP3 Studio: so đỉnh với lịch gốc sau giải mã, lệch thêm ≤ một khung 60 fps. `encode` của bộ phối Studio ghi đè MP3 nguồn: đổi đích trước khi chạy thử.
- Hiệu năng so cùng máy, năm lần xen kẽ: p95 thời gian khung tăng ≤ 0,5 ms, trung vị thời gian dựng tăng ≤ 15 %, PCM tăng ≤ 20 % so với hybrid.
- Hồi quy ở chế độ headless tắt tiếng: `tests/audio-foley.mjs`, `tests/audio-clock.mjs`, `tests/team.mjs`, `tests/hiyuki-kohaku.mjs`, `tests/hiyuki-twin.mjs`, `tests/hiyuki-performance.mjs`, và `pipelines/audio/bench.mjs` cho chi phí. Mỗi lớp một commit để hoàn tác riêng.
