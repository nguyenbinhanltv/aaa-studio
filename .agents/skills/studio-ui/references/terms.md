# Thuật ngữ của Studio

Giao diện Studio có hai thứ tiếng, tiếng Anh là mặc định (docs/planning/languages.md). Câu thường, viết hoa chữ đầu câu và
tên riêng. Tên riêng của nhân vật, chiêu, clip và sản phẩm giữ nguyên (HIYUKI, Tacet Construct, Hiyuki_Loi_Giang,
Charakuru); ở tiếng Anh, tên chiêu tiếng Việt kèm nghĩa trong ngoặc, "Hồng Nguyệt (Crimson Moon)". Bảng này là nguồn của
cả hai thứ tiếng: cột **Dùng** cho bản tiếng Việt (`apps/studio/lang/vi.json`), cột **English** cho chữ trong mã.
`scripts/check-ui.mjs` đọc bảng: một câu tiếng Việt đúng bằng một từ ở cột **Không dùng** bị báo, và một chuỗi chứa một
nhãn ở bảng **Chữ của game cũ** hay một từ ở bảng **Từ không dùng trong câu** bị báo. Thêm dòng khi có từ mới; giữ mỗi từ trong dấu backtick.

## Bảng thuật ngữ

| Dùng | Không dùng | Ghi chú | English |
|---|---|---|---|
| Đấu thủ tạm | `Stand-in`, `Placeholder` | The stand-in fighter of a package's fight, since 2026-12-21, "Chưa có chiêu" under it. Qingxiao and Suhsin, with their entries here, were removed that day. | Stand-in fighter |
| Hình nộm | `Mục tiêu`, `Dummy` | Tacet Construct đứng yên trước mặt, không đánh trả (lệnh `fx.dummy`, chip của Phòng tập). | Dummy |
| Tacet Construct | `Construct` | Tên riêng, giữ tiếng Anh. | Tacet Construct |
| Phòng tập | `Practice`, `Luyện tập` | Workspace `arena`; "điều khiển trực tiếp" là lúc Phòng tập giữ phím và chuột. | Training room |
| Vào trận | `Điều khiển trực tiếp` (nhãn nút) | Nút vào Phòng tập (lệnh `practice.enter`). | Enter the fight |
| Né, Đỡ, Phá thế | `DODGE`, `PARRY`, `BREAK` | Báo trước đỏ, báo trước vàng, đối thủ vỡ thế (HUD trận đấu). | Dodge, Block (Parry for a perfect one), Break |
| Hoạt ảnh | `Animation`, `Hoạt hình` | Workspace `animation`. | Animation |
| Kỹ năng VFX | `Skill VFX` | Workspace `vfx`: chiêu của một nhân vật. | Skill VFX |
| Thư viện động tác | `Motions`, `Kho động tác` | Workspace `motions` (ML8): mọi dáng, động tác nền và tệp động tác của dự án, mỗi cái một thẻ. | Motion library |
| Thư viện VFX | `VFX Library` | Workspace `library`: phòng thử và 98 thẻ tham khảo. | VFX library |
| Thư viện SFX | `SFX Library` | Workspace `sfx`. | SFX library |
| Wizard nhân vật | | Sơ đồ duyệt từng phần trong Xưởng nhân vật. Nút mở ghi Wizard. | Character Wizard |
| Xưởng nhân vật | `Xưởng Charakuru`, `Xưởng VRM`, `Avatar Studio` | Workspace `charakuru` (vòng A3): nhân vật VRM dựng theo bước. Xưởng VRM cũ (lệnh `vrm.legacy`) đã bỏ ở vòng A9. | Character workshop |
| Nhờ agent | `Gửi agent`, `Ask agent` | Nút tạo lời nhờ ở tab Bước; "Chép lời nhờ" là nút chép và tạo lời nhờ trong hộp thoại. | Ask the agent |
| Hỏi agent | `Ask an agent` | Cửa sổ viết lời nhờ về chỗ đang xem (lệnh `agent.ask`, phím J, AX9). "Nhờ agent" là việc của một bước trong Xưởng nhân vật. | Ask an agent |
| Cho agent dùng cửa sổ này | `Điều khiển từ xa`, `Remote control` | Công tắc ở Tài nguyên, phần Agent (AX6); đang bật thì thanh trên ghi "Đang mở cho agent", nút "Dừng" hoặc Esc để tắt. | Let an agent use this window |
| Tiến trình | `Progress`, `Tiến độ` | Tab dock của Xưởng nhân vật: việc đang nhờ và Nhật ký. | Progress |
| Làm lại từ bước này | `Remake`, `Làm lại từ đầu` | Đưa nhân vật về bước đang xem lại (trên chính nó hoặc trên bản sao). | Go back to this step |
| Bộ phận, Ẩn, Chỉ hiện, Hiện tất cả | `Part`, `Cô lập`, `Isolate` | Một vật liệu của model, ẩn đi để xem phần bên dưới (HU12, lệnh `parts.toggle`, `parts.only`, `parts.all`). Chỉ là cách xem: tệp và dự án không đổi. | Part, Hide, Show only, Show all |
| Khớp vào nhân vật | `Căn`, `Align` | Video hoặc ảnh tham khảo (Chồng) nằm đúng lên nhân vật theo đỉnh đầu và gót chân, và đi theo camera (HU16, lệnh `ref.fit`); **Phủ kín sân** (`ref.fill`) là cách cũ. | Fit to the figure, Fill the stage |
| Tham khảo | `Tham chiếu`, `Reference` | Tab của **Hoạt ảnh** và **Kỹ năng VFX**: video hoặc ảnh để so với clip. **Ảnh tham khảo** (ML9) là ảnh một dáng, không có thời gian; agent có thể viết dáng theo ảnh đó. Khác với **Ảnh đã duyệt** của Xưởng nhân vật. | Reference, Reference picture |
| Nhờ agent viết | `Yêu cầu agent viết`, `Tạo động tác` | Nút ở nơi thiếu một động tác (lệnh `agent.ask` với `write`, ML9): mở cửa sổ **Hỏi agent** đã có sẵn câu. | Ask an agent to write it |
| Viết cho dự án này | `Động tác tự tạo`, `Own motion` | Dáng hoặc động tác agent viết bằng chữ và số cho dự án đang mở, không phải tệp và không thuộc thư viện (ML9). Đứng trong nhóm **Của dự án này**. | Written for this project |
| Ảnh đã duyệt | `Ảnh tham chiếu`, `Reference` | Một trong 8 ảnh của bước Ảnh, đặt cạnh model từ bước Kiểm mesh trở đi (HU9, lệnh `avatar.compare`, Shift+S). | Approved picture |
| Chồng lên model | `Overlay`, `Đè lên` | Ảnh đã duyệt nằm trên model vẽ phẳng, có thanh trượt Ảnh – Model (HU9, lệnh `avatar.over`). | Over the model |
| Tỉ lệ | `Tỷ lệ`, `Proportion` | Bước 4 của Xưởng nhân vật (vòng A5): cỡ và chỗ của đầu và thân, đo bằng thước. | Proportions |
| Ảnh ba mặt | `Three-view`, `Ảnh 3 mặt` | Ảnh chính diện, bên phải, sau lưng của nhân vật, đặt sau model ở khung Chính diện và Bên phải của bước Tỉ lệ. | Three-view image |
| Quay video | `Ghi hình`, `Quay phim` | Clip trên thanh phát thành tệp MP4 (lệnh `video.open`, nút trên thanh camera). "Chụp ảnh" là một PNG, "Chuỗi frame" là nhiều PNG. | Record video |
| Ảnh mốc | `Baseline`, `Lưu mốc`, `So với mốc` | Tab So sánh (UX10): ảnh của một chiêu lưu trước khi sửa, để so với bây giờ. "Mốc" một mình là dấu trên dòng thời gian. | Baseline |
| Ảnh nguồn | `Ảnh gốc`, `Source` | Bước 1 · Nguồn của Xưởng nhân vật (vòng A4): ảnh agent dựa vào để vẽ 8 ảnh. | Source picture |
| Dấu, Chỗ cần sửa | `Annotation` | Bước 2 · Ảnh: bút, khoanh, mũi tên, ghi chú, làm lại cả ảnh; mỗi dấu có một ghi chú có số. | Mark, What to change |
| Xương chuẩn, Xương đung đưa | `Humanoid bone`, `Spring bone`, `Xương lò xo` | Bước Rig của Xưởng nhân vật (vòng A6): xương humanoid của VRM và xương tóc, váy... có lò xo. | Standard bones, Swaying bones |
| Khẩu hình | `Viseme`, `Nguyên âm` | A I U E O của bước Biểu cảm. | Mouth shapes |
| Độ xoay mắt | `Gaze range`, `Tầm nhìn` | Mắt xoay xa bao nhiêu (50–250 %), lưu cùng nhân vật và ghi vào lookAt của VRM xuất. | Eye turn |
| Chuyển động | `Motion`, `Hoạt cảnh` | Bước Chạy thử: Đi bộ, Đứng chờ, Đứng yên và VRMA người dùng thêm. | Motion |
| Giao diện | `Theme`, `Chủ đề` | Màu của các bảng: **Sáng**, **Tối**, **Theo máy** (lệnh `theme.set`, `theme.next`, UX2). Khác **Phông**, nền của sân 3D. | Theme (the command group: Interface) |
| Theo máy | `System`, `Hệ thống` | Giao diện theo cài đặt sáng tối của máy tính. | System |
| Ngôn ngữ | `Language` | Tiếng của giao diện: **Tiếng Việt**, **English** (lệnh `lang.set`, `lang.next`). Tên mỗi tiếng luôn viết bằng chính tiếng đó. | Language |
| Danh mục | `Browser` | Bảng trái (`data-ui="browser"`). | Browser |
| Thuộc tính | `Inspector` | Bảng phải (`data-ui="inspector"`). | Inspector |
| Công cụ đo | `Dock`, `Lab` | Bảng dưới (`data-ui="dock"`); trong câu có thể gọi "bảng dưới". | Tools |
| Lớp nổi | `Popover`, `Ngăn kéo` | Cảnh, Âm thanh: đè lên viewport, Esc đóng. | Floating panel |
| Đất sét | `Clay`, `Đất nặn` | Chế độ vật liệu của tab Rig và nút trên hình (HU5): model một màu không bóng, để xem hình khối. | Clay |
| Góc nhìn | `View`, `State`, `Trạng thái` | Chỗ đang xem của dự án: mục, workspace, clip hoặc chiêu, sân, máy quay (U4.5). Lưu cùng dự án. | View |
| Góc chính xác | `Exact view`, `Góc chuẩn` | Nhóm thứ hai của ô Góc máy (HU4): Chính diện, Bên phải, Bên trái, Sau lưng, Từ trên, tính từ chính diện của chính nhân vật (lệnh `camera.from.*`, phím 5 4 6 7 8). | Exact view |
| Không phối cảnh | `Trực giao`, `Orthographic`, `Ortho` | Vật ở gần không to hơn, như trong bản vẽ (HU22, lệnh `camera.flat`, phím 9). Ngược lại: Có phối cảnh. | Without perspective |
| Lại gần | `Zoom vào`, `Close to` | Nhóm thứ ba của ô Góc máy (HU4): Tay trái, Tay phải, Bàn tay trái, Bàn tay phải, Bàn chân, Toàn bộ (lệnh `camera.closeTo`, `camera.all`). | Close to |
| Dời hình | `Pan`, `Di chuyển camera` | Giữ Shift và kéo, hoặc Alt+Shift+mũi tên: hình đi theo tay (HU4). Khác **Xoay**. | Move the picture |
| Cửa sổ này, Cửa sổ kia, cửa sổ khác | `Mine`, `Theirs` | Hai cửa sổ trình duyệt cùng mở một dự án (U4.5). | This window, The other window, another window |
| Ghi chú | `Notes`, `Note` | | Notes, Note |
| Về chỗ ghi chú | `Go to note`, `Mở ghi chú` | Nút đầu của mỗi thẻ ghi chú (lệnh `notes.go`, U1.5): về đúng mục, clip, frame, camera lúc ghi. | Go to a note's place |
| Viết tiếp, Bỏ ghi chú | `Keep editing`, `Discard` | Hộp hỏi khi đóng một ghi chú đang viết dở (U1.5). | Keep writing, Discard the note |
| Đã sửa, chờ bạn xem | `Fixed`, `Chờ duyệt` | Trạng thái `fixed` sau khi agent sửa; bộ lọc ghi tắt "Chờ bạn xem". | Fixed, waiting for you |
| Chờ bạn duyệt | `Pending`, `Chờ duyệt` | Bước của tab Hồ sơ (`apps/studio/vfx/dossier.ts`) mà `log.md` ghi là chờ duyệt: bạn duyệt trong chat. Khác "Đã sửa, chờ bạn xem" của ghi chú. | Waiting for your approval |
| Hiệu năng | `Perf`, `Performance` | Tab dock. | Performance |
| Hoàn tác, Làm lại | `Undo`, `Redo` | Ctrl+Z, Ctrl+Shift+Z. | Undo, Redo |
| Ô tìm | `Command palette`, `Palette`, `Bảng lệnh` | Ctrl+K, giữa thanh trên: tìm chiêu, clip, âm, hiệu ứng theo tên và chạy mọi lệnh. Tên hộp là "Tìm". | Search box |
| Thông số | `Setting`, `Tham số` | Một hàng chỉnh được trong tab Shader hoặc Rig (HU21): "Tìm thông số", "Hiện lại mọi thông số". Blendshape vẫn gọi là blendshape. | Setting |
| Chỉ đang giữ | `Held only` | Công tắc cạnh ô tìm của hai tab đó: chỉ còn hàng bạn đang giữ ở giá trị riêng. | Held only |
| Bố cục bảng | `Layout` | Lớp nổi ở thanh trên: hiện, ẩn từng bảng, "Chữ ở thanh bên", "Ẩn mọi bảng". | Panel layout |
| Tạo hình, Diễn và đánh, Thư viện | `Create`, `Library` | Ba nhóm của thanh bên (`RAIL` trong `apps/studio/workspaces.ts`). | Create, Animate and fight, Library |
| Khớp nhất, Vừa dùng | `Best match`, `Kết quả tốt nhất`, `Recent` | Nhóm của Ô tìm: các dòng khớp chữ đang gõ, tốt nhất trước (U3.12); các lệnh vừa chạy, khi chưa gõ gì. | Best match, Recently used |
| Thử tư thế (Tay buông xuôi, Giơ tay lên, Đưa tay ra trước, Gập khuỷu tay, Ngồi xổm, Đưa chân trái ra trước, Xoay sang trái, Nắm tay) | `Test pose`, `Stance` | Tám tư thế có sẵn ở bước Rig để xem da có bị kẹp hay rách. Trái là bên trái của nhân vật. | Try a pose |
| Hướng dẫn | `Help`, `Trợ giúp nhanh` | Thẻ của phím ?. Nhóm lệnh vẫn tên "Trợ giúp". | Guide |
| Tắt tiếng, Bật tiếng | `Mute`, `Unmute` | Nút `#mute`, phím M. | Mute, Unmute |
| Âm lượng, Tổng, Hiệu ứng, Lời thoại | `Volume`, `Master`, `Voice` | Lớp nổi của nút Bảng âm lượng. | Volume, Master, Effects, Voice |
| Nghe, Nghe như trong trận | `Play`, `Nghe mẫu` | Thư viện SFX (UX12): mẫu gốc; qua bộ trộn của trận đấu với Mức phát của dự án. | Listen, Listen as in the fight |
| Mức phát | `Gain`, `Level` | Mức của một âm trong dự án, 0 đến 200 %. | Level |
| Mã màu | `Mã hex` | Ô gõ hoặc dán mã của một màu, cạnh ô chọn màu: `#ff8800`, `ff8800`, `#f80` (`colorField`). | Colour code |
| Hiển thị | `Display` | | Display |
| Giảm chớp | `Reduce flash` | `#reduceFlash`, lệnh `scene.reduceFlash`. | Reduce flashes |
| Sân chung, Sáng, Tối | `Studio backdrop`, `Nền studio` | Sân nền của mọi workspace (`apps/studio/stagekit/`). | Shared stage, Light, Dark |
| Phông thử | `Arena` | Sân chung, Sân thủy mặc, Đấu trường cũ: chỉ trong Phòng tập. | Test backdrop |
| Chiêu | `Move`, `Skill` | Một đòn trong danh sách chiêu (`data-fx`). | Move |
| Nguồn hiệu ứng | `Effect source` | Thứ các công cụ VFX nhận (U2.2, `apps/studio/vfx/sources.ts`): chiêu trận đấu, đoạn có hiệu ứng (take), nguồn thử. Tua tự do, Mô phỏng lại, chạy bằng trận đấu là ba kiểu tua của nó. | Effect source |
| Clip | `Animation clip` | Mã clip giữ nguyên, gắn `translate="no"`. | Clip |
| Động tác cơ bản | `Base motions`, `Chuyển động nền` | Nhóm clip đầu danh sách của nhân vật làm ở xưởng và VRM đã lưu: đứng, đi, chạy, tính riêng cho từng cơ thể. Clip đi bộ có sẵn của xưởng là "Đi bộ của xưởng". | Base motions; Workshop walk |
| Không hợp cơ thể này | `Not made for this body`, `Không vừa` | Dòng dưới tên một động tác cơ bản khi nó phạm một luật trên nhân vật đang đứng, kèm điều sai và số đo. Chưa xem được thì nói ở chú thích của dòng: "Chưa kiểm tra được trên cơ thể này". | Not made for this body; Not checked on this body |
| Thêm động tác; Thử, Giữ, Trả lại | `Add motion`, `Preview`, `Apply`, `Cancel` | Cửa sổ chọn và thanh trên hình khi một động tác chỉ mới thử (`clip.add`, `clip.keep`, `clip.back`). Chưa bấm Giữ thì chưa lưu gì. Ở xưởng, tệp VRMA vẫn gọi là "chuyển động". | Add a motion; Trying, Keep, Back |
| Dùng làm dáng đứng, Bỏ ra, Tay cách thân | `Use as idle`, `Remove`, `Arm offset` | Thẻ động tác ở Soi clip (`clip.useAs`, `clip.takeOut`, `clip.arms`). Bỏ ra chỉ rời danh sách, tệp vẫn ở trong dự án. | Use as the way to stand, Take out, Arms off the body |
| Thiếu động tác này | `Missing motion` | Dòng dưới tên một động tác mà tệp không còn hoặc không đọc được. | This motion is missing |
| Dáng | `Tư thế`, `Pose` | Nhóm động tác đứng yên một chỗ, có nhịp thở, trong Thêm động tác và trong danh sách của nhân vật. Bấm tạm dừng thì đứng hẳn. | Poses |
| Bộ chiêu; Giữ cả bộ | `Moveset`, `Combo`, `Bộ kỹ năng` | Một thế đứng và các chiêu đi cùng nhau (ML10): kiếm một tay, mười chiêu. Bản thân bộ là một clip ba lần chém liền nhau. Từng cái trong bộ vẫn gọi là "chiêu" khi nói về bộ, là "động tác" khi đứng riêng trên thẻ và trong danh sách. | Movesets; Keep the set |
| Tự điều khiển; Thoát điều khiển; Lượt vừa chơi | `Take control`, `Chế độ chơi`, `Lần chạy cuối` | Chơi nhân vật bằng phím và chuột với một bộ chiêu (ML11, `control.take`, `control.leave`), ở trang nào có sân. "Vào trận" là của Phòng tập. Lượt vừa chơi là dòng đầu danh sách của nhân vật, mất khi đóng trang. | Take control; Leave control; Last run |
| Kiếm xám, Vũ khí của nhân vật | `Grey sword`, `Prop` | Thứ nằm trong tay khi một động tác có kiếm đang phát: kiếm trơn của Studio, hoặc vũ khí có sẵn ở tay đó. | A grey sword, Its own weapon |
| Người mẫu xám | `Ma-nơ-canh`, `Mannequin`, `Dummy` | Người trơn do Studio dựng, dự án nào cũng có (`figure`): đứng ra khi sân trống mà muốn thử động tác, và agent được xem. | Grey figure |
| Ảnh ba góc | `Turnaround`, `Model sheet` | Nút dưới tên clip ở Soi clip (`clip.sides`): nhìn trước, chéo và ngang trong một ảnh PNG, nền trơn. | Picture from three sides |
| Đưa cho nhân vật khác, Lưu thành tệp | `Transfer`, `Retarget`, `Export` | Hai nút dưới tên clip ở Soi clip và trong menu của dòng (`clip.give`, `clip.saveFile`). Người nhận thử ngay trên khung, thanh thử nói chân trượt bao nhiêu mm ở đây và ở bản gốc. | Give to another character, Save as a file |
| Từ tệp trên máy này…; … lấy từ đâu? | `Import`, `Nhập` | Nút dưới cửa sổ Thêm động tác (`clip.open`) và cửa sổ hỏi khi bấm Giữ một động tác từ tệp: Người làm, Nguồn, Giấy phép. Để trống cũng là một câu trả lời. | From a file on this computer…; Where does … come from? |
| Chân chạm đất | `Planted`, `Foot plant` | Đoạn một bàn chân đứng yên trên sàn, hai vạch mảnh dưới thanh tua: "Chân trái chạm đất", "Chân phải chạm đất". | Left foot planted, Right foot planted |
| Frame | `Khung` | "tới 1 frame", "frame đầu", "168 frame", "frame {n}", của clip, video và hiệu năng. "Khung" chỉ còn ở việc giữ khung (dòng dưới), khung nhấn và khung chính của hồ sơ chiêu, khung quanh một hình, và tên riêng: `tools/test/words.mjs` có danh sách và báo câu khác. | Frame |
| Mốc | `Marker` | Trúng đòn, vung, hit-stop, hủy đòn, cắt máy, ghi chú trên thanh thời gian. | Mark |
| Đo tất cả | `Measure all` | Lệnh `perf.measureAll`. | Measure all |
| Soát lỗi | `Check for faults`, `Quét lỗi` | Nút ở tab Chuyển động (lệnh `motion.faults`, MC1): soát mọi clip tìm bàn tay gập ngược ở cổ tay và tay lún vào người. | Check for faults |
| Dừng | `Stop` | Nút của việc dài (lệnh `task.cancel`). | Stop |
| Về khung, Đang giữ khung, Tiếp | `Hold`, `Resume` | "Về khung N" của chiêu do trận đấu chạy: phát lại theo bước 1/60 s rồi giữ ở bước N; chip ở thanh phát "Đang giữ khung N · Tiếp" (U1.7, lệnh `vfx.resume`). Tên riêng của việc giữ này, ngoài ra vẫn viết "frame". | Go to frame, Holding frame, Go on |
| Hủy | `Cancel` | Nút bỏ qua của hộp thoại (ghi chú đang viết, preset, So sánh). | Cancel |
| Tải về | `Download`, `Xuất` | Tệp của một model đã lưu, đúng bản đang xem, ra khỏi dự án (lệnh `model.download`, HU7). "Tải" một mình là tải tệp JSON, PNG của một công cụ; "Xuất" là của Xưởng nhân vật. | Download |
| Thử lại | `Retry` | Mở lại phần không tải được (lưới thẻ, Hồ sơ, Thư viện SFX, phòng, thẻ tham khảo; U1.2). "Tải lại" là tải lại cả trang (màn khởi động). | Try again |
| Tải lại trang | `Reload` | Mở lại đúng địa chỉ này để lấy tệp mới, cạnh "Thử lại" khi một phần của trang không tải về được, hoặc một mình khi thử lại không lấy được nó (HU1); trình duyệt tự hỏi nếu còn việc chưa lưu. | Reload the page |
| Phòng thử | `Test room` | Phòng VFX của dự án, là thẻ trong lưới Thư viện VFX (UX11). | Test room |
| Thử trên sân, Về lưới | `Try on the stage`, `Back to the grid` | Xem hiệu ứng thay chỗ lưới, và quay lại lưới (UX11). | Try it on the stage, Back to the grid |
| Chép chi tiết | `Copy details`, `Sao chép lỗi` | Nút của thông báo lỗi (U1.1) và của màn lỗi khởi động: nơi, lỗi, địa chỉ, giờ, trình duyệt, stack. | Copy the details |
| Thông báo | `Toast`, `Notification` | Dòng báo ở đầu viewport (`section[data-ui="toasts"]`); lỗi là thông báo lỗi. | Notification |
| Workspace | `Workspace:` | Từ đã dùng từ L4; nhãn rail "Không gian làm việc" chỉ là tên vùng cho trình đọc màn hình. Nhóm lệnh có tên ngắn ở ô tìm ("Workspace Kỹ năng VFX"). | Workspace |

