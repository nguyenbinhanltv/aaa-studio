# Trạng thái dự án (cập nhật 2026-12-18)

File này chỉ giữ ba thứ: quyết định của user còn hiệu lực, việc còn mở, ai đang làm gì. Cách game hoạt động và cách làm việc nằm trong `README.md` và `docs/`; lịch sử nằm trong git (`git log`, bản cũ của file này: `git show beb0c4d:SESSION-STATE.md`).

User làm việc bằng tiếng Việt, và gọi Qingxiao là "Xiao".

## 1. Quyết định của user còn hiệu lực

| Việc | Quyết định |
|---|---|
| `dist/` | Chỉ build khi user bảo. Lần gần nhất: 2026-12-17, từ commit `432fd30`. |
| `public/` | Ghi hoặc xóa file phải được duyệt. |
| Trailer | "Chưa cần" render lại. Không chạy `scripts/render-trailer.mjs`; MP4/WAV trong `exports/` giữ nguyên. |
| Chữ trên badge trailer | "Giữ nguyên". |
| Dịch vụ trả phí | Không chạy Tripo, Dreamina, fal.ai khi chưa được duyệt từng lần. Tripo đã hết hạn từ 2026-12-15: model mới dựng trong Blender theo concept. |
| Tiếng game khi test | Phải tắt. Quy tắc trong `AGENTS.md`. |
| Âm thanh | Hiệu ứng luôn tổng hợp bằng code và "tiếp tục nâng cấp chất lượng"; file audio "chỉ để làm nhạc nền". Không tải file voice. |
| Hiệu năng | Giữ 60–120 FPS. |
| VFX | Đạt chất lượng như video tham khảo, nhưng không sao chép nhân vật, chiêu hay lời thoại của game khác. Không tải dữ liệu wiki. |
| Cận mặt trong cutscene | Không dùng clip video có mặt nhân vật (2026-12-15). |
| NPR | Lớp NPR đã gỡ theo lời user (2026-12-14). |
| Studio | Ở `/studio`, có trong bản build, giao diện tiếng Việt; phím dev tắt trong game. |
| Animation Xiao | "Dài và nặng như Rin". Không đổi thời điểm trúng đòn, điểm hủy đòn, sức mạnh. Không thêm xương xoắn cẳng tay nếu chưa gửi ảnh chứng minh là cần. |
| Vũ khí Xiao | Phương án kiếm A: kiếm bay theo animation, ẩn kiếm ảo khi đứng yên, bỏ bao kiếm. |
| Thay nhân vật | User đã yêu cầu thay Rin trong game và Studio bằng Golden Eclipse 03 bản 08G và xóa Rin cũ. Với Xiao vẫn cần duyệt bản cuối. |
| Kaede | Xóa khỏi dự án theo lời user (2026-12-17), "để lại vũ khí lưỡi hái thôi". Lưỡi hái ở `public/assets/weapons/scythe.glb`, xem trong Studio. Bản cũ nằm trong git, commit `ba79aac`. File nguồn ngoài git (Blender, VRM, ảnh duyệt) đã xóa hẳn theo lời user; chỉ còn nguồn của lưỡi hái. |
| Patch cũ | Thư mục patch cũ (`wire-*.py`) đã bỏ khỏi cây theo lời user (2026-12-18); còn ở tag `patches-frozen`. |
| Model nặng | Model từ 5 MB trở lên không commit (user, 2026-12-18): `Rin04.glb`, `qingxiao-frostblade.glb`, `qingxiao.glb` nằm trong `.gitignore`. Cách dựng lại ở `docs/assets.md`. |
| Dọn `work/` | Kế hoạch `work/cleanup/PLAN-3.md`. User (2026-12-18): Rin04 đã thay hẳn 08G; mốc cũ giữ cả ZIP; xóa hẳn, không cách ly; vẫn duyệt danh sách trước khi xóa. |
| Chế độ cũ | Giữ `?showcase`. Các liên kết Rin cũ mở Golden Eclipse. |

## 2. Việc còn mở

**Đang làm: dọn dẹp đợt 3** (`work/cleanup/PLAN-3.md`, thay đợt 2). Xong 2026-12-18: ghi chú studio vào git, bỏ 08G, bỏ patch cũ, model nặng ra khỏi git. Đã xóa hẳn 4 nhóm trong `work/cleanup/DELETE-2026-12-18.md` theo lời user (2026-12-18): `work/` từ 104,6 còn 75,2 GB. Còn lại: các thư mục đang làm (`rin-kit04`, `xiao-*`, `rin-express`) làm gọn bằng `tools/work-prune.mjs` khi xong mốc. Ba test trượt có từ trước: `studio.mjs` tìm `EclipseIV` (Rin04 gọi là `W04_Eclipse`), `smoke.mjs` nạp F theo bộ chiêu cũ, `cutscenes.mjs` giật khi máy bận.

