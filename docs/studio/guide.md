# Studio: cách dùng

Mở / hoặc /studio trên địa chỉ Vite in ra. Chọn **Mở dự án** để vào Studio Demo. Chỉ các liên kết đã chọn rõ dự án như /?project=studio-demo&practice mới vào thẳng nội dung.

Những gì Studio giữ trong trình duyệt cho nội dung của dự án (ghi chú dự phòng, preset shader, kỹ năng và Lăng Kính, mốc so sánh, cây mục đã gập, cài đặt video tham khảo, sân của từng workspace, hồ sơ đang chọn, lệnh gần đây, HUD Phòng tập) mang mã dự án ở đầu khóa, ví dụ `studio-demo:vesper_studio_notes_v1`, và mốc so sánh nằm trong IndexedDB `studio-demo:studio-baselines`. Mọi khóa đi qua một chỗ: `projectKey()` và `projectDatabase()` trong `apps/studio/project/storage.ts`. Tùy chọn toàn ứng dụng giữ khóa chung: bố cục, phím tắt một ký tự, dải hiệu năng, mức âm và tắt âm (`vesper_audio_mix_v1`), hiển thị, ngôn ngữ xưởng VRM và tông sân của phòng VFX (`vesper_room_stage_v1`, cách nhìn chứ không phải nội dung). Dữ liệu lưu trước khi có dự án (khóa không có mã dự án, IndexedDB `studio-baselines`) được chép về studio-demo một lần khi mở Studio, mốc so sánh khi dùng tới lần đầu: khóa studio-demo đã có thì giữ, khóa cũ để nguyên cho bản build còn đọc nó, tắt âm không chuyển. Dấu đã nhận nằm ở `studio-demo:adopted_v1`.

**Tài nguyên** ở danh sách dự án và **Dự án** trên thanh trên cùng mở cùng một bảng. Tìm và đổi tên tài nguyên, nhập GLB tự chứa, đổi mức âm của từng cue hoặc ghi chú rồi chọn **Lưu trên máy**. Với model đã nhập, dùng **Xem 3D**, **Thay tệp** hoặc **Xóa**. Các mục mẫu có thể gỡ khỏi catalog và đưa lại. Tệp nguồn vẫn phục vụ các chiêu phụ thuộc. Khi lưu trong trình biên tập, Studio ghi cả trạng thái sân và preset. Mở mục **Khôi phục dữ liệu** để đặt lại hoặc lấy lại trạng thái đã sao lưu.

Chọn **Đóng dự án** để trở về danh sách. Nếu bảng có thay đổi chưa lưu, chọn lưu, bỏ thay đổi hoặc hủy đóng. Khi báo xung đột, giữ lại phần cần thiết rồi tải lại trang trước khi sửa tiếp.

### Skill của tôi

Trên máy dev, chọn **Skill của tôi** trong cây mục (bảng Danh mục) hoặc trong danh sách chiêu của workspace **Kỹ năng VFX**. Mở thẳng bằng `/?project=studio-demo&item=skill:umbra` (Thất Kiếm Phán Quyết), thay `umbra` bằng `prism`, `emberfall` hoặc `eclipse` để xem bộ khác. Eclipse có thêm sáu đoạn riêng. Các bản video giữ tốc độ gốc 60 khung/giây. Dùng −1 và +1 để dừng và xem từng khung. Bật loa trên video để nghe SFX của Eclipse. Esc đóng trình xem và khôi phục tốc độ sân khấu.

Video nằm ở `assets/studio-skills/`, ngoài Git và bản build. Giữ thư mục này khi dọn máy. Để nhập lại từ các bản xuất trong `work/prism-study`, `work/emberfall`, `work/umbra` và `work/echo13`, chạy `node tools/studio/import-skills.mjs` với FFmpeg. Kiểm tra bằng `node tests/studio-skills.mjs`.

Trang chỉ tải bộ mục mà `?item=` cần (Studio v2 G9b, bảng ở `projects/studio-demo/content/items.ts`). `?item=suhsin` và `?item=colossus` tải Suhsin; `qing`, `w:jian`, `w:heaven`, `tacet`, `hiyuki`, `xueli` không tải thêm gì (Qingxiao, Tacet Construct, sân Torii và hiệu ứng luôn có; HIYUKI và Tuyết Ly tải file riêng lần đầu được chọn). Không có `?item` thì trang tải cả Suhsin; `?boss=fox` thêm Suhsin. Chọn một mục mà trang chưa nạp thì Studio nạp nó ngay trong trang, không tải lại trang (Studio v2 G9c): màn che phủ khung xem với dòng "Đang nạp <tên>… n%", dòng mục, timeline và danh sách hiệu ứng khóa tới khi xong; Suhsin vào khe dựng sẵn lúc khởi động (`ItemSlot` trong `projects/studio-demo/content/items.ts`) và qua cổng warm (`warmObject` trong `packages/core/warm.ts`) trước khi hiện, nên không chiêu nào biên dịch shader sau đó. `__studio.choose(id)` trả promise xong khi mục đã lên sân; nếu tệp không về, promise bị từ chối và thông báo hiện nút **Mở trang có mục này**. `__studio.ready` là promise xong khi mục đầu đã lên sân và địa chỉ đã áp, cho `{ item, set: { fox } }`; `__studio.loaded(id)` cho biết trang này hiện được mục đó không. Rời Suhsin đã nạp trong trang sang một mục không cần nàng (Qingxiao, vũ khí, Tacet, HIYUKI, Tuyết Ly) thì Studio trả nàng lại (Studio v2 G9d): geometry, texture, vật liệu và chương trình shader của lần nạp đó được giải phóng, số đếm của renderer (bảng Hiệu năng) về đúng như trước khi nạp; chọn lại nàng thì nạp lại qua cổng warm, tệp lấy từ bộ nhớ đệm HTTP. Suhsin tải lúc khởi động (trang không có `?item`, `?item=suhsin`, `?boss=fox`) thì ở lại. `__studio.released()` cho lần trả gần nhất: `{ id, held, left }`, `left` toàn số 0 khi đã giải phóng hết.

Trang kiểm thử `?qa` là trận đấu trần, không có Studio: không tải mã studio, phím trận đấu dùng tự do, bảng dev cũ hiện bên trái. `?teamQA` mở Studio như mọi trang khác, kèm móc kiểm thử `window.__qingQA`. Các công tắc cũ của game (`story=0`, `story=1`, `intro`, `studio`, `kit=classic`) vẫn mở Studio và không làm gì thêm. Không còn thẻ tạm dừng, bảng hướng dẫn phím của game hay Anim Inspector: Studio có hướng dẫn riêng (**?**) và dòng thời gian.

## Bố cục (Studio v2 L4)

Studio là một lưới các vùng gắn cố định (`apps/studio/ui/shell.ts`, `apps/studio/styles/shell.css`): không vùng nào che vùng nào, trang không cuộn. Từ vòng L9 canvas chính là ô viewport ở giữa (giai đoạn B): renderer lấy cỡ từ ô đó (`packages/core/view-size.ts`), mỗi khung hình đổi cỡ nhiều nhất một lần và không đổi khi ô đứng yên. Nhân vật, HUD trận đấu, video tham khảo và phòng thử của thư viện VFX đều nằm trong ô đó. Từ 2400 px ngang bảng Thuộc tính rộng hai cột (2 x 360, 2 x 400 từ 3440 px) và tab đang mở chảy thành hai cột.

| Vùng | Chỗ và cỡ mặc định | Có gì |
|---|---|---|
| Thanh trên | trên cùng, 40 px | workspace và mục đang chọn; ba nút hiện hoặc ẩn bảng (Danh mục, Công cụ đo, Thuộc tính); nút **Ghi chú** kèm số ghi chú chưa xong; FPS; nút loa (`#mute`) và nút bảng **Âm thanh** cạnh nó; nút **?** |
| Rail | mép trái, 64 px; cửa sổ hẹp hơn 1280 px thì 48 px và chỉ còn biểu tượng | bảy workspace |
| Danh mục | cạnh rail, 232 px (280 px khi cửa sổ rộng từ 1800 px); kéo được từ 200 tới 420 px | cây mục, danh sách clip, danh sách chiêu |
| Viewport | ở giữa, không bao giờ nhỏ hơn 560 x 360 | sân khấu |
| Hàng transport | dưới viewport, 40 px | góc máy, Xoay, thanh thời gian, nút **Cảnh** |
| Thuộc tính | mép phải, 304 px (280 px khi hẹp hơn 1280 px, 360 px từ 1800 px, hai cột từ 2400 px); kéo được từ 280 tới 520 px mỗi cột | các tab Sổ nhân vật, Rig, Shader, Ghi chú, Tham khảo, Soi clip |
| Công cụ đo (bảng dưới) | dưới hàng transport, 200 px; cửa sổ cao từ 1000 px thì 260 px và mở sẵn; kéo được từ 160 px tới 60 % chiều cao cửa sổ | các tab Dòng thời gian, Hiệu năng, Chuyển động, So sánh, Số đo |
| Thanh trạng thái | dưới cùng, 24 px | gợi ý chuột và phím |

Bảy workspace nằm trên rail (Studio v3 W1), phím **Alt+1** tới **Alt+7**. Mỗi workspace có một hợp đồng (`apps/studio/workspaces.ts`): phần nào của bảng Danh mục, tab nào ở bảng Thuộc tính và bảng dưới, chế độ sân (Sáng hay Tối, vòng N1 áp dụng) và loại mục nào cây mục liệt kê. Cây mục, danh sách clip và danh sách chiêu luôn có trong trang; workspace chỉ quyết định cái gì đang hiện, và nhớ tab nó mở lần trước ở bảng Thuộc tính và bảng dưới. Một mục ngoài loại của workspace vẫn chọn được qua liên kết hay bảng lệnh; cây chỉ không liệt kê nó. Hoạt ảnh không có cây: ô chọn một hàng trên danh sách clip liệt kê cùng các mục, theo nhóm như cây, và chọn bằng cùng lệnh `item.choose`; một mục khác loại đang trên sân (vũ khí mở từ liên kết `?ws=animation&item=w:jian`) hiện trong nhóm "Đang mở". Bốn cutscene đã bị xóa cùng Rin (vòng R0), nên hiện ô chọn chưa có nhóm Cutscene.

| Workspace | Danh mục | Thuộc tính | Bảng dưới |
|---|---|---|---|
| **Nhân vật** (`character`) | cây mục: nhân vật, boss, vũ khí, model mở từ máy; không có danh sách clip | Sổ nhân vật, Rig, Vật liệu, Ghi chú | Hiệu năng, LOD |
| **Xưởng Charakuru** (`charakuru`) | bảng của xưởng (Studio v3 W3): xưởng là gì, trên máy dev thêm nút **Nhân vật VRM mới**, **Mở thư mục dữ liệu**, **Về sân khấu**; không có cây mục. Xưởng phủ khung xem, bảng Thuộc tính và bảng dưới; bản build hiện ở khung xem thông báo xưởng chỉ chạy với `npm run dev` | Ghi chú | Hiệu năng |
| **Hoạt ảnh** (`animation`, Studio mở ở đây) | một hàng **Nhân vật** (ô chọn, Studio v3 W4): nhân vật, boss, cutscene, model mở từ máy; dưới nó danh sách clip của mục đang chọn | Ghi chú, Tham khảo, Soi clip | Dòng thời gian, Hiệu năng, Chuyển động, Số đo |
| **Kỹ năng VFX** (`vfx`) | cây mục: nhân vật, boss; danh sách chiêu của mục (không có phòng thử, Twin Casts hay nguồn thử) | Shader, Kỹ năng, Ghi chú, Tham khảo | Dòng thời gian, Hiệu năng, So sánh, Số đo, Hồ sơ |
| **Thư viện SFX** (`sfx`) | mọi âm: khe âm tổng hợp (trừ của Rin), âm phụ, kho foley, cue HIYUKI; tìm (dấu tùy ý), nhóm theo nguồn hay theo ai dùng | Âm đang chọn, Ghi chú | Đo âm, Hiệu năng |
| **Thư viện VFX** (`library`) | 15 phòng thử (cả ba Twin Casts), tìm kiếm, bảng của phòng đang mở, nguồn thử (mẫu hợp đồng khung hình, nguồn của phòng) và nút mở 98 thẻ tham khảo | Hiệu ứng (thẻ đang chọn), Ghi chú | Thư viện (98 thẻ tham khảo), Hiệu năng |
| **Phòng tập** (`arena`, `/?practice` mở thẳng) | điều khiển của Phòng tập (Studio v3 W7): đấu sĩ, đối thủ, Cho boss đánh, Đặt lại trận đấu, HUD trận đấu, phông thử; không có cây mục | Kiểm thử, Ghi chú | Hiệu năng |

**Thư viện SFX** (Studio v3 W5, `apps/studio/sfx/`) chỉ tải khi workspace mở lần đầu (chunk riêng), nên byte tải đầu không đổi. Danh sách đọc thẳng từ mã âm thanh (`packages/audio/`, chỉ đọc) và bảng cue của kiếm HIYUKI. Tab **Âm đang chọn** cho tham số như mã đặt (chỉ xem; sửa và lưu là bước sau, cần duyệt riêng), các biến thể, nút **Nghe**, **Dừng**, **Đo**, chiêu nào gọi âm (`apps/studio/sfx/uses.ts`) và mẫu foley nào được trộn vào; với một mẫu foley thì là các âm dùng nó. **Nghe** đi qua bộ trộn của game nên nút loa `#mute` (phím M) tắt nó, và bảng ghi rõ khi đang tắt tiếng. Tab **Đo âm** vẽ dạng sóng, phổ (20 Hz – 20 kHz) và cho đỉnh, RMS, to nhất 100 ms, độ to LUFS theo BS.1770 (lọc K, khối 400 ms có cổng), hệ số đỉnh, tương quan trái/phải, trọng tâm phổ; mọi số đo trong `OfflineAudioContext`, không phát ra loa, đo hai lần ra cùng số. Âm vẫn chỉ tổng hợp trong mã; thư viện không ghi file nào. Dòng thời gian chưa có làn SFX, nên chưa đặt âm lên đó được; với cue HIYUKI bảng ghi khung bắt đầu trên clip kiếm.

