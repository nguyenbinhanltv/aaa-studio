# Studio: cách dùng

Studio là công cụ xem và chỉnh nhân vật 3D, bộ chuyển động và VFX, chạy trong trình duyệt và lưu trên máy. Chạy `npm run dev` rồi mở địa chỉ Vite in ra. Bản build (`npx vite build --outDir work/<tên>`) chạy được mọi thứ trừ các phần cần máy chủ Vite: Xưởng Charakuru, ngân sách model và Skill của tôi chỉ chạy ở `npm run dev`; tab Hồ sơ, job VFX và việc ghi ảnh QA chạy ở dev hoặc `vite preview`.

## Mở dự án

- `/` mở **danh sách dự án**: chưa có dự án nào mở. Hôm nay máy chỉ có **Studio Demo** (`studio-demo`).
- **Mở dự án** vào Studio. Mở `/` kèm tham số (một liên kết sâu chưa chọn dự án) thì danh sách nói "Mở Studio Demo để tiếp tục từ liên kết này" và nút mang theo các tham số đó. Liên kết có sẵn `?project=studio-demo` vào thẳng Studio.
- **Tài nguyên** (ở danh sách) và nút **Dự án · Studio Demo** (đầu thanh trên của Studio) mở cùng một bảng:
  - tìm tài nguyên theo tên, đổi tên, nhập model GLB tự chứa (tối đa 22 MiB); với model đã nhập có **Xem 3D**, **Thay tệp**, **Xóa**;
  - **Gỡ khỏi catalog** một mục mẫu và **Đưa lại** sau; tệp nguồn vẫn phục vụ các chiêu đang dùng nó;
  - ghi chú dự án, mức phát của từng cue âm thanh chiến đấu;
  - **Lưu trên máy**: lưu vào kho SQLite trên máy; lưu từ trong Studio thì kèm trạng thái sân và các preset của Kỹ năng VFX;
  - **Khôi phục dữ liệu**: **Đặt lại demo** sao lưu bản đã lưu rồi đưa catalog, ghi chú, âm thanh và preset về ban đầu; các bản sao lưu nằm ngay dưới để lấy lại.
- **Đóng dự án** về danh sách. Còn thay đổi chưa lưu thì chọn **Lưu trên máy**, **Bỏ thay đổi** hoặc **Hủy đóng**. Báo "Dự án đã thay đổi ở cửa sổ khác" thì chép phần cần giữ, tải lại trang rồi mới sửa tiếp.
- Trang kiểm thử `?qa` là trận đấu trần, không tải mã Studio. `?teamQA` mở Studio như thường, thêm móc kiểm thử `window.__qingQA`.

## Màn hình

Studio là một lưới vùng gắn cố định: không vùng nào che vùng nào, trang không cuộn. Canvas là ô viewport ở giữa; nhân vật, HUD trận đấu, video tham khảo và khung phòng VFX đều nằm trong ô đó.

| Vùng | Chỗ và cỡ mặc định | Có gì |
|---|---|---|
| Thanh trên | trên cùng, 40 px | nút **Dự án**, workspace và mục đang chọn, **Bảng lệnh** (⌘), **Sao chép liên kết**, ba nút hiện/ẩn bảng (Danh mục, Công cụ đo, Thuộc tính), **Hoàn tác**, **Làm lại**, **Ghi chú** kèm số ghi chú chưa xong, FPS, nút loa (`#mute`) và nút **Bảng âm lượng**, nút **?** |
| Rail | mép trái, 64 px (48 px, chỉ biểu tượng, khi cửa sổ hẹp hơn 1280 px) | bảy workspace |
| Danh mục | cạnh rail, 232 px (280 px từ 1800 px); kéo 200–420 px | phần của workspace: cây mục, danh sách clip, danh sách chiêu, phòng VFX… |
| Viewport | ở giữa, không nhỏ hơn 560 x 360 | sân khấu |
| Hàng transport | dưới viewport, 40 px | góc máy, **Xoay**, thanh thời gian, nút **Cảnh** |
| Thuộc tính | mép phải, 304 px (280 px dưới 1280 px, 360 px từ 1800 px, hai cột từ 2400 px); kéo 280–520 px mỗi cột | các tab của workspace |
| Công cụ đo (bảng dưới) | dưới hàng transport, 200 px (260 px và mở sẵn khi cửa sổ cao từ 1000 px); kéo 160 px tới 60 % chiều cao | các tab đo của workspace |
| Thanh trạng thái | dưới cùng, 24 px | gợi ý chuột và phím, dải hiệu năng khi bật |

- **Đổi cỡ:** kéo mép giữa bảng và viewport. Mép nhận **Tab**: mũi tên dịch 8 px (**Shift**: 32 px), **Home**, **End** về cỡ nhỏ nhất, lớn nhất.
- **Ẩn, hiện:** ba nút ở thanh trên; **Ctrl+\\** ẩn hay hiện mọi bảng; **F6**, **Shift+F6** đưa tiêu điểm sang vùng kế, vùng trước.
- Cỡ và bảng nào đang mở được nhớ trong trình duyệt (`vesper_studio_layout_v2`).
- Cửa sổ hẹp hơn 1280 px: Danh mục thành lớp nổi 240 px, đóng sẵn; nút ở thanh trên mở, **Esc** đóng.
- Viewport sắp nhỏ hơn 560 x 360 thì các bảng nhường chỗ theo thứ tự: bảng dưới, Danh mục, Thuộc tính, rồi nhãn của rail. Bảng không đủ chỗ để mở thì Studio báo.
- **Cảnh** và **Bảng âm lượng** là lớp nổi: đè lên viewport, không đẩy gì, đóng khi bấm lại nút hoặc **Esc**.

## Bảy workspace

Rail có bảy workspace, phím **Alt+1** tới **Alt+7**. Mỗi workspace quyết định phần nào của Danh mục hiện, tab nào ở Thuộc tính và bảng dưới, chế độ sân (Sáng hay Tối) và loại mục cây liệt kê (`apps/studio/workspaces.ts`). Workspace nhớ tab mở lần trước. Một mục ngoài loại của workspace vẫn chọn được qua liên kết hay bảng lệnh; cây chỉ không liệt kê nó.

| Workspace | Danh mục | Thuộc tính | Bảng dưới |
|---|---|---|---|
| **Nhân vật** (`character`) | cây mục: nhân vật, boss, vũ khí, model mở từ máy | Sổ nhân vật, Rig, Vật liệu, Ghi chú | Hiệu năng, LOD |
| **Xưởng Charakuru** (`charakuru`, chỉ dev) | bảng của xưởng; xưởng phủ viewport, Thuộc tính và bảng dưới | Ghi chú | Hiệu năng |
| **Hoạt ảnh** (`animation`, Studio mở ở đây) | hàng **Nhân vật** (ô chọn một hàng) và danh sách clip của mục | Ghi chú, Tham khảo, Soi clip | Dòng thời gian, Hiệu năng, Chuyển động, Số đo |
| **Kỹ năng VFX** (`vfx`) | cây mục (nhân vật, boss) và danh sách chiêu | Shader, Kỹ năng, Ghi chú, Tham khảo | Dòng thời gian, Hiệu năng, So sánh, Số đo, Hồ sơ |
| **Thư viện SFX** (`sfx`) | danh sách âm | Âm đang chọn, Ghi chú | Đo âm, Hiệu năng |
| **Thư viện VFX** (`library`, sân Tối) | phòng thử, nguồn thử, nút 98 hiệu ứng tham khảo | Hiệu ứng, Ghi chú | Thư viện, Hiệu năng |
| **Phòng tập** (`arena`) | đấu sĩ, đối thủ, trận đấu, phông thử | Kiểm thử, Ghi chú | Hiệu năng |

Ghi chú và Hiệu năng có ở mọi workspace. Liên kết `?ws=` nhận id, tên hiển thị (có dấu hay không) và tên cũ: `ws=practice` là Phòng tập, `ws=vrm` là Xưởng Charakuru.