**Ghi chú studio** (`node tools/studio-note.mjs list`):
- Rin04 + W04 đã thay hẳn 08G (user xác nhận 2026-12-18): rig 183 xương, 45 clip, bộ chiêu ở `src/rin04/kit.ts`. Xem [bộ chiêu](docs/characters.md).
- Vòng lặp Rin (`docs/prompts/rin-loop.md`) dừng sau vòng 47 theo lời user (2026-12-18); mọi thay đổi đã nằm trong `src/rin04` và `src/main.ts` (đến commit 8d2913d). Nhật ký ở `work/rin-xiao-loop/rin/STATE.md`, tổng kết `SUMMARY-33-40.md`. User chưa nghe/xem các thay đổi từ vòng 17.
- Tay trái Xiao để sau người (`n20261215-123219-wy3`): đã sửa, chờ user xem.

**Chờ user xem hoặc nghe:**
- Bộ hiệu ứng âm thanh: mới soát bằng số đo, chưa ai nghe. Mở `work/audio-preview/index.html`.
- Animation Xiao dựng tay, sau lượt kiếm bay và lượt sửa tay.

**Quy trình VFX** (skill `aaa-combat-vfx`, nâng cấp theo lời user 2026-12-18; commit `4baca43`, `366ff6e`, `3900be4`):
- Workflow 13 bước 00–12 ở `.agents/skills/aaa-combat-vfx/references/workflow.md`: mỗi bước một bản xem thử và một lần duyệt. Ba lối tham khảo (tự sinh, video có sẵn, không tham khảo) và một đường sửa nhanh cho hiệu ứng đang có trong game.
- Công cụ trong `scripts/` của skill: `capture` (quay take sạch và take có hiệu ứng, khớp theo khung clip), `spec-check`, `seek-check`, `measure`, `compare`. Kiểm bằng `node .agents/skills/aaa-combat-vfx/scripts/test.mjs`.
- Chiêu thử chưa bắt đầu: Rin04 `Held_Burst`, đề bài bước 00 ở `work/vfx-ref/rin04/held-burst/brief.md`, chờ user duyệt. User chọn sinh ảnh qua AGY, video qua Dreamina và Muse; Muse chưa có đường trên máy (không có `FAL_KEY`). Chưa sinh ảnh hay video nào.
- Kế hoạch và tiến độ: `work/vfx-workflow/SKILL-UPGRADE-PLAN.md`.

**VFX** (`work/vfx-loop/BACKLOG.md`):
- HUD còn lộ ở vài khung của tuyệt kỹ (37); chớp trắng khi trúng đòn còn mạnh (42); giật 45–110 ms lẻ tẻ khi biến hình, chỉ thấy ở bản headless (43).

Kiểm tra Rin bằng `node tests/golden-eclipse.mjs` và `node tests/combat-assets.mjs`. Bài kiểm tra đổi nhân vật nằm ở `tests/team.mjs`.

**Nhân vật:**
- Xiao dựng lại từ concept (`work/xiao-rebuild/HANDOFF.md`): mốc 1 (mặt) đã duyệt. Mốc 2 (tóc) user chê "Output gì chán vậy", để Codex làm lại.
- 9 clip Xiao vẫn là mocap; danh sách trong `docs/animation.md`.

**Để sau có chủ ý:** nhạc giải mã cả 4 bài vào RAM (~123 MB).

## 3. Ai đang làm gì

- **Codex**: dựng Rin bản mới trong `work/rin03-*` (còn ghi trong ngày 2026-12-16). Không đụng các thư mục đó.
- **`.agents/skills/`**: nhiều phiên cùng sửa trong ngày 2026-12-18. `aaa-combat-vfx`: phiên Claude về quy trình VFX sửa theo lời user (workflow, công cụ), và một phiên khác thêm `references/vfx-sources.md` (commit `ba4d18f`). `aaa-character-3d` và `aaa-combat-animation`: do phiên khác sửa (`7cc5b03`, `1ef3ed9`, `19372d9`, `314a082`); phiên VFX không đụng. Sửa tại chỗ từng đoạn, commit theo đường dẫn, không khôi phục cả file.
- **Phiên Claude "Rin: 48 góc đất sét trắng"** (mở 2026-12-16): chụp các model Rin mới vào `work/rin-clay48/`; phần họa tiết chờ user chọn công cụ.
- **Các phiên Claude** về VFX, Kaede, tay Xiao, vũ khí và boss cáo: đã xong và lưu trữ.
- Cổng 5173 thường là server của user hoặc phiên khác: dùng cổng riêng.
- Mọi agent: đọc `AGENTS.md`, chỉ commit file của mình, không khôi phục cả file của người khác. Máy này từ chối heredoc dài: viết script ra file rồi chạy.
