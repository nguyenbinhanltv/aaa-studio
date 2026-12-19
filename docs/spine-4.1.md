# Spine 4.1: ghi chú tham chiếu (Studio v2 A2)

Trang này chỉ để đối chiếu khi bàn về rig và hoạt ảnh bằng từ của Spine 4.1. Dự án **không có runtime Spine và không có dependency nào của Spine**: không gói npm, không file `.skel` hay `.atlas`, không mã đọc dữ liệu Spine. Nhân vật của Studio là GLB (glTF 2.0) đọc bằng GLTFLoader của three.js. Trường `spine` trong sổ nhân vật (`src/studio/characters/registry.ts`) chỉ là một câu ghi chú, hiện chỉ đọc ở tab **Sổ nhân vật** của workspace Nhân vật ([studio.md](studio.md)).

## Dữ liệu Spine 4.1 ứng với gì trong GLB

| Spine 4.1 | GLB và three.js trong dự án | Ghi chú |
|---|---|---|
| Skeleton (cây bone, gốc `root`) | một `skin` của glTF: danh sách joint (node) và inverse bind matrix; ở three.js là `Skeleton` của một `SkinnedMesh` | Rin04 183 joint (gốc `Root`), xích kiếm W04 84 joint là skeleton thứ hai; Qingxiao 160 (`Root`); HIYUKI 138 (`root`). Số xương ghi trong `tools/studio/budgets.json`. |
| Bone: x, y, rotation, scaleX/Y, shearX/Y, chế độ thừa kế | node với translation, rotation (quaternion), scale | glTF không có shear và không có chế độ thừa kế: bone Spine có shear hay "không thừa kế xoay" phải nướng thành khóa trên node. Spine là 2D (một góc xoay), GLB là 3D. |
| Slot (thứ tự vẽ, màu, màu tối) | một primitive của mesh; thứ tự vẽ là `renderOrder` của three.js, màu là vật liệu | Đổi thứ tự vẽ theo thời gian (draw order timeline) không có trong glTF. |
| Skin (bộ attachment đổi được) | không có tương ứng trực tiếp; dự án bật tắt mesh theo tên, hoặc dùng mesh riêng | Có thể dùng KHR_materials_variants cho đổi vật liệu; dự án chưa dùng. |
| Region attachment (một ảnh chữ nhật) | một quad có texture | |
| Mesh attachment có trọng số | primitive skinned: `JOINTS_0` và `WEIGHTS_0` (4 xương một đỉnh mỗi bộ, thêm bộ `_1` nếu cần) | Spine cho nhiều xương một đỉnh hơn; khi đổi sang GLB phải cắt còn 4 (hoặc 8) và chuẩn hóa lại. Chế độ **Trọng số** và **Xương chi phối** của tab Rig cho xem kết quả. |
| Deform timeline (dời đỉnh của mesh) | morph target (blendshape) và kênh `weights` của clip | Mặt Qingxiao có 25 blendshape (Blink, Look…, A I U E O), Rin04 36, HIYUKI 26 (EA_…). Tab Rig gom chúng thành Mắt, Miệng, Mày, Khác. |
| Point attachment | một bone gắn (socket) | Ví dụ `Socket_Weapon_Tip` của Rin, `weapon_socket` của Qingxiao, `katana_grip.R` của HIYUKI; nút **Điểm gắn** của tab Rig vẽ trục ở đó. |
| Bounding box, path, clipping attachment | không có trong glTF | Va chạm và đường đi của chiêu nằm trong mã của game. |
| IK, transform, path constraint | không có trong glTF; nướng thành khóa lúc xuất | Dự án nướng trong Blender (`docs/animation.md`). |
| Animation: timeline rotate, translate, scale, shear, attachment, color, deform, draw order | clip glTF: kênh translation, rotation, scale, weights | Shear, attachment, color và draw order không có kênh glTF. Spine 4.1 chưa có physics constraint (có từ 4.2). |
| Event (tên, int, float, string, âm thanh) | glTF không có sự kiện; dự án ghi ở file JSON đi kèm hoặc trong mã | Ví dụ `qingxiao-frostblade-events.json` (khóa chân, đà lao) và `cues`, `phases` của thanh thời gian Studio (`src/studio/ticks.ts`). |

## Xuất ảnh tham chiếu

Khi cần ảnh để dựng lại một nhân vật trong Spine (hoặc để so dáng), lấy từ Studio, không cần công cụ mới:

1. Chọn nhân vật ở cây mục, workspace **Nhân vật**. Sân **Lưới trung tính** (phím **1**), nền sáng hoặc tối ở lớp nổi **Cảnh**.
2. Góc máy **Toàn thân**, **Chân dung** hoặc **Phía sau** ở hàng transport; tắt **Xoay**. Muốn tư thế đứng yên thì dừng hình (Space) ở frame cần lấy.
3. Tab Rig: **Gốc** cho ảnh màu, **Wireframe** cho đường lưới, **Xương chi phối** cho vùng ảnh hưởng của từng xương, **Khung xương** và **Điểm gắn** để thấy vị trí bone.
4. **Ctrl+\\** ẩn các bảng, rồi chụp màn hình; hoặc **Ghi chú** (N) giữ ảnh của khung nhìn trong `notes/studio/shots/`. Ảnh nhiều frame theo bước cố định của một chiêu: `node tools/studio/golden.mjs <build>` (xem đầu file đó).

Ảnh lấy theo cách này là ảnh phối cảnh của camera Studio, không phải hình chiếu thẳng; mỗi phần (tóc, tay áo…) cần tách trong phần mềm vẽ trước khi đưa vào Spine.