## Phím tắt

Mọi phím là một lệnh của bảng lệnh (`apps/studio/ui/commands.ts`, phím ở `apps/studio/ui/keymap.ts`); nút và `__studio.commands.run(id)` gọi đúng lệnh đó. Thẻ hướng dẫn (**?**) dựng bảng phím từ các lệnh mỗi lần mở. Bảng dưới đây được ghi từ thẻ bằng `node tools/studio/keys-doc.mjs <build> --write`; `node tests/studio-ui.mjs <build> keyboard` báo khi hai nơi lệch nhau. Đổi phím thì sửa lệnh rồi ghi lại bảng, không sửa tay.

- **Phạm vi:** "mọi chỗ trừ lúc gõ chữ" là khi tiêu điểm không ở ô chữ; "trên khung hình và thanh phát" là khi tiêu điểm ở khung hình, ở thanh phát hoặc không ở nút nào (bấm chuột vào nút trả tiêu điểm về khung hình; dùng **Tab** tới một nút thì **Space** bấm nút đó); "trong cây, danh sách, hàng tab" là khi tiêu điểm ở đó. Trong ô chữ, **Ctrl+Z** là của ô đó.
- **Esc** đóng cái mở sau cùng (ghi chú, hướng dẫn, lớp nổi, Danh mục khi nổi), không đóng bảng gắn cố định; không còn gì thì trả tiêu điểm về khung hình.
- **Tắt phím tắt một ký tự** (công tắc đầu thẻ hướng dẫn, lệnh `keys.single`): khi tắt, phím một chữ, số hay ký hiệu không kèm Ctrl, Alt (R, N, M, ?, H, P, 1 2 3, [ ] , .) không làm gì; phím có Ctrl, Alt, F6, Esc, mũi tên, Space và bảng lệnh vẫn chạy. Nhớ trong trình duyệt (`vesper_studio_keys_v1`).

<!-- keys:start -->
| Phím | Làm gì | Nhóm |
|---|---|---|
| R | Phát lại clip hoặc chiêu đang chọn | Phát |
| Space | Dừng hoặc chạy tiếp (trên khung hình và thanh phát) | Dòng thời gian |
| ← | Lùi 1 frame (trên khung hình và thanh phát) | Dòng thời gian |
| → | Tới 1 frame (trên khung hình và thanh phát) | Dòng thời gian |
| [ hoặc , | Lùi 10 frame (trên khung hình và thanh phát) | Dòng thời gian |
| ] hoặc . | Tới 10 frame (trên khung hình và thanh phát) | Dòng thời gian |
| Home | Frame đầu (trên khung hình và thanh phát) | Dòng thời gian |
| End | Frame cuối (trên khung hình và thanh phát) | Dòng thời gian |
| PageUp | Clip trước (trên khung hình và thanh phát) | Dòng thời gian |
| PageDown | Clip sau (trên khung hình và thanh phát) | Dòng thời gian |
| Ctrl+→ | Mốc sau (trên khung hình và thanh phát) | Dòng thời gian |
| Ctrl+← | Mốc trước (trên khung hình và thanh phát) | Dòng thời gian |
| N | Ghi chú tại khung hình này | Ghi chú |
| Ctrl+Enter | Lưu ghi chú (mọi chỗ, cả lúc gõ chữ) | Ghi chú |
| Ctrl+Z | Hoàn tác | Sửa |
| Ctrl+Shift+Z hoặc Ctrl+Y | Làm lại | Sửa |
| ↓ hoặc → | Dòng kế trong danh sách (trong cây, danh sách, hàng tab) | Điều hướng |
| ↑ hoặc ← | Dòng trước trong danh sách (trong cây, danh sách, hàng tab) | Điều hướng |
| Esc | Đóng hướng dẫn, ghi chú hoặc lớp nổi đang mở (mọi chỗ, cả lúc gõ chữ) | Điều hướng |
| Alt+1 … Alt+7 | Workspace: Nhân vật, Xưởng Charakuru, Hoạt ảnh, Kỹ năng VFX, Thư viện SFX, Thư viện VFX, Phòng tập (mọi chỗ, cả lúc gõ chữ) | Điều hướng |
| Ctrl+\ | Ẩn hoặc hiện mọi bảng (mọi chỗ, cả lúc gõ chữ) | Điều hướng |
| F6 | Sang vùng kế (mọi chỗ, cả lúc gõ chữ) | Điều hướng |
| Shift+F6 | Về vùng trước (mọi chỗ, cả lúc gõ chữ) | Điều hướng |
| M | Tắt hoặc bật tiếng (mọi chỗ trừ lúc gõ chữ; cả trong Phòng tập) | Âm thanh |
| 1 … 3 | Sân: Sân chung, Sân thủy mặc, Đấu trường cũ | Sân |
| P | Chụp khung hình thành PNG | Kiểm thử |
| Esc | Thoát điều khiển (khi Phòng tập giữ điều khiển) | Phòng tập |
| ? hoặc H | Mở hoặc đóng hướng dẫn | Trợ giúp |
| Ctrl+K | Bảng lệnh: tìm và chạy mọi lệnh (mọi chỗ, cả lúc gõ chữ) | Trợ giúp |
<!-- keys:end -->

- **Trong cây mục** (cả cây là một điểm dừng của **Tab**): **↑ ↓** sang dòng; **→** mở nhóm đang gập hoặc vào dòng đầu của nhóm; **←** gập nhóm hoặc về tên nhóm; **Home End** dòng đầu, dòng cuối; gõ vài chữ đầu của tên để nhảy tới (các chữ gõ trong một giây cộng dồn); **Enter** hoặc **Space** chọn. **M** vẫn tắt tiếng khi tiêu điểm ở cây.
- **Trong hàng tab** (rail, Thuộc tính, bảng dưới): mũi tên sang tab kế và mở luôn; **Home End** về tab đầu, tab cuối; cả hàng là một điểm dừng của **Tab**.
- **1 2 3** chỉ đổi phông trong Phòng tập, khi khung hình đang chọn và Phòng tập chưa giữ điều khiển.
- Phím đánh (**E Q F Shift**, **R** chiêu cuối, **WASD**, **T X B 4 V I Tab**, chuột trái) chỉ chạy khi Phòng tập giữ điều khiển; lúc đó **Esc** và **M** vẫn là của Studio.

## Bảng lệnh

**Ctrl+K** (cả lúc gõ chữ) hoặc nút ⌘ ở thanh trên mở mọi lệnh của Studio trong một danh sách (`apps/studio/ui/palette.ts`).

- Gõ để lọc, không cần dấu: mọi chữ gõ vào phải có trong tên, mô tả hoặc nhóm của dòng; các dòng giữ thứ tự nhóm, không xếp hạng ("do tat" ra **Đo tất cả**, **Quét tất cả**, **Đo chiêu**…).
- **↑ ↓** chọn, **Enter** chạy, **Esc** đóng và trả tiêu điểm về chỗ cũ. Lệnh vừa chạy nằm đầu, ở nhóm **Vừa dùng**.
- Mỗi dòng ghi phím tắt của lệnh. Lệnh đang khóa vẫn hiện, mờ đi, kèm lý do ("Khóa: chưa có gì để hoàn tác"); lệnh chỉ dùng được từ nút của nó trong bảng ghi như vậy.
- Lệnh cần chọn một thứ có một dòng cho mỗi lựa chọn: **Góc máy: Chân dung**, **Phát chiêu: Severing Note (E)**, **Chọn mục: Qingxiao (Kiếm khách)**; khi một việc dài đang chạy có **Dừng việc đang chạy: …**.

## Liên kết sâu

