# Giọng nhân vật · Kế hoạch kết nối AivisSpeech với Codex

**Mục tiêu đầu tiên** là tạo hai bản đọc cùng một câu để chọn chất giọng cho [Iai katana của HIYUKI](../../production/character/hiyuki/katana-upgrade.md). Dùng lại công cụ cho nhân vật khác qua hồ sơ giọng riêng. Người dùng chủ động mở bản nghe thử. Mọi kiểm thử tự động đều im lặng.

## Hiện trạng đã xác minh trên máy

Đã đọc phiên bản ứng dụng Windows và gọi các API chỉ đọc của Engine. AivisSpeech 1.3.0 đang mở. Engine 1.3.1 trả lời tại `http://127.0.0.1:10101`. Máy có Node, uv và Codex CLI. Phiên Codex hiện tại chưa có công cụ AivisSpeech MCP. Chưa cài thêm gì, chưa gọi tổng hợp, chưa phát âm thanh.

| Giọng có sẵn | Phiên bản | Số kiểu đọc | Kiểu đề xuất nghe thử | Style ID |
|---|---|---:|---|---:|
| まお (Mao) | 1.2.0 | 6 | おちつき, điềm tĩnh | 888753763 |
| コハク (Kohaku) | 1.1.0 | 4 | ノーマル, tự nhiên | 1878365376 |