Cách viết hoa: tên workspace, tab và nút viết hoa chữ đầu ("Đo tất cả", "Sổ nhân vật"), không viết hoa mọi chữ, không
`text-transform: uppercase`, không giãn chữ (tiếng Việt có dấu chồng). Tên chiêu tiếng Anh cả câu ("Severing Note (E)")
gắn `lang="en"` (hàm `langOf` của `apps/studio/words.ts`); tên trộn ("Chuỗi Ephemeral 1→4") giữ tiếng Việt.

## Từ không dùng trong câu

Một thứ có một tên trong cả Studio, kể cả ở giữa câu.

| Chữ | Thay bằng |
|---|---|
| `mô hình`, `Mô hình` | model |

## Chữ của game cũ

Nhãn tiếng Anh của trang game cũ. Trang `?qa` vẫn giữ chúng (trong gói Studio Demo); trong
Studio, `apps/studio/words.ts` dịch các nút được dời vào. Không viết lại chúng ở chỗ khác.

| Chữ | Thay bằng |
|---|---|
| `Combat Test` | Cho boss đánh |
| `Reset Fight` | Đặt lại trận đấu |
| `Fox Incarnate` | (no label: Suhsin was removed on 2026-12-21) |
| `Bloom on`, `Bloom off` | Bloom: bật, Bloom: tắt |
| `Synchronizing` | (màn tải của Studio: các bước khởi động) |
| `Mute Audio`, `Unmute Audio` | Tắt tiếng, Bật tiếng |
| `Audio Mix` | Âm lượng |
| `Resonance Training`, `Vesper Studio` | AAA Studio |