Địa chỉ trên thanh trình duyệt đi theo Studio: đổi mục, clip, sân, tab hay dừng ở một frame thì địa chỉ đổi theo (`history.replaceState`, không thêm vào lịch sử, nhiều nhất bốn lần một giây khi tua). Lúc clip hay chiêu đang chạy, địa chỉ không ghi thời điểm. Mở lại địa chỉ đó là về đúng chỗ. **Sao chép liên kết** ở thanh trên (lệnh `link.copy`) chép nó.

Ví dụ: `?project=studio-demo&ws=vfx&item=qing&fx=E&step=30` mở Qingxiao ở Kỹ năng VFX, chiêu E dừng ở bước 30 (nửa giây).

| Tham số | Nghĩa |
|---|---|
| `project=studio-demo` | dự án; thiếu thì `/` mở danh sách dự án |
| `ws=vfx` | workspace: `character`, `charakuru`, `animation`, `vfx`, `sfx`, `library`, `arena` |
| `item=qing` | mục: `qing`, `hiyuki`, `xueli`, `suhsin`, `colossus`, `tacet`, `w:jian`, `w:heaven`, `skill:umbra`… |
| `arena=neutral-grid:dark` | sân: `neutral-grid` (sân chung, Sáng), `neutral-grid:dark` (Tối), `ink-wash-stage`, `legacy-game-arena`; ngoài Phòng tập chỉ nhận sân chung |
| `clip=Walk&t=0.4` | clip, dừng ở giây `t` |
| `fx=E&step=30` | chiêu, dừng ở bước 1/60 giây thứ `step`; không có `step` thì phát chiêu |
| `src=lib:eclipse&room=eclipse` | nguồn hiệu ứng và phòng thử; kèm `outcome`, `cancelAt`, `layers` (lớp đang tắt, cách nhau dấu phẩy), `rs` (trạng thái phòng, JSON) |
| `speed=0.5&loop=0&still=1` | tốc độ (1, 0.5, 0.25), Lặp, Tại chỗ |
| `shot=portrait&cam=0.28,0.02,1` | góc máy (`full`, `portrait`, `back`) và camera: góc quay, góc ngẩng, zoom |
| `bloom=0&q=75` | Bloom, độ nét (`auto`, `full`, `75`); `pal` chỉ còn để đọc liên kết cũ, không đổi gì |
| `dummy=1` | hình nộm trước nhân vật |
| `tab=Shader&dock=Hiệu năng` | tab đang mở ở Thuộc tính và bảng dưới |
| `held={...}` | uniform đang giữ ở tab Shader, JSON `"<vật liệu>\|<uniform>": giá trị` |
| `seed=1` | seed của các lượt chạy bước cố định (tab Kỹ năng) |

Tham số trùng mặc định (Hoạt ảnh, sân chung Sáng, tốc độ 1, Lặp bật…) được bỏ cho gọn; tham số lạ (`?teamQA`, `?rate`) được giữ. HIYUKI và Tuyết Ly tải file lần đầu được chọn: địa chỉ chờ file về rồi mới tới clip và thời điểm.

## Hoàn tác và làm lại

**Ctrl+Z**, **Ctrl+Shift+Z** (hoặc **Ctrl+Y**) và hai nút ở thanh trên đi qua lịch sử sâu 100 bước (`apps/studio/ui/history.ts`). Vào lịch sử: giữ uniform hay blendshape, **Trả hết**, áp và xóa preset, đổi phông và Sáng/Tối, Bloom, Độ nét, tốc độ, Lặp, Tại chỗ, hình nộm, lớp và tham số của tab Kỹ năng, dấu và gắn clip của Soi clip, hit-stop và rung, **Xóa** bảng Chuyển động. Một lần kéo thanh trượt là một bước; gõ số rồi **Enter** cũng là một bước. Với nút của Cảnh, hoàn tác là lệnh ngược lại (bấm Bloom lần nữa), không phải trạng thái bên trong.

Việc xóa hoàn lại được thì chạy ngay và hiện thông báo có nút **Hoàn tác** trong 8 giây (**Trả hết**, xóa preset, **Xóa** bảng Chuyển động). Ghi đè mốc của So sánh hỏi trước. **Xóa** bảng Hiệu năng không hoàn tác được.

## Chọn mục

Cây mục ở Danh mục của Nhân vật và Kỹ năng VFX; Hoạt ảnh dùng một ô chọn một hàng với cùng các mục, theo nhóm, và một nhóm "Đang mở" khi mục trên sân khác loại.

- **Tìm mục…** gõ không dấu cũng được; **Enter** chọn mục khớp đầu, **Esc** xóa ô tìm. Bấm tên nhóm để gập hay mở; trình duyệt nhớ nhóm đang gập. Số đỏ cạnh mục là số ghi chú chưa xong.
- **Nhân vật:** Qingxiao (kiếm khách); **HIYUKI** (avatar VRM làm bằng Charakuru); **Tuyết Ly** (VRM, katana). HIYUKI và Tuyết Ly không phải nhân vật đánh: mỗi người đứng ở chỗ riêng trên đĩa sàn của mình, không có hình nộm hay Phòng tập, và tải file riêng lần đầu được chọn. Thiếu file (GLB/VRM lớn không có trong git, dựng lại theo [assets.md](../production/assets.md)) thì Studio báo bằng thông báo.
- **Tạ Hồi Yến · Xie Huiyan v2** nằm trong **Nhân vật** của Studio Demo. Mở trực tiếp bằng `?project=studio-demo&ws=character&item=ta-hoi-yen`. Studio chỉ nạp VRM khi chọn nhân vật. Bản này có tư thế chữ T và 26 blendshape. Katana và clip chiến đấu chưa có trong bản bàn giao. Trên máy mới, mở **Dự án**, nhập `Xie-Huiyan-v2.vrm` đã duyệt, lưu rồi chọn **Tạ Hồi Yến**. Studio nhận bản đã lưu theo SHA-256, kể cả khi đã đổi nhãn. Nếu thiếu tệp, xem [cách cài model](../production/assets.md).
- **Boss:** Suhsin, Suhsin khổng lồ, Tacet Construct (hai đòn).
- **Vũ khí:** **Kiếm linh** (kiếm cầm tay của Qingxiao) và **Đại kiếm Thiên Sương** (thanh kiếm cắm xuống trong chiêu R), đứng trên bàn xoay.
- **Model từ máy:** xem workspace Nhân vật.
- **Skill của tôi** (chỉ dev): video các bộ chiêu chạy trên máy, ở cây mục và danh sách chiêu của Kỹ năng VFX. Mở thẳng `?item=skill:umbra`, thay `umbra` bằng `prism`, `emberfall` hoặc `eclipse`. Video giữ 60 khung/giây; −1, +1 dừng và xem từng khung; Esc đóng. Video nằm ở `assets/studio-skills/` (ngoài git và bản build); nhập lại bằng `node tools/studio/import-skills.mjs`, kiểm bằng `node tests/studio-skills.mjs`.

Trang chỉ tải bộ mục mà `?item=` cần (`projects/studio-demo/content/items.ts`). Chọn một mục chưa nạp thì Studio nạp ngay trong trang: viewport che với dòng "Đang nạp <tên>… n%", cây, timeline và danh sách chiêu khóa tới khi xong; mục qua cổng biên dịch trước khi hiện nên không chiêu nào biên dịch shader sau đó. Nạp lỗi thì thông báo có nút **Mở trang có mục này**. Rời Suhsin đã nạp trong trang sang mục không cần nàng thì Studio giải phóng geometry, texture, vật liệu và shader của lần nạp đó.

## Camera và thanh thời gian

Hàng transport dưới viewport.