Liên kết cũ vẫn mở đúng chỗ: `ws=` nhận id, tên hiển thị ("Thư viện VFX", có dấu hay không) và tên cũ (`ws=practice` là Phòng tập, `ws=vrm` là Xưởng Charakuru); `ws=library` vẫn là Thư viện VFX.

- **Đổi cỡ:** kéo mép giữa bảng và viewport. Mép cũng nhận **Tab**: phím mũi tên dịch 8 px (giữ **Shift**: 32 px), **Home** và **End** về cỡ nhỏ nhất và lớn nhất.
- **Ẩn, hiện:** ba nút ở thanh trên, hoặc **Ctrl+\** để ẩn hay hiện mọi bảng một lúc. **F6** và **Shift+F6** đưa tiêu điểm sang vùng kế, vùng trước.
- Cỡ từng bảng và bảng nào đang mở được nhớ trong trình duyệt (`localStorage`, khóa `vesper_studio_layout_v2`).
- Cửa sổ hẹp hơn 1280 px: bảng Danh mục thành lớp nổi 240 px trên viewport và đóng sẵn; nút ở thanh trên mở nó, **Esc** đóng.
- Khi viewport sắp nhỏ hơn 560 x 360, các bảng nhường chỗ theo thứ tự: bảng dưới, Danh mục, Thuộc tính, rồi nhãn của rail. Bảng không đủ chỗ để mở thì Studio báo.
- **Cảnh** (nút ở cuối hàng transport) và **Âm thanh** (nút cạnh loa) là lớp nổi: mở ra đè lên viewport, không đẩy gì, và ở đó tới khi bấm nút lần nữa hoặc **Esc**.
- Ảnh của ghi chú là cả canvas, tức ô viewport.
- Kiểm tra: `node tests/studio-ui.mjs <build> shell` và `node tests/studio-ui.mjs <build> viewport` (xem `docs/development/testing.md`).

## Phím tắt

Mọi phím là một lệnh trong bảng lệnh (`apps/studio/ui/commands.ts`, bảng phím `apps/studio/ui/keymap.ts`); nút và `__studio.commands.run(id)` gọi đúng lệnh đó. Thẻ hướng dẫn (**?**) và bảng dưới đây đều sinh từ bảng lệnh (Studio v3 F2): thẻ dựng lại mỗi lần mở, bảng được ghi bằng `node tools/studio/keys-doc.mjs <build> --write` và `node tests/studio-ui.mjs <build> keyboard` báo khi hai nơi lệch nhau. Đổi phím thì sửa lệnh, rồi ghi lại bảng.

- **Phạm vi:** "mọi chỗ trừ lúc gõ chữ" là khi tiêu điểm không ở ô chữ; "trên khung hình và thanh phát" là khi tiêu điểm ở khung hình, ở thanh phát, hoặc không có nút nào đang được chọn (bấm chuột vào một nút trả tiêu điểm về khung hình; dùng **Tab** tới một nút thì **Space** bấm nút đó); "trong cây, danh sách, hàng tab" là khi tiêu điểm ở đó. **Esc** đóng cái mở sau cùng (ghi chú, hướng dẫn, lớp nổi Cảnh, Âm thanh, bảng Danh mục khi nó nổi), không đóng bảng gắn cố định nào; không còn gì thì trả tiêu điểm về khung hình. Trong ô chữ, **Ctrl+Z** là của ô đó.
- **Tắt phím tắt một ký tự** (công tắc đầu thẻ hướng dẫn, lệnh `keys.single`, WCAG 2.1.4): tắt thì các phím chỉ một chữ, số hay ký hiệu không kèm Ctrl hay Alt (R, N, M, ?, H, P, 1 2 3, [ ] , .) không làm gì; phím có Ctrl, Alt, F6, Esc, mũi tên, Space và bảng lệnh vẫn chạy. Lưu trong trình duyệt (`localStorage`, khóa `vesper_studio_keys_v1`).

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

- **Trong cây mục** (một cây ARIA, cả cây là một điểm dừng của **Tab**; phím của chính cây, không phải lệnh): **↑ ↓** sang dòng kế, dòng trước · **→** mở nhóm đang gập, hoặc vào dòng đầu của nhóm · **←** gập nhóm, hoặc về tên nhóm · **Home End** dòng đầu, dòng cuối · gõ vài chữ đầu của tên để nhảy tới (gõ "qi" tới Qingxiao; các chữ gõ trong một giây cộng dồn) · **Enter** hoặc **Space** chọn. **M** vẫn tắt tiếng ngay cả khi tiêu điểm ở cây.
- **Trong một hàng tab (rail, Thuộc tính, bảng dưới):** mũi tên sang tab kế và mở luôn tab đó, **Home End** về tab đầu, tab cuối; cả hàng là một điểm dừng của **Tab**.
- **1 2 3** chỉ chạy ở workspace Phòng tập (không chạy ở workspace khác, lúc đang gõ chữ và khi Phòng tập đang giữ điều khiển). Nhân vật chọn trong cây mục; không còn phím số. **P**: xem **Kiểm thử** dưới đây.
- **Bảng lệnh** (**Ctrl+K**, Studio v2 L7, chạy cả lúc đang gõ chữ; hoặc nút ⌘ ở thanh trên): mọi lệnh của Studio trong một danh sách. Gõ để lọc, không cần dấu: mọi chữ gõ vào phải có trong tên, mô tả hoặc nhóm của dòng, và các dòng giữ thứ tự nhóm, không xếp hạng ("do tat ca tung chieu" ra đúng **Đo tất cả**; "do tat" ra cả **Quét tất cả** của Chuyển động); **↑ ↓** chọn, **Enter** chạy, **Esc** đóng và trả tiêu điểm về chỗ cũ. Lệnh vừa chạy từ bảng lệnh nằm đầu, ở nhóm **Vừa dùng**. Mỗi dòng ghi phím tắt của lệnh; lệnh đang khóa vẫn hiện, mờ đi, kèm lý do ("Khóa: chưa có gì để hoàn tác"). Lệnh cần chọn một thứ có một dòng cho mỗi lựa chọn (**Góc máy: Chân dung**, **Phát chiêu: Severing Note (E)**, **Mở workspace…: Workspace Kỹ năng VFX**, **Chọn mục: Qingxiao (Kiếm khách)**, và khi một việc dài đang chạy **Dừng việc đang chạy: Đo tất cả**, Studio v3 F2); lệnh chỉ dùng được từ nút của nó trong bảng (một ghi chú, một ảnh So sánh) ghi như vậy. Mã: `apps/studio/ui/palette.ts`; từ console `__studio.palette.open()`, `__studio.palette.find("do tat")`, và `__studio.palette.run("camera.shot#1")` chạy một dòng theo id mà `find` cho (cả dòng lựa chọn, kèm tham số của nó), xong khi lệnh xong (Studio v3 F1, bài quét dùng nó).
- Phím đánh (**E Q F Shift**, **R** là chiêu cuối, **WASD**, **T X B 4 V I Tab**, chuột trái trên khung hình) chỉ có tác dụng trong **Phòng tập** (xem dưới); ngoài đó chúng không làm gì. Trong Phòng tập **Esc** và **M** vẫn là của Studio. Phím **C** (bảng màu) không còn: từ R0 Qingxiao luôn giữ bảng màu của mình (Studio v3 W7).

### Lệnh từ console (`__studio` bản 3)

- `__studio.version` là `"3.0.0"`. Mọi thành viên bản 1 (`choose`, `fx`, `tl`, `notes`, `state`…) giữ nguyên, danh sách khóa ở `tests/contracts/studio-api.json`, trừ `safe`: bản 3 (Studio v3 F2) bỏ nó, khung viewport là `__studio.ui.viewport()`. Cách bỏ một thành viên: giữ bí danh một vòng, rồi tăng phiên bản chính và sửa file hợp đồng cùng commit. Mọi móc `data-*` và thành viên mà test và agent dùng, cùng các bước này, ở [studio-hooks.md](../development/studio-hooks.md); agent làm giao diện Studio đọc skill [studio-ui](../../.agents/skills/studio-ui/SKILL.md).
- `__studio.commands.list()` liệt kê mọi lệnh (id, tên, nhóm, phím, phạm vi); `__studio.commands.run("play.replay")`, `run("fx.play", "E")`, `run("ui.show", "dock:Hiệu năng")`. Mỗi nút trong Studio mang `data-cmd` là id lệnh của nó.
- `__studio.ui.list()` cho id của workspace (`ws:vfx`), tab ở bảng Thuộc tính (`tab:Ghi chú`), tab ở bảng dưới (`dock:Hiệu năng`), bảng và lớp nổi (`panel:inspector`, `panel:scene`); `__studio.ui.show(id)`, `__studio.ui.toggle(id)`. Tên trần cũng được (`show("Rig")`, `show("Phòng tập")`, `show("VFX")`). `list()` cho mọi workspace và mọi tab đang có, theo thứ tự của rail và hàng tab. Id của các ngăn cũ (`tab:Lab`, `tab:Cảnh`, `dock:Rig`…) đã bỏ ở Studio v3 F2: dùng `panel:dock`, `panel:scene`, `tab:Rig`.
- `__studio.ui.viewport()` là khung canvas, tức ô viewport (từ L9; trước đó lùi vào 12 px), một `DOMRect`. Các biến CSS `--vp-left`, `--vp-top`, `--vp-width`, `--vp-height` trên `<html>` là chính ô đó; canvas và HUD trận đấu xếp theo chúng.
- Lệnh của vỏ: `ws.show` (kèm id workspace), `panel.toggle` (kèm `browser`, `inspector` hoặc `dock`), `panels.toggle`, `region.next`, `region.prev`.
- `__studio.history.undo()`, `__studio.history.redo()` (Studio v2 L6) như Ctrl+Z và Ctrl+Shift+Z, trả `false` khi không còn gì; `__studio.history.list()` cho tên các việc ở hai ngăn, cũ trước. Lệnh: `history.undo`, `history.redo`.
- `__studio.snapshot()` (Studio v2 L7, `apps/studio/state.ts`) cho trạng thái của Studio thành một đối tượng `StudioState`: workspace, mục, sân, clip và thời điểm (giây), chiêu và bước cố định, tốc độ, Lặp, Tại chỗ, góc máy, camera, bảng màu, Bloom, độ nét, hình nộm, tab đang mở, uniform đang giữ. `__studio.restore(s)` đưa Studio về đó theo một thứ tự cố định (workspace, mục, sân, bảng màu, Bloom, độ nét, hình nộm, nguồn hiệu ứng, clip, tốc độ, Lặp, Tại chỗ, chiêu, góc máy, camera, tab, uniform) và trả `{ applied, skipped }`: phần đã áp và phần không áp được. `__studio.link()` cho địa chỉ mở Studio đúng chỗ đó (`__studio.link(s)` cho một trạng thái khác). Lệnh `link.copy` (nút liên kết ở thanh trên) chép địa chỉ đó.

## Liên kết sâu (Studio v2 L7)

Địa chỉ trên thanh trình duyệt đi theo Studio: đổi mục, clip, sân, tab hay dừng ở một frame thì địa chỉ đổi theo (bằng `history.replaceState`, không thêm vào lịch sử, nhiều nhất bốn lần một giây khi tua). Lúc clip hay chiêu đang chạy, địa chỉ không ghi thời điểm nên không đổi. Mở lại địa chỉ đó (hoặc gửi cho người khác) là về đúng chỗ. Ví dụ `?ws=vfx&item=qing&fx=E&step=30&arena=neutral-grid` mở Qingxiao ở workspace Kỹ năng VFX, chiêu E dừng ở bước 30 (nửa giây), trên sân chung.

| Tham số | Nghĩa |
|---|---|
| `?ws=vfx` | workspace: `character`, `animation`, `vfx`, `library`, `arena` |
| `?item=qing` | mục trong cây: `qing`, `hiyuki`, `xueli`, `suhsin`, `colossus`, `tacet`, `w:jian`… |
| `?arena=ink-wash-stage` | sân và nền: `neutral-grid` (sân chung, Sáng), `neutral-grid:dark` (Tối), `ink-wash-stage`, `legacy-game-arena`; ngoài Phòng tập chỉ nhận sân chung |
| `?clip=A1&t=0.4` | clip, dừng ở giây `t` |
| `?fx=E&step=30` | chiêu, dừng ở bước cố định 1/60 giây thứ `step` (không có `step`: phát chiêu) |
| `?src=lib:eclipse&room=eclipse` | nguồn hiệu ứng riêng và phòng thử của nó; `outcome`, `cancelAt`, `layers` (các lớp đang tắt, cách nhau bởi dấu phẩy), `rs` (trạng thái phòng, JSON) đi kèm |
| `?speed=0.5&loop=0&still=1` | tốc độ (1, 0.5, 0.25), Lặp, Tại chỗ |
| `?shot=portrait&cam=0.28,0.02,1` | góc máy (`full`, `portrait`, `back`) và camera: góc quay, góc ngẩng, độ zoom |
| `?pal=Glacio&bloom=0&q=75` | bảng màu (từ Studio v3 W7 chỉ còn để đọc liên kết cũ: không đổi gì), Bloom, độ nét (`auto`, `full`, `75`) |
| `?dummy=1` | hình nộm trước nhân vật |
| `?tab=Shader&dock=Hiệu năng` | tab đang mở ở bảng Thuộc tính và bảng dưới |
| `?held={...}` | uniform đang giữ ở tab Shader, JSON `"<vật liệu>\|<uniform>": giá trị` |
| `?seed=1` | dành cho A4 (hạt giống của bước cố định); hôm nay không áp |

Tham số trùng với lúc trang vừa mở (workspace Hoạt ảnh, lưới trung tính, tốc độ 1, Lặp bật…) được bỏ đi cho gọn. Các tham số khác trên địa chỉ (`?teamQA`, `?rate`) được giữ nguyên. HIYUKI và Tuyết Ly tải file lần đầu được chọn: địa chỉ chờ file vào rồi mới tới clip và thời điểm.

