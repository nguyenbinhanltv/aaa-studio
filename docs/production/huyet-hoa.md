# Huyết Hoa

Gói ES module cho Three.js r180 và WebGL2, ở `packages/vfx/huyet-hoa`. Chỉ cần thư mục này và dependency three. Không tải texture, video, model hay âm thanh. Không yêu cầu camera hoặc renderer riêng. Đặt gốc trên sàn Y = 0, trục đứng +Y. Để xem toàn bộ hình, thử camera (0, 3.35, 8.1) nhìn về (0, 1.25, 0), FOV dọc 36°, tỉ lệ 16:9.

Xem trong Studio: workspace **Thư viện VFX** → phòng **Huyết Hoa** (`apps/studio/vfx/rooms/huyet-hoa.ts`), 10 chiêu.

```js
import { createHuyetHoa, presets } from './packages/vfx/huyet-hoa/index.js'

const fx = createHuyetHoa({seed: 17})
scene.add(fx.group)
fx.play('rose')
// Trong vòng lặp render, truyền delta theo giây
fx.update(deltaSeconds)

// Xem đúng mốc hoa nở F1306 và giữ hình
const rose = presets.find(p => p.id === 'rose')
fx.stop()
fx.seek((rose.peak - rose.start) / 60)
// Khi kết thúc sử dụng
fx.dispose()
```

## Điều khiển

- play(id) đặt lại thời gian và dùng lại bộ nhớ. Tạo thêm instance nếu cần phát đồng thời. update(dt) nhận giây, có thể điều chỉnh tốc độ qua dt.
- seek(seconds) lấy mẫu tuyệt đối, giữ nguyên trạng thái chạy nếu còn trong thời lượng. Đến cuối sẽ ẩn và dừng. stop() ẩn ngay. Sau stop(), seek() cho phép xem một khung tĩnh. dispose() gỡ khỏi scene và giải phóng geometry cùng material.
- place(origin, direction, target, scale) nhận Vector3 trong không gian của parent và hệ số kích thước dương. Mặc định gốc (0,0,0), hướng +Z, tỉ lệ 1. Có target thì tâm ở target và quay theo hướng ngang từ origin đến target. Gọi lại khi điểm neo di chuyển. Khi mất đích, truyền null để quay về origin hoặc stop(). Không liên kết xương hay tự dò nền.
- Tùy chọn khởi tạo gồm origin, direction, target, scale, seed, quality, reducedMotion và lightning. quality 'low' giảm 156 xuống 48 hạt mỗi cụm và bỏ sương. reducedMotion true bỏ khung mực và hạ sáng điểm lóe. lightning mặc định false do chưa xác định chủ thể tia sét. Video xem trước bật lightning.
- Đường chém có quỹ đạo dựng sẵn trong score.js. Dải thay đổi bề rộng theo hướng nhìn, cánh hoa dùng mesh 3D, trăng và sương dùng mặt phẳng hướng camera. Áp lực đất giả định nền phẳng. Mô phỏng xoắn bằng nhiễu trên lớp sương, không khúc xạ framebuffer hay thay đổi ánh sáng cảnh.

## Mốc tham chiếu

Khung hình 60 Hz, khoảng [đầu, cuối). Mỗi đoạn được phát độc lập. Tên gọi là nhãn của gói.

| Đợt | ID | Đoạn | Mốc xem |
|---|---|---|---|
| 1 | rose | 1234–1447 | 1289 lóe, 1306 hoa mở, 1327 viền tan |
| 2 | crescent | 32–265 | 73 cung, 164 vòng giao |
| 2 | lances | 330–640 | 385 đâm, 491 mưa giáo |
| 2 | vortex | 806–1070 | 969 xoáy, 1003 vỡ đất |
| 2 | wings | 1688–1818 | 1742 quạt, 1764 vết cắt lạnh |
| 3 | spiral | 1945–2140 | 1993 xoắn, 2037 bùng |
| 3 | rift | 2335–2610 | 2489 lóe, 2524 khe chéo |
| 4 | eclipse | 2810–3180 | 2863 gai, 3021–3028 mực, 3059 tia |
| 5 | arrival | 3712–3900 | 3751 vòng giao, 3783 nở |
| 5 | ember | 4386–4944 | 4438 sét tùy chọn, 4690 đốm đỏ |

Đây là hiệu ứng nguyên bản bám bố cục và nhịp của video được cung cấp. Chọn lượt Liberation đầu. Rút gọn phần hào quang Intro chưa xác định chủ thể. Video tổng hợp bỏ đoạn nghỉ giữa các lượt, cắt ngắn phần giữ đốm đỏ cuối ở F4700. Có chớp sáng mạnh tại đoạn mực.

## Kiểm tra

Chạy `node tests/huyet-hoa.mjs` từ gốc repo. Bao gồm 30/60/120 Hz, tua, hủy, 500 lần khởi động lại, nhập đích, giảm sáng và giải phóng. Khi kiểm tra Chrome headless WebGL2 ở 640×360, qua 50 chu kỳ của 10 mốc chính, bộ đếm geometry giữ ở 10 kể cả sàn và về 1 sau dispose, texture ở 0. Những lớp ngoài mốc chính có thể dùng thêm geometry. Trạng thái mẫu lặp lại theo seed. Đọc lại màu GPU có sai lệch nhỏ ở một số pixel, không bảo đảm ảnh giống từng byte.

Đo riêng cảnh thử 1920×1080 có khử răng cưa trên RTX 3060 Ti, Chrome ANGLE D3D11. Mỗi phép đo dùng 10 lượt làm nóng, 50 mẫu quanh mốc chính và EXT_disjoint_timer_query_webgl2. GPU p95 cả cảnh gồm sàn khoảng 0,60 ms cho rose, 1,36 ms cho eclipse trong lần đo cuối. Tương ứng 7 và 6 draw calls kể cả sàn. Không suy ra hiệu năng game, mobile hay chi phí tăng thêm so với cảnh gốc.