- **Toàn thân**, **Chân dung**, **Phía sau** (hàng hẹp hơn 860 px: **Thân**, **Mặt**, **Sau**). Với boss khung theo cỡ boss; với vũ khí "Chân dung" là cận chuôi.
- Kéo chuột trên khung hình để xoay, cuộn để zoom. **Xoay** tự quay vòng (với vũ khí thì bàn xoay quay, camera đứng yên). Nhân vật luôn ở giữa ô viewport, kể cả khi bảng đổi cỡ.
- Nút chạy/dừng, hai nút bước 1 frame, kéo để tua, tốc độ **1x ½ ¼**, **Lặp**, **Tại chỗ** (tắt để thấy nhân vật đi theo clip). Hàng hẹp hơn 1040 px thì Xoay, Lặp, Tại chỗ chỉ còn biểu tượng.
- Vạch dưới thanh: cam là lúc trúng đòn, dải xanh là lúc vung vũ khí, dải đỏ là hit-stop, cột xanh lá là lúc được hủy đòn; bấm vạch để nhảy tới. Chiêu R của Qingxiao có thêm bốn cột tím đánh số (ra tay, dàn kiếm, lao xuống, va chạm). Clip của Suhsin không có dữ liệu trúng đòn.
- Số frame theo tốc độ riêng của clip (`Clip.fps`; clip không ghi thì đọc từ GLB, mặc định 30 trong lúc chờ): clip 60 fps bước 1/60 s, clip 30 fps bước 1/30 s.

## Cảnh, âm lượng và sân

- **Cảnh** (nút hình bức ảnh ở cuối hàng transport): **Sáng** và **Tối** của sân chung, **Bloom**, **Độ nét** (tự động, đầy đủ, 75 %), **Giảm chớp** (giảm nửa vùng trắng và chớp màn hình, nhớ theo trình duyệt).
- **Bảng âm lượng** (nút cạnh loa): mức **Tổng** và **Hiệu ứng**, **Tắt tiếng**. Phím **M** hoặc nút loa `#mute` ở thanh trên tắt tiếng ở mọi workspace, cả trong Phòng tập. Mức âm nhớ theo trình duyệt (`vesper_audio_mix_v1`).
- **Sân chung** (`apps/studio/stagekit/`): mọi mục mở trên cùng một sân: phông cong xám trung tính, sàn đĩa tối có lưới mờ (vạch mảnh mỗi 0,5 m, vạch đậm mỗi 1 m), bóng nhân vật, bộ đèn cố định, không sương, không bầu trời. **Sáng** (phông xám) và **Tối** (phông gần đen); mỗi workspace nhớ chế độ của nó. Màu là token `--st-stage-*` trong `apps/studio/styles/tokens.css`, cùng giá trị với `apps/studio/stagekit/palette.ts`.
- Khung 3D của Xưởng Charakuru và khung phòng của Thư viện VFX vẽ bằng renderer riêng nhưng đứng trên cùng sân, với chỉnh màu của cảnh chính vẽ sẵn vào phông và sàn (`apps/studio/stagekit/look.ts`).

## Ghi chú

1. Bấm **Ghi chú** (biểu tượng bút ở thanh trên) hoặc **N**. Hình dừng và ô viewport được chụp.
2. Khoanh chỗ cần sửa bằng chuột, gõ nội dung, **Ctrl+Enter** để lưu.
3. Ghi chú lưu vào thư mục annotations của studio-demo trong AAA_HOME: ảnh, mục, clip, frame, tốc độ khung của clip, góc camera và trạng thái Studio (như `__studio.snapshot()`). Thanh thời gian có dấu đỏ ở frame đã ghi chú.
4. Tab **Ghi chú** ở Thuộc tính (mọi workspace) liệt kê ghi chú, mở ở bộ lọc **Chưa xong**; **Tất cả** hoặc một trạng thái (Mới, Đang sửa, Chờ bạn xem, Mở lại, Xong) để lọc. Bấm một ghi chú để về đúng mục, clip, frame, sân, camera và tab lúc viết. **Sao chép liên kết** chép địa chỉ tới đúng chỗ đó; **Xuất ghi chú thành JSON** có trong bảng lệnh.
5. Khi agent sửa xong, ghi chú chuyển sang "Đã sửa": bấm **OK** để đóng hoặc **Chưa được** để mở lại.
6. Ghi chú của mục đã bỏ khỏi Studio nằm dưới **Mục đã bỏ khỏi Studio**; bấm **Đóng ghi chú** để đóng.

## Workspace Nhân vật

- **Sổ nhân vật** (`apps/studio/characters/registry.ts`): một nút cho mỗi mục, theo nhóm Nhân vật, Boss, Trang bị, Model từ máy. Mục đang xem: tên, loại, nguồn, gốc rig, điểm gắn, xương hướng nhìn, trang bị, file, ghi chú và ghi chú tham chiếu Spine 4.1 (chỉ đọc, xem [spine.md](../research/spine.md)). **Model trên sân**: tam giác, đỉnh, mesh, xương, texture, vật liệu, mức LOD và blendshape đọc từ chính đối tượng đang vẽ, đọc lại mỗi giây khi tab mở.
- **Ngân sách model** (chỉ dev): bảng đọc `work/studio/asset-manifest.json` và `tools/studio/budgets.json` qua `/__studio/assets`; ô đỏ là vượt (byte, tam giác, xương, cỡ texture). **Đọc lại** ghi manifest mới. Bản build chỉ có số đọc từ cảnh và câu nhắc `npm run studio:assets`.
- **Mở model từ máy…** nhận `.glb` hoặc `.gltf` tự chứa, đọc qua object URL (không tải lên, không chép vào dự án), biên dịch rồi mới hiện ở chỗ riêng có đĩa sàn. Model vào cây ở nhóm **Model từ máy** và mất khi tải lại trang; dòng của nó ghi byte, tam giác, xương, cỡ texture và ô vượt ngân sách `default`; file trên 40 MB có cảnh báo. **Bỏ** gỡ model và giải phóng nó. Muốn giữ model trong dự án thì nhập ở bảng **Tài nguyên**.
- **Rig:** số skin, bộ xương, xương, đỉnh, tam giác, blendshape, điểm gắn, xương đầu.
  - **Khung xương** vẽ xương lên người; **Điểm gắn** vẽ trục ở xương tay, tay cầm, vũ khí.
  - **Chế độ vật liệu:** **Gốc**, **Wireframe**, **Trọng số** (trọng số skin của một xương: xanh đậm 0, đỏ 1), **Xương chi phối** (mỗi đỉnh mang màu xương ảnh hưởng nhiều nhất). Mỗi chế độ là một lưới skin thứ hai, biên dịch sẵn khi rig được đọc; vật liệu gốc không đổi.
  - **Hướng nhìn:** tia vàng từ xương đầu tới điểm đích; kéo vòng vàng để dời điểm đích; dòng số đọc góc lệch.
  - Blendshape theo nhóm Mắt, Miệng, Mày, Khác; thanh kéo và ô số giữ giá trị đè lên game; nút trả (mũi tên quay ngược) trả lại cho game. Đổi mục là trả hết.
- **Vật liệu** (chỉ đọc): số vật liệu, texture và bộ nhớ texture ước tính; một thẻ mỗi vật liệu; bảng texture sắp xếp được.
- **LOD** (bảng dưới, chỉ đọc): mỗi mức của `T.LOD` với khoảng cách, tam giác, mesh. Hôm nay chưa model nào có LOD: bảng có một dòng "Gốc · LOD0".

## Workspace Hoạt ảnh

