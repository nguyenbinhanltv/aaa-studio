# Tài liệu AAA Studio

**Bắt đầu** · [Khởi chạy](../README.md) · [Trạng thái hiện tại](overview/current-state.md) · [Lộ trình](roadmap.md) · [Quy tắc agent](../AGENTS.md)

Tìm theo công việc. [Trạng thái](overview/current-state.md) ghi điều đang đúng, [lộ trình](roadmap.md) ghi việc sắp làm. Kế hoạch chỉ giữ việc còn mở; nghiên cứu là tài liệu đối chiếu. Mỗi chủ đề có một trang hiện hành, viết bằng tiếng Việt.

## Tổng quan

- [Trạng thái AAA Studio](overview/current-state.md)
- [Lộ trình](roadmap.md)

## Kiến trúc

- [Kiến trúc AAA Studio: thư mục, phụ thuộc, khởi động, dữ liệu dự án](architecture/overview.md)
- [Kiến trúc local: SQLite, API, MCP và worker](architecture/local.md)

## Sử dụng Studio

- [Hướng dẫn sử dụng Studio](studio/guide.md)

## Sản xuất nội dung

- [Hoạt ảnh](production/animation.md)
- [Tài nguyên](production/assets.md)
- [Âm thanh](production/audio.md)
- [HIYUKI: diễn, giọng và các bộ kiếm](production/character/hiyuki.md)
- [Nhân vật](production/characters.md)
- [Hiệu ứng](production/vfx.md)
- [Huyết Hoa](production/huyet-hoa.md)

## Hướng dẫn đi cùng mã

Các README sau dùng trực tiếp khi chạy script hoặc đóng gói. Sửa ngay tại nguồn của từng quy trình.

| Nhóm | Hướng dẫn |
|---|---|
| Dự án mẫu | [Studio Demo](../projects/studio-demo/README.md) |
| Tích hợp tùy chọn | [Tu Tiên](../integrations/tutien3d/README.md) |
| Kiếm thuật | [Chiến đấu](../pipelines/hiyuki-combat/README.md) · [Iai](../pipelines/hiyuki-iai/README.md) · [Song kiếm](../pipelines/hiyuki-twin/README.md) |
| Chiêu thức | [Ảnh Liệt](../pipelines/hiyuki-anh-liet/README.md) · [Hỏa Luân](../pipelines/hiyuki-hoa-luan/README.md) · [Lôi Giáng](../pipelines/hiyuki-loi-giang/README.md) · [Lôi Trảm](../pipelines/hiyuki-lightning/README.md) · [Thủy Trảm](../pipelines/hiyuki-water/README.md) |
| Hiệu ứng | [Nhật thực](../pipelines/eclipse-three/README.md) · [Twin Casts](../pipelines/twin-casts/README.md) |
| Âm thanh | [Phòng nghe](../pipelines/audio/pilot/README.md) · [AivisSpeech](../pipelines/voice/aivis/README.md) · [VOICEVOX](../pipelines/voice/voicevox/README.md) · [Giấy phép Foley](../LICENSES/foley.md) |

## Phát triển

- [Phối hợp công việc trên Studio](development/studio-agents.md): worktree, một nhánh cho mỗi việc, cổng trước khi gộp, PR vào main
- [Kiểm thử Studio](development/testing.md): cổng đầy đủ, hàng đợi bài trình duyệt, bảng mọi bài kiểm
- [Móc giao diện Studio: `data-*` và `window.__studio`](development/studio-hooks.md)

## Quyết định

- [Tổ chức dự án và quy tắc đặt tên](decisions/organization.md): cây thư mục, ngôn ngữ tài liệu, đặt tên và lịch sử

## Vận hành

- [Dữ liệu và quyền sở hữu](operations/data.md): Git, AAA_HOME, nguồn sản xuất, dọn file
- [AAA Studio local · Windows](operations/local.md): API, MCP, worker, kiểm tích hợp Tu Tiên, sao lưu
- [Kiểm chứng và bàn giao](operations/verification.md): lệnh cần chạy, báo cáo, bằng chứng mới nhất

## Kế hoạch chuyên đề

- [Studio Demo · ranh giới và việc còn mở](planning/studio-demo.md)
- [Âm thanh · việc còn mở](planning/audio.md)
- [Nâng cấp kỹ năng animation từ Gait Motion](planning/gait-motion.md)
- [Xưởng Charakuru](planning/charakuru.md)
- [Cloud · Tạm hoãn](planning/cloud.md)

## Nghiên cứu

- [Spine 4.1 · ghi chú tham chiếu](research/spine.md)
- [Video tham chiếu kiếm thuật HIYUKI](research/hiyuki-references.md)
- [Rà soát khởi động và workspace](research/studio-audit.md)
- [Khả năng chuyển sang WebGPU](research/webgpu.md)