## Chọn mục (cây mục ở bảng Danh mục)

**Tạ Hồi Yến · Xie Huiyan v2** nằm trong **Nhân vật** của Studio Demo. Mở trực tiếp bằng `?project=studio-demo&ws=character&item=ta-hoi-yen`. Studio chỉ nạp VRM khi chọn nhân vật. Bản này có tư thế chữ T và 26 blendshape. Chọn **Vũ khí → Xuyên Vũ** (`?project=studio-demo&ws=character&item=w:xuyen-vu`) để xem katana và vỏ rời trên bàn xoay, kể cả khi máy chưa có VRM. Để xem thử kiếm trên tay phải, dùng `?project=studio-demo&ws=character&item=ta-hoi-yen&equip=xuyen-vu` sau khi nhập VRM. Bỏ `equip` để trở về tư thế chữ T.

Trong **Hoạt ảnh**, mở `?project=studio-demo&ws=animation&item=ta-hoi-yen`. Nhân vật tự cầm Xuyên Vũ và vào **Thế chờ**. Chọn **Chạy**, **Lướt tới**, từng nhát **Chém chéo**, **Chém ngược**, **Bổ kiếm** hoặc **Liên trảm · 3 nhát**. Tắt **Tại chỗ** để xem bước chạy và quãng lướt. Trở về **Nhân vật** để xem lại tư thế tĩnh.

Trên máy mới, mở **Dự án**, nhập `Xie-Huiyan-v2.vrm` đã duyệt, lưu rồi chọn **Tạ Hồi Yến**. Studio nhận bản đã lưu theo SHA-256, kể cả khi đã đổi nhãn. Nếu thiếu tệp, xem [cách cài model](../production/assets.md).

- **Tìm mục…:** gõ không dấu cũng được; **Enter** chọn mục khớp đầu tiên, **Esc** xoá ô tìm.
- Đi bằng bàn phím: xem **Trong cây mục** ở phần Phím tắt.
- Bấm tên nhóm để gập hoặc mở; trình duyệt nhớ nhóm nào đang gập.
- Số đỏ cạnh một mục là số ghi chú chưa xong của mục đó.
- **Nhân vật** gồm Qingxiao và **HIYUKI** (avatar VRM làm bằng Charakuru, `apps/studio/avatar.ts`). HIYUKI đứng trên đĩa sàn riêng. Trong **Studio Demo → HIYUKI → Hoạt ảnh → Di chuyển**, chọn **Đi bộ** (`walk`, 11,20 s, 14,92 m), **Chạy nhẹ** (`jog`, 2,80 s, 6,32 m) hoặc **Đi bộ → Chạy nhẹ → Đi bộ** (`walk_jog`, 6,53 s, 11,29 m). Mỗi clip có thể tua từng khung ở 60 Hz. Bật **Tại chỗ** để soi chân, tắt để theo quãng tiến và bật **Lặp** để xem lại từ đầu. Đoạn chuyển có sẵn hai chiều trong một clip. Xem [phép đo và giới hạn](../planning/gait-motion.md). Tệp `public/assets/hiyuki/HIYUKI.glb` nằm ngoài git, dựng lại theo [assets.md](../production/assets.md).
- **Boss:**
  - Suhsin;
  - Suhsin dạng khổng lồ;
  - Tacet Construct.
- **Vũ khí:** **Kiếm linh** (kiếm cầm tay của Qingxiao, `packages/animation/sword-rig.ts`) và **Đại kiếm Thiên Sương** (thanh kiếm cắm xuống trong chiêu R, `packages/vfx/tsvk/heaven.ts`), cả hai dựng bằng code và chép từ cảnh của game. File kiếm cũ, kiếm bay cũ của Qingxiao và lưỡi hái đã bỏ khỏi danh sách ngày 2026-12-18.

## Camera (đầu hàng transport)

- Nhân vật luôn nằm giữa ô viewport. Thu bảng Thuộc tính, mở bảng dưới hay kéo một mép thì khung hình dời theo ô. Lớp nổi (Cảnh, Âm thanh) không dời gì.
- **Toàn thân**, **Chân dung**, **Phía sau** (hàng hẹp hơn 860 px thì ghi **Thân**, **Mặt**, **Sau**):
  - với boss, khung hình theo cỡ của boss;
  - với vũ khí, "Chân dung" là cận chuôi.
- **Kéo chuột** để xoay, **cuộn** để zoom.
- **Xoay** (biểu tượng mũi tên vòng) để tự quay vòng.

## Hoạt ảnh (workspace; clip ở bảng Danh mục)

- Danh sách clip của mục đang chọn nằm dưới cây mục, xếp theo nhóm, có ô tìm.
  - Chọn một clip để tua và xem tư thế từng khung hình.
  - Tacet Construct không có clip, nên "clip" của nó là hai đòn trên đồng hồ trận: `Strike_Parry` (vàng) và `Strike_Dodge` (đỏ).
- Thanh thời gian (cùng hàng transport với camera; hàng hẹp hơn 1040 px thì Xoay, Lặp và Tại chỗ chỉ còn biểu tượng):
  - nút chạy (tam giác) hoặc dừng (hai vạch) để chạy hoặc dừng;
  - hai nút bước (tam giác có vạch đứng, khác hẳn nút chạy) hoặc phím ← → để bước 1 frame, **[ ]** hoặc **, .** để bước 10 frame, **Home End** về frame đầu, frame cuối, **R** phát lại;
  - kéo để tua;
  - vạch dưới thanh: cam là lúc trúng đòn, dải xanh là lúc vung vũ khí. Bấm vạch để nhảy tới đó. Clip của Suhsin không có dữ liệu trúng đòn nên không có vạch;
  - tốc độ 1x, ½, ¼;
  - **Lặp** để phát lặp lại;
  - **Tại chỗ** để giữ nhân vật đứng yên, tắt đi để thấy nhân vật di chuyển theo clip.;
  - vạch của luật chơi: dải đỏ dưới mỗi lần trúng đòn là thời gian hit-stop, cột xanh lá là lúc đòn sau được phép bắt đầu (hủy đòn). Lấy từ dữ liệu clip của Qingxiao.
  - Chiêu R của Qingxiao (`Billows_Beneath_Heaven`) có thêm bốn cột tím đánh số trên thanh: 1 ra tay, 2 dàn kiếm, 3 lao xuống, 4 va chạm (rê chuột để xem tên), lấy từ mốc hiệu ứng của clip.
- **Số frame theo tốc độ gốc của clip** (Studio v2 L5): mỗi clip có tốc độ riêng (`Clip.fps`, mặc định 30). Clip 60 fps thì ô thời gian, số frame trong danh sách clip, phím ← → và bước của thanh thời gian đi theo 1/60 s; clip 30 fps theo 1/30 s. Từ Studio v2 A3, clip không tự ghi tốc độ thì lấy bước trung vị giữa các khóa của nó trong GLB mà game phát (Qingxiao: `public/assets/qingxiao/qingxiao.glb`; Suhsin: `boss_fox.glb`, `boss_fox_colossal.glb`): cả 47 clip của Qingxiao và mọi clip của hai dạng Suhsin là 60 fps (đòn của con rối Tacet vẫn 30). File đọc một lần khi chọn mục, chỉ phần clip; trong lúc chờ, danh sách tạm tính 30 fps.
- **Tab Dòng thời gian** ở bảng dưới (workspace Hoạt ảnh và Kỹ năng VFX): mỗi loại mốc một làn có tên (Trúng đòn, Vung, Hit-stop, Hủy đòn, Cắt máy, Ghi chú; thêm làn Nhịp cho chiêu có nhịp), mỗi loại một hình riêng (thoi, dải, dải sọc, tam giác, vạch đứng, chấm tròn), trên thước đo giây và frame. Bấm một mốc để tới đó. Dưới các làn là bảng mốc: mỗi mốc một hàng (frame, giây, chi tiết như độ dài hit-stop), bấm tên mốc để tới đó; hàng của mốc vừa tới được tô sáng. **Ctrl+→**, **Ctrl+←** đi qua từng mốc theo thứ tự, kể cả hai mốc cùng một frame.
  - Hai làn chỉ hiện khi có mốc (Studio v2 A3): **Khóa chân**, các lần chân chạm đất mà dấu khóa chân đo được (tab Soi clip), và **Khóa khai báo**, các lần chạm đất clip tự khai (`footLocks` của Qingxiao), để so hai thứ với nhau. Chân trái nằm nửa trên của làn, màu xanh dương; chân phải nửa dưới, màu cam, viền đứt.

## Soi clip (tab ở bảng Thuộc tính, workspace Hoạt ảnh; Studio v2 A3)

Mọi thứ ở đây chạy trên clip đang ở thanh thời gian. Mã: `apps/studio/inspect.ts`.

- **Dấu xương:** bật **Dấu xương** để vẽ đường đi của tối đa 6 xương, mỗi frame một dấu chéo nhỏ, mỗi xương một màu (chấm màu cạnh tên). Lần đầu bật, Studio chọn hai bàn tay, mũi vũ khí nếu xương có trong bộ xương thân, và đầu. Chọn xương ở ô **Xương** rồi bấm **Thêm**; bấm **×** cạnh tên để bỏ. Dấu đầy dần khi clip chạy hết một vòng (tắt **Tại chỗ** thì mỗi vòng mới vẽ lại từ đầu).
- **Dấu khóa chân:** bật **Khóa chân** để vẽ một vòng trên sàn ở mỗi lần chân chạm đất, theo luật khóa chân của game (cách điểm thấp nhất của chân dưới 2,5 cm, lên xuống chậm hơn 0,3 m/s; cùng mã với tab Chuyển động). Màu theo độ trượt khi chạm đất, đã trừ tốc độ chung của hai chân như cột Trượt của tab Chuyển động: xanh dưới 1 cm, vàng dưới 3 cm, đỏ từ 3 cm. **Lấy mọi frame** tua qua từng frame một lần (có thanh tiến độ và nút Dừng ở bảng dưới) để dấu đủ mọi frame mà không phải chờ clip chạy. Khi đủ mọi frame, bảng dưới nút ghi từng lần chạm đất (chân, frame đầu, frame cuối, trượt) và làn **Khóa chân** của tab Dòng thời gian hiện các lần đó.
- **Gắn nhanh:** chọn **Nguồn** (một file GLB của sổ nhân vật, `xiao-performance.glb` của Qingxiao, hoặc **Tệp trên máy này…**), chọn **Clip**, bấm **Gắn**. Clip được khớp vào bộ xương của mục đang ở trên sân theo tên xương; dưới 90 % xương khớp, hoặc thiếu xương gốc, thì Studio không gắn và ghi lý do cùng tên các xương thiếu. Clip gắn chạy trên một bộ trộn hoạt ảnh riêng của Studio; đồng hồ của game đứng yên trong lúc đó, còn thanh thời gian (chạy, dừng, tua, từng frame, Lặp, tốc độ) điều khiển clip gắn. **Bỏ gắn** (hoặc **Ctrl+Z**) trả lại clip và tư thế trước khi gắn; chọn clip khác hay mục khác cũng bỏ gắn. Không có bộ chuyển hoạt ảnh giữa hai bộ xương khác nhau: clip chỉ chạy đúng khi tên xương trùng. Với Qingxiao, clip gắn vào thân Frostblade đang hiện (rig cũ ẩn của cô chỉ giữ đồng hồ clip, không lái từng xương của thân).
- Bật tắt dấu, thêm bớt xương, gắn và bỏ gắn đều hoàn tác được (**Ctrl+Z**).
- Lệnh: `anim.markers.bones`, `anim.markers.feet`, `anim.markers.add`, `anim.markers.remove`, `anim.markers.bake`, `anim.attach`, `anim.detach`. Từ console: `__studio.inspect.clips()` (mọi clip của mục với `fps` và `frames`), `ready()` (chờ tốc độ clip của mục), `play(id, { loop, speed })`, `pause()`, `frame(n?)`, `markers({ bones, feet })`, `bake()`, `locks()`, `sources()`, `load(nguồn hoặc File)`, `attach(clip, mục)`, `detach()`, `report()`. Kiểm tra: `node tests/studio-workshops.mjs <build> inspect`.

## Kỹ năng VFX (workspace; chiêu ở bảng Danh mục)

### HIYUKI

Chọn **HIYUKI → Kỹ năng VFX** và gõ tên có dấu hoặc không dấu. Nhóm **Chiêu hoàn chỉnh** gồm 13 bản, kể cả các biến thể, Iai, [ba chiêu kiếm R1](../production/character/hiyuki/r1.md), Lôi Trảm R3 và Thủy Trảm R2. Các nhóm còn lại chứa động tác chiến đấu và đoạn con. Cả danh sách có 105 mục. Chọn **Toàn thân** để theo máy quay của chiêu, **Góc rộng** để so quỹ đạo. Dùng thanh thời gian để tua và xem từng nhát. Các chiêu trình diễn này chưa gán sát thương hoặc phím mới trong Phòng tập.

Để xem Thủy Trảm ở giây 11, mở `/?ws=vfx&item=hiyuki&clip=Hiyuki_Water&t=11`. Đổi thành `/?ws=vfx&item=hiyuki&clip=Hiyuki_Lightning&t=2.65` để xem Lôi Trảm. Khi đã có GLB và bản phối WAV trong hai thư mục dựng R3 và R2, chạy `node pipelines/hiyuki-twin/elements-pack.mjs` để đóng gói lại chuyển động, quỹ đạo kiếm và âm thanh. Kiểm tra bằng `node tests/hiyuki-twin.mjs` và `node tests/studio-vfx-catalog.mjs`.

### Chiêu trong trận