- Chọn nhân vật ở hàng **Nhân vật**; danh sách clip của mục nằm dưới, theo nhóm, có ô tìm, mỗi dòng ghi độ dài và số frame. Chọn clip để tua và xem tư thế từng frame. Tacet Construct không có clip: "clip" của nó là hai đòn `Strike_Parry` (vàng) và `Strike_Dodge` (đỏ). HIYUKI có các nhóm Biểu cảm, Tuyết Mai · Kiếm, Combat…; Tuyết Ly có đi, chạy, thế thủ, ba đòn và các đòn Combat chuyển từ HIYUKI.
- **Dòng thời gian** (bảng dưới, cả ở Kỹ năng VFX): mỗi loại mốc một làn có tên (Trúng đòn, Vung, Hit-stop, Hủy đòn, Cắt máy, Ghi chú; Nhịp khi chiêu có nhịp), mỗi loại một hình riêng, trên thước giây và frame. Bấm mốc để tới. Dưới làn là bảng mốc (frame, giây, chi tiết). **Ctrl+→**, **Ctrl+←** đi qua từng mốc. Hai làn chỉ hiện khi có mốc: **Khóa chân** (đo từ dấu khóa chân) và **Khóa khai báo** (`footLocks` clip tự khai); chân trái nửa trên màu xanh dương, chân phải nửa dưới màu cam.
- **Soi clip** (Thuộc tính, `apps/studio/inspect.ts`):
  - **Dấu xương:** vẽ đường đi của tối đa 6 xương, mỗi frame một dấu, mỗi xương một màu. Chọn xương ở ô **Xương**, **Thêm**; **×** để bỏ.
  - **Khóa chân:** một vòng trên sàn ở mỗi lần chân chạm đất, theo luật khóa chân của game (dưới 2,5 cm, lên xuống chậm hơn 0,3 m/s); màu theo độ trượt: xanh dưới 1 cm, vàng dưới 3 cm, đỏ từ 3 cm. **Lấy mọi frame** tua qua từng frame một lần (có tiến độ và **Dừng**) rồi ghi bảng các lần chạm đất.
  - **Gắn nhanh:** chọn **Nguồn** (GLB của sổ nhân vật, `xiao-performance.glb` hoặc **Tệp trên máy này…**), chọn **Clip**, **Gắn**. Clip khớp vào bộ xương trên sân theo tên xương; dưới 90 % khớp hay thiếu xương gốc thì không gắn và ghi lý do. Thanh thời gian điều khiển clip gắn. **Bỏ gắn** (hoặc **Ctrl+Z**) trả lại như trước. Không chuyển hoạt ảnh giữa hai bộ xương khác tên.
- **Tham khảo** (Thuộc tính, cả ở Kỹ năng VFX): so với video gốc ngay trên sân, theo chuẩn 1:1 về kích thước, độ phủ và thời lượng.
  1. **Nạp video…** chọn file trên máy; video chỉ mở trong trình duyệt này, không tải lên, không có tiếng.
  2. Chọn clip. Khi **Theo clip** bật, video đứng đúng frame ứng với clip: dừng, **← →**, tua, **½ ¼** đều kéo video theo; lệch quá 2 frame khi chạy thì video được kéo lại.
  3. Tìm frame bắt đầu chiêu trong video (**◀ Video**, **Video ▶**, **Tua video**), dừng clip ở frame tương ứng, **Khớp frame này**; **−1f / +1f** chỉnh độ lệch. Độ lệch và **FPS video** nhớ theo tên file.
  4. **Cạnh** (khung góc trên trái, chỉnh **Cỡ khung**), **Chồng** (phủ cả khung hình, chỉnh **Độ mờ**; **Hiệu số** làm chỗ trùng tối đi, chỗ lệch sáng lên), **Ẩn**.
- **Chuyển động** (bảng dưới): **● Đo clip này** phát clip một lần; **▶ Quét tất cả** đo mọi clip. Bảng ghi quãng chân trượt khi chạm đất (cm, trái và phải) theo luật khóa chân; cột **mang** là tốc độ chung của hai chân, đã trừ đi. Đồ thị là độ cao hai chân (trái xanh dương nét liền, phải cam nét đứt), vạch đỏ là lúc trượt nhanh. **Vết** vẽ đường đi của gốc và điểm chạm đất. **Xóa** có **Hoàn tác** 8 giây.
- **Số đo** (bảng dưới, cả ở Kỹ năng VFX), theo chuẩn 1:1 của `work/xiao-kit` (1 H là chiều cao nhân vật):
  - **Thước H**: thước vàng cạnh nhân vật, vạch mỗi 0,25 H tới 2 H, ghi 1 H bằng bao nhiêu mét.
  - **Đo đoạn**: kéo trên khung hình ra H và mét; kéo trên video tham khảo ra pixel; **Đặt làm 1 H của video** để đổi ra H (nhớ theo tên file). Khi bật, kéo chuột là đo, không xoay camera.
  - **Độ phủ**: phần trăm khung hình là hiệu ứng (trắng, lam, vàng), cùng mặt nạ của `work/xiao-kit/measure.py`; cần nền tối: bấm **Nền tối**.
  - **▶ Đo chiêu**: phát lại chiêu hoặc clip và đọc độ phủ, độ phủ theo H², đỉnh trắng, vàng, số frame lên và tắt, thời gian sống. Có video **Theo clip** thì đọc cả video và cột **1:1** báo ok hoặc LỆCH (phủ ±15 %, trắng ±2, vàng ±1,5, lên ±2, tắt ±3 frame).

## Workspace Kỹ năng VFX

- **Danh sách chiêu** nằm dưới cây mục. Bấm một dòng để phát đúng chiêu đó bằng input của game, hồi chiêu và năng lượng nạp sẵn, mỗi lần là chiêu đầu của một trận mới. **½ ¼** phát chậm (bấm lại về 1x); nút lặp lặp chiêu. Đầu danh sách: **Phát lại**, **Hình nộm** (Tacet Construct đứng trước mặt, không đánh trả, không gục; dòng cần mục tiêu tự đặt hình nộm), **Hit-stop**, **Rung**.
- **Qingxiao** có chuỗi đánh thường, Severing Note (E), Echo (Q), Heavy Stringblade, chuỗi Ephemeral, Ra sân, Né + phản đòn, Bay trên kiếm, Đánh trên không 1→3, Plunge, Heaven's Reckoning và Thiên Sương Vạn Kiếm (R); mỗi dòng ghi cách bấm trong game. Boss có đòn thật cùng VFX của chúng.
- **HIYUKI:** nhóm **Chiêu hoàn chỉnh** có 13 bản (Iai, các chiêu kiếm R1, Lôi Trảm, Thủy Trảm và các biến thể), các nhóm Tuyết Mai còn lại chứa động tác và đoạn con. Ví dụ `?ws=vfx&item=hiyuki&clip=Hiyuki_Water&t=11` (Thủy Trảm), `clip=Hiyuki_Lightning&t=2.65` (Lôi Trảm). Các chiêu này là bản trình diễn, chưa có sát thương hay phím trong Phòng tập. Đóng gói lại bằng `node pipelines/hiyuki-twin/elements-pack.mjs`; kiểm bằng `node tests/hiyuki-twin.mjs`, `node tests/studio-vfx-catalog.mjs`. Xem [hồ sơ HIYUKI](../production/character/hiyuki.md).
- **Kỹ năng** (Thuộc tính; `apps/studio/vfx/layers.ts`, `skill.ts`, `preset.ts`): mỗi chiêu là một nguồn hiệu ứng có lớp.
  - **Lớp** (cũng là ô đánh dấu dưới tên nguồn ở Danh mục): **Kiếm**, **Rig kiếm**, **Vệt**, **Sóng xung kích**, **Rung camera**, **Uniform …** (giá trị đang giữ ở tab Shader). Lớp tắt chỉ ẩn lúc vẽ; trạng thái game và vật liệu không đổi. Chưa ẩn được méo màn hình của sóng xung kích.
  - **Kiếm:** ink, qi, erosion của thân kiếm; **uProgress rig kiếm**; nút ↺ trả giá trị cho game.
  - **Seed** của các lượt chạy bước cố định (mặc định `0x9e3779b9`); seed khác mặc định vào liên kết.
  - **Đường tốc độ:** 2–8 điểm `t:rate` nối thẳng (`t` 0–1 trên độ dài chiêu, `rate` 0,05–4); kéo điểm, bấm chỗ trống để thêm, bấm đúp để bỏ, hoặc gõ vào ô chữ rồi Enter.
  - **Preset:** **Lưu preset** lưu nguồn, seed, đường tốc độ, lớp, hệ số rung, màu kiếm, uniform đang giữ vào trình duyệt theo dự án; preset của tab Shader hiện với đuôi "(shader)". **Lưu tệp** tải JSON; **Mở tệp** kiểm tệp trước, sai phiên bản hay giá trị thì từ chối và nói lý do.