Hai manifest cục bộ ghi ACML 1.0. Khi chọn giọng sẽ lưu thông tin phiên bản và kiểm tra điều kiện của từng model trước khi phát hành. [AivisSpeech Engine](https://github.com/Aivis-Project/AivisSpeech-Engine) hỗ trợ tổng hợp tiếng Nhật. Đề xuất lời Nhật nguyên bản và bản dịch Việt cho người duyệt. Nếu cần giọng nói tiếng Việt, cần chọn engine hỗ trợ ngôn ngữ đó riêng.

## M1 · Kết nối cục bộ

Luồng đề xuất là **Codex → MCP stdio → AivisSpeech Engine trên máy → bản nghe thử trong work/**. Cổng 10101 phục vụ HTTP của Engine. Codex sẽ khởi động tiến trình MCP nhỏ để chuyển lệnh. Giữ AivisSpeech đang chạy của người dùng. Khi Engine tắt, trả thông báo rõ và cho phép thử lại sau khi mở ứng dụng.

Đề xuất viết cầu nối bằng SDK MCP trong môi trường uv riêng, khóa phiên bản phụ thuộc và dùng đường dẫn tuyệt đối tới Python của môi trường đó. Cách này kiểm soát được việc lưu tệp và không tự phát loa. [aivis-mcp của MocA-Love](https://github.com/MocA-Love/aivis-mcp) dùng Cloud API và hàng đợi phát âm thanh. [mcp-simple-aivisspeech](https://github.com/tegnike/mcp-simple-aivisspeech) tập trung vào đọc thành tiếng. Cả hai đều không cần thiết cho lần thử cục bộ này.

Đặt mã cầu nối dự kiến ở `pipelines/voice/aivis/`, môi trường và đầu ra ở `work/voice/`. Chỉ sau khi triển khai và kiểm thử cầu nối mới thêm mục sau vào cấu hình cục bộ của dự án được tin cậy theo [hướng dẫn MCP của Codex](https://developers.openai.com/codex/mcp/). Mẫu dưới đây chưa được áp dụng.

```toml
[mcp_servers.aivis_local]
command = "D:/METAGRIT/aaa-game-threejs/work/voice/.venv/Scripts/python.exe"
args = ["D:/METAGRIT/aaa-game-threejs/pipelines/voice/aivis/server.py"]
enabled_tools = ["engine_status", "list_voices", "render_take"]
tool_timeout_sec = 90
```

Giữ cấu hình theo máy ngoài git. Xác nhận bằng `codex mcp list`, `codex mcp get aivis_local`, bắt tay MCP và gọi hai công cụ chỉ đọc từ phiên mới. Khi cần hoàn tác, gỡ riêng mục `aivis_local` và dừng tiến trình cầu nối do Codex mở.

## M2 · Ba công cụ và kiểm thử

| Công cụ dự kiến | Hành vi | Điều kiện đạt |
|---|---|---|
| `engine_status` | Đọc `GET /version` và trạng thái kết nối loopback. | Phân biệt được Engine sẵn sàng, tắt và quá hạn. Không tự mở dịch vụ khác. |
| `list_voices` | Đọc `GET /speakers` và phần cần thiết của `GET /aivm_models`. | Nhận đúng hai giọng, mười kiểu đọc ở cấu hình hiện tại. Đối chiếu UUID, phiên bản và style ID trước mỗi lần tạo. |
| `render_take` | Nhận mã nhân vật, mã câu, văn bản Nhật, style ID, thông số biểu cảm và khoảng khung. Gọi `POST /audio_query` rồi `POST /synthesis` với cùng style ID trong tham số `speaker`. | Lưu WAV và JSON phiên bản mới. Trả đường dẫn, thời lượng, khung bắt đầu/kết thúc có tiếng, mức đỉnh và cảnh báo vượt khoảng. Không phát loa. |

- Chỉ gọi Engine ở loopback cố định, mỗi lần một yêu cầu tổng hợp. Không tự chuyển sang cloud, tải model hoặc thay đổi từ điển chung. Kiểm lỗi style không tồn tại, văn bản trống, quá hạn và WAV hỏng.
- Sinh tên tệp từ mã đã kiểm tra, giới hạn đường dẫn thực trong `work/voice/<character>/<clip>/<line>/`, không ghi đè take đã duyệt. Kiểm cả tên chứa đường dẫn thoát thư mục. Lưu bản query, tên và phiên bản model, UUID, style ID, tham số, số mẫu, tần số lấy mẫu, checksum và trạng thái duyệt. Dùng lại take đã chọn để so hình và tiếng.
- Giữ stdout cho giao thức MCP, ghi chẩn đoán ra stderr. Không cung cấp công cụ phát loa, cài đặt model, đổi cấu hình hoặc chạy lệnh tùy ý.

## M3 · Chọn giọng và nhịp cho HIYUKI

1. **Thử A/B cùng câu.** Dùng câu đề xuất 「凍れ。」 (Đóng băng đi.) trong f128–154. Ở 30 fps, cửa sổ gồm 27 khung, khoảng 0,90 giây. Nhấn vào lúc kiếm gom lực rồi nhường khoảng cho `star-lead` f155. Chọn hai style trong bảng, giữ tham số đầu đồng nhất. Đo từ âm đầu đến âm cuối sau khi bỏ im lặng thừa, không cắt mất phụ âm.
2. **Tinh chỉnh bản được chọn.** Thử cách ngắt câu, tốc độ và cường độ biểu cảm từng yếu tố một. Nếu câu dài, rút lời trước khi ép tốc độ. Cân nhắc tiếng ngắn 「はっ！」 ở f74–84, tối đa 0,37 giây, chỉ khi nghe tự nhiên và không che tiếng rút kiếm. Giữ f196–236 cho tiếng vòm co, nổ và 14 nét chém. Ưu tiên một câu duy nhất trong lượt thử đầu.
3. **Nghe trong ngữ cảnh.** Giao hai WAV riêng, bản dịch, bảng thời gian, hai video cùng hình và cùng mức SFX có ghép giọng, cùng bản đối chứng chỉ SFX. Đo lại loudness và true peak toàn bản phối. Dùng âm lượng riêng của bản thử để tránh che nhịp thép và băng. Chờ người dùng chọn giọng và câu trước khi nhân rộng.
4. **Mở rộng theo nhân vật.** Lưu hồ sơ gồm giọng, khoảng tốc độ, cách đọc tên riêng, sắc thái thường/chiến đấu và take đã duyệt. Thử một câu trung tính và một câu chiến đấu cho mỗi nhân vật tiếp theo. Không mặc định dùng giọng HIYUKI cho Xiao.

## M4 · Ranh giới với Studio

Quyết định hiện hành trong `docs/overview/current-state.md` giới hạn tệp âm thanh cho nhạc nền. Giai đoạn M1–M3 chỉ tạo sản phẩm nghe thử ngoại tuyến trong `work/`. Giữ 42 cue SFX bằng code, không tải voice ngoài, không đưa WAV, model hay MCP vào bản build và không đổi mix mặc định.

Nếu sau này người dùng duyệt riêng việc dùng voice trong Studio, có thể thử một kênh giọng theo đồng hồ clip, chuẩn bị buffer trước khi phát, không gọi TTS giữa chiêu. Dừng khi đổi clip, đổi nhân vật hoặc tua, không lặp khi pause. Kiểm mute, tốc độ, loop, vào lại clip, thiếu buffer và trường hợp không có Engine. Chỉ ghi `public/` khi được phép. Đồng bộ khẩu hình là một bước animation riêng nếu góc máy đủ gần.
