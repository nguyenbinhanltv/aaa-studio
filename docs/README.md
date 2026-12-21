# Tài liệu AAA Studio

**Bắt đầu** · [Khởi chạy](../README.md) · [Trạng thái hiện tại](overview/current-state.md) · [Lộ trình](roadmap.md) · [Quy tắc agent](../AGENTS.md)

Tìm theo công việc. [Trạng thái](overview/current-state.md) ghi điều đang đúng, [lộ trình](roadmap.md) ghi việc sắp làm. Kế hoạch chỉ giữ việc còn mở; nghiên cứu là tài liệu đối chiếu. Mỗi chủ đề có một trang hiện hành, viết bằng tiếng Việt.

## Tổng quan

- [Trạng thái AAA Studio](overview/current-state.md)
- [Lộ trình](roadmap.md)

## Kiến trúc

- [Cấu trúc từng thư mục và thứ tự tách mã · Đề xuất](architecture/structure.md)
- [Kiến trúc local của AAA Studio](architecture/local.md)
- [Kiến trúc giao diện và runtime](architecture/overview.md)

## Sử dụng Studio

- [Hướng dẫn sử dụng Studio](studio/guide.md)

## Sản xuất nội dung

- [Hoạt ảnh](production/animation.md)
- [Tài nguyên](production/assets.md)
- [Âm thanh](production/audio.md)
- [HIYUKI · Kế hoạch diễn quyến rũ: biểu cảm và giọng](production/character/hiyuki/allure.md)
- [Hiyuki · Kế hoạch hai bộ katana](production/character/hiyuki/jade-unity.md)
- [Hiyuki · Bộ kiếm chiến đấu](production/character/hiyuki/katana-combat.md)
- [HIYUKI · Nâng cấp Iai katana trong Studio](production/character/hiyuki/katana-upgrade.md)
- [HIYUKI · Chuyển động, biểu cảm và giọng nói](production/character/hiyuki/kohaku-performance.md)
- [Ba chiêu kiếm R1 của HIYUKI](production/character/hiyuki/r1.md)
- [HIYUKI · Student 10 · Nghiên cứu chuyển động, hiệu ứng và âm thanh](production/character/hiyuki/student10-study.md)
- [Hiyuki · Phân tích ba bộ kiếm thuật](production/character/hiyuki/three-slash-study.md)
- [HIYUKI · Tử Đoạn, Hồng Nguyệt và Tinh Liên](production/character/hiyuki/three-slashes.md)
- [HIYUKI · Tuyết Mai — kế hoạch sửa rig và nâng cấp kiếm thuật](production/character/hiyuki/tuyet-mai.md)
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
- [Móc `data-*` và hợp đồng `__studio` của giao diện](development/studio-hooks.md)

## Quyết định

- [Tổ chức dự án và quy tắc đặt tên](decisions/organization.md): cây thư mục, ngôn ngữ tài liệu, đặt tên và lịch sử

## Vận hành

- [Dữ liệu và quyền sở hữu](operations/data.md): Git, AAA_HOME, nguồn sản xuất, dọn file
- [AAA Studio local · Windows](operations/local.md): API, MCP, worker, kiểm tích hợp Tu Tiên, sao lưu
- [Kiểm chứng và bàn giao](operations/verification.md): lệnh cần chạy, báo cáo, bằng chứng mới nhất

## Kế hoạch chuyên đề

- [Studio mở trống, chỉ cài kèm studio-demo](planning/studio-demo.md)
- [Giọng nhân vật · Kế hoạch kết nối AivisSpeech với Codex](planning/audio/aivisspeech.md)
- [Chọn SFX miễn phí có sẵn trên ElevenLabs](planning/audio/free-sfx.md)
- [Kế hoạch nâng chất lượng SFX bằng ElevenLabs, âm thu và code](planning/audio/sfx.md)
- [Kế hoạch nâng chất lượng âm thanh tổng hợp bằng code](planning/audio/synthesis.md)
- [Xưởng Charakuru](planning/charakuru.md)
- [Cloud · Tạm hoãn](planning/cloud.md)

## Nghiên cứu

- [Bản đồ tách runtime và giao diện](research/runtime-inventory.md)
- [Nghiên cứu tích hợp Spine](research/spine.md)
- [Khảo sát khởi động và workspace](research/studio-audit.md)
- [Khả năng tích hợp WebGPU](research/webgpu.md)