- **Shader** (Thuộc tính): **Quét** liệt kê vật liệu shader trong cảnh (● đang hiện, ○ đang ẩn); dừng hình giữa chiêu rồi quét để thấy hiệu ứng đang hiện. Chọn vật liệu; mỗi uniform số có thanh kéo và ô số (`uProgress` 0–1 là vòng đời hiệu ứng; số gõ vào được giữ đúng, kể cả ngoài thanh), màu có ô chọn màu, vector có một ô mỗi thành phần. Giá trị giữ đè lên game; nút trả hoặc **Trả hết** trả lại. **Lưu preset** hỏi tên; bấm tên để áp, thùng rác để xóa; **Tải JSON** lưu mọi preset.
- **So sánh** (bảng dưới): chọn chiêu ở ô **Chiêu**, **Lưu mốc** trước khi sửa: chiêu phát theo bước cố định 1/60 s, ảnh ở các frame trúng đòn, các mốc và các bước cách đều tới hết chiêu được giữ trong trình duyệt (theo dự án); **Thêm frame này** thêm frame chiêu đang dừng. Chiêu đã có mốc thì hỏi trước: **Hủy** hoặc **Ghi đè** (mốc cũ thành mốc trước). Sửa xong, **So với mốc**: mỗi bước gồm mốc, bây giờ và chỗ khác (đỏ, sáng gấp bốn); bấm ảnh để phóng to; bước lệch quá 2 % có cảnh báo. **Phát hai lần** cho biết chiêu có giống nhau mỗi lần không. Chạy bước cố định vẽ ở khung 16:9 cố định (1280 x 720) nên mốc so được giữa các cỡ cửa sổ. Mốc cũ khác phiên bản khung hiện là "Mốc cũ" và cần lưu lại.
- **Hồ sơ** (bảng dưới, chỉ dev và preview, `apps/studio/vfx/dossier.ts`): quy trình 22 bước của skill VFX cho một hồ sơ `work/vfx-ref/<nhân vật>/<hiệu ứng>/`:
  - **Brief** (`brief.md`), sửa và **Lưu brief**.
  - **22 bước 00–21** từ `.agents/skills/aaa-combat-vfx/references/workflow.md`: trạng thái duyệt đọc từ `log.md` (Đã duyệt, Tự duyệt, Chờ duyệt, Dừng) và file mỗi bước để lại. Tab không có nút duyệt; duyệt vẫn qua trò chuyện.
  - **Chạy script của skill** (xem **Việc dài và job**): **01 · Quay bản sạch**, **10 · Đo**, **18 · Kiểm sự kiện**, **19 · Quay bản có hiệu ứng** và **So sánh**. Thư mục không khớp nhân vật nào của `capture.json` thì nút tắt kèm lý do; hôm nay `capture.json` không có nhân vật nào nên nút quay tắt.
  - **20 · Đo hiệu năng** (trong trang): phát nguồn đang mở từng khung với ba kiểu lớp (tắt hết, **Lớp lõi**, đủ lớp), ghi `perf.md`. Số chỉ đúng khi máy rảnh.
  - **Spec** (spec.json): một ô mỗi trường và mỗi lớp, câu báo của `spec-check` cạnh từng ô (giống `node .agents/skills/aaa-combat-vfx/scripts/spec-check.mjs <spec>`); **Thêm lớp**, **Bỏ**, **Lưu spec**.
  - **Làn các lớp**, **Ngân sách** (`spec.budget.drawCalls` so với lệnh vẽ đo được, **Đo lệnh vẽ**), **Ảnh tĩnh** ở mỗi khung nhấn và khung chính (`pose-<f>.png`, `take-<f>.png`, `orbit-<n>.png`).
  - **Tạo hồ sơ từ hiệu ứng này** (nguồn `game` hoặc `spec`): tạo thư mục và `brief.md` từ mẫu của skill, điền sẵn nguồn, clip, số khung, mốc, điểm neo, lệnh vẽ.

## Thư viện SFX

Danh sách mọi âm (`apps/studio/sfx/`, tải lần đầu workspace mở): khe âm tổng hợp, âm phụ, kho foley, cue của kiếm HIYUKI. Tìm không cần dấu; **Nhóm theo** **Nguồn** hoặc **Ai dùng**.

- **Âm đang chọn** (Thuộc tính): tham số như mã đặt (chỉ xem), các biến thể, **Nghe**, **Dừng**, **Đo**, chiêu nào gọi âm và mẫu foley nào được trộn vào. **Nghe** đi qua bộ trộn của game nên **M** tắt nó.
- **Đo âm** (bảng dưới): dạng sóng, phổ 20 Hz – 20 kHz, đỉnh, RMS, to nhất 100 ms, LUFS (BS.1770), hệ số đỉnh, tương quan trái/phải, trọng tâm phổ. Đo trong `OfflineAudioContext`, không phát ra loa.
- Âm chỉ tổng hợp trong mã (`packages/audio/`); thư viện không ghi file nào. Dòng thời gian chưa có làn SFX.

## Thư viện VFX

Danh mục liệt kê phòng thử (Huyết Hoa, Nhật thực, Lục thức, Nét chém, Thiên Lôi, Tứ Linh, Nguyệt Môn, Long Ấn, Tam Ấn, Cẩm Lý, **Bàn phối**, **Mẫu vật liệu**), nguồn thử **Mẫu hợp đồng khung hình**, ba bản dựng **Eclipse 13s**, **Crystal Prism Slash**, **Crimson Starburst Leap**, nút **98 hiệu ứng tham khảo** và **Về Kỹ năng VFX**.

- Bấm tên để mở phòng; bảng của phòng hiện ngay trên danh sách. Phòng mở từ đâu cũng về workspace này; sang workspace khác thì phòng đóng. **Đóng phòng** về sân.
- Phòng đứng trên sân chung (`apps/studio/vfx/labhost.ts`); ô **Sân** đổi **Tối** (mặc định) và **Sáng**, Studio nhớ cho các phòng sau. **Tứ Linh** giữ bộ sân riêng; cảnh dựng sẵn **Nhật thực** và ba bản dựng giữ nguyên như bản gốc.
- **Huyết Hoa** có 10 mẫu dùng chung bộ dựng: chọn mẫu, **Khung chính**, kéo để xoay hoặc **Góc gốc**, bật tắt **Quầng sáng** và **Lưới sàn**.
- **98 hiệu ứng tham khảo** mở tab **Thư viện** ở bảng dưới: 98 hiệu ứng của 00GameDevs (MIT, `vendor/00gamedevs/`), mỗi thẻ một ảnh nhỏ, tên tiếng Việt, tên gốc, nhóm, thời lượng. Tìm không cần dấu, mười nút nhóm; mũi tên, **Home**, **End**, **Enter**. Ảnh nhỏ là một atlas (`vendor/thumbs/00gamedevs.webp`), chụp lại bằng `node tools/studio/vfx-thumbs.mjs <build>`.
- Chọn thẻ thì tải đúng file của nó và xem trong khung phòng (không tone mapping, không bloom). Tab **Hiệu ứng** ghi giấy phép, trang gốc, sha256, phiên bản three và chi phí riêng (lệnh vẽ, tam giác, program).
- **Đặt vào cảnh** chỉ có với hiệu ứng trong `tools/studio/vfx-scene-ok.json`: tạo bản của hiệu ứng trong cảnh Studio, đèn của nó bị ẩn, neo ở **Vị trí nhân vật**, **Mũi kiếm**, **Chuôi** hoặc **Điểm gắn**, cộng độ lệch và tỉ lệ; phát theo thời gian của clip đang chọn. Đây là tài liệu tham khảo: không gắn vào bộ chiêu.
- Các tệp của 00GameDevs được phục vụ qua máy chủ dev hoặc preview.