- Danh sách chiêu nằm dưới cây mục. Mỗi dòng là một chiêu. Bấm để phát đúng chiêu đó bằng input của game; hồi chiêu và năng lượng được nạp sẵn. Mỗi lần bấm là chiêu đầu của một trận mới: hình nộm đứng yên, thanh choáng đầy.
- Qingxiao có thêm **Đánh trên không 1→3** (bay rồi chuột trái ba lần, đòn thứ ba là nhát bổ xuống), **Plunge** (Space khi đang bay) và **Heaven's Reckoning** (đòn thứ năm sau chuỗi Ephemeral). Đỡ đòn chưa có dòng: cần đòn của địch.
- **½ ¼** trên mỗi dòng: phát chiêu đó ở tốc độ chậm; bấm lần nữa để về 1x.
- Bấm nút lặp (hai mũi tên vòng) để lặp chiêu. Bấm lần nữa hoặc chọn chiêu khác để dừng lặp.
- **Phát lại:** phát lại chiêu vừa xem.
- **Hình nộm:** đặt Tacet Construct trước mặt làm hình nộm (không đánh trả, không gục). Camera chuyển sang góc ba phần tư để thấy cả hai.
  - Các dòng cần mục tiêu ("Chuỗi Ephemeral") tự đặt hình nộm ra, rồi cất đi khi bạn bấm dòng khác.
- **Ra sân (Concerto đầy):** đòn ra sân của Qingxiao (`Intro_Tonality_Shift`), phát như một chiêu riêng, không đổi nhân vật.
- **Boss:** đòn thật của Suhsin cùng VFX của chúng; hai đòn của Tacet Construct.
- **Vũ khí:** nút "Trên tay…" chuyển sang nhân vật dùng vũ khí đó và phát chiêu.
- Nút bật/tắt Bloom nằm ở lớp nổi **Cảnh**.

### Tab Kỹ năng (bảng Thuộc tính; Studio v2 A4)

Mỗi chiêu của game là một nguồn hiệu ứng có lớp. Mã: `apps/studio/vfx/layers.ts`, `skill.ts`, `preset.ts`.

- **Lớp** (cũng là các ô đánh dấu dưới tên nguồn ở bảng Danh mục; lệnh `skill.layer`, `vfx.layer`):
  - **Kiếm**: thân kiếm vẽ bằng `BladeStyleConfig` (`packages/vfx/blade-style.ts`).
  - **Rig kiếm**: rig kiếm của Thanh Tiêu (`packages/animation/sword-rig.ts`) và vệt sau mũi kiếm.
  - **Vệt**: dải vệt lưỡi kiếm của `effects()` (`packages/vfx/fx.ts`).
  - **Sóng xung kích**: vòng và vòm theo bảng tên `SHOCK` trong `layers.ts`: `fx_ring` (`packages/vfx/fx.ts`), `havoc_ripples` (`projects/studio-demo/content/vfx/havoc.ts`), hình `vfx_shockwave_ring` và `vfx_shockwave_dome` của bộ va chạm (`packages/vfx/impact.ts`).
  - **Rung camera**: tắt thì `studioCtl.shake` là 0. **Hệ số rung** (lệnh `skill.gain`) chính là ô **Rung camera** của tab Kiểm thử.
  - **Uniform …**: mỗi giá trị đang giữ ở tab Shader. Tắt thì trả giá trị đó cho game.
- Lớp tắt chỉ bị ẩn lúc vẽ: ẩn trong `onBeforeRender` của cảnh, hiện lại trong `onAfterRender`. Trạng thái của game không đổi, material không đổi, chiêu vẫn chạy tiếp.
- Chưa ẩn được méo màn hình của sóng xung kích (lượt hậu kỳ của `packages/renderer/render.ts`).
- **Kiếm**: ink và qi (ba số r g b, có thể quá 1) và erosion của `BladeStyleConfig`, ghi thẳng vào uniform. **uProgress rig kiếm** giữ `style.uProgress` qua `hold()` của tab Shader (lệnh `skill.hold`). Nút ↺ trả giá trị cho game.
- **Seed** (lệnh `skill.seed`): seed của `Math.random` khi chạy bước cố định (so hai lần chạy, về khung N, mốc), mặc định `0x9e3779b9` (2654435769). Seed khác mặc định đi vào liên kết (`seed=`) và `__studio.snapshot()`.
- **Đường tốc độ** (lệnh `skill.ramp`, `skill.rampReset`):
  - Có 2 đến 8 điểm `t:rate`, nối thẳng. `t` đi từ 0 đến 1 trên độ dài chiêu (số khung của nguồn). `rate` từ 0,05 đến 4.
  - Kéo điểm trên ô vẽ. Bấm chỗ trống để thêm điểm, bấm đúp điểm giữa để bỏ. Cũng có thể gõ các điểm vào ô chữ rồi Enter.
  - Thời gian thật: thời gian của khung nhân với rate. Bước cố định: đường được quy thành số bước 1/60 s mỗi khung, nên hai lượt chạy giống nhau.
  - Dòng bên cạnh ghi số khung chiêu sẽ chạy.
- **Preset**:
  - **Lưu preset** (lệnh `skill.savePreset`) lưu `SkillPreset` phiên bản 1 vào trình duyệt (`studio-demo:studio_skill_presets_v1`, theo dự án). Preset lưu nguồn, seed, đường tốc độ, lớp và hệ số rung, màu kiếm, uniform đang giữ. Preset cũ của tab Shader (`studio-demo:studio_shader_presets_v1`) hiện với đuôi "(shader)".
  - **Lưu tệp** (`skill.download`) tải preset hiện tại thành JSON.
  - **Mở tệp** (`skill.open`) kiểm tệp bằng `validate()`. Phiên bản khác 1 hay giá trị sai thì từ chối, nói lý do và không đổi gì.
  - Áp hay mở preset là một bước hoàn tác. Gói QA của tab Kiểm thử mang preset hiện tại theo.
- Từ console, `__studio.skill`:
  - Đọc và đặt: `current()`, `layers()`, `setLayer(id, on)`, `blade()`, `hold(p)`, `seed(n)`, `ramp()`, `setRamp(điểm)`, `names()` (bảng tên kèm `found`), `open(json)`.
  - Kiểm: `runs(chiêu, khung, [seed1, seed2])` so ảnh của hai seed. `measure(chiêu)` cho số khung đường tốc độ chạy và số tính trước.
- Kiểm tra: `node tests/studio-workshops.mjs <build> skill`.

## Thư viện VFX

Mở `/?ws=library` và tìm theo tên phòng hoặc chủ đề. Bấm tên để mở phòng; bảng của phòng hiện ngay trên danh sách, trong **Thư viện VFX** (Studio v3 W6: phòng thuộc workspace này, mở phòng từ đâu cũng về đây, sang workspace khác thì phòng đóng). Chọn **Đóng phòng** để về sân. Phòng **Huyết Hoa** có 10 mẫu dùng chung bộ dựng. Chọn mẫu, bấm **Khung chính**, kéo chuột để xoay hoặc bấm **Góc gốc**. Thử bật tắt **Quầng sáng** và **Lưới sàn** để kiểm tra hình.

Danh mục cũng có **Bàn phối**, **Mẫu vật liệu** (66 mẫu), **Eclipse 13s**, **Crystal Prism Slash** và **Crimson Starburst Leap**. Nút **98 hiệu ứng tham khảo** mở lưới thẻ ở bảng dưới. Các tệp tham khảo của 00GameDevs cho lưới thẻ và phòng vật liệu được phục vụ qua máy chủ dev hoặc preview.

Phòng thử đứng trên sân chung (Studio v3 N2, `apps/studio/vfx/labhost.ts`): phông, sàn và lưới của `apps/studio/stagekit/`, vẽ qua `look` (màu, viền tối và ACES của khung chính) nên góc khung phòng trùng cảnh chính ở cả Tối và Sáng; không phòng nào còn phông, sương hay sàn riêng. Ô **Sân** trong bảng của phòng đổi **Tối** (mặc định, để quầng sáng đọc rõ) và **Sáng**; Studio nhớ lựa chọn cho các phòng sau. **Bàn phối** và **Long Ấn** chỉ hiện bầu trời của chiêu khi lớp thế giới đang chạy. Mẫu vật liệu dạng vật đứng trên sàn; mẫu shader chỉ lấy màu phông ở giữa khung làm nền trơn. **Tứ Linh** giữ bộ sân và lớp chỉnh màu của thư viện (vẽ đè góc khung). Giữ cảnh dựng sẵn của thư viện đóng băng: cảnh **Nhật thực** của phòng Nhật thực (cảnh **Quỹ đạo lam** đứng trên sân) và ba phòng phim. So nội dung với lab đóng băng: `node tests/vfx-rooms-frozen.mjs <build>` bật chế độ so sánh `__studio.vfx.frozen(true)`, mỗi phòng mặc lại phông của lab cũ (`apps/studio/vfx/frozen.ts`) nên hai ảnh chỉ khác ở nội dung.

### 98 thẻ tham khảo (Studio v2 V4)

- Bảng dưới của workspace **Thư viện VFX** có tab **Thư viện**: 98 hiệu ứng tham khảo của 00GameDevs (MIT, `vendor/00gamedevs/`), mỗi thẻ một ảnh nhỏ, tên tiếng Việt, tên gốc, nhóm, thời lượng và nhãn "Tham khảo". Sân và nhân vật vẫn ở phía trên trong lúc lưới mở. Lưới chỉ dựng các hàng đang thấy; mũi tên, **Home**, **End** di chuyển, **Enter** chọn.
- Ô tìm không cần dấu ("hoa than kiem" ra Hỏa thần kiếm); mười nút nhóm lọc theo nhóm của thư viện cũ. Lưới chỉ tải một ảnh: atlas `vendor/thumbs/00gamedevs.webp` (dưới 1,5 MB, kèm `vendor/thumbs/thumbs.json`), do `node tools/studio/vfx-thumbs.mjs <build>` chụp lại khi file hiệu ứng đổi (trong `tools/test/locked.sh`).
- Chọn một thẻ thì tải đúng file của nó và xem trong khung phòng (bản trung thực: không tone mapping, không bloom). Khung phòng đứng trên sân chung (Studio v3 N3) thay cho lưới tối và nền phẳng của gallery; ô **Sân** đổi Tối (mặc định) và Sáng như ở các phòng khác, riêng `comic-ink-arcs` (nét mực đậm, gallery cho nền giấy kem) luôn ở Sáng. Tab **Hiệu ứng** ở bảng Thuộc tính ghi giấy phép "MIT · © 2026 00GameDevs", trang gốc, 12 ký tự đầu của sha256, three của nhà cung cấp so với của dự án, và chi phí riêng đo trong khung phòng. Không có nút gắn vào bộ chiêu hay tạo hồ sơ: đây là tài liệu tham khảo.
- **Đặt vào cảnh** chỉ có với hiệu ứng trong `tools/studio/vfx-scene-ok.json` (do `tests/vfx-vendor-all.mjs` ghi: sau `warm()` lượt phát thứ hai không link program nào, số đèn của cảnh không đổi). Nút đóng khung phòng và tạo một bản của hiệu ứng trong cảnh Studio, mọi đèn của nó bị ẩn. Điểm neo: **Vị trí nhân vật**, **Mũi kiếm**, **Chuôi** (Qingxiao: chuôi kiếm dựng bằng code) hoặc **Điểm gắn** (xương tay, vũ khí, điểm gắn của rig), cộng độ lệch và tỉ lệ; vị trí đọc lại mỗi khung lúc vẽ, hiệu ứng phát theo thời gian của clip đang chọn. Trong cảnh nó đi qua ACES và bloom nên màu khác khung phòng.
- Chi phí riêng của một hiệu ứng (`__studio.vfx.cost()`): cùng khung được vẽ hai lượt, ẩn rồi hiện gốc của nó; báo số lệnh vẽ, tam giác và program nó dùng. Chiêu của game (nguồn live) không có gốc riêng: số là của cả khung hình.
- Kiểm tra: `node tests/vfx-library.mjs <build>` (xem `docs/development/testing.md`).

## Ghi chú cho tôi sửa

1. Bấm **Ghi chú** (biểu tượng bút, ở thanh trên; số đỏ là số ghi chú chưa xong) hoặc phím **N**. Hình dừng lại và ô viewport được chụp.
2. Khoanh chỗ cần sửa bằng chuột, gõ nội dung, rồi bấm **Ctrl+Enter** để lưu.
3. Ghi chú trên khung hình lưu vào thư mục annotations của studio-demo trong AAA_HOME, gồm ảnh, mục, clip, frame cùng tốc độ khung của clip (`fps`; ghi chú cũ không có thì đọc là 30) và góc camera.
   - Trên thanh thời gian có dấu đỏ ở frame đã ghi chú.
   - Danh sách ghi chú là tab **Ghi chú** ở bảng Thuộc tính, có ở mọi workspace. Bấm một ghi chú trong danh sách để quay lại đúng chỗ đó.
   - Từ Studio v2 L7, ghi chú còn lưu cả trạng thái của Studio (`state`, như `__studio.snapshot()`): bấm vào ghi chú là về đúng mục, clip, frame, sân, camera, tab như lúc viết. Ghi chú viết trước đó vẫn quay lại theo cách cũ. Nút **Sao chép liên kết** trên mỗi ghi chú chép địa chỉ mở Studio đúng chỗ ghi chú đó.
   - Danh sách mở ra ở bộ lọc **Chưa xong**. Bấm **Tất cả** để xem cả ghi chú đã đóng, hoặc một trạng thái (Mới, Đang sửa, Chờ bạn xem, Mở lại, Xong) để lọc riêng. Số bên cạnh là số ghi chú.
4. Khi tôi sửa xong, ghi chú chuyển sang "Đã sửa". Bạn bấm **OK** để đóng, hoặc **Chưa được** để mở lại.
5. Ghi chú viết cho một mục đã bỏ khỏi Studio (ví dụ nhân vật đã gỡ ngày 2026-12-20) nằm dưới tiêu đề **Mục đã bỏ khỏi Studio**. Bấm vào nó không đưa đi đâu; bấm **Đóng ghi chú** để đóng.

## Lớp nổi Cảnh và Âm thanh

