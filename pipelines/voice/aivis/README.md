# Thử giọng AivisSpeech

Cầu nối MCP stdio để Codex gọi AivisSpeech Engine trên máy (`http://127.0.0.1:10101`) và lưu take nghe thử. Không phát loa, không gọi cloud, không cài model. Giữ AivisSpeech của người dùng đang chạy; Engine tắt thì công cụ báo rõ và cho thử lại.

## Cài và kiểm

Cần Python 3.12, uv và trình AivisSpeech đã cài. Từ gốc dự án:

```powershell
uv venv work/voice/.venv --python 3.12
uv pip install --python work/voice/.venv/Scripts/python.exe -r pipelines/voice/aivis/requirements.lock
$env:PYTHONUTF8 = "1"
work/voice/.venv/Scripts/python.exe pipelines/voice/aivis/audition.py
```

`audition.py` chạy một client và server MCP qua stdio, kiểm việc tìm công cụ và các đầu vào bị từ chối. Thêm `--render` để chủ động tạo hai take tiếng Nhật mới. Giữ WAV và JSON cùng nhau. Đo bản phối thật trước khi nghe vì giọng thô có thể chạm đỉnh.

## Nối vào Codex

Thêm vào cấu hình Codex cục bộ của dự án (giữ ngoài Git), dùng đường dẫn tuyệt đối của máy này:

```toml
[mcp_servers.aivis_local]
command = "D:/METAGRIT/aaa-game-threejs/work/voice/.venv/Scripts/python.exe"
args = ["D:/METAGRIT/aaa-game-threejs/pipelines/voice/aivis/server.py"]
enabled_tools = ["engine_status", "list_voices", "render_take"]
tool_timeout_sec = 90
```

Kiểm bằng `codex mcp get aivis_local`, rồi mở phiên Codex mới để thấy công cụ. Gỡ riêng bảng `[mcp_servers.aivis_local]` để tắt cầu nối; trình AivisSpeech không bị ảnh hưởng.

| Công cụ | Việc |
|---|---|
| `engine_status` | Đọc `GET /version`, phân biệt Engine sẵn sàng, tắt và quá hạn |
| `list_voices` | Đọc giọng, kiểu đọc và style ID hiện có. Gọi trước mỗi lần tạo để lấy ID đúng |
| `render_take` | Nhận mã nhân vật, clip, câu, văn bản Nhật, style ID và khoảng khung (30 fps, tính cả hai đầu). Ghi WAV và JSON vào `work/voice/<nhân vật>/<clip>/<câu>/`, trả thời lượng, khung có tiếng (ngưỡng −40 dB so với đỉnh, là ước lượng) và mức đỉnh. Take mới không bao giờ thay take cũ |

Khi căn mẫu có tiếng đầu tiên, giữ phần pre-roll.

## Bản thử HIYUKI

Bản thử Iai cũ dùng Kohaku ノーマル (style 1878365376) cho 「凍れ。」. [WAV lưu trữ](kohaku-freeze.wav) là take `1878365376-bca64f4b4d81` (Kohaku 1.1.0), bỏ 7.563 mẫu ở 44,1 kHz để mẫu có tiếng đầu tiên rơi vào khung 128. Studio hiện dùng [VOICEVOX:九州そら](../voicevox/README.md).

Take nguồn nằm ở `work/voice/hiyuki/ue_katana_iai/freeze/`. Dựng lại bản phối 48 kHz, cần FFmpeg trên PATH. Hai lệnh nhận cùng một thư mục đầu ra tùy chọn (mặc định `work/vfx-ref/hiyuki/ue-katana-iai/audio`):

```powershell
node pipelines/audio/hiyuki-katana.mjs
node pipelines/voice/aivis/mix-hiyuki.mjs
```

Lệnh sau đọc take đã lưu và SFX đã dựng, ghi offset mẫu và mức vào `<thư mục đầu ra>/kohaku.json`. Không cần Engine hay thiết bị âm thanh khi phối.