## Phòng tập

Qingxiao đấu với một đối thủ, điều khiển như trong game.

- **Danh mục** (`apps/studio/arenas/practice-panel.ts`):
  - **Đấu sĩ:** Qingxiao; **Lên sân** đưa cô lên khi đang xem mục khác; **Điều khiển trực tiếp**.
  - **Đối thủ:** **Hình nộm**, **Tacet đánh trả**, **Suhsin** (khi trang đã nạp nàng); chọn trước khi vào và được giữ.
  - **Trận đấu:** **Cho boss đánh** (phím T khi đang điều khiển), **Đặt lại trận đấu** (X), công tắc **HUD trận đấu** (thanh máu, chiêu, thông báo; nhớ theo dự án).
  - **Phông thử:** **Sân chung** (1), **Sân thủy mặc** (2: giấy dó, núi vẽ mực, vũng mực, vẽ bằng canvas trong mã), **Đấu trường cũ** (3: sân Torii có HUD). Rời Phòng tập thì về sân chung; vào lại thì phông cũ được nhớ.
- **Điều khiển trực tiếp** (ở Danh mục hoặc chân viewport), hoặc mở `?project=studio-demo&practice` để vào thẳng: bàn phím, chuột và camera chuyển cho trận đấu. Danh mục, Thuộc tính, bảng dưới và thanh thời gian thu lại; thanh trên và nút tắt tiếng vẫn ở đó. Lúc vào, chiêu đang lặp dừng, tốc độ về 1x, Lặp và Tại chỗ tắt; mục là boss hay vũ khí thì Qingxiao lên thay.
- **Esc** hoặc **Thoát điều khiển** trả lại đúng mục, clip, thời điểm, tốc độ, camera, workspace và các bảng lúc trước.
- **Kiểm thử** (Thuộc tính; `apps/studio/qa.ts`):
  - **Hit-stop** bật/tắt và **Rung camera** (0–1); cũng là hai nút **Hit-stop**, **Rung** ở đầu danh sách chiêu. Tải lại trang thì về bật và 1.
  - **Chụp ảnh** (**P**): một PNG đúng cỡ bộ đệm vẽ, tên `<mục>-<clip>-f<frame>.png`.
  - **Chuỗi frame** (tối đa 240): phát lại chiêu vừa xem (hoặc clip) theo bước 1/60 s, chụp một PNG mỗi bước; hai lần chạy cho cùng chuỗi.
  - **Xuất gói QA**: JSON `vesper-studio-qa` phiên bản 1 gồm trạng thái Studio, hit-stop và rung, số hiệu năng, ảnh đã chụp kèm sha256 và preset. **Nhập gói** kiểm `schema`, `version` rồi đưa Studio về đúng trạng thái đó.
  - Ở dev hoặc preview, ảnh và gói QA ghi vào `work/studio-demo/qa/<ngày>/` (máy chủ chỉ nhận yêu cầu từ chính trang Studio trên máy này); trên host tĩnh trình duyệt tải file về.

## Xưởng Charakuru (chỉ dev)

Xưởng avatar VRM trong Studio: máy chủ Vite gắn API của kit Charakuru 2.0.0 (`/api`, `/__vrm`) và giao diện ở `apps/studio/vrm/`. Kit nằm ngoài repo; bản build không mang API này, nên trên bản build viewport chỉ ghi xưởng chạy với `npm run dev`. Kế hoạch: [charakuru.md](../planning/charakuru.md).

- **Cấu hình:** `studio.local.json` ở gốc dự án (không vào git): `{"charakuru": {"kit": "D:/METAGRIT/charakuru", "data": "<thư mục dữ liệu>"}}`; biến `CHARAKURU_DIR`, `CHARAKURU_DATA_DIR` thắng file này; thiếu `data` thì dùng `%APPDATA%\Charakuru`. Giữ đường dẫn ngắn: quá 260 ký tự thì Blender không mở được file.
- **Mở:** **Alt+2**, rail, lệnh `charakuru.open` hoặc `?ws=vrm`. Xưởng phủ viewport, Thuộc tính và bảng dưới; sân khấu dừng. **✕**, **Esc** hay chọn một mục thì xưởng đóng và về workspace Nhân vật; Esc khi đang mở hộp thì chỉ đóng hộp. Mã xưởng chỉ tải lần đầu mở.
- **Màn nhà:** bục trưng bày nhân vật đang chọn và kệ thẻ (ảnh, tên, trạng thái, tiến độ khi agent làm). Bấm thẻ để chọn, bấm đúp để mở; nút **Mở**, **Làm tiếp**, **Xem việc**, **Tạo mới**. Menu **⋯**: **Đổi tên**, **Đổi ảnh đại diện**, **Nhân bản**, **Xuất VRM**, **Xóa** (hỏi trước, vào `.trash` của kit). Nút tải lên nạp kit `.charakit`.
- **Bảy bước** (dải trên thanh trên): **Nguồn → Ảnh → Mesh → Tỷ lệ → Rig → Biểu cảm → Chạy thử**. Bấm bước đã qua để xem lại (chỉ đọc); khi xem lại có **Về bước hiện tại** và **Làm lại từ bước này…**. Nút nhờ agent chỉ ở bước hiện tại.
  - **Nguồn:** thả ảnh nguồn (cả người, một nhân vật, ít che nhau, nền đơn giản); **Đặc điểm giữ lại** tự lưu.
  - **Ảnh:** ảnh nguồn và 8 ảnh; phóng to một ảnh để đánh dấu (bút, khoanh, mũi tên, ghi chú). Có dấu thì nút là **Nhờ sửa ảnh (n)**, không thì **Nhờ dựng mesh** (cần đủ 8 ảnh).
  - **Mesh:** hai ô **Đầu**, **Thân** trên bàn xoay; **Khung dây**, **Phóng to**; **Nhờ tách UV và lắp**, **Nhờ dựng lại đầu / thân**.
  - **Tỷ lệ:** khung **Tự do**, **Trước**, **Bên** có thước; gizmo kéo theo trục, đổi cỡ; **Chiều cao**, **Nhập số**, **Về mặc định**; **Ảnh ba mặt** và **Khớp vị trí và cỡ**. Mọi giá trị tự lưu.
  - **Rig:** xương chuẩn và xương đung đưa vẽ đè lên thân; thanh thử khớp, **Về tư thế đầu**, **Lắc thử phần đung đưa**.
  - **Biểu cảm:** ô biểu cảm có ảnh, **Nhìn vào mặt**; **Độ mạnh**, khẩu hình A I U E O, **Đọc lần lượt**, tự chớp mắt, hướng nhìn, **Độ xoay mắt**, **Cần sửa gì**.
  - **Chạy thử:** cột **Chuyển động** (Đi bộ, Đứng chờ, VRMA đã đăng ký, **Đứng yên**, **Thêm chuyển động**), **Cả người / Mặt**, **Xoay**, thanh phát; **Thông tin model** tự lưu; **Đánh dấu hoàn thành**.