- **Cảnh** (nút hình bức ảnh ở cuối hàng transport): chỉ việc của sân: hai nút **Sáng** và **Tối** của sân chung, Bloom, độ nét, **Giảm chớp** (giảm nửa vùng trắng và chớp màn hình, nhớ theo trình duyệt). Các nút trận đấu và hàng phông thử ở bảng Danh mục của Phòng tập (Studio v3 W7, xem phần Phòng tập).
- **Sân chung** (Studio v3 N1, `apps/studio/stagekit/`): mọi mục trong cây (nhân vật, boss, vũ khí) mở trên cùng một sân: phông cong liền màu xám trung tính, sàn đĩa tối có lưới mờ không dùng đèn (vạch mảnh mỗi 0,5 m, vạch đậm mỗi 1 m) và bóng nhân vật, bộ đèn cố định, không sương, không bầu trời. Hai chế độ: **Sáng** (phông xám) và **Tối** (phông gần đen, cùng sàn và lưới), đổi ở lớp nổi Cảnh, mỗi workspace nhớ chế độ của nó (Thư viện VFX mở ở Tối lần đầu). Vũ khí đứng trên bàn xoay; **Xoay** khi đang xem vũ khí thì bàn xoay quay, camera đứng yên. Màu của sân là token `--st-stage-*` trong `apps/studio/styles/tokens.css`, cùng giá trị với `apps/studio/stagekit/palette.ts`.
  - **Renderer riêng** (Studio v3 N3): khung 3D của Xưởng Charakuru và khung phòng của Thư viện VFX vẽ bằng renderer của riêng chúng, không có chuỗi hậu kỳ của cảnh chính (chỉnh màu, tối bốn góc, ACES). `apps/studio/stagekit/look.ts` cho chúng cùng sân với chuỗi đó vẽ sẵn trong phông và sàn (chỉ cho sân, nhân vật và hiệu ứng giữ cách vẽ của mình), nên bốn góc khung đọc như cảnh chính: `node tests/studio-stagekit.mjs <build>` (phần 6, khung phòng) và `node tests/studio-stagekit-vrm.mjs` (máy dev, xưởng) so trong 2 mức (xưởng: 6 mức, vì từ W3 khung 3D ở màn đầu là một dải thấp, góc sàn bắt vạch lưới ở chỗ khác). Các phòng thử của N2 dùng phông và sàn của sân nhưng chưa vẽ chuỗi đó, nên góc của chúng chưa khớp cảnh chính trong 2 mức; bật cho chúng là tùy chọn `look` của `ctx.stage.dress()` (`apps/studio/vfx/labhost.ts`).
  - **Ngoài phạm vi:** các viewer HIYUKI mở ngoài trang Studio (`pipelines/hiyuki-combat/viewer.mjs`, `pipelines/hiyuki-lightning/viewer.mjs`, `pipelines/hiyuki-twin/viewer.mjs`, `pipelines/hiyuki-water/viewer.mjs`) là công cụ dev và giữ phông riêng.
- **Phông thử của Phòng tập** (Studio v2 A1, `apps/studio/arenas/`): ba nút có gợi ý phím ở bảng Danh mục của Phòng tập, bấm **1 2 3** cũng được; chỉ chạy trong workspace Phòng tập. Rời Phòng tập thì về sân chung; vào lại thì Phòng tập nhớ phông đã chọn.
  - **Sân chung** (1): như trên.
  - **Sân thủy mặc** (2): giấy dó phía sau, một vòng núi vẽ mực quanh sân, sàn giấy có vũng mực và nét ensō chỗ nhân vật đứng, một dải sương. Mọi texture vẽ bằng canvas trong mã (`apps/studio/arenas/ink-wash-stage/index.ts`), không có file nào trong `public/`.
  - **Đấu trường cũ** (3): sân Torii của game, có HUD trận đấu.
  - Một bộ đèn cố định cho cả ba sân và giá vũ khí (`packages/core/lights.ts`): đèn fill của phông và đèn của giá vũ khí có trong cảnh từ trước lúc khởi động, chỉ được làm mờ (160 ms khi đổi sân; giá vũ khí 2.2 khi có vũ khí, 0 khi không). Ba sân và các vũ khí trên giá được biên dịch một lần lúc Studio mở, nên đổi sân hay mở giá vũ khí không biên dịch shader nào.
  - Ba sân dùng chung đầu dò môi trường nướng từ sân Torii (`packages/renderer/world.ts`): phản chiếu trên lưới và trên thép mang màu Torii. Giữ như vậy để ảnh mốc so được với trước.
  - Ghi chú nhớ sân: ghi chú cũ có `backdrop: "studio"` mở sân chung ở chế độ Sáng, `"arena"` mở Đấu trường cũ; ghi chú mới ghi thêm `neutral-grid:dark` hoặc `ink-wash-stage`.
  - Từ console: `__studio.arena()` cho sân, nền, số đèn theo loại, độ sáng từng đèn, số shader program và `warm` (đã biên dịch xong); `__studio.arena("ink-wash-stage")` đổi sân (nhận cả `studio`, `arena`); `__studio.arena.draws()` đếm lệnh vẽ của sân trống. `__studio.backdrop("studio" | "arena")` vẫn chạy. Hai hàm này là móc cho test, đổi được sân ở mọi workspace. `__studio.stage()` (N1) cho sân, chế độ, chỗ đặt sàn, bàn xoay, số vật của sân cũ đang hiện và bảng màu.
- **Âm thanh** (nút thanh trượt cạnh loa): bảng mix âm (Master, SFX). Phím M hoặc nút loa ở thanh trên (`#mute`, góc phải) tắt tiếng; nút này gắn lúc trang khởi động (`packages/core/audio-ui.ts`), nằm ngoài HUD nên vẫn hiện ở cả bảy workspace và trong Phòng tập.

## Phòng tập (điều khiển trực tiếp)

- Mở workspace **Phòng tập** (**Alt+7**) rồi bấm **Điều khiển trực tiếp** ở bảng Danh mục hay ở chân viewport; hoặc mở `/?practice`. Bàn phím, chuột và camera chuyển cho trận đấu: đánh, né, chạy và dùng **R** cho chiêu cuối của Qingxiao. Bảng Danh mục, Thuộc tính, bảng dưới và thanh thời gian thu lại, rail chuyển sang Phòng tập; thanh trên với nút tắt tiếng vẫn ở đó.
- **Tạ Hồi Yến** cần [VRM đã lưu](../production/assets.md). Mở thẳng bằng `?project=studio-demo&practice&item=ta-hoi-yen`. Dùng **WASD** để chạy, **Shift** hoặc chuột phải để lướt theo hướng di chuyển. Bấm chuột trái một lần để chém, bấm tiếp trong nhát hiện tại để nối nhát sau hoặc giữ để đánh đủ ba nhát. Có thể lướt khi qua mốc hủy đòn và bấm chém trong lúc lướt để vào combo khi tiếp đất.
- Sát thương cơ bản của **Chém chéo**, **Chém ngược**, **Bổ kiếm** lần lượt là 900, 1.100 và 1.800. Chém hụt không gây sát thương. Khi đối thủ vỡ thanh chống chịu, sát thương tăng 42%. **HUD trận đấu** hiển thị sát thương từng nhát và tổng chuỗi. Nhấn **X** để đặt lại.
- Lúc vào: chiêu đang lặp dừng, tốc độ về 1x, Lặp và Tại chỗ tắt, nhân vật đứng sạch ở chỗ cũ. Mục là boss hay vũ khí thì Qingxiao lên thay.
- Hàng transport lúc này chọn đối thủ: **Hình nộm** (Tacet Construct đứng trước mặt, không đánh trả, không gục), **Tacet đánh trả**, **Suhsin**.
- **Bảng Danh mục của Phòng tập** (Studio v3 W7, `apps/studio/arenas/practice-panel.ts`), thay cho cây mục: **Đấu sĩ** (chọn **Lên sân** bên cạnh Qingxiao hoặc Tạ Hồi Yến) và nút **Điều khiển trực tiếp**; **Đối thủ** (cùng ba lựa chọn, chọn trước khi vào và được giữ: lúc vào trận đấu gặp đúng đối thủ đó; Suhsin chỉ hiện khi trang đã nạp cô, lệnh `practice.opponent`); **Trận đấu**: **Cho boss đánh** (bật, tắt đòn của boss, phím T khi đang điều khiển), **Đặt lại trận đấu** (phím X), công tắc **HUD trận đấu** (thanh máu, chiêu, thông báo trên khung hình; tắt thì HUD rời trang, cả lúc đang điều khiển; nhớ theo dự án trong trình duyệt, khóa `studio-demo:vesper_studio_practice_v1`, lệnh `practice.hud`); **Phông thử** (ba sân, phím 1 2 3). Trận đấu nạp khi workspace mở (Studio v3 B2), sau màn che; các nút chạy cả trước khi nó nạp xong (đối thủ được giữ tới lúc vào).
- **Esc** hoặc **Thoát điều khiển**: trả lại đúng mục, clip, thời điểm, tốc độ, Lặp, Tại chỗ, chiêu đang lặp, góc camera, workspace và các bảng lúc trước. Từ Studio v2 L7 lúc vào là `__studio.snapshot()`, lúc ra là `__studio.restore()` (cộng chỗ đứng của nhân vật và chiêu đang lặp, hai thứ trạng thái không ghi).
- Mã của Phòng tập (`apps/studio/arenas/legacy-game-arena/fight/practice.ts`) chỉ tải ở lần vào đầu (dưới 8 KB). Cờ điều khiển: `apps/studio/arenas/mode.ts`.
- Từ console: `__studio.practice.enter()`, `__studio.practice.leave()`, `__studio.practice.captured`, `__studio.practice.on(fn)`.

## Kiểm thử (tab ở bảng Thuộc tính của workspace Phòng tập, Studio v2 A5)

Mã: `apps/studio/qa.ts`, `apps/studio/perfhud.ts`; ghi file qua `tools/vite-studio-qa.ts`.

- **Hit-stop** (lệnh `arena.hitstop`): tắt thì trúng đòn không làm trận đấu dừng chút nào (`studioCtl.stop` trong `fight/studio-ctl.ts`; `tick()` của `fight/runtime.ts` bỏ phần dừng mà đòn đặt). **Rung camera** (lệnh `arena.shake`, 0 tới 1): hệ số nhân vào hai cú giật màn hình, độ rung `trauma` và cú giật ống kính khi trúng đòn (`studioCtl.shake`, `packages/core/camera-rig.ts`). Hai nút **Hit-stop** và **Rung** cũng nằm cạnh nút **Hình nộm** ở đầu danh sách chiêu. Mỗi lần đổi là một bước hoàn tác; tải lại trang thì về bật và 1.
- **Chụp ảnh** (**P**, lệnh `qa.shot`): một PNG đúng cỡ bộ đệm vẽ của khung hình (khung của phòng VFX khi phòng đang mở), đọc ngay sau lần vẽ, chỉ khi bấm. Tên `<mục>-<clip>-f<frame>.png`, frame theo tốc độ gốc của clip.
- **Chuỗi frame** (lệnh `qa.sequence`, ô số bên cạnh, tối đa 240): phát lại chiêu vừa xem ở danh sách chiêu (không có thì clip đang chọn, từ đầu) theo bước cố định 1/60 s, dừng sau mỗi bước để chụp một PNG, frame đánh số 1, 2, 3… Giữa hai bước, camera của Studio dừng hẳn ở tư thế đang giữ, nên hai lần chạy cho cùng chuỗi. Có thanh tiến độ và nút **Dừng**.
- Khi chạy dev hoặc preview, máy chủ ghi ảnh và gói QA vào `work/studio-demo/qa/<ngày>/` rồi trả về SHA-256 của file. Trên host tĩnh, trình duyệt tải file về. Máy chủ chỉ nhận yêu cầu từ chính trang Studio trên máy này, cùng origin và có header `X-Studio`.
- **Xuất gói QA** (lệnh `qa.export`): một JSON `vesper-studio-qa` phiên bản 1 gồm thời điểm, bản build, trạng thái Studio (`__studio.snapshot()`, `StudioState` của L7), hit-stop và rung, số hiệu năng của khung (FPS, lệnh vẽ, tam giác, shader, bộ nhớ GPU ước lượng), danh sách ảnh đã chụp kèm sha256, và preset khi xưởng Kỹ năng VFX có. **Nhập gói** (lệnh `qa.import`) kiểm `schema` và `version` (khác thì từ chối, nói lý do, không đổi gì) rồi đưa Studio về đúng trạng thái đó bằng `__studio.restore()`, đặt lại hit-stop và rung.
- **Dải hiệu năng** ở thanh trạng thái (nút **Dải ở thanh trạng thái** trong tab Hiệu năng của bảng dưới, lệnh `perf.hud`, nhớ trong trình duyệt): FPS, lệnh vẽ, tam giác, số shader và bộ nhớ GPU **ước lượng**, cập nhật 4 lần mỗi giây vào một dòng chữ. Bộ nhớ là tổng byte attribute và index của geometry trong cảnh, texture theo rộng x cao x byte mỗi điểm của định dạng (nhân 4/3 khi có mipmap), render target đã vẽ vào và bộ đệm của khung vẽ; chỉ dùng để so trước và sau, không phải số của driver.
- Từ console: `__studio.perf.memory()` cho `{ geometries, textures, programs, gpuBytes, parts }`; `__studio.perf.hud()`; `__studio.qa.shot()`, `__studio.qa.sequence(60)`, `__studio.qa.bundle()`, `__studio.qa.load(gói)`, `__studio.qa.probe()` (đòn đầu chuỗi của Qingxiao trên hình nộm theo bước cố định: số bước và độ lệch chuẩn vị trí mắt camera trong nửa giây sau đòn đầu).

## Tham khảo (tab ở bảng Thuộc tính, workspace Hoạt ảnh và Kỹ năng VFX)

So chiêu với video gốc (ví dụ `xiao.mp4`) ngay trên sân khấu, theo chuẩn 1:1 về kích thước, độ phủ và thời lượng.

