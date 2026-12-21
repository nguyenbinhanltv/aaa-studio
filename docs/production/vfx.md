# Hiệu ứng

Mọi hiệu ứng trong trận đều dùng pool, dựng một lần và biên dịch sau màn hình tải (`packages/core/warm.ts`). Màu lấy từ bảng màu hiện tại trong `packages/renderer/theme.ts`: hiệu ứng đọc bảng đó thay vì tự đặt màu.

## Các hệ thống

| Hệ thống | Vẽ gì |
|---|---|
| `packages/vfx/impact.ts` | Bộ nướng sẵn: vệt chém flipbook, mực, vòm sóng, mảnh vụn, vết sàn, phễu. Một material, `FlipbookVFXMaterial`, chọn dáng bằng `mode` nên mọi thứ dùng chung một chương trình shader. Lớp tối dưới lớp sáng, thêm một lớp khúc xạ |
| `packages/vfx/curl.ts` | Hạt GPU chạy theo nhiễu curl |
| `projects/studio-demo/content/vfx/havoc.ts` | Vết cắt và vết xé không gian, ấn chú và vết nứt sàn, cột, cầu, mảnh, đốm sáng |
| `packages/vfx/fx.ts` | Dải lưỡi kiếm, vòng, tia lửa, số sát thương |
| `projects/studio-demo/content/vfx/qingvfx.ts`, `projects/studio-demo/content/vfx/qingswarm.ts` | Dây mực thủy mặc và kiếm nhỏ của Qingxiao |
| `packages/vfx/blade-style.ts`, `packages/vfx/tsvk/` | Kiểu lưỡi kiếm của Qingxiao và tối thượng Thiên Sương Vạn Kiếm |
| `projects/studio-demo/content/practice/actors.ts` | Chớp trúng đòn của hình nộm, dư ảnh, bóng ma của Echo |
| `packages/renderer/render.ts` | Méo không gian màn hình, khung va chạm, chỉnh màu của tối thượng, bloom |

Thời điểm hiệu ứng của Qingxiao bám clip qua `fireVfx` trong `projects/studio-demo/content/practice/team.ts`.

Ngoài trận đấu:

- **Thư viện VFX** (workspace `library`): các phòng thử trong `apps/studio/vfx/rooms/`, mã hiệu ứng dùng chung trong `packages/vfx/library/`, `packages/vfx/thien-quang/` và gói [Huyết Hoa](huyet-hoa.md).
- **HIYUKI**: hiệu ứng kiếm trong `projects/studio-demo/content/characters/hiyuki-katana/` (Iai) và `projects/studio-demo/content/effects/hiyuki-*/` (Combat, Twin, R1), xem [trang HIYUKI](character/hiyuki.md).

## Thêm một hiệu ứng trong trận

1. Dùng hình hoặc `mode` có sẵn trước. Material mới là một chương trình shader mới phải làm nóng.
2. Lấy một pool cố định. Không tạo gì trong lúc đánh.
3. Cho module một hàm `warm(on)` và gọi nó trong bước làm nóng. Kiểm bằng `node tools/test/probe-frame.mjs`: 0 chương trình liên kết giữa trận.
4. Vẽ lớp tối dưới lớp sáng. Ánh sáng cộng thuần cháy thành trắng dưới bloom (ngưỡng trong `packages/renderer/render.ts`).
5. Giữ hình lớn ra khỏi đường giữa máy quay và nhân vật.
6. Xem trong Studio (workspace **Kỹ năng VFX**, tốc độ ½ và ¼), rồi chạy `node tests/team.mjs` để đo thời gian khung.

## Nguồn nướng sẵn

`pipelines/blender/vfx_kit.py` dựng bảy mesh của `vfx_meshes.glb` (UV0 là hướng chảy, COLOR_0 là độ phủ mép). `tools/bake_flipbooks.py` vẽ bốn atlas 4×4 (R năng lượng, G độ đục, B độ mòn) và normal gợn sóng. Cả hai cho kết quả giống nhau mỗi lần chạy. Mesh vào thẳng `public/assets/vfx/`; atlas ghi PNG vào `assets/raw/vfx/`, rồi `node tools/optimize-assets.mjs vfx/` tạo bản WebP không mất dữ liệu mà Studio tải.

Ghi chú làm việc của vòng VFX gần nhất, kèm những chỗ còn kém video tham chiếu: `work/vfx-loop/BACKLOG.md`.