- **Nhân vật hoàn thành:** chế độ **Xem** (biểu cảm, thông tin model, **Xuất VRM** cần Tác giả, **Xuất .charakit**, **Làm lại…**) và **Nhờ** (năm thẻ **Cần sửa gì**, **Lời nhờ**, **Gửi kèm ảnh khung xem này**, **Copy lời nhờ**). **Làm lại** chọn một trong năm bước, trên bản sao hoặc chính nhân vật này.
- **Nhờ agent:** nút nhờ mở hộp ghi việc agent sẽ làm, **Xem hoặc sửa lời nhờ**; **Copy lời nhờ** rồi mở phiên Claude hoặc Codex **trong thư mục kit** và dán. Khi agent nhận việc, khung xem khóa với trạng thái, tiến độ và **Dừng việc**; mỗi lần chỉ một nhân vật. Lời nhờ ghi địa chỉ Studio, không cần bật app riêng của kit.
- **Khung 3D** (`apps/studio/vrm/view.ts`): ống kính 100 mm trên sân chung (Tối khi giao diện xưởng tối, Sáng khi sáng); gizmo trục kiểu Blender ở góc trên phải (bấm trục để nhìn dọc trục đó), **Hiện toàn bộ**.
- **Thanh trên:** logo kit, ô **ngôn ngữ** (**Tiếng Việt** hoặc **English**, nhớ ở `vesper_vrm_lang_v1`), nút sáng/tối, **Cài đặt** (agent Claude hoặc Codex, cách làm ảnh, nơi giữ nhân vật; ghi vào settings.json của kit, dùng chung với app kit), ✕.
- HIYUKI trên sân là GLB riêng dựng từ VRM bằng pipeline `charakuru-avatar` ([assets.md](../production/assets.md)); xưởng không ghi `public/`. **Xem HIYUKI trên sân** đóng xưởng và chọn HIYUKI.
- Kit cần Blender 5.2 trở lên và Tripo Studio MCP cho bước tạo model và rig. Không chạy Tripo khi chưa được duyệt. Kiểm kit: `node tools/studio/charakuru-check.mjs`. Test: `node tests/studio-charakuru.mjs`, `node tests/studio-guard.mjs`.

## Hiệu năng và bảng số liệu

- **Hiệu năng** (bảng dưới, mọi workspace): FPS, ms p95, lệnh vẽ, tam giác, shader, hình học, texture, cập nhật 4 lần mỗi giây. Mỗi chiêu bấm ở danh sách chiêu được đo từ đầu tới cuối: thời gian khung (p95, lớn nhất, số khung quá 17 ms), lệnh vẽ, tam giác và **shader mới** (phải là 0). **Đo tất cả** phát lần lượt mọi chiêu của mục. **Tải JSON** lưu bảng.
- **Dải ở thanh trạng thái** (nút trong tab Hiệu năng, lệnh `perf.hud`, nhớ theo trình duyệt): FPS, lệnh vẽ, tam giác, shader và bộ nhớ GPU **ước lượng** (geometry, texture, render target, bộ đệm khung vẽ), chỉ để so trước và sau.
- **Bảng số liệu** (Hiệu năng, Chuyển động, So sánh, bảng mốc): đầu bảng đứng yên khi cuộn; bấm hoặc **Enter** trên tên cột để sắp xếp (cột số từ lớn tới nhỏ trước); hàng cần xem có biểu tượng cảnh báo và lý do bằng chữ ("2 khung quá 17 ms", "1 shader mới"). Số nguyên tách nghìn bằng khoảng trắng hẹp (12 345), số đo dùng dấu chấm thập phân kèm đơn vị (16.7 ms).

## Việc dài và job

- **Việc dài** trong trang (**Đo tất cả**, **Quét tất cả**, **Lấy mọi frame**, các nút So sánh, **Chuỗi frame**): thanh tiến độ n / N và nút **Dừng** ở đầu bảng dưới. Mỗi lần một việc; trong lúc đó các nút việc dài khác khóa và nói lý do. Bảng lệnh có **Dừng việc đang chạy**; từ console `__studio.tasks.list()`, `__studio.tasks.cancel(id)`.
- **Job của skill VFX** (chỉ dev và preview, `tools/vite-studio-vfx.ts`): các nút của tab Hồ sơ chạy bốn script của `.agents/skills/aaa-combat-vfx/scripts/` (`capture`, `measure`, `compare`, `audit`) trên máy chủ Vite của máy này. Mỗi lúc một job; job thứ hai nhận 409.
  - `POST /__studio/vfx/job` với `{"tool": "audit", "args": [...]}`; tham số được kiểm trước (chỉ cờ trong phần Usage của script, nhân vật và chiêu phải có trong `capture.json`, đường ghi phải dưới `work/vfx-ref/`, đường đọc phải là file có thật), sai thì 400.
  - `capture` và `measure` giữ `work/.perf-lock` như `tools/test/locked.sh` nhưng không chờ: khóa đang có thì 409 ngay.
  - `GET /__studio/vfx/job` cho `state` (`idle`, `running`, `done`, `failed`), `tool`, `args`, `code` và 200 dòng log cuối.
  - Hồ sơ: `GET /__studio/vfx/effects`, `GET` và `POST /__studio/vfx/effect`, `GET`/`PUT /__studio/vfx/file` (brief.md, spec.json, perf.md, kết quả job; bản trước giữ thành `<tên>.r<n>.<đuôi>`). Đường ngoài `work/vfx-ref/`, nhắm vào `log.md` hay từ máy khác: 403. `STUDIO_VFX_REF` đổi gốc.
  - Test: `bash tools/test/locked.sh node tests/vfx-job.mjs`; phần `dossier` và `jobs` của `tests/studio-vfx.mjs`.

## Dữ liệu lưu ở đâu

- **Kho trên máy** (SQLite trong AAA_HOME): catalog, ghi chú dự án, âm thanh, preset, trạng thái sân khi **Lưu trên máy**; ghi chú trên khung hình ở thư mục annotations của studio-demo. Xem [data.md](../operations/data.md).
- **Trình duyệt, theo dự án**: khóa mang mã dự án ở đầu, ví dụ `studio-demo:vesper_studio_notes_v1` (ghi chú dự phòng, preset shader và kỹ năng, cây đã gập, cài đặt video tham khảo, sân từng workspace, lệnh gần đây, HUD Phòng tập); mốc So sánh ở IndexedDB `studio-demo:studio-baselines`. Mọi khóa đi qua `projectKey()` và `projectDatabase()` trong `apps/studio/project/storage.ts`.
- **Trình duyệt, chung**: bố cục, phím tắt một ký tự, dải hiệu năng, mức âm và tắt tiếng (`vesper_audio_mix_v1`), Giảm chớp, ngôn ngữ xưởng VRM, tông sân phòng VFX (`vesper_room_stage_v1`).

## Lệnh từ console

`window.__studio` (phiên bản `"3.0.0"`) cho test, công cụ và agent dùng cùng các lệnh của giao diện. Danh sách móc `data-*`, các thành viên và cách đổi hợp đồng ở [studio-hooks.md](../development/studio-hooks.md); agent làm giao diện đọc skill [studio-ui](../../.agents/skills/studio-ui/SKILL.md).

- `__studio.commands.list()`, `run("play.replay")`, `run("fx.play", "E")`, `run("ui.show", "dock:Hiệu năng")`. Mỗi nút mang `data-cmd` là id lệnh của nó.
- `__studio.ui.list()`, `show(id)`, `toggle(id)`: `ws:vfx`, `tab:Ghi chú`, `dock:Hiệu năng`, `panel:inspector`, `panel:scene`; tên trần cũng được (`show("Rig")`). `__studio.ui.viewport()` là khung ô viewport (`DOMRect`); biến CSS `--vp-left`, `--vp-top`, `--vp-width`, `--vp-height` trên `<html>` là chính ô đó.
- `__studio.snapshot()` cho trạng thái Studio (workspace, mục, sân, clip, thời điểm, chiêu, bước, tốc độ, Lặp, Tại chỗ, góc máy, camera, Bloom, độ nét, hình nộm, tab, uniform đang giữ); `restore(s)` đưa về đó và trả `{ applied, skipped }`; `link()` cho địa chỉ tới đó.
- `__studio.history.undo()`, `redo()`, `list()`; `__studio.palette.open()`, `find("do tat")`, `run(id)`.
- Theo bảng: `__studio.rig`, `inspect`, `ref`, `measure`, `compare`, `replay`, `shader`, `skill`, `perf`, `qa`, `practice`, `characters`, `arena`, `stage`, `vfx`.