1. Bấm **Nạp video…** và chọn file trên máy. Video chỉ mở trong trình duyệt này: không tải lên đâu, không chép vào `public/` và không vào bản build. Không có tiếng.
2. Chọn clip ở danh sách clip. Khi **Theo clip** bật, video đứng đúng frame ứng với frame của clip: dừng, **← →**, kéo thanh thời gian, **½ ¼** đều kéo video theo. Khi clip đang chạy, video chạy cùng tốc độ và được kéo lại nếu lệch quá 2 frame.
3. Tìm frame bắt đầu chiêu trong video: bấm **◀ Video** / **Video ▶** hoặc kéo **Tua video** (việc này tắt Theo clip), dừng clip ở frame tương ứng, rồi bấm **Khớp frame này**. **−1f / +1f** chỉnh độ lệch từng frame. Độ lệch và **FPS video** (mặc định 30) được nhớ theo tên file.
4. **Cạnh:** video trong một khung ở góc trên bên trái ô viewport, chỉnh **Cỡ khung**. **Chồng:** video phủ cả khung hình, chỉnh **Độ mờ**; **Hiệu số** làm chỗ hai hình trùng nhau tối đi, chỗ lệch sáng lên. **Ẩn:** giấu video nhưng vẫn chạy theo clip.

Từ console: `__studio.ref.state()`, `__studio.ref.mode("over")`, `__studio.ref.nudge(1)`, `__studio.ref.match()`.

## Công cụ đo (bảng dưới và bảng Thuộc tính)

Ngăn Lab cũ đã tách ra: **Hiệu năng**, **Chuyển động**, **So sánh**, **Số đo** là tab của bảng dưới (cùng **Dòng thời gian**, xem phần Hoạt ảnh); **Rig** là tab ở bảng Thuộc tính của workspace Nhân vật, **Shader** ở bảng Thuộc tính của workspace Kỹ năng VFX. Mở bằng nút bảng ở thanh trên rồi chọn tab, hoặc `__studio.ui.show("Hiệu năng")`. Xem [lộ trình](../roadmap.md) và [cách kiểm chứng](../operations/verification.md).

- **Hiệu năng:** FPS, ms p95, số lệnh vẽ, tam giác, số shader, hình học, texture, cập nhật 4 lần mỗi giây. Mỗi chiêu bấm ở danh sách chiêu được đo từ lúc bắt đầu tới lúc xong: thời gian khung (p95, lớn nhất, số khung quá 17 ms), lệnh vẽ, tam giác và **shader mới** (phải là 0, theo quy tắc không biên dịch giữa trận). **Đo tất cả** phát lần lượt mọi chiêu của mục, với thanh tiến độ n / N và nút **Dừng** ở đầu bảng dưới (cả **Quét tất cả** và ba nút So sánh cũng vậy; khi một việc dài đang chạy, các nút việc dài khác bị khóa và nói lý do). **Tải JSON** lưu bảng.
- **Bảng số liệu** (Studio v2 L5, `apps/studio/ui/table.ts`; bảng Hiệu năng, Chuyển động, So sánh và bảng mốc): đầu bảng đứng yên khi cuộn; bấm, hoặc **Enter** trên tên cột để sắp xếp (cột số từ lớn tới nhỏ trước, bấm lần nữa để đảo); hàng cần xem có biểu tượng cảnh báo kèm lý do bằng chữ (ví dụ "2 khung quá 17 ms", "1 shader mới", "trượt 18.2 cm, quá 15 cm"). Số nguyên tách nghìn bằng khoảng trắng hẹp (12 345), số đo dùng dấu chấm thập phân kèm đơn vị (16.7 ms), không dùng dấu chấm tách nghìn.
- **Rig:** số skin, bộ xương và số xương, số đỉnh, tam giác, blendshape, điểm gắn, xương đầu.
  - **Khung xương** vẽ xương lên trên người; **Điểm gắn** vẽ trục ở xương tay, tay cầm, vũ khí.
  - **Chế độ vật liệu** (Studio v2 A2): **Gốc** là vật liệu của game; **Wireframe** vẽ lưới khung trên cùng bộ xương và ẩn thân gốc khi bật; **Trọng số** tô màu trọng số skin của một xương (chọn trong danh sách: xanh đậm là 0, đỏ là 1); **Xương chi phối**: mỗi đỉnh mang màu của xương ảnh hưởng nhiều nhất. Mỗi chế độ là một lưới skin thứ hai trên cùng bộ xương; vật liệu của game không bị đổi. Mọi lớp phủ được biên dịch một lần khi rig của mục được đọc (`__studio.rig.ready()`), nên bật tắt không biên dịch shader nào.
  - **Hướng nhìn** vẽ tia vàng từ xương đầu (theo sổ nhân vật, hoặc xương tên `head`) tới một điểm đích; kéo vòng tròn vàng trong khung nhìn để dời điểm đích. Dòng số đọc góc lệch ngang, dọc và tổng giữa hướng đầu đang quay và điểm đích. Với Qingxiao có thêm góc quay đầu mà `gaze()` của game (`projects/studio-demo/content/animation/xiao-gaze.ts`) đặt ở khung đó.
  - Blendshape gom theo tên thành nhóm Mắt, Miệng, Mày, Khác. Mỗi blendshape có một thanh kéo và một ô số (gõ số rồi **Enter**, hoặc rời ô, để đặt đúng số đó); giá trị được giữ đè lên giá trị game đặt mỗi khung, nút trả (mũi tên quay ngược) trả lại cho game giá trị nó có trước khi bị giữ. Mỗi lần kéo là một bước hoàn tác. Đổi mục là trả hết.
  - Từ console: `__studio.rig.mode("wire")`, `__studio.rig.gaze(true)`, `__studio.rig.skeleton(true)`, `__studio.rig.reset()`.
- **Sổ nhân vật** (tab ở bảng Thuộc tính của workspace Nhân vật, Studio v2 A2, Studio v3 W2): sổ `apps/studio/characters/registry.ts` gom mọi mục của workspace. **Trong sổ** có một nút cho mỗi mục, theo nhóm Nhân vật (Qingxiao, HIYUKI, Tuyết Ly), Boss (Suhsin, Suhsin khổng lồ, Tacet Construct), Trang bị (Kiếm linh, Đại kiếm Thiên Sương) và Model từ máy. Mục đang xem: tên, loại, nguồn, gốc rig, điểm gắn, xương hướng nhìn, trang bị (vũ khí của Qingxiao; vũ khí ghi lại chủ của nó), file, ghi chú, và ghi chú tham chiếu Spine 4.1 (chỉ đọc; xem [spine-4.1.md](../research/spine.md)). Cột nhãn rộng bằng nhãn dài nhất và không bẻ dòng.
  - **Model trên sân:** tam giác, đỉnh, mesh, xương, texture (số và cạnh lớn nhất), vật liệu, mức LOD và blendshape của model đang vẽ, đọc từ chính các đối tượng trên sân (`apps/studio/characters/model.ts`: chỉ cái đang hiện; mesh không ở layer nào, như rig cũ ẩn của Qingxiao, và đĩa sàn của chỗ đứng không tính). Đọc lại khi đổi mục và mỗi giây khi tab đang mở (file VRM hay model từ máy có thể còn đang tải); chỉ ghi lại khi một số đổi.
- **Vật liệu** (tab ở bảng Thuộc tính của workspace Nhân vật, Studio v3 W2, chỉ đọc): số vật liệu, số texture và bộ nhớ texture ước tính (4 byte mỗi pixel, thêm một phần ba khi có mipmap); một thẻ cho mỗi vật liệu (tên, kiểu của three, số mesh và tam giác, trong suốt, hai mặt, texture theo ô); bảng texture (tên, cỡ, số ô dùng, GPU) sắp xếp được.
- **LOD** (tab ở bảng dưới của workspace Nhân vật, Studio v3 W2, chỉ đọc): mỗi mức của `T.LOD` trong model, với khoảng cách bắt đầu, tam giác và mesh. Hôm nay chưa model nào có LOD: bảng có một dòng "Gốc · LOD0" từ 0 m với số tam giác của model, và câu ghi model vẽ một mức ở mọi khoảng cách. Từ console: `__studio.characters.model()`, `__studio.characters.shown()`.
  - **Ngân sách model:** ở `npm run dev`, bảng đọc `work/studio/asset-manifest.json` và `tools/studio/budgets.json` qua `/__studio/assets` (`tools/vite-studio-assets.ts`; chưa có manifest thì server ghi trước); ô đỏ là vượt ngân sách (byte, tam giác, số xương, cỡ texture). **Đọc lại** ghi manifest mới. Bản build không có server: bảng chỉ có số đọc từ cảnh (bộ xương, số xương, tam giác) và câu nhắc `npm run studio:assets`.
  - **Mở model từ máy…** nhận `.glb` hoặc `.gltf` tự chứa. File đọc qua object URL, không tải lên, không chép vào dự án; nạp bằng GLTFLoader với bộ giải meshopt của game, biên dịch rồi mới hiện, ở một chỗ riêng có đĩa sàn như HIYUKI. Model hiện trong cây mục ở nhóm **Model từ máy** và mất khi tải lại trang. Dòng của nó ghi byte, tam giác, xương, cỡ texture và ô nào vượt ngân sách `default`; file trên 40 MB có cảnh báo. **Bỏ** gỡ model và trả lại geometry, texture, vật liệu của nó. Từ console: `__studio.characters.list()`, `__studio.characters.local()`, `__studio.characters.drop(id)`.
- **Chuyển động:** **● Đo clip này** phát clip đang chọn một lần; **▶ Quét tất cả** đo mọi clip. Bảng ghi quãng chân trượt khi đang chạm đất (cm, trái và phải), theo đúng quy tắc khóa chân của game (cách điểm thấp nhất dưới 2,5 cm, lên xuống chậm hơn 0,3 m/s, sát mặt đất); cột **mang** là tốc độ chung của hai chân khi clip vẽ tại chỗ, đã được trừ đi. Đồ thị là độ cao hai chân (trái: xanh dương, nét liền; phải: cam, nét đứt), vạch đỏ là lúc chân trượt nhanh. **Vết** vẽ đường đi của gốc và các điểm chân chạm đất. **Xóa** xóa bảng ngay, thông báo có **Hoàn tác** trong 8 giây.
- **Shader:** **Quét** liệt kê mọi vật liệu shader trong cảnh (● đang hiện, ○ đang ẩn trong pool). Dừng hình (Space) giữa chiêu rồi quét để thấy hiệu ứng đang hiện. Chọn vật liệu ở ô **Vật liệu**. Mỗi uniform số có thanh kéo và ô số (`uProgress` từ 0 đến 1 là vòng đời hiệu ứng; số gõ vào ô được giữ đúng như gõ, kể cả ngoài hai đầu thanh kéo), mỗi màu có ô chọn màu, mỗi vector (2 đến 4 thành phần) có một ô số cho mỗi thành phần x, y, z, w; giá trị được giữ đè lên giá trị game, nút trả (mũi tên quay ngược) hoặc **Trả hết** để trả lại cho game giá trị nó có trước khi bị giữ (**Trả hết** có **Hoàn tác** trong thông báo). **Lưu preset** hỏi tên rồi giữ các giá trị trong trình duyệt này; bấm tên preset để áp (một bước hoàn tác), nút thùng rác cạnh tên để xóa (thông báo có **Hoàn tác**); **Tải JSON** lưu mọi preset. Từ console: `__studio.shader.hold(key, name, value)` nhận số, `"#rrggbb"` hoặc mảng số cho vector.
- **Số đo:** đo ngay trên khung hình, theo chuẩn 1:1 của `work/xiao-kit` (1 H là chiều cao nhân vật, đỉnh đầu tới gót).
  - **Thước H** vẽ thước vàng cạnh nhân vật, vạch mỗi 0,25 H tới 2 H; dưới chân ghi 1 H bằng bao nhiêu mét (đo từ skin của nhân vật lúc chọn mục).
  - **Đo đoạn:** kéo trên khung hình, đoạn hiện ra H và mét. Kéo trên video tham khảo (tab Tham khảo), đoạn hiện ra pixel của video; kéo từ đỉnh đầu tới gót nhân vật trong video rồi bấm **Đặt làm 1 H của video** để từ đó đổi ra H (nhớ theo tên file). Khi bật, chuột kéo trên sân khấu là để đo, không xoay camera.
  - **Độ phủ** hiện phần trăm khung hình là hiệu ứng (trắng, lam, vàng) ở đầu sân khấu, cùng mặt nạ màu của `work/xiao-kit/measure.py`. Mặt nạ cần nền tối như video gốc: bấm **Nền tối** (chuyển sân chung sang Tối). Trên nền studio sáng, số không đúng.
  - **▶ Đo chiêu** phát lại chiêu vừa bấm ở danh sách chiêu (hoặc clip đang chọn) và đọc như `measure.py`: độ phủ trên mức nền, độ phủ theo H² (không phụ thuộc camera đứng xa hay gần), đỉnh trắng, vàng, số frame lên và tắt (60 fps), thời gian sống. Có video tham khảo đang **Theo clip** thì đọc cả video ở cùng frame và cột **1:1** báo ok hoặc LỆCH theo sai số của `measure.py` (phủ ±15 %, trắng ±2, vàng ±1,5, lên ±2, tắt ±3 frame). Độ phủ theo % chỉ so được khi khung hình giống nhau; độ phủ theo H² cần đặt 1 H của video.
  - Từ console: `__studio.measure.tall()`, `__studio.measure.ruler(true)`, `__studio.measure.move()`.
- **So sánh:** chọn chiêu ở ô **Chiêu**, bấm **Lưu mốc** trước khi sửa: chiêu được phát theo bước cố định 1/60 s và ảnh ở bước 15, 30, 45, 60 được giữ trong trình duyệt này. Chiêu đã có mốc thì **Lưu mốc** hỏi trước trong một hộp thoại ghi ngày giờ của mốc cũ: **Hủy** giữ nguyên mốc cũ, **Ghi đè** lưu mốc mới và giữ mốc cũ làm mốc trước (khóa `…|trước` trong IndexedDB `studio-demo:studio-baselines`, một cơ sở dữ liệu cho mỗi dự án). `__studio.compare.save()` từ console vẫn lưu ngay, không hỏi. Sửa xong (shader, preset, clip), bấm **So với mốc**: các bước xếp thành một hàng cuộn ngang trong bảng dưới, mỗi bước gồm mốc, bây giờ và chỗ khác nhau (đỏ, sáng gấp bốn), mỗi ảnh từ 160 x 90 px; bấm một ảnh để phóng to (**Esc** đóng). Bảng dưới hàng ảnh ghi từng bước: thời điểm, phần trăm điểm ảnh đổi, độ lệch trung bình; bước khác mốc quá 2 % có cảnh báo. **Phát hai lần** phát chiêu hai lần liền và cho biết hai lần có giống nhau không (so với độ tự đổi của chính khung đứng yên). Mỗi lần phát bắt đầu từ cùng một trạng thái (tư thế đứng từ khung đầu, rung máy quay và đồng hồ riêng của hiệu ứng về 0, hình nộm đứng yên), số ngẫu nhiên của hiệu ứng được gieo cùng một hạt, và máy quay dừng hẳn ở khung đứng yên, nên các chiêu của Qingxiao giống hệt nhau. Chiêu của Suhsin cũng bắt đầu từ một trạng thái (Studio v2 G9c): đồng hồ và thời gian shader của nàng về 0, dáng bay từ khung đầu, tóc và đuôi đứng yên với làn gió từ pha đầu, đốm lửa nàng để lại bị xóa, dù nàng đã nạp từ lúc nào; chiêu còn khác (lần phát đầu trong trang) được ghi trong `docs/operations/verification.md` (post-plan loop 5 và 6). Mốc lưu trước bản đó cần lưu lại. Từ vòng L9, khi chạy bước cố định hình được vẽ ở một cỡ 16:9 cố định (1280 x 720) và hiện trọn trong ô viewport, nên mốc lưu ở cửa sổ này so được ở cửa sổ khác hay khi đã kéo, đóng, mở các bảng. Mốc lưu trước L9 (phiên bản khung 2) hiện là "Mốc cũ" và không được so: cần lưu lại. Mốc lưu theo mục và chiêu. Từ console: `__studio.compare.save("E")`, `__studio.compare.against("E")`, `__studio.replay.check("E")`.

## Hoàn tác và làm lại (Studio v2 L6)

Mọi lần sửa tham số đều hoàn tác được (`apps/studio/ui/history.ts`, sâu 100 bước). Đi qua lịch sử: giữ một uniform hay một blendshape (thanh kéo, ô số, ô màu, nút trả), **Trả hết**, áp và xóa preset, đổi sân thử (phím 1 2 3, nút, lệnh) và nền sáng hay tối của lưới, **Bloom**, **Độ nét**, tốc độ (1x ½ ¼ ở hàng transport và ½ ¼ ở hàng chiêu), **Lặp**, **Tại chỗ**, hình nộm, **Xóa** bảng Chuyển động. Một lần kéo thanh trượt là một bước, dù thanh phát bao nhiêu sự kiện; gõ số rồi **Enter** cũng là một bước. Với nút của cảnh, hoàn tác là lệnh ngược lại (bấm Bloom lần nữa, Độ nét thêm hai lần vòng lại), không phải trạng thái bên trong.

Việc xóa hoàn lại được thì chạy ngay và hiện thông báo có nút **Hoàn tác** trong 8 giây (**Trả hết**, xóa preset, **Xóa** bảng Chuyển động); chỉ ghi đè mốc của So sánh mới mở hộp thoại. **Xóa** bảng Hiệu năng chưa hoàn tác được (bảng đó nằm trong `apps/studio/perf.ts`, vòng V4 đang giữ).

## Xưởng Charakuru (workspace, chỉ chạy ở `npm run dev`)

Xưởng avatar VRM nằm trong Studio. Server Vite gắn API của kit Charakuru 2.0.0 (`/api`, `/__vrm`) và giao diện ở `apps/studio/vrm/` (tiếng Việt, hoặc tiếng Anh). Kit vẫn ở ngoài repo (`D:\METAGRIT\charakuru`); bản build công khai không mang API này.

- **Cấu hình:** `studio.local.json` ở gốc dự án (không vào git): `{"charakuru": {"kit": "D:/METAGRIT/charakuru", "data": "C:/Users/PC/AppData/Roaming/Charakuru"}}`. Biến môi trường `CHARAKURU_DIR`, `CHARAKURU_DATA_DIR` thắng file này. Nếu thư mục `data` không có nhân vật, Studio dùng `%APPDATA%\Charakuru`. Thư mục dữ liệu nên ngắn, vì đường dẫn quá 260 ký tự làm Blender không mở được file.
- **Mở:** chọn workspace **Xưởng Charakuru** trên rail (**Alt+2**, lệnh `charakuru.open` hay `ws.show`, liên kết `?ws=vrm`): xưởng mở ngay, không cần hàng nào trong cây (Studio v3 W3). Thanh trên ghi **Xưởng Charakuru › Charakuru · Avatar VRM**; bảng Danh mục là bảng của xưởng; xưởng phủ khung xem, bảng Thuộc tính và bảng dưới. Sân khấu dừng và ẩn. Đổi sang workspace khác, chọn một mục, **✕** hay **Esc** thì xưởng đóng (✕, Esc và chọn mục về sân khấu ở workspace Nhân vật). Mã xưởng (three-vrm và các bước) chỉ tải lần đầu workspace mở (`apps/studio/charakuru.ts`), nên Studio mở nhanh như trước. Trên bản build (không có server Vite) workspace vẫn có trên rail và khung xem ghi xưởng chỉ chạy trên máy dev, mở bằng `npm run dev`.
  - **Màn nhà** (như màn nhà của app kit, `apps/studio/vrm/home.ts`): bục trưng bày bên trái lớn theo nhân vật đang chọn (trống, ảnh nguồn đứng như tượng mica, mô hình xoay, mô hình đã rig đứng thở tư thế chữ A, rồi chớp mắt); kệ thẻ bên phải (ảnh đại diện, tên, chip trạng thái, thanh tiến độ khi agent làm). Bấm thẻ để chọn, bấm đúp để mở. Nút dưới kệ: **Mở**, **Làm tiếp**, **Xem việc** hoặc **Tạo mới**. Menu **⋯** của thẻ: Mở, **Đổi tên**, **Đổi ảnh đại diện** (ảnh hoặc MP4/WebM), **Nhân bản**, **Xuất VRM** (nhân vật đã xong), **Xóa** (hỏi trước, vào `.trash` của kit). Nút tải lên trên kệ **nạp kit** `.charakit`.
  - **Thanh trên** khi mở một nhân vật: nút về nhà và tên, giữa là **dải 7 bước** (Nguồn → Ảnh → Mesh → Tỷ lệ → Rig → Biểu cảm → Chạy thử) có chấm số, dấu xong, ảnh nguồn và ảnh mô hình trên bước đã qua, vòng quay và thanh nhỏ khi agent làm: bấm bước đã qua để xem lại; khi agent làm thì không bấm được. Nhân vật đã hoàn thành không có dải bước mà có hai chế độ **Xem** và **Nhờ**. Bước cũ và mọi bước khi agent đang làm là **chỉ đọc**; nút nhờ chỉ hiện ở bước hiện tại. Lỗi `locked` (agent đang làm) báo bằng tiếng Việt.
  - **Màn một nhân vật** (bố cục như app kit): khung xem có tiêu đề và công cụ của nó; ở Biểu cảm, Chạy thử và nhân vật đã xong có thêm cột trái (danh sách biểu cảm, chuyển động). Bên phải là bảng có đầu bảng (biểu tượng, tên bước, nhãn **Xem lại** khi xem bước cũ; rê chuột lên biểu tượng để đọc mô tả) và **đảo nút** dưới cùng giữ các nút chính của bước. Khi xem lại bước cũ, đảo nút là **Về bước hiện tại** và **Làm lại từ bước này…**.
  - **Nguồn:** thả hoặc chọn ảnh nguồn; trước khi có ảnh, bảng bên phải nêu bốn điều của một ảnh hợp (**Cả người**, **Một nhân vật**, **Ít che nhau**, **Nền đơn giản**). Có ảnh thì ảnh nằm trên nền ô cờ; đầu khung có **Thu nhỏ**, phần trăm, **Phóng to**, **Hiện toàn bộ** và **Thay ảnh**; **Đặc điểm giữ lại** tự lưu.
  - **Ảnh:** ảnh nguồn và 8 ảnh trên một tấm. Bấm một ảnh để phóng to và đánh dấu: chọn, bút, khoanh, mũi tên, ghi chú, xóa dấu, ô màu (bấm mở 3 màu), **Làm lại cả ảnh**, **Đặt cạnh ảnh nguồn**. Mỗi dấu có số và một ô ghi chú bên phải. Dấu tự lưu (`marks`); ảnh có dấu được gửi thành PNG cho agent (`work/marks/<ảnh>.png` trong thư mục nhân vật). Có dấu thì nút là **Nhờ sửa ảnh (n)**, không thì **Nhờ dựng mesh** (cần đủ 8 ảnh). Esc trên ảnh phóng to về tấm ảnh. Khi agent đang vẽ, ô ảnh chưa có ánh lên.
  - **Mesh** (khung **Kiểm tra mesh**): hai ô **Đầu** và **Thân**, mỗi ô một bàn xoay khối xám (thân lệch chút cho tới khi bấm **Nhìn từ trước**); **Xoay chậm** bật hoặc tắt. Bấm một ô để chọn: phần đó hiện ở khung xoay được trên cột phải (có gizmo trục), với **Khung dây** và **Phóng to** (Esc hoặc **Thu nhỏ** để về). Bảng **Mô hình**: số đỉnh / tam giác / vật liệu. **Nhờ tách UV và lắp**, **Nhờ dựng lại đầu / thân**; khi agent dựng, ô ánh lên.
  - **Tỷ lệ** (như `steps/early-3d.mjs` của kit): khung **Tự do** bên trái, khung **Trước** và **Bên** (nhìn thẳng, không phối cảnh, có thước chiều cao) bên phải; ảnh gốc nhỏ ở góc, bấm để phóng to. Bấm đầu hoặc thân để chọn phần; **gizmo** trên phần đó: mũi tên X/Y/Z kéo theo trục, bi trắng kéo tự do, vòng trắng đổi cỡ. Mục **Chiều cao** đo chiều cao, cao đầu, rộng vai, dài chân trong; **Nhập số** cho chiều cao, cỡ, lệch trái/phải, trước/sau, lên/xuống và **Về mặc định**. **Ảnh ba mặt** luôn hiện sau mô hình ở khung Trước và Bên, ở khung Tự do khi nhìn thẳng; **Khớp vị trí và cỡ** quay khung Tự do sang mặt đang khớp. Mọi giá trị tự lưu (`proportion`, `threeView`).
  - **Rig** (khung **Model đã rig**): xương chuẩn và xương đung đưa vẽ đè lên thân (bật/tắt, có số đếm và màu); thanh trượt thử khớp (tay, khuỷu, gối, vặn người, nghiêng đầu), **Về tư thế đầu**, **Lắc thử phần đung đưa**.
  - **Biểu cảm:** cột trái là các ô biểu cảm có ảnh chụp mặt và tên; khung xem tên **Biểu cảm · <tên>** và nút **Nhìn vào mặt**. Bảng phải: **Độ mạnh**, khẩu hình A I U E O và **Đọc lần lượt**, tự chớp mắt, hướng nhìn (theo camera hoặc thẳng/lên/xuống/trái/phải) và **Độ xoay mắt** (tự lưu, áp vào VRM khi xuất), **Cần sửa gì**. Đảo nút: **Sang chạy thử** (khi VRM đã gắn biểu cảm vào thân) và **Nhờ làm lại biểu cảm** (bật khi đã viết cần sửa gì).
  - **Chạy thử** và nhân vật hoàn thành: cột trái **Chuyển động**: Đi bộ (VRMA của kit, `/__vrm/walk.vrma`), Đứng chờ, các VRMA đã đăng ký, **Đứng yên**, **Thêm chuyển động** (file VRMA, dùng chung cho mọi nhân vật). Đầu khung xem: **Cả người / Mặt** và **Xoay**; dưới khung là thanh phát (chạy / tạm dừng, vạch chạy khi đang phát, tên chuyển động). **Thông tin model** (tên; **Thêm**: tác giả, phiên bản, liên hệ, quyền dùng) tự lưu. **Đánh dấu hoàn thành** ở đảo nút của Chạy thử.
  - Nhân vật hoàn thành, chế độ **Xem**: thêm ô **Biểu cảm** ở cột trái (chỉ ảnh, ✕ là mặt thường, tên khi rê chuột), Thông tin model, đảo nút **Xuất VRM** (cần Tác giả; rê chuột thấy cỡ file) và **Làm lại…**. Chế độ **Nhờ**: khung **Nhân vật hiện tại**, năm thẻ **Cần sửa gì**, **Lời nhờ**, **Gửi kèm ảnh khung xem này**, **Xem các quy tắc được thêm**, đảo nút **Copy lời nhờ** (bật khi có lời nhờ). Riêng Studio: **Xuất .charakit** ở chế độ Xem.
  - **Trên sân Studio** (nhân vật hoàn thành): HIYUKI trên sân là GLB riêng dựng từ VRM bằng pipeline `charakuru-avatar` ([assets.md](../production/assets.md)); xưởng không ghi `public/`. **Xem HIYUKI trên sân** đóng xưởng và chọn HIYUKI; **Copy đường dẫn pipeline**.
  - **Làm lại** (hộp như app kit): chọn một trong năm bước (Ảnh, Mesh, Tỷ lệ, Rig, Biểu cảm) và **Làm lại trên bản sao** hoặc **Làm lại chính nhân vật này**. Từ nhân vật đã hoàn thành (**Làm lại…**) mặc định là Ảnh, trên bản sao; khi xem lại một bước (**Làm lại từ bước này…**) mặc định là bước đó, chính nhân vật này. Các bước sau bị gỡ; file cũ còn ở thế hệ trước.
  - **Khung 3D** (như `three/stage.mjs` của kit, `apps/studio/vrm/view.ts`): ống kính 100 mm, đứng trên sân chung của cảnh chính (Studio v3 N3: cùng phông cong và sàn lưới, **Tối** khi giao diện của xưởng tối, **Sáng** khi sáng), trên sàn có trục X (đỏ) và Z (xanh lá) với bóng mờ. Ở màn nhà trục và bóng mờ ẩn, bệ trưng bày đứng trên sàn của sân; ảnh chụp gửi kèm lời nhờ miễn phí vẫn trên nền trắng. Ở màn một nhân vật, góc trên phải khung xem có **gizmo trục** màu Blender (Z hướng lên): bấm một trục để lướt tới nhìn dọc trục đó bằng camera trực giao (vòng đứt quanh gizmo); bấm lại trục đang nhìn thì quay sang phía kia; kéo xoay thì về phối cảnh. Nút **Hiện toàn bộ** dưới gizmo đưa cả nhân vật vào khung. Camera lướt khi đổi Cả người / Mặt hay Nhìn vào mặt.
  - **Thanh trên** (như `top()` của kit): logo kit (về màn nhà), dòng **Sponsored by Tripo** (link mời của kit, logo Tripo theo nền sáng/tối), ô **ngôn ngữ** có quả địa cầu (**Tiếng Việt** hoặc **English**), nút sáng/tối, **Cài đặt** (ở màn nhà) và ✕ về sân khấu. Góc dưới trái màn nhà có chữ ký **Made by Nano（ナノ）** và ảnh nhỏ. Logo và ảnh lấy từ thư mục `public\brand` của kit (`/__vrm/brand/<file>`), không chép vào repo.
  - **Ngôn ngữ** (`apps/studio/vrm/lang.ts`): đổi ở thanh trên, ở dòng **Ngôn ngữ** của Cài đặt hoặc ở góc hộp lần đầu; xưởng vẽ lại ngay màn đang mở. Lựa chọn lưu trong trình duyệt (`vesper_vrm_lang_v1`), không đổi ngôn ngữ trong cài đặt của kit (kit chỉ nhận ja/en/ko/zh-CN cho lời nhờ và lỗi API). Chữ tiếng Anh theo bản `en` của kit.
  - **Thông báo và chú thích** (như phần thông báo của app kit; `apps/studio/vrm/notice.ts`): mỗi lần một thông báo dưới thanh trên, có biểu tượng, dòng đậm và dòng phụ (lỗi đỏ, ở 6 giây). Rê chuột lên một nút 0,4 giây thì hiện chú thích hai dòng: tên đậm, mô tả mờ bên dưới. Lúc mở xưởng có hộp **Đang nạp** tới khi có danh sách nhân vật; khung xem có **Đang nạp model…** khi đang tải VRM.
  - Mesh FBX của kit đọc bằng `FBXLoader` của three cộng bộ đọc trục FBX riêng (`apps/studio/vrm/fbx-settings.ts`, `models.ts`).
  - Nút nhờ việc mở hộp như app kit: đi từ bước nào sang bước nào, việc agent sẽ làm, **Xem hoặc sửa lời nhờ** (sửa được, có **Về bản đầu**). **Copy lời nhờ** chép vào clipboard rồi chờ dán (**Copy lại**, **Hủy lời nhờ**; đóng hộp cũng hủy). Mở phiên Claude hoặc Codex **trong thư mục kit**, dán lời nhờ. Khi agent nhận việc, hộp tự đóng, khung xem bị khóa với dòng trạng thái và thanh tiến độ, bảng bên phải hiện các bước và **Dừng việc** (hỏi trước). Xong hay không xong đều báo bằng thông báo; lý do không xong nằm trên bảng tới khi đóng. Mỗi lần chỉ một nhân vật được nhờ. **Xóa** và **Đánh dấu hoàn thành** hỏi trước. Lời nhờ ghi địa chỉ Studio (`http://127.0.0.1:<cổng Studio>`), không cần bật app riêng của kit.
  - **Cài đặt** (bánh răng ở màn nhà, `apps/studio/vrm/dialogs.ts`): giao diện **Sáng / Tối**, agent **Claude / Codex**, cách làm ảnh (Tripo hoặc của riêng mình; Codex dùng trình tạo ảnh có sẵn), nơi giữ nhân vật và nút **Mở**, **Nạp kit**, và **Mở Tripo ↗** (link giới thiệu Tripo của kit, mở tab mới). Đây là file settings.json của kit trong thư mục dữ liệu, dùng chung với app kit. Nút mặt trời / mặt trăng trên thanh trên cũng đổi giao diện. Lần đầu (chưa có `onboardedVersion`), hộp **Bắt đầu** hỏi agent và cách làm ảnh; chưa chọn agent thì không đóng được.
  - **✕**, **Esc** hoặc chọn mục khác: về sân khấu, ở workspace Nhân vật. Esc khi đang mở một hộp thì chỉ đóng hộp đó.
- Kit cần Blender 5.2 trở lên và Tripo Studio MCP cho bước tạo model và rig. Không chạy Tripo khi chưa được duyệt.
- **Kiểm kit còn nguyên:** `node tools/studio/charakuru-check.mjs`. Bản 2.0.0 tải về đã thiếu `LICENSE` và `CONTRIBUTING.md`.
- Test: `node tests/studio-charakuru.mjs`; `node tests/studio-guard.mjs`.

## Tab "Hồ sơ" (Studio v2 V5, chỉ dev và preview)

Tab "Hồ sơ" ở bảng dưới của khu Kỹ năng VFX (`apps/studio/vfx/dossier.ts`, chunk riêng, tải lần đầu tab hiện) đưa quy trình 22 bước của skill VFX lên màn hình cho một hồ sơ `work/vfx-ref/<nhân vật>/<hiệu ứng>/` mỗi lúc:

- **Brief** (`brief.md`), sửa và **Lưu brief**.
- **22 bước 00–21**, đọc từ bảng bước của `.agents/skills/aaa-combat-vfx/references/workflow.md`: trạng thái duyệt đọc từ `log.md` (Đã duyệt, Tự duyệt, Chờ duyệt, Dừng; thiếu `log.md` là chưa duyệt gì) và các file bước đó để lại đã có hay chưa. Trạng thái duyệt chỉ có trên máy này (`work/` không nằm trong git). Tab không có nút duyệt và server không có đường nào ghi `log.md`: duyệt vẫn qua trò chuyện.
- **Chạy script của skill** (V6, `apps/studio/vfx/dossier-jobs.ts`), mỗi nút chạy một job ở mục dưới; lệnh dựng từ thư mục hồ sơ và file spec.json đã lưu (chưa Lưu spec thì job dùng bản trên đĩa):
  - **01 · Quay bản sạch**: `capture.mjs --pass clean` ở các khung nhấn và khung chính của spec. Nhân vật và chiêu lấy từ tên thư mục: nhân vật là khóa của `.agents/skills/aaa-combat-vfx/assets/capture.json` hoặc phần đầu của khóa (ví dụ `<khóa>/e` là chiêu `E`; `held-burst` là `Held_Burst`). Thư mục không khớp thì nút có `aria-disabled="true"` và lý do bên cạnh. Hôm nay `capture.json` không có khối nào; Qingxiao chưa có khối (hiệu ứng nằm dưới nhiều gốc): nút tắt, lý do chỉ tới chuẩn đo ở `work/xiao-kit` (measure.py, measure_ult.py, kit.json).
  - **10 · Đo**: `measure.mjs --target`, clip đích (`spec.reference.file`, trong thư mục hồ sơ) so với `clean.mp4`, ghi target-measure.json; kết quả hiện thành bảng. Tắt với lộ trình R3.
  - **18 · Kiểm sự kiện**: `audit.mjs` trên `trace.json` của hồ sơ; hiện số lượt, độ trễ va chạm và các lỗi.
  - **19 · Quay bản có hiệu ứng** (`capture.mjs --pass take`) và **So sánh**: `measure.mjs` trên `take.mp4` (khi có `clean.mp4`) ghi take-measure.json, rồi `compare.mjs` ghi `compare.mp4`, `accents.png` và `compare.md`. R3: bảng `compare.md` và dải `strip.png` (ảnh `old-<f>.png`, không có thì `pose-<f>.png`, trên `take-<f>.png`, ở các khung nhấn có cả hai). `compare.md` hiện thành bảng, `accents.png` và `strip.png` là ảnh, `clean.mp4`, `take.mp4`, `compare.mp4` trong thẻ `<video muted>`.
  - **20 · Đo hiệu năng** (trong trang, không phải job): nguồn đang mở được phát từng khung từ 0 (mỗi khung hình một khung clip) thành một dòng của bảng **Hiệu năng**, ba kiểu lớp (tắt hết, **Lớp lõi**, đủ lớp), mỗi kiểu một lần nguội (lần đầu sau khi đặt lớp) và ba lần lặp; ghi `perf.md`: thiết bị (GPU, trình duyệt), độ phân giải và DPR, trung vị, p95, khung xấu nhất, số khung quá 17 ms, lệnh vẽ, program link sau `warm()`, lệnh vẽ hiệu ứng thêm (đủ lớp trừ tắt hết) so với `spec.budget.drawCalls`, và những gì chưa đo. Lớp lõi chọn bằng các nút dưới hàng (mặc định lớp đầu). Không đo khi một job đang chạy hay với nguồn chạy bằng trận đấu. Số chỉ đúng khi máy rảnh.
- **Spec** (file spec.json của hồ sơ): một ô mỗi trường, một ô mỗi lớp, câu báo của `spec-check` cạnh từng ô. Câu báo là của chính skill (`.agents/skills/aaa-combat-vfx/scripts/spec-core.mjs`), giống hệt dòng lệnh `node .agents/skills/aaa-combat-vfx/scripts/spec-check.mjs <spec>`. **Thêm lớp**, **Bỏ**, **Lưu spec**.
- **Làn các lớp**: mỗi lớp một thanh từ `birth` tới `end` với điểm `peak`, rồi nhịp, mốc, khung nhấn và vạch khung chính. Bấm một mốc là tới khung đó trên nguồn đang mở.
- **Ngân sách**: `spec.budget.drawCalls` so với số lệnh vẽ nguồn đang mở thêm vào ở khung chính (**Đo lệnh vẽ**: tắt hết lớp rồi bật lại).
- **Ảnh tĩnh** của nguồn đang mở ở mỗi khung nhấn và khung chính: tắt lớp (`pose-<f>.png`), bật lớp (`take-<f>.png`), bốn góc quanh khung chính (`orbit-<n>.png`). **Xem xám** (chỉ để xem), **Bloom**, **Giảm chớp**.
- **Tạo hồ sơ từ hiệu ứng này**, chỉ với nguồn `game` hoặc `spec`: tạo thư mục và `brief.md` từ `.agents/skills/aaa-combat-vfx/assets/brief.template.md`, điền sẵn id nguồn, clip, số khung, mốc, điểm neo và số lệnh vẽ đã đo.

Server (`tools/vite-studio-vfx.ts`): `GET /__studio/vfx/effects`, `GET /__studio/vfx/effect?id=<nhân vật>/<hiệu ứng>`, `POST /__studio/vfx/effect` (tên chỉ chữ thường, số, gạch nối; có rồi thì 409; nguồn khác `game`, `spec` thì 400), `PUT /__studio/vfx/file?path=…/brief.md|spec.json` (bản trước giữ thành `<tên>.r<n>.<đuôi>`), `POST` ảnh tĩnh, `GET` ảnh tĩnh. Đường ngoài `work/vfx-ref/`, nhắm vào `log.md`, hay từ máy khác hoặc trang khác: 403. Biến `STUDIO_VFX_REF` đổi gốc (bài kiểm thử dùng thư mục tạm). Test: phần `dossier` của `tests/studio-vfx.mjs`.

## Job VFX của skill (Studio v2 V6, chỉ dev và preview)

`tools/vite-studio-vfx.ts` chạy bốn script Node của skill VFX trên server Vite của máy này: `capture`, `measure`, `compare`, `audit` (trong `.agents/skills/aaa-combat-vfx/scripts/`). Bản build không có gì của phần này. Các nút ở mục **Chạy script của skill** của tab "Hồ sơ" gọi điểm cuối này.

- `POST /__studio/vfx/job` với `{"tool": "audit", "args": [".agents/skills/aaa-combat-vfx/assets/trace.json"]}`: `args` là dòng lệnh của script, dạng mảng chuỗi. Mỗi lúc một job; job thứ hai khi job đầu còn chạy nhận 409.
- Tham số được kiểm trước khi chạy (sai thì 400): chỉ các cờ script ghi trong phần Usage, không cờ nào hai lần; số được đọc lại thành số; nhân vật và chiêu của `capture` phải là khóa trong `.agents/skills/aaa-combat-vfx/assets/capture.json` (không nhận `--config`, `--port`); đường ghi (`--out`, `--dir` của `compare`) phải nằm dưới `work/vfx-ref/`, đường tương đối tính từ đó; đường đọc phải là file có thật trong dự án.
- `capture` và `measure` giữ `work/.perf-lock` như `tools/test/locked.sh` (cùng file, nội dung `studio-vfx <pid> <ngày giờ>`), nhưng không chờ: khóa đang có thì trả 409 ngay kèm nội dung khóa và không chạy gì. Xong job chỉ xóa khóa nếu còn là của mình. `compare` và `audit` chạy không khóa.
- `GET /__studio/vfx/job`: `state` (`idle`, `running`, `done`, `failed`), `tool`, `args`, `code` và 200 dòng log cuối.
- `STUDIO_VFX_REF` đổi gốc `work/vfx-ref/` cho cả job: đường đọc dưới gốc đó cũng được nhận, và đường ngoài dự án được đưa cho script dạng tuyệt đối. `GET /__studio/vfx/effect` trả thêm `dir` (thư mục hồ sơ như job viết) và `capture` (nhân vật và chiêu của `capture.json`). `GET /__studio/vfx/file` đọc được cả kết quả của job (`clean.mp4`, `take.mp4`, `compare.mp4` theo khoảng byte cho `<video>`, `accents.png`, `strip.png`, `compare.md`, `perf.md`, take-measure.json, target-measure.json); `PUT` ghi được `perf.md`.
- Test: `bash tools/test/locked.sh node tests/vfx-job.mjs`; các nút của tab: phần `jobs` của `tests/studio-vfx.mjs` (ffmpeg tạo video ngắn trong thư mục tạm; `capture.json` không còn nhân vật nào từ R0, nên nút quay tắt kèm lý do).
