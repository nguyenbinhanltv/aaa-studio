# Studio: how to use it

The Studio is a tool for viewing and editing 3D characters, movesets and VFX. It runs in the browser and saves on the machine. Run `npm run dev` and open the address Vite prints. A build (`npx vite build --outDir work/<tên>`) runs everything except the parts that need the Vite server: the model budget and **Skill của tôi** (My skills) run only under `npm run dev`; the **Hồ sơ** (Dossier) tab, VFX jobs and QA image writing run under dev or `vite preview`.

## Opening a project

- `/` opens **Dự án**. Enter a name under **Tên dự án mới** and click **Tạo dự án trống**. The project opens on **Sân chung**. Its ID is independent of its name. In **Tài nguyên**, add a self-contained GLB or VRM and save. Pick it in **Nhân vật và vật thể**, select a clip under **Hoạt ảnh**, then use the timeline to play or scrub. Save again to restore the selection and playhead on the next visit.
- **Xưởng nhân vật** uses the current project's character store. Choose **Về sân chung** to see finished versions alongside imported models. **Dự án** returns to the project list. The game workspaces below belong to an installed package.
- **Mở dự án** enters a project. The bundled **Studio Demo** opens directly with `?project=studio-demo`. An unrecognized project ID cannot open another project's data.
- **Tài nguyên** (Assets, in the list) and the **Dự án · Studio Demo** button (at the start of the Studio's top bar) open the same panel:
  - search assets by name, rename, import a self-contained GLB model (at most 22 MiB); an imported model has **Xem 3D** (View 3D), **Thay tệp** (Replace file), **Xóa** (Delete);
  - **Gỡ khỏi catalog** (Remove from catalog) a sample item and **Đưa lại** (Bring back) later; the source file still serves the moves that use it;
  - project notes, the playback level of each combat sound cue;
  - **Lưu trên máy** (Save on this machine): saves to the SQLite store on the machine; saving from inside the Studio also includes the stage state and the **Kỹ năng VFX** (VFX skills) presets;
  - **Khôi phục dữ liệu** (Restore data): **Đặt lại demo** (Reset demo) backs up the saved version, then returns the catalog, notes, sounds and presets to their initial state; the backups are listed right below so you can get them back.
- **Đóng dự án** (Close project) returns to the list. If there are unsaved changes, choose **Lưu trên máy**, **Bỏ thay đổi** (Discard changes) or **Hủy đóng** (Cancel close). If it reports "Dự án đã thay đổi ở cửa sổ khác" (The project changed in another window), copy what you need to keep, reload the page, and only then continue editing.
- The `?qa` test page is a bare fight that loads no Studio code. `?teamQA` opens the Studio as usual and writes Tạ Hồi Yến's fight in the **Phòng tập** to `canvas.dataset.team` for tests.

## The screen

The Studio is a grid of fixed regions: no region covers another, and the page does not scroll. The canvas is the viewport box in the middle; the character, the fight HUD, the reference video and the VFX room view all sit inside that box.

| Region | Place and default size | Contents |
|---|---|---|
| Top bar | top, 40 px | the **Dự án** (Project) button, the current workspace and item, **Bảng lệnh** (Command palette, ⌘), **Sao chép liên kết** (Copy link), three panel show/hide buttons (Danh mục, Công cụ đo, Thuộc tính), **Hoàn tác** (Undo), **Làm lại** (Redo), **Ghi chú** (Notes) with the count of unfinished notes, FPS, the speaker button (`#mute`) and the **Bảng âm lượng** (Volume panel) button, the **?** button |
| Rail | left edge, 64 px (48 px, icons only, when the window is narrower than 1280 px) | seven workspaces; at the foot the **Giao diện** (Theme) button |
| Danh mục (Catalog) | next to the rail, 232 px (280 px from 1800 px); drag 200–420 px | the workspace's parts: item tree, clip list, move list, VFX rooms… |
| Viewport | in the middle, no smaller than 560 x 360 | the stage |
| Transport row | under the viewport, 40 px | camera angle, **Xoay** (Spin), timeline, **Cảnh** (Scene) button |
| Thuộc tính (Properties) | right edge, 304 px (280 px under 1280 px, 360 px from 1800 px, two columns from 2400 px); drag 280–520 px per column | the workspace's tabs |
| Công cụ đo (Measuring tools, the bottom panel) | under the transport row, 200 px (260 px and open by default when the window is 1000 px tall or more); drag 160 px up to 60% of the height | the workspace's measuring tabs |
| Status bar | bottom, 24 px | mouse and key hints, the performance strip when on |

- **Resize:** drag the edge between a panel and the viewport. The edge takes **Tab**: arrows move it 8 px (**Shift**: 32 px), **Home** and **End** go to the smallest and largest size.
- **Giao diện** (Theme): **Theo máy** (Follow the computer, the default), **Sáng** (Light) or **Tối** (Dark). The button at the foot of the rail goes to the next one; Ctrl+K has **Chọn giao diện: …** for each. The project page and the blank editor have the same button. Nothing reloads, other open tabs follow, and links never carry it. It colours the panels only: the 3D ground is **Phông** in the **Cảnh** layer.
- **Hide, show:** the three buttons in the top bar; **Ctrl+\\** hides or shows every panel; **F6** and **Shift+F6** move focus to the next and previous region.
- Sizes and which panels are open are remembered in the browser (`vesper_studio_layout_v2`).
- Windows narrower than 1280 px: Danh mục becomes a 240 px floating layer, closed by default; the button in the top bar opens it, **Esc** closes it.
- When the viewport is about to get smaller than 560 x 360, panels give way in this order: the bottom panel, Danh mục, Thuộc tính, then the rail labels. When a panel has no room to open, the Studio says so.
- **Cảnh** and **Bảng âm lượng** are floating layers: they sit over the viewport, push nothing, and close when you click the button again or press **Esc**.
- **Messages** (`apps/studio/toast.ts`) appear at the top of the viewport, at most three, also over an open card or the command palette. A message stays 4 to 12 seconds depending on its length (at least 8 seconds for an error or a message with a button), and waits while the mouse is over it or the focus is in it. A message with a button (**Hoàn tác**) is never pushed out by a plain one. Screen readers hear each message as it comes; an error is read at once.
- **Errors after start-up** show as an error message saying where and why: a button, key or palette command that fails, a part of a panel that fails to update ("Giao diện: …"), or any other error ("Có lỗi: …"). **Chép chi tiết** (Copy details) copies where, the message, the address, the time, the browser and the stack, for a note or an agent. The same message shows at most once in 10 seconds; the error still goes to the browser console.

## The seven workspaces

The rail has seven workspaces, keys **Alt+1** to **Alt+7**. Each workspace decides which parts of Danh mục show, which tabs are in Thuộc tính and the bottom panel, the stage mode (**Sáng** or **Tối**, light or dark) and which item kinds the tree lists (`apps/studio/workspaces.ts`). A workspace remembers the tab that was open last time. An item outside the workspace's kinds can still be selected through a link or the command palette; the tree just does not list it.

| Workspace | Danh mục | Thuộc tính | Bottom panel |
|---|---|---|---|
| **Nhân vật** (Character, `character`) | item tree: characters, bosses, weapons, models opened from the machine | Sổ nhân vật (character sheet), Rig, Vật liệu (materials), Ghi chú | Hiệu năng (performance), LOD |
| **Xưởng nhân vật** (Character workshop, `charakuru`) | the project's characters; the strip of steps at the top of the viewport | Bước (step), Thông tin VRM (VRM info), Ghi chú | Tiến trình (progress), Hiệu năng |
| **Hoạt ảnh** (Animation, `animation`, the Studio opens here) | the **Nhân vật** row (a single-row picker) and the item's clip list | Ghi chú, Tham khảo (reference), Soi clip (clip inspector) | Dòng thời gian (timeline), Hiệu năng, Chuyển động (motion), Số đo (measurements) |
| **Kỹ năng VFX** (`vfx`) | item tree (characters, bosses) and move list | Shader, Kỹ năng (skill), Ghi chú, Tham khảo | Dòng thời gian, Hiệu năng, So sánh (compare), Số đo, Hồ sơ |
| **Thư viện SFX** (SFX library, `sfx`) | sound list | Âm đang chọn (selected sound), Ghi chú | Đo âm (sound meter), Hiệu năng |
| **Thư viện VFX** (VFX library, `library`, **Tối** stage) | test rooms, test sources, the 98 reference effects button | Hiệu ứng (effect), Ghi chú | Thư viện (library), Hiệu năng |
| **Phòng tập** (Practice room, `arena`) | fighter, opponent, fight, test backdrop | Kiểm thử (testing), Ghi chú | Hiệu năng |

A workspace shows only when the open project has what it needs ([Project API](../architecture/overview.md#project-api)): **Phòng tập** needs a practice room, **Thư viện SFX** a sound library, **Kỹ năng VFX** moves, **Thư viện VFX** rooms or the reference library, **Xưởng nhân vật** the `avatar` capability. **Nhân vật** and **Hoạt ảnh** are always there; a project with no characters shows one row for its stage. A hidden workspace keeps its **Alt** number; its key and a link to it say why it is not offered.

Ghi chú and Hiệu năng are in every workspace. A `?ws=` link accepts the id, the display name (with or without diacritics) and old names: `ws=practice` is **Phòng tập**, `ws=vrm` and `ws=xuong charakuru` are **Xưởng nhân vật**.

## Keyboard shortcuts

Every key is a command of the command table (`apps/studio/ui/commands.ts`, keys in `apps/studio/ui/keymap.ts`); buttons and `__studio.commands.run(id)` call exactly that command. The guide card (**?**) builds the key table from the commands each time it opens. The table below is written from the card by `node tools/studio/keys-doc.mjs <build> --write`; `node tests/studio-ui.mjs <build> keyboard` reports when the two differ. To change a key, edit the command and rewrite the table; do not edit it by hand.

- **Scope:** "mọi chỗ trừ lúc gõ chữ" (everywhere except while typing) is when focus is not in a text field; "trên khung hình và thanh phát" (on the view and the play bar) is when focus is on the view, on the play bar or on no button (clicking a button returns focus to the view; when you **Tab** to a button, **Space** presses it); "trong cây, danh sách, hàng tab" (in the tree, lists, tab rows) is when focus is there. In a text field, **Ctrl+Z** belongs to that field.
- **Esc** closes the last thing opened (a note, the guide, a floating layer, Danh mục when floating), not a fixed panel; when nothing is left, it returns focus to the view.
- **Tắt phím tắt một ký tự** (Turn off single-key shortcuts; the switch at the top of the guide card, command `keys.single`): when off, single letter, digit or symbol keys without Ctrl or Alt (R, N, M, ?, H, P, 1 2 3, [ ] , .) do nothing; keys with Ctrl or Alt, F6, Esc, the arrows, Space and the command palette still work. Remembered in the browser (`vesper_studio_keys_v1`).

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
| Alt+1 … Alt+7 | Workspace: Nhân vật, Xưởng nhân vật, Hoạt ảnh, Kỹ năng VFX, Thư viện SFX, Thư viện VFX, Phòng tập (mọi chỗ, cả lúc gõ chữ) | Điều hướng |
| Ctrl+\ | Ẩn hoặc hiện mọi bảng (mọi chỗ, cả lúc gõ chữ) | Điều hướng |
| F6 | Sang vùng kế (mọi chỗ, cả lúc gõ chữ) | Điều hướng |
| Shift+F6 | Về vùng trước (mọi chỗ, cả lúc gõ chữ) | Điều hướng |
| M | Tắt hoặc bật tiếng (mọi chỗ trừ lúc gõ chữ; cả trong Phòng tập) | Âm thanh |
| 1 … 3 | Sân: Sân chung, Sân thủy mặc, Đấu trường cũ | Sân |
| P | Chụp khung hình thành PNG | Kiểm thử |
| Esc | Thoát điều khiển (khi Phòng tập giữ điều khiển) | Phòng tập |
| ? hoặc H | Mở hoặc đóng hướng dẫn | Trợ giúp |
| Ctrl+K | Bảng lệnh: tìm và chạy mọi lệnh (mọi chỗ, cả lúc gõ chữ) | Trợ giúp |
| Shift+X | Dừng việc của agent, rút lời nhờ hoặc đóng lỗi | Xưởng nhân vật |
| Shift+N | Tạo nhân vật mới | Xưởng nhân vật |
| Shift+D | Nhân bản nhân vật | Xưởng nhân vật |
| F2 | Đổi tên nhân vật | Xưởng nhân vật |
| Shift+Delete | Xóa nhân vật | Xưởng nhân vật |
| Shift+I | Nhập tệp .charakit | Xưởng nhân vật |
| Shift+← | Xem bước trước | Xưởng nhân vật |
| Shift+→ | Xem bước sau (tới bước hiện tại) | Xưởng nhân vật |
| Shift+A | Nhờ agent làm bước này | Xưởng nhân vật |
| Shift+R | Làm lại từ bước đang xem | Xưởng nhân vật |
| Shift+C | Sang bước Chạy thử | Xưởng nhân vật |
| Shift+F | Hoàn tất nhân vật | Xưởng nhân vật |
| Shift+E | Xuất VRM | Xưởng nhân vật |
| Shift+K | Xuất tệp .charakit | Xưởng nhân vật |
| Shift+O | Chọn hoặc thay ảnh nguồn | Xưởng nhân vật |
| Shift+G | Về lưới ảnh | Xưởng nhân vật |
| Shift+PageUp | Ảnh trước | Xưởng nhân vật |
| Shift+PageDown | Ảnh sau | Xưởng nhân vật |
| Shift+S | Đặt cạnh ảnh nguồn | Xưởng nhân vật |
| Shift+W | Làm lại cả ảnh đang mở | Xưởng nhân vật |
| Shift+Space | Xoay chậm hoặc dừng xoay mesh | Xưởng nhân vật |
| Shift+L | Bật hoặc tắt wireframe của mesh | Xưởng nhân vật |
| Shift+P | Đổi phần chỉnh tỉ lệ (đầu, thân) | Xưởng nhân vật |
| Shift+H | Hiện hoặc ẩn ảnh ba mặt | Xưởng nhân vật |
| Shift+B | Hiện hoặc ẩn xương chuẩn | Xưởng nhân vật |
| Shift+T | Về tư thế đầu | Xưởng nhân vật |
| Shift+J | Lắc thử phần đung đưa | Xưởng nhân vật |
| Shift+V | Đọc lần lượt khẩu hình | Xưởng nhân vật |
| Shift+Q | Tự chớp mắt: bật hoặc tắt | Xưởng nhân vật |
| Shift+U | Chạy hoặc tạm dừng chuyển động | Xưởng nhân vật |
| Shift+M | Thêm chuyển động VRMA | Xưởng nhân vật |
<!-- keys:end -->

- **In the item tree** (the whole tree is one **Tab** stop): **↑ ↓** move between rows; **→** opens a collapsed group or goes to the group's first row; **←** collapses the group or goes back to the group name; **Home End** first row, last row; type the first few letters of a name to jump to it (letters typed within one second add up); **Enter** or **Space** selects. **M** still mutes when focus is in the tree.
- **In a tab row** (rail, Thuộc tính, bottom panel): arrows move to the next tab and open it right away; **Home End** go to the first and last tab; the whole row is one **Tab** stop.
- **1 2 3** change the backdrop only in **Phòng tập**, when the view is selected and **Phòng tập** does not hold control yet.
- Fight keys (**E Q F Shift**, **R** ultimate, **WASD**, **T X B 4 V I Tab**, left mouse button) work only when **Phòng tập** holds control; then **Esc** and **M** still belong to the Studio. Since 2026-12-21 the fighter is a stand-in with no moves (unless Tạ Hồi Yến is on stage): WASD walks, Shift runs, Q is the Echo, and every other move key only shows the notice "Chưa có đấu thủ: đấu thủ tạm không có chiêu".

## Command palette

**Ctrl+K** (even while typing) or the ⌘ button in the top bar opens every Studio command in one list (`apps/studio/ui/palette.ts`).

- Type to search, diacritics not needed. Typing turns the groups into one list, **Khớp nhất** (Best match), best first: a name that starts with a typed word, then a word of the name starting with it, the first letters of its words ("dtc" finds **Đo tất cả**), the word inside the name, and last a match only in the description, group or command id. Words found together in the name count extra; commands used lately come a little higher; locked rows go last. The matched letters are bold and underlined ("do tat ca" gives **Đo tất cả** (Measure all) first, then **Quét tất cả** (Sweep all), **Đo chiêu** (Measure move)…).
- **↑ ↓** select, **Enter** runs, **Esc** closes and returns focus to where it was. With nothing typed, commands just run come first, in the **Vừa dùng** (Recently used) group. A choice is remembered by what it chose, not its place in the list, so **Vừa dùng** runs the same item, move or clip even after the list changed, and an item that went is dropped. When the browser cannot save the list (storage full), the command still runs.
- Each row shows the command's shortcut. A locked command still shows, dimmed, with the reason ("Khóa: chưa có gì để hoàn tác", Locked: nothing to undo); a command usable only from its button in a panel is marked that way.
- A command that needs a choice has one row per option: **Góc máy: Chân dung** (Camera angle: Portrait), **Phát chiêu: Strike_Parry** (Play move), **Chọn mục: HIYUKI** (Select item: HIYUKI); while a long task runs there is **Dừng việc đang chạy: …** (Stop the running task).

## Deep links

The address in the browser bar follows the Studio: changing the item, clip, stage or tab, or stopping on a frame, changes the address (`history.replaceState`, nothing added to history, at most four times a second while scrubbing). While a clip or move is playing, the address does not record the time. Opening that address again brings you back to the same place. **Sao chép liên kết** in the top bar (command `link.copy`) copies it.

Example: `?project=studio-demo&ws=vfx&item=tacet&fx=parry&step=30` opens Tacet Construct in **Kỹ năng VFX**, its parry strike stopped at step 30 (half a second).

| Parameter | Meaning |
|---|---|
| `project=studio-demo` | project; without it, `/` opens the project list |
| `ws=vfx` | workspace: `character`, `charakuru`, `animation`, `vfx`, `sfx`, `library`, `arena` |
| `item=hiyuki` | item: `hiyuki`, `ta-hoi-yen`, `tacet`, `w:xuyen-vu`, `local:…`, `skill:umbra`… |
| `arena=neutral-grid:dark` | stage: `neutral-grid` (shared stage, **Sáng**), `neutral-grid:dark` (**Tối**), `ink-wash-stage`, `legacy-game-arena`; outside **Phòng tập** only the shared stage is accepted |
| `clip=Walk&t=0.4` | clip, stopped at second `t` |
| `fx=E&step=30` | move, stopped at 1/60-second step number `step`; without `step` the move plays |
| `src=lib:eclipse&room=eclipse` | effect source and test room; with `outcome`, `cancelAt`, `layers` (layers turned off, comma-separated), `rs` (room state, JSON) |
| `speed=0.5&loop=0&still=1` | speed (1, 0.5, 0.25), **Lặp** (Loop), **Tại chỗ** (In place) |
| `shot=portrait&cam=0.28,0.02,1` | camera angle (`full`, `portrait`, `back`) and camera: orbit angle, pitch, zoom |
| `bloom=0&q=75` | Bloom, sharpness (`auto`, `full`, `75`); `pal` remains only to read old links and changes nothing |
| `dummy=1` | the dummy in front of the character |
| `tab=Shader&dock=Hiệu năng` | the open tab in Thuộc tính and in the bottom panel |
| `held={...}` | uniforms held in the Shader tab, JSON `"<vật liệu>\|<uniform>": giá trị` |
| `seed=1` | the seed of fixed-step runs (Kỹ năng tab) |

Parameters equal to the default (**Hoạt ảnh**, shared stage **Sáng**, speed 1, **Lặp** on…) are dropped to keep the link short; unknown parameters (`?teamQA`, `?rate`) are kept. HIYUKI and Tạ Hồi Yến load their files the first time they are selected: the address waits for the file before going to the clip and time.

A link, a note or `__studio.restore()` that cannot be applied whole says which parts it left out, for example "Không khôi phục được clip, máy quay." (Could not restore: clip, camera). A part that failed with an error makes it an error message with **Chép chi tiết**. An item this page cannot load is not listed: its own message offers the page that has it.

## Undo and redo

**Ctrl+Z**, **Ctrl+Shift+Z** (or **Ctrl+Y**) and the two buttons in the top bar walk a history 100 steps deep (`apps/studio/ui/history.ts`). What goes into history: holding a uniform or blendshape, **Trả hết** (Release all), applying and deleting presets, changing the backdrop and **Sáng**/**Tối**, Bloom, **Độ nét** (Sharpness), speed, **Lặp**, **Tại chỗ**, the dummy, layers and parameters of the Kỹ năng tab, Soi clip's traces and clip attachment, hit-stop and shake, **Xóa** in the Chuyển động table. One slider drag is one step; typing a number and pressing **Enter** is also one step. For the Cảnh buttons, undo puts back the value before the press (Bloom on or off, the previous **Độ nét**).

Deletions that can be undone run at once and show a notice with a **Hoàn tác** button for at least 8 seconds (longer while the mouse is over it or it has the focus) (**Trả hết**, deleting a preset, **Xóa** in the Chuyển động table). Overwriting a So sánh baseline asks first. **Xóa** in the Hiệu năng table cannot be undone.

## Selecting an item

The item tree is in Danh mục of **Nhân vật** and **Kỹ năng VFX**; **Hoạt ảnh** uses a single-row picker with the same items, grouped, plus a group "Đang mở" (Open now) when the item on stage is of another kind.

- **Tìm mục…** (Find item…) works without diacritics; **Enter** selects the first match, **Esc** clears the search box. Click a group name to collapse or expand it; the browser remembers collapsed groups. The red number next to an item is the count of unfinished notes.
- **Characters:** **HIYUKI** (a VRM avatar made with Charakuru) and **Tạ Hồi Yến** (a private VRM, see [assets.md](../production/assets.md)). Each stands in their own place on their own floor disc and loads their own file the first time they are selected; HIYUKI has no **Phòng tập**, Tạ Hồi Yến fights in it with Xuyên Vũ. Qingxiao, Tuyết Ly and Suhsin were removed on 2026-12-21; the fight's fighter is a stand-in until a new one is built. When a file is missing (large GLB/VRM files are not in git; rebuild them as [assets.md](../production/assets.md) says), the Studio reports it with a notice.
- **Tạ Hồi Yến · Xie Huiyan v2** is in **Nhân vật** of Studio Demo. Open it directly with `?project=studio-demo&ws=character&item=ta-hoi-yen`. The Studio loads the VRM only when the character is selected. This version has a T-pose and 26 blendshapes. Append `&equip=xuyen-vu` to check the right-hand grip. On a new machine, open **Dự án**, import the approved `Xie-Huiyan-v2.vrm`, save, then select **Tạ Hồi Yến**. The Studio recognizes the saved copy by SHA-256, even after its label has changed. If the file is missing, see [how to install models](../production/assets.md).
- In **Hoạt ảnh**, open `?project=studio-demo&ws=animation&item=ta-hoi-yen`. Tạ Hồi Yến takes up Xuyên Vũ in **Thế chờ**. Select **Chạy**, **Lướt tới**, **Chém chéo**, **Chém ngược**, **Bổ kiếm** or the complete **Liên trảm · 3 nhát**. Turn **Tại chỗ** off to see travel.
- **Characters finished in Xưởng nhân vật** (round A8): each character of the project with a finished VRM is an item of **Nhân vật** and **Hoạt ảnh**, `avatar:<id>` (for example `?ws=character&item=avatar:c_ab12cd34`), with the sub-line "VRM · Xưởng nhân vật", on the VRM characters' own spot and floor disc. It shows the version the project uses. The list is read again each time **Nhân vật** or **Hoạt ảnh** opens, so a character finished a moment ago is there. It needs the project's routes, the workshop's default since round A7 (the in-browser mock, `?avatars=mock`, has no versions).
- **Bosses:** Tacet Construct (two strikes).
- **Weapons:** standing on a turntable (Qingxiao's Kiếm linh and Đại kiếm Thiên Sương went with her on 2026-12-21). Select **Xuyên Vũ** (`w:xuyen-vu`) to inspect the katana and its scabbard even without the private VRM.
- **Models from the machine:** see the **Nhân vật** workspace.
- **Skill của tôi** (dev only): videos of movesets that run on the machine, in the item tree and move list of **Kỹ năng VFX**. Open directly with `?item=skill:umbra`, replacing `umbra` with `prism`, `emberfall` or `eclipse`. The videos keep 60 frames per second; −1 and +1 stop and step one frame; Esc closes. The videos are in `assets/studio-skills/` (outside git and the build); import them again with `node tools/studio/import-skills.mjs` and check with `node tests/studio-skills.mjs`.

The page loads only the item set that `?item=` needs (`projects/studio-demo/content/items.ts`). When you select an item that is not loaded, the Studio loads it right in the page: the viewport is covered with the line "Đang nạp <tên>… n%" (Loading <name>… n%), and the tree, timeline and move list are locked until it finishes; the item goes through the compile gate before it shows, so no move compiles a shader after that. If loading fails, the notice has a **Mở trang có mục này** (Open a page with this item) button. Since 2026-12-21 the only set is the fight: `?item=tacet`, QA and practice load it. The default character defers it until needed.

## Camera and timeline

The transport row under the viewport.

- **Góc máy** (Camera angle), one select at the start of the row: **Toàn thân** (Full body), **Chân dung** (Portrait), **Phía sau** (Back). For a boss the framing follows the boss's size; for a weapon "Chân dung" is a close-up of the hilt. To reset the orbit to the angle you are on, run it again from the command palette (Ctrl+K, **Góc máy**).
- Drag the mouse on the view to orbit, scroll to zoom. **Xoay** spins automatically (for a weapon the turntable turns and the camera stays still). The character always stays in the middle of the viewport box, even when panels change size.
- The 1-frame step buttons round the play/stop button, then the scrub bar, which takes the rest of the row (at 1366x768 about 310 px, 40% of the row), then the readout, the seconds over the frame. Click the readout (or run **Tới frame…** from Ctrl+K) to type a frame number; **Enter** holds the clip on that frame, **Esc** or a click elsewhere puts the readout back. Last, one compact group: speed **1x ½ ¼**, **Lặp**, **Tại chỗ** (turn it off to see the character travel with the clip). In a row narrower than 1040 px, **Xoay**, **Lặp**, **Tại chỗ** and **Cảnh** show only icons.
- Marks under the bar: orange is a hit, a blue band is a weapon swing, a red band is hit-stop, a green column is a cancel window; click a mark to jump to it. A clip without hit data has no marks.
- Frame numbers follow the clip's own rate (`Clip.fps`; a clip without it is read from the GLB, 30 by default while waiting): a 60 fps clip steps 1/60 s, a 30 fps clip steps 1/30 s.

## Scene, volume and stage

- **Cảnh** (the picture button at the end of the transport row): **Sáng** and **Tối** of the shared stage, then the project's own scene controls; Studio Demo's are **Bloom**, **Độ nét** (automatic, full, 75%) and **Giảm chớp** (Reduce flashes; halves white areas and screen flashes, remembered per browser).
- **Bảng âm lượng** (the button next to the speaker): **Tổng** (Master) and **Hiệu ứng** (Effects) levels, **Tắt tiếng** (Mute). The **M** key or the `#mute` speaker button in the top bar mutes in every workspace, including **Phòng tập**. Levels are remembered per browser (`vesper_audio_mix_v1`).
- **Sân chung** (Shared stage, `apps/studio/stagekit/`): every item opens on the same stage: a neutral grey curved backdrop, a dark floor disc with a faint grid (thin lines every 0.5 m, bold lines every 1 m), character shadows, a fixed light rig, no fog, no sky. **Sáng** (grey backdrop) and **Tối** (near-black backdrop); each workspace remembers its mode. The colors are the `--st-stage-*` tokens in `apps/studio/styles/tokens.css`, with the same values as `apps/studio/stagekit/palette.ts`.
- **Xưởng nhân vật** draws its steps with the main renderer, on a spot of the shared stage. The room view of **Thư viện VFX** draws with its own renderer but stands on the same stage, with the main scene's color grading baked into the backdrop and floor (`apps/studio/stagekit/look.ts`).

## Notes

1. Click **Ghi chú** (the pen icon in the top bar) or press **N**. The still image and the viewport box are captured.
2. Circle the spot to fix with the mouse, type the text, and press **Ctrl+Enter** to save.
3. Notes are saved to the selected project’s annotations folder in AAA_HOME: image, item, clip, frame, the clip's frame rate, camera angle and Studio state (like `__studio.snapshot()`). The timeline has a red mark at frames that have notes.
4. The **Ghi chú** tab in Thuộc tính (every workspace) lists the notes, opening on the **Chưa xong** (Unfinished) filter; use **Tất cả** (All), **Mục đang xem** (the item on view) or a status (Mới, Đang sửa, Chờ bạn xem, Mở lại, Xong: new, in progress, waiting for you, reopened, done) to filter. Click a note, or press **Enter** on it, to return to the exact item, clip, frame, stage, camera and tab it was written at (**Về chỗ ghi chú**). Each note is a row: **Tab** reaches the list, **↑** and **↓** go from note to note, **Tab** again reaches the note's own buttons. **Sao chép liên kết** copies the address of that exact place. In the command palette (Ctrl+K): **Về chỗ ghi chú** for each open note, each filter, and **Xuất ghi chú thành JSON** (Export notes as JSON).
5. When an agent has finished a fix, the note moves to "Đã sửa, chờ bạn xem" (Fixed, waiting for you; the filter says **Chờ bạn xem**): click **OK** to close it or **Chưa được** (Not yet) to reopen it. While the Ghi chú tab is open the list is read again every 4 seconds (and at once when the tab comes into view), so a change an agent writes on disk shows within 5 seconds, with a message such as "Đã sửa, chờ bạn xem: …" and its **Xem** button (back to the note). Nothing is read while the tab is hidden.
6. Notes for items removed from the Studio are under **Mục đã bỏ khỏi Studio** (Items removed from the Studio); click **Đóng ghi chú** (Close note) to close them.
7. Closing a note you are writing (Esc, **Hủy**, the X) with text typed or a ring drawn asks first: **Viết tiếp** (keep writing) or **Bỏ ghi chú** (discard it).
8. Without the project's server the notes stay in this browser: the text in localStorage, the pictures in an IndexedDB of the project (`<project>:vesper_studio_notes_v1:pictures`); pictures an older Studio kept in localStorage move there the first time. **Xuất ghi chú** writes both into one JSON file.

## Workspace Nhân vật

- **Sổ nhân vật** (`apps/studio/characters/registry.ts`): one button per item, in the groups Nhân vật, Boss, Trang bị, Model từ máy (characters, bosses, equipment, models from the machine). For the item on view: name, kind, source, rig root, attachment points, look-at bone, equipment, files, notes and Spine 4.1 reference notes (read-only, see [spine.md](../research/spine.md)). **Model trên sân** (Model on stage): triangles, vertices, meshes, bones, textures, materials, LOD levels and blendshapes read from the object actually being drawn, re-read every second while the tab is open. What the Studio itself draws on the model (the Rig tab's modes, skeleton, sockets and gaze line) is not counted, so the numbers and the Vật liệu cards stay the same with a Rig mode on.
- **Phiên bản** (Versions, in the entry of a character finished in Xưởng nhân vật): one button per finished VRM, **Bản 2**, **Bản 1**…, newest first, the one in use pressed. Each **Hoàn tất**, and each change the agent finishes in **Đã xong**, makes a new version, which is then in use. To go back to an earlier version, click it (or Ctrl+K, **Dùng một bản khác của nhân vật**): the project uses it from then on, in **Nhân vật** and **Hoạt ảnh**, and the stage swaps the file. The next finished change is numbered after the newest and is in use again.
- **Ngân sách model** (Model budget, dev only): a table that reads `work/<id>/asset-manifest.json` and `projects/studio-demo/catalog/budgets.json` through `/__studio/assets`; a red cell is over budget (bytes, triangles, bones, texture size). **Đọc lại** (Reload) writes a new manifest. A build has only the numbers read from the scene and a reminder to run `npm run studio:assets`.
- **Mở model từ máy…** (Open model from this machine…) takes a self-contained `.glb` or `.gltf`, reads it through an object URL (no upload, no copy into the project), compiles it and only then shows it in its own place with a floor disc. The model goes into the tree in the **Model từ máy** group and is gone when the page reloads; its row shows bytes, triangles, bones, texture size and the cells over the `default` budget; files over 40 MB get a warning. **Bỏ** (Remove) takes the model down and frees it. To keep a model in the project, import it in the **Tài nguyên** panel.
- **Rig:** skin count, skeletons, bones, vertices, triangles, blendshapes, attachment points, head bone.
  - **Khung xương** (Skeleton) draws the bones on the body; **Điểm gắn** (Attachment points) draws axes at the hand bones, grips and weapons.
  - **Chế độ vật liệu** (Material mode): **Gốc** (Original), **Wireframe**, **Trọng số** (Weights; skin weights of one bone: dark blue 0, red 1), **Xương chi phối** (Dominant bone; each vertex takes the color of the bone that influences it most). Each mode is a second skinned mesh, compiled in advance when the rig is read; the original material does not change. Sổ nhân vật, Vật liệu, LOD and the GPU memory in Hiệu năng leave the modes and helpers out (they read the model, not the Studio's view of it).
  - **Hướng nhìn** (Look-at): a yellow ray from the head bone to the target point; drag the yellow ring to move the target; a line of numbers reads the angle offset.
  - Blendshapes in the groups Mắt, Miệng, Mày, Khác (eyes, mouth, brows, other); sliders and number fields hold values over the game; the reset button (the counter-clockwise arrow) gives them back to the game. Changing items releases everything.
- **Vật liệu** (read-only): material count, textures and estimated texture memory; one card per material; a sortable texture table.
- **LOD** (bottom panel, read-only): each level of `T.LOD` with distance, triangles, meshes. Today no model has LODs: the table has one row "Gốc · LOD0" (Original · LOD0).

## Workspace Hoạt ảnh

- Pick a character in the **Nhân vật** row; the item's clip list is below, grouped (each group once, in the order of its first clip), with a search box that ignores Vietnamese marks ("bieu cam" finds Biểu cảm), and each row shows the length and frame count. Select a clip to scrub and see the pose at each frame. Tacet Construct has no clips: its "clips" are the two strikes `Strike_Parry` (yellow) and `Strike_Dodge` (red). For HIYUKI, open **Hoạt ảnh → Di chuyển** for **Đi bộ** (`walk`, 11.20 s, 14.92 m), **Chạy nhẹ** (`jog`, 2.80 s, 6.32 m) and **Đi bộ → Chạy nhẹ → Đi bộ** (`walk_jog`, 6.53 s, 11.29 m). Scrub at 60 Hz. Turn on **Tại chỗ** to inspect the feet or turn it off to follow the travelled distance; with it off the floor's grid and shadow follow her, so the whole 14.92 m walk stays on the grid. Use **Lặp** to repeat the clip. Both transitions belong to a single [authored clip](../planning/gait-motion.md). HIYUKI also has the groups Biểu cảm (expressions), Tuyết Mai · Kiếm, Combat…; Tạ Hồi Yến (with her private VRM) has the Xuyên Vũ takes. A character finished in **Xưởng nhân vật** has **Đi bộ** (the workshop's walk VRMA, the one **Chạy thử** plays), on the version the project uses.
- **Dòng thời gian** (bottom panel, also in **Kỹ năng VFX**): one named lane per mark kind (Trúng đòn, Vung, Hit-stop, Hủy đòn, Cắt máy, Ghi chú; Nhịp when the move has beats: hit, swing, hit-stop, cancel, camera cut, notes, beat), each kind with its own shape, over a ruler of seconds and frames. A clip with none of the combat marks (an idle, a walk, an expression) shows only the lanes that have marks, and the line "Clip này không có mốc nào" when none has. Click or drag on the ruler, or on a lane away from its marks, to scrub; **Tab** to the ruler and **←** **→** step one frame, **Shift+←** **Shift+→** ten, **Home** and **End** go to the ends. Click a mark to go to it. Under the lanes is the mark table (frame, second, detail), one button per mark (the marks on the lanes take no Tab). **Ctrl+→** and **Ctrl+←** step through the marks. Two lanes show only when they have marks: **Khóa chân** (Foot locks, measured from the foot-lock traces) and **Khóa khai báo** (Declared locks, the clip's own `footLocks`); the left foot is the upper half in blue, the right foot the lower half in orange.
- **Soi clip** (Thuộc tính, `apps/studio/inspect.ts`):
  - **Dấu xương** (Bone traces): draws the path of up to 6 bones, one mark per frame, one color per bone. Pick a bone in the **Xương** (Bone) box, **Thêm** (Add); **×** removes it.
  - **Khóa chân:** a ring on the floor each time a foot touches the ground, by the game's foot-lock rule (under 2.5 cm, rising or falling slower than 0.3 m/s); colored by slip: green under 1 cm, yellow under 3 cm, red from 3 cm. **Lấy mọi frame** (Capture every frame) scrubs through each frame once (with progress and **Dừng**, Stop) and then writes the table of ground contacts.
  - **Gắn nhanh** (Quick attach): pick **Nguồn** (Source: a GLB from the character sheet or **Tệp trên máy này…**, a file on this machine), pick **Clip**, **Gắn** (Attach). The clip is matched to the skeleton on stage by bone name; under 90% match or a missing root bone, it is not attached and the reason is shown. The timeline controls the attached clip. **Bỏ gắn** (Detach, or **Ctrl+Z**) restores the previous state. Animation is not transferred between two skeletons with different bone names.
- **Tham khảo** (Thuộc tính, also in **Kỹ năng VFX**): compare with the source video right on the stage, by the 1:1 standard for size, coverage and duration.
  1. **Nạp video…** (Load video…) picks a file on the machine; the video opens only in this browser, is not uploaded, and has no sound.
  2. Pick a clip. When **Theo clip** (Follow clip) is on, the video stays on the frame that matches the clip: stopping, **← →**, scrubbing and **½ ¼** all carry the video along; if it drifts more than 2 frames while playing, the video is pulled back.
  3. Find the move's start frame in the video (**◀ Video**, **Video ▶**, **Tua video**, scrub video), stop the clip at the matching frame, **Khớp frame này** (Match this frame); **−1f / +1f** adjust the offset. The offset and **FPS video** are remembered by file name. The line at the bottom of the drawer reads the video's second and frame, the clip frame (at the clip's own rate, the same number as the transport's frame) and the offset.
  4. **Cạnh** (Side; a frame in the top-left corner, adjust **Cỡ khung**, frame size), **Chồng** (Overlay; covers the whole view, adjust **Độ mờ**, opacity; **Hiệu số**, difference, darkens what matches and brightens what differs), **Ẩn** (Hide).
- **Chuyển động** (bottom panel): **● Đo clip này** (Measure this clip) plays the clip once with its travel; **▶ Quét tất cả** measures every clip (**Dừng** stops after the clip being measured). They measure the character on stage, its own root and feet: HIYUKI, Tạ Hồi Yến, a character from **Xưởng nhân vật** (`apps/studio/subject.ts`). An item whose skeleton has no feet (the Tacet Construct, a weapon) measures nothing and says so in a notice. The table records how far the feet slip while on the ground (cm, left and right) by the foot-lock rule; the **mang** (carry) column is the shared speed of both feet, already subtracted (near 0 when the clip travels as it plays; the foot markers of Soi clip with **Tại chỗ** on show the travel it leaves out). The graph is the height of both feet (left blue solid line, right orange dashed line); a red line marks fast slipping. **Vết** (Trail) draws the path of the root and the ground contacts. **Xóa** has **Hoàn tác** for 8 seconds.
- **Số đo** (bottom panel, also in **Kỹ năng VFX**), by the 1:1 standard of the old Xiao measuring kit (archived in `D:\claude-archive\xiao-removed`; 1 H is the character's height):
  - **Thước H** (H ruler): a yellow ruler next to the character, marks every 0.25 H up to 2 H, showing how many meters 1 H is.
  - **Đo đoạn** (Measure segment): drag on the view to get H and meters; drag on the reference video to get pixels; **Đặt làm 1 H của video** (Set as the video's 1 H) to convert to H (remembered by file name). When on, dragging the mouse measures instead of orbiting the camera.
  - **Độ phủ** (Coverage): the percentage of the view that is effect (white, blue, yellow), with the same mask as that kit's measure.py; it needs a dark background: click **Nền tối** (Dark background).
  - **▶ Đo chiêu**: replays the move or clip and reads coverage, coverage per H², white and yellow peaks, rise and fade frame counts, and lifetime. With a **Theo clip** video it reads the video too, and the **1:1** column reports ok or LỆCH (off) (coverage ±15%, white ±2, yellow ±1.5, rise ±2, fade ±3 frames).

## Workspace Kỹ năng VFX

- The **move list** is under the item tree. Click a row to play exactly that move through the game's input, with cooldowns and energy preloaded; each time it is the first move of a new fight. **½ ¼** plays slowly (click again to return to 1x); the loop button loops the move. At the top of the list: **Phát lại** (Replay), **Hình nộm** (Dummy; Tacet Construct stands in front, does not hit back and does not fall; rows that need a target place the dummy themselves), **Hit-stop**, **Rung** (Shake).
- **Về khung** (Back to frame) for a move the fight plays (it cannot be scrubbed): type N under the source name in Danh mục and click **Về khung**; the move plays again in fixed 1/60 s steps, counts "n/N" and holds at step N (it waits for the fight to load first). While it holds, the transport shows **Đang giữ khung N** with **Tiếp** (Resume), the same as **▶ Tiếp** in Danh mục (U1.7). The hold also ends when you play another move or clip, choose another item or leave **Kỹ năng VFX**, so the game never stays frozen in another workspace.
- Bosses have their real strikes with their VFX: Tacet Construct's two. The stand-in fighter has no moves, so no fighter rows show (Qingxiao's went with her on 2026-12-21).
- **HIYUKI:** the **Chiêu hoàn chỉnh** (Complete moves) group has 13 versions (Iai, the R1 sword moves, Lôi Trảm, Thủy Trảm and their variants); the remaining Tuyết Mai groups hold motions and sub-sections. For example `?ws=vfx&item=hiyuki&clip=Hiyuki_Water&t=11` (Thủy Trảm), `clip=Hiyuki_Lightning&t=2.65` (Lôi Trảm). These moves are showcase versions, with no damage or keys in **Phòng tập** yet. Repack them with `node projects/studio-demo/pipelines/hiyuki-twin/elements-pack.mjs`; check with `node tests/hiyuki-twin.mjs`, `node tests/studio-vfx-catalog.mjs`. See the [HIYUKI profile](../production/character/hiyuki.md).
- **Kỹ năng** (Thuộc tính; `apps/studio/vfx/layers.ts`, `skill.ts`, `preset.ts`): each move is an effect source with layers.
  - **Lớp** (Layers; also the checkboxes under the source name in Danh mục): **Kiếm** (Sword; Qingxiao's blades were the only ones it drew, so since 2026-12-21 it has nothing in the scene), **Vệt** (Trail), **Sóng xung kích** (Shockwave), **Rung camera** (Camera shake), **Uniform …** (values held in the Shader tab). A layer that is off is only hidden when drawing; game state and materials do not change. The shockwave's screen distortion cannot be hidden yet.
  - **Kiếm:** ink, qi, erosion of the blade; **uProgress rig kiếm** (sword rig uProgress); the ↺ button gives the value back to the game.
  - **Seed** of fixed-step runs (default `0x9e3779b9`); a non-default seed goes into the link.
  - **Đường tốc độ** (Speed curve): 2–8 `t:rate` points joined by straight lines (`t` 0–1 over the move's length, `rate` 0.05–4); drag points, click an empty spot to add one, double-click to remove one, or type into the text field and press Enter.
  - **Preset:** **Lưu preset** (Save preset) saves the source, seed, speed curve, layers, shake factor, sword color and held uniforms in the browser, per project; Shader tab presets show with the suffix "(shader)". **Lưu tệp** (Save file) downloads JSON; **Mở tệp** (Open file) checks the file first, and refuses a wrong version or value and says why.
- **Shader** (Thuộc tính): **Quét** (Scan) lists the shader materials in the scene (● visible, ○ hidden); freeze the image mid-move and scan to see the effects on screen. Pick a material; each number uniform has a slider and a number field (`uProgress` 0–1 is the effect's lifetime; typed numbers are held exactly, even outside the slider's range), colors have a color picker, vectors have one field per component. Held values override the game; the reset button or **Trả hết** gives them back. **Lưu preset** asks for a name; click a name to apply it, the trash can to delete it; **Tải JSON** (Download JSON) saves every preset.
- **So sánh** (bottom panel): pick a move in the **Chiêu** (Move) box and **Lưu mốc** (Save baseline) before editing: the move plays at fixed 1/60 s steps, and images at the hit frames, the marks and evenly spaced steps to the end of the move are kept in the browser (per project); **Thêm frame này** (Add this frame) adds the frame the move is stopped at. A move that already has a baseline asks first: **Hủy** (Cancel) or **Ghi đè** (Overwrite; the old baseline becomes the previous baseline). When done editing, **So với mốc** (Compare with baseline): each step shows the baseline, now and the difference (red, four times brighter); click an image to enlarge it; a step that differs by more than 2% gets a warning. **Phát hai lần** (Play twice) tells you whether the move is the same each time. Fixed-step runs draw in a fixed 16:9 frame (1280 x 720), so baselines compare across window sizes. An old baseline from a different frame version shows as "Mốc cũ" (Old baseline) and needs to be saved again.
- **Hồ sơ** (bottom panel, dev and preview only, `apps/studio/vfx/dossier.ts`): the VFX skill's 22-step process for one dossier `work/vfx-ref/<nhân vật>/<hiệu ứng>/`:
  - **Brief** (`brief.md`), edit it and **Lưu brief** (Save brief).
  - **22 bước 00–21** (22 steps 00–21) from `.agents/skills/aaa-combat-vfx/references/workflow.md`: the approval state read from `log.md` (Đã duyệt, Tự duyệt, Chờ bạn duyệt, Dừng: approved, self-approved, waiting for your approval, stopped) and the files each step left. The tab has no approve button; approval still goes through chat.
  - **Running the skill's scripts** (see **Long tasks and jobs**): **01 · Quay bản sạch** (Capture clean take), **10 · Đo** (Measure), **18 · Kiểm sự kiện** (Check events), **19 · Quay bản có hiệu ứng** (Capture take with effects) and **So sánh**. When the folder does not match any character in `capture.json`, the buttons are off with the reason; today `capture.json` has no characters, so the capture buttons are off.
  - **20 · Đo hiệu năng** (Measure performance, in the page): plays the open source frame by frame with three layer setups (all off, **Lớp lõi** (Core layers), all layers) and writes `perf.md`. The numbers are right only when the machine is idle.
  - **Spec** (spec.json): one field per entry and per layer, with `spec-check`'s message next to each field (the same as `node .agents/skills/aaa-combat-vfx/scripts/spec-check.mjs <spec>`); **Thêm lớp** (Add layer), **Bỏ** (Remove), **Lưu spec** (Save spec).
  - **Làn các lớp** (Layer lanes), **Ngân sách** (Budget; `spec.budget.drawCalls` against the measured draw calls, **Đo lệnh vẽ**, Measure draw calls), **Ảnh tĩnh** (Stills) at each accent frame and key frame (`pose-<f>.png`, `take-<f>.png`, `orbit-<n>.png`).
  - **Tạo hồ sơ từ hiệu ứng này** (Create a dossier from this effect; source `game` or `spec`): creates the folder and `brief.md` from the skill's template, prefilled with the source, clip, frame count, marks, anchor points and draw calls.

## Thư viện SFX

A list of every sound (`apps/studio/sfx/`, loaded the first time the workspace opens): synthesized sound slots, extra sounds, the foley bank, the cues of HIYUKI's sword. Search works without diacritics; **Nhóm theo** (Group by) **Nguồn** (Source) or **Ai dùng** (Used by).

- **Âm đang chọn** (Thuộc tính): the parameters as the code sets them (view only), the variants, **Nghe** (Listen), **Dừng**, **Đo** (Measure), which moves call the sound and which foley samples are mixed in. **Nghe** goes through the game's mixer, so **M** mutes it.
- **Đo âm** (bottom panel): waveform, spectrum 20 Hz – 20 kHz, peak, RMS, loudest 100 ms, LUFS (BS.1770), crest factor, left/right correlation, spectral centroid. Measured in an `OfflineAudioContext`, not played through the speakers.
- Sounds are synthesized in code only (`packages/audio/`); the library writes no files. The timeline has no SFX lane yet.

## Thư viện VFX

Danh mục lists the test rooms (Huyết Hoa, Nhật thực, Lục thức, Nét chém, Thiên Lôi, Tứ Linh, Nguyệt Môn, Long Ấn, Tam Ấn, Cẩm Lý, **Bàn phối** (Mixing desk), **Mẫu vật liệu** (Material samples)), the test source **Mẫu hợp đồng khung hình** (Frame contract sample), three builds **Eclipse 13s**, **Crystal Prism Slash**, **Crimson Starburst Leap**, the **98 hiệu ứng tham khảo** (98 reference effects) button and **Về Kỹ năng VFX** (Back to VFX skills).

- Click a name to open a room; the room's panel shows right above the list. A room opened from anywhere returns to this workspace; switching to another workspace closes the room. **Đóng phòng** (Close room) returns to the stage.
- Rooms stand on the shared stage (`apps/studio/vfx/labhost.ts`); the **Sân** (Stage) box switches between **Tối** (default) and **Sáng**, and the Studio remembers it for later rooms. **Tứ Linh** keeps its own stage set; the prebuilt **Nhật thực** scene and the three builds stay exactly as the originals.
- **Huyết Hoa** has 10 templates sharing one build: pick a template, **Khung chính** (Key frame), drag to orbit or **Góc gốc** (Original angle), toggle **Quầng sáng** (Glow) and **Lưới sàn** (Floor grid).
- **98 hiệu ứng tham khảo** opens the **Thư viện** tab in the bottom panel: 98 effects by 00GameDevs (MIT, `vendor/00gamedevs/`), each card with a thumbnail, a Vietnamese name, the original name, group and duration. Search works without diacritics, with ten group buttons; arrows, **Home**, **End**, **Enter**. The thumbnails are one atlas (`vendor/thumbs/00gamedevs.webp`), recaptured with `node tools/studio/vfx-thumbs.mjs <build>`.
- Selecting a card loads exactly its file and shows it in the room view (no tone mapping, no bloom). The **Hiệu ứng** tab shows the license, original page, sha256, three version and its own cost (draw calls, triangles, programs).
- **Đặt vào cảnh** (Place in scene) exists only for effects in `tools/studio/vfx-scene-ok.json`: it creates an instance of the effect in the Studio scene, hides its lights, anchors it at **Vị trí nhân vật** (Character position), **Mũi kiếm** (Sword tip), **Chuôi** (Hilt) or **Điểm gắn**, plus an offset and scale; it plays on the time of the selected clip. This is reference material: it is not attached to the moveset.
- The 00GameDevs files are served through the dev or preview server.
- **When something does not load:** the card grid, **Hồ sơ** and **Thư viện SFX** each come in their own file; one that does not load shows "Không mở được …" with the reason and **Thử lại** (Retry; commands `lib.load`, `dossier.load`, `sfx.load`, which exist once that part has failed). A room that does not open says why, with **Thử lại**, and leaves the stage as it was. A card whose file does not load says so in **Hiệu ứng**, with **Thử lại**. Picking cards quickly always ends on the last card picked.

## Phòng tập

Choose Tạ Hồi Yến before taking control to fight with Xuyên Vũ; any other item hands the controls to the stand-in. To start with Xuyên Vũ, open `?project=studio-demo&practice&item=ta-hoi-yen` after installing the [private model](../production/assets.md).

For Tạ Hồi Yến, use **WASD** to run and **Shift** or right click to dash. Click once for a single cut. Click during the cut to queue the next one, or hold the left button for three cuts. An attack queued during the dash starts on landing. After a hit you can dash out at the cancel marker. The HUD shows each hit and the combo total. The three base values are 900, 1,100 and 1,800. A miss deals no damage. A broken opponent takes 42% more damage.

- **Danh mục** (`apps/studio/arenas/practice-panel.ts`):
  - Under **Đấu sĩ** (Fighter): the stand-in (**Đấu thủ tạm**, "Chưa có chiêu"), or **Lên sân** (Enter stage) beside Tạ Hồi Yến to bring her on; then **Điều khiển trực tiếp** (Direct control).
  - **Đối thủ** (Opponent): **Hình nộm**, **Tacet đánh trả** (Tacet fights back); pick before entering, and the choice is kept.
  - **Trận đấu** (Fight): **Cho boss đánh** (Let the boss attack; key T while in control), **Đặt lại trận đấu** (Reset fight; X), the **HUD trận đấu** (Fight HUD) switch (health bars, moves, notices; remembered per project).
  - **Phông thử** (Test backdrop): **Sân chung** (1), **Sân thủy mặc** (ink-wash stage; 2: dó paper, ink-painted mountains, ink pools, drawn with a canvas in code), **Đấu trường cũ** (old arena; 3: the Torii stage with a HUD). Leaving **Phòng tập** returns to the shared stage; entering again remembers the previous backdrop. The palette's old command **Nền studio hoặc đấu trường** offers **Đấu trường cũ** only here too.
- **Điều khiển trực tiếp** (in Danh mục or at the bottom of the viewport), or open `?project=studio-demo&practice` to go straight in: keyboard, mouse and camera pass to the fight. Danh mục, Thuộc tính, the bottom panel and the timeline collapse; the top bar and the mute button stay. On entry, a looping move stops, speed returns to 1x, **Lặp** and **Tại chỗ** turn off; Tạ Hồi Yến fights as herself; any other item (a boss, a weapon, HIYUKI) hands the controls to the stand-in.
- **Esc** or **Thoát điều khiển** (Leave control) restores the exact item, clip, time, speed, camera, workspace and panels from before.
- **Kiểm thử** (Thuộc tính; `apps/studio/qa.ts`):
  - **Hit-stop** on/off and **Rung camera** (0–1); these are also the two buttons **Hit-stop** and **Rung** at the top of the move list. Reloading the page returns them to on and 1.
  - **Chụp ảnh** (Take screenshot, **P**): one PNG at the exact draw buffer size, named `<mục>-<clip>-f<frame>.png`.
  - **Chuỗi frame** (Frame sequence, at most 240): replays the move just viewed (or the clip) at 1/60 s steps and captures one PNG per step; two runs give the same sequence.
  - **Xuất gói QA** (Export QA bundle): `vesper-studio-qa` JSON version 1 with the Studio state, hit-stop and shake, performance numbers, captured images with sha256, and presets. **Nhập gói** (Import bundle) checks `schema` and `version`, then returns the Studio to exactly that state.
  - Under dev or preview, images and QA bundles are written to `work/studio-demo/qa/<ngày>/` (the server accepts requests only from the Studio page itself on this machine); on a static host the browser downloads the files.

## Xưởng nhân vật

The workshop where an agent builds a VRM avatar from one picture, step by step (rounds A3 to A6 of [charakuru.md](../planning/charakuru.md)). The interface is in `apps/studio/avatar/`, in Vietnamese only. The workspace keeps the id `charakuru` so old links still work. Every step has its own tools in `apps/studio/avatar/steps/`: steps 1 to 3 from round A4, step 4 from A5, steps 5 to 7 and Đã xong from A6.

- **Opening:** **Alt+2**, the rail, `?ws=charakuru` or `?ws=vrm`. Entering puts the item away and rests the stage. The workshop's spot on the shared stage is drawn by the main renderer: there is no second WebGL context, and each step's meshes and textures are freed when another step shows.
- **Danh mục:** the project's characters, newest first, each with its thumbnail, its step and the agent's state (**Đã chép, chờ agent**, **Agent đã nhận, đang khóa**, **Agent đang chạy**, **Lỗi**). The toolbar: **Tạo mới** (Shift+N), **Nhân bản** (Shift+D), **Đổi tên** (F2), **Xóa** (Shift+Delete, asks first), **Nhập .charakit** (Shift+I).
- **The strip of steps** at the top of the viewport: **Nguồn → Ảnh → Kiểm mesh → Tỉ lệ → Rig → Biểu cảm → Chạy thử → Đã xong** (Source → Images → Mesh check → Proportions → Rig → Expressions → Test run → Finished). A step already passed opens to review it; a step ahead stays closed. **Shift+←** and **Shift+→** move between the steps that can be opened. While an agent works on the character, the strip is locked.
- **Bước** (Thuộc tính): what the step does and when it is done; **Đặc điểm cần giữ** (Features to keep, step Nguồn, saves when the box loses focus, Ctrl+Z undoes it); one **Nhờ agent: …** button per request the step can make (Shift+A asks for the first one); **Làm lại từ bước này** (Redo from this step, Shift+R, on this character or on a copy) when reviewing; **Sang Chạy thử** (Shift+C), **Hoàn tất** (Shift+F, asks first: it moves the character to Đã xong and keeps a new version), **Xuất VRM** (Shift+E, off until **Thông tin VRM** names a **Tác giả**; the button's tooltip and Ctrl+K say why) and **Xuất .charakit** (Shift+K) on the steps they belong to.
- **Tỉ lệ** (Proportions, step 4, round A5, `apps/studio/avatar/steps/proportion.ts`): the head, body and hair the agent assembled, to size and place before the rig. The main view is **Tự do** (Free: the Studio camera); on its right, **Chính diện** (Front) and **Bên phải** (Right side) are orthographic frames drawn by the same renderer, each with a height ruler and the three-view picture behind the model. Click the head or the body to choose it (or **Đầu** / **Thân** in Bước, Shift+P). The gizmo on the chosen part: the arrows move it along one axis (red left–right, green front–back, blue up–down), the white ball moves it freely in the view plane, the white ring sizes it; dragging a handle does not turn the camera. Bước shows **Số đo** (Measurements: **Chiều cao** height, **Cao đầu** head height, **Ngang vai** shoulder width, **Dài chân** inseam), **Nhập số** (typed values: height, size in %, offsets in cm) with **Về mặc định** (Reset the part), and **Ảnh ba mặt** (Three-view pictures: **Hiện ảnh ba mặt** Shift+H, **Độ đục** opacity, the picture being fitted, **Cỡ ảnh**, **Ảnh lên xuống**, **Ảnh trái phải**, **Ảnh về mặc định**). Each drag, typed value or reset is saved when it ends and is one Ctrl+Z step. A step already passed, or a character the agent works on, is shown read-only without the gizmo. The behaviour and the saved numbers are the kit's: `node tests/avatar-proportion.mjs` runs the kit's code beside the Studio's on the same data; `node tests/studio-avatar-step4.mjs <build>` tests the step in the browser.
- **Step 1 · Nguồn** (Source picture): until there is a picture, the frame is a drop zone (**Thả ảnh nguồn vào đây**: drop a file or click to choose one; PNG, JPEG or WebP up to 20 MB) and the Bước pane lists what makes a good source picture (**Cả người**, **Một nhân vật**, **Ít che khuất**, **Nền đơn giản**). Then the picture shows on a checker with zoom (**−**, **+**, 50 % to 400 %, **Vừa khung**) and **Thay ảnh nguồn** (Shift+O, also the drop zone's key); the Bước pane gives its size, and **Đặc điểm cần giữ** appears. **Nhờ agent: Vẽ 8 ảnh và 3 ảnh ba mặt** needs the picture.
- **Step 2 · Ảnh** (Images): the sheet shows the source picture and the 8 images (head and body; front, left, right, back) with their marks; an image the agent is still drawing is an empty frame. Click an image (or choose it in Ctrl+K) to open it large and mark what to fix: **Chọn dấu**, **Bút** (pen), **Khoanh** (ring), **Mũi tên** (arrow), **Ghi chú** (a pin; Enter on the image puts one in its middle), **Xóa dấu** (erase), three colours (Đỏ, Cam, Xanh); **Làm lại cả ảnh** (Shift+W, redo the whole image, one per image); **Đặt cạnh ảnh nguồn** (Shift+S, compare with the source); **Ảnh trước** and **Ảnh sau** (Shift+PageUp, Shift+PageDown, round through the images there are); **Về lưới ảnh** (Shift+G). Each mark adds a numbered note under **Chỗ cần sửa** in the Bước pane, where you write what to fix or remove the mark; a note and its mark light up together. Marks save 0.4 s after the last change and the marked picture for the agent 0.9 s after; Ctrl+Z undoes each change, **Xóa mọi dấu** clears them. With marks the step asks **Nhờ agent: Vẽ lại ảnh đã đánh dấu (n)**; with none and all 8 images, **Nhờ agent: Dựng mesh đầu và thân**.
- **Step 3 · Kiểm mesh** (Mesh check): the head or body mesh the agent made, read from its FBX file, as a plain grey solid seen from both sides on a slow turntable on the stage. At the frame's foot: **Đầu** or **Thân**, **Xoay chậm** (Shift+Space), **Chính diện** (face front), **Wireframe** (Shift+L). The Bước pane gives the file's vertices (**Đỉnh**), triangles (**Tam giác**) and materials (**Vật liệu**), and **Nhờ agent: Dựng lại đầu** or **Dựng lại thân** to make one part again; **Tách phần, UV, texture và ghép** needs both meshes.
- Looking back at a step, or while the agent works on the character, steps 1 to 3 are read-only: no upload, no marks, no remake buttons.
- **Thông tin VRM:** name, author, version, contact and the licence choices written into the VRM. Each field saves when it loses focus; Ctrl+Z undoes it.
- **Asking the agent** (round A7, `apps/studio/avatar/requests.ts`): **Nhờ agent** opens a dialog with the route (**Bước 1 · Nguồn → Bước 2 · Ảnh**) and the request text, which can be edited before copying (**Đặt lại** brings the server's text back). **Chép lời nhờ** (Copy request) makes the request with the text as shown and copies it once the server has accepted it; if the server refuses (another request is live, the character is locked), the dialog says why and nothing is copied. If the browser refuses the clipboard, the text is selected in the dialog to copy by hand. The dialog then waits: **Chép lại** (Copy again), **Rút lại** (Take back: the agent can no longer take it) and **Đóng** (Close: the request stays and waits in Tiến trình). Paste it in a Claude or Codex session in the AAA Studio folder. When the agent takes it, the dialog closes, the character locks, the request becomes a long task (the progress bar and **Dừng** at the top of the bottom panel) and the Bước pane and **Tiến trình** show the work list in Vietnamese, the step the agent is on, its last line and **Dừng việc** (Shift+X, asks first; the task's **Dừng** stops at once). Stopping puts the character back as it was when the agent began. A failure stays in the Bước pane and Tiến trình with the agent's reason until **Đóng lỗi** (Shift+X); what the agent saved before failing stays, as in the kit. Only one character works with an agent at a time.
- **Time limit** (A7; the kit has none): a request with no sign from the agent for 30 minutes (no begin, no progress) shows **Quá hạn, agent chưa báo** in Danh mục, the Bước pane and Tiến trình, and stays locked until the user chooses: **Rút lại** (Shift+X, asks first while locked) puts the character back as it was; **Đóng việc** (`avatar.closeRequest`, asks first) ends the request and keeps what the agent saved. Either way the agent is told to stop at its next report. An agent that reports again before that clears the mark.
- **Nhờ agent sửa nhân vật đã xong** (the free request, on **Đã xong**): the kind of change (**Màu và hoa văn**, **Sửa dáng nhỏ**, **Phần đung đưa**, **Thêm hoặc sửa biểu cảm**, **Việc khác**; `avatar.freeSkill`), **Việc cần làm** (needed before asking, up to 4,000 characters) and **Gửi kèm ảnh màn hình hiện tại** (on by default). With the switch on, copying the request sends a picture of the view (PNG, at most 1280 px wide) that the agent's begin lists; if sending it fails, the request still goes without it.
- **Errors** read in Vietnamese by their code (an unknown request, a wrong state, another character's request, the project key missing on the local API, a server that does not answer), never as a bare HTTP status.
- **Tiến trình** (bottom panel): the current request and **Nhật ký** (log). The list and the request are asked for every 2 seconds, one read at a time and only while the workspace shows and the page is visible; leaving the workspace stops the read in flight, a read that takes more than 10 seconds is given up ("Server của Studio không trả lời kịp"), and after a failure the next read waits longer, up to 16 seconds, until one succeeds.
- **Rig** (step 5): the VRM the rig request made, with its bones drawn over it. **Hiện**: **Xương chuẩn** (standard bones, Shift+B) and **Xương đung đưa** (swaying bones), each with its count. **Thử khớp** (joint test): **Nâng hạ tay**, **Khuỷu tay**, **Đầu gối**, **Vặn người**, **Nghiêng đầu**, one slider each in degrees within the kit's limits; **Về tư thế đầu** (rest pose, Shift+T); **Lắc thử phần đung đưa** (shake test, Shift+J) shakes the figure once so the swaying parts follow. Nothing here is saved: it is how the user checks the agent's weights and springs.
- **Biểu cảm** (step 6): the grid of expressions (**Không biểu cảm** first), **Độ mạnh** (strength), **Khẩu hình** (mouth shapes A I U E O, **Đọc lần lượt** reads them in turn, Shift+V), **Tự chớp mắt** (automatic blink, Shift+Q), **Hướng nhìn** (gaze: Thẳng, Lên, Xuống, Trái, Phải) and **Độ xoay mắt** (gaze range, 50 to 250 %, shown in degrees). The gaze range is saved with the character a moment after the last change, Ctrl+Z undoes it, and it is written into the exported VRM's lookAt. **Cần sửa gì ở biểu cảm** under the tools goes with **Nhờ agent: Sửa biểu cảm**.
- **Chạy thử** (step 7) and **Đã xong**: **Chuyển động**: **Đi bộ** (the kit's walk VRMA, `packages/avatar/assets/elyth-base-walk.vrma`), **Đứng chờ** (idle), **Đứng yên** (rest pose) and every VRMA added with **Thêm chuyển động** (Shift+M; kept for every character, as in the kit); **Tạm dừng** / **Chạy** (Shift+U). **Tệp VRM** lists what the file holds (standard, bones, swaying bones and chains, expressions, gaze, size) and what export still needs: **Xuất VRM** needs an author in **Thông tin VRM**, whose name, author, version, contact and licence are written into the exported VRM. **Đã xong** also shows the grid of expressions: the one the preview wears.
- The frame at the foot of the viewport says what the figure does (bones, the expression and its strength, the motion). The VRM is drawn by the main renderer and freed when another step shows; the view of each step is made again from the file each time it shows.
- **Data:** the workspace talks to `/studio-api/v1/projects/<project>/avatars/…` through `apps/studio/avatar/api.ts`, the one client of these routes (U4.9): Nhân vật's finished characters and the data-only editor read their versions through it too. Every refusal is told in Vietnamese words chosen by its code (the kit's, the local API's and the project registry's, such as `PROJECT_NOT_OPEN_IN_API`), or by its HTTP status for an unknown one; a code, an HTTP status or the server's English never shows. Since round A7 it uses the project's routes, which the dev server, the preview server and the local API serve ([local architecture](../architecture/local.md#characters)); `?avatars=mock` runs it on an in-browser mock (`apps/studio/avatar/mock.ts`) with three sample characters, which the tests of rounds A3 to A6 use. The mock draws sample pictures and meshes in the page (`apps/studio/avatar/steps/sample.ts`), and from Rig on its characters carry a small VRM made in code (`packages/avatar/sample-vrm.mjs`). Tests: `node tests/studio-avatar.mjs <build>` (the shell), `node tests/studio-avatar-steps13.mjs <build>` (steps 1 to 3), `node tests/studio-avatar-step4.mjs <build>` (step 4), `node tests/studio-avatar-steps57.mjs <build>` (steps 5 to 7), `node tests/avatar-export.mjs` (the exported VRM and `.charakit`), `node tests/avatar-requests.mjs` (every state of a request with a simulated agent), `node tests/studio-avatar-requests.mjs <build>` (the request in the Studio on the real routes), `node tests/studio-avatar-client.mjs <build>` (the client: errors in words, single-flight polling, abort on leave).
- **Into the project** (round A8): **Hoàn tất**, and a change the agent finishes in **Đã xong**, keep the finished VRM as a new version in the project's SQLite index; the character then opens in **Nhân vật** and **Hoạt ảnh** (see Selecting an item, and **Phiên bản** in Sổ nhân vật).
- **Configuration:** none needed. The characters are the open project's, in `AAA_HOME\projects\<project>\avatars` ([local operations](../operations/local.md#characters-xưởng-nhân-vật)); the kit's `%APPDATA%\Charakuru` is not read, and `pipelines/avatar/import-legacy.mjs` copies characters from it. Keep AAA_HOME short: over 260 characters, Blender cannot open the files.
- **The agent's side:** the request text names the Studio address, so the kit's own app does not need to run. The agent's commands are `node pipelines/avatar/agent-session.mjs` and the other CLIs in `pipelines/avatar`. The engine needs Blender 5.2 or later and the Tripo Studio MCP for the model and rig steps; do not run Tripo without approval. Check the engine against its kit record (`packages/avatar/PROVENANCE.json`): `node tools/studio/charakuru-check.mjs`. More tests: `node tests/avatar-engine.mjs` (the engine alone, no browser), `node tests/studio-avatar-dev.mjs` (the workspace on the dev server's routes), `node tests/studio-guard.mjs` (the routes refuse other origins).
- **The old VRM workshop** (Studio v3 W3, a 1:1 copy of the kit's screens in *apps/studio/vrm/* with a renderer of its own, opened by `vrm.legacy` on the dev server since round A3) was removed in round A9; `?ws=vrm` still opens Xưởng nhân vật.

## Performance and data tables

- **Hiệu năng** (bottom panel, every workspace): FPS, p95 ms, draw calls, triangles, shaders, geometries, textures, updated 4 times a second. Each move clicked in the move list is measured from start to end: frame time (p95, maximum, number of frames over 17 ms), draw calls, triangles and **shader mới** (new shaders; must be 0). **Đo tất cả** plays every move of the item in turn. **Tải JSON** saves the table.
- **The status bar strip** (a button in the Hiệu năng tab, command `perf.hud`, remembered per browser): FPS, draw calls, triangles, shaders and **ước lượng** (estimated) GPU memory (geometry, textures, render targets, frame buffers), only for before-and-after comparison.
- **Data tables** (Hiệu năng, Chuyển động, So sánh, the mark table): the header stays put while scrolling; click or press **Enter** on a column name to sort (number columns largest first); rows that need attention have a warning icon and a reason in words ("2 khung quá 17 ms", 2 frames over 17 ms; "1 shader mới", 1 new shader). Integers separate thousands with a thin space (12 345); measurements use a decimal point with a unit (16.7 ms).

## Long tasks and jobs

- **Long tasks** in the page (**Đo tất cả**, **Quét tất cả**, **Lấy mọi frame**, the So sánh buttons, **Chuỗi frame**): a progress bar n / N and a **Dừng** button at the top of the bottom panel. These jobs drive the stage or the timeline, so one runs at a time (U1.4): while one runs, the others (and **Đo clip này**) are locked wherever they are started from, a button, a key or Ctrl+K, and say which job they wait for ("Đang chạy Đo tất cả: chờ xong hoặc bấm Dừng."). The agent's request in Xưởng nhân vật is a background task: it has its bar and **Dừng** but locks none of them. While the bottom panel is closed (the default under 1000 px high), the top bar shows the running task, its name and n / N (click to open the bottom panel) with its own **Dừng**. The command palette has **Dừng việc đang chạy**; from the console, `__studio.tasks.list()` (each task with its `kind`, `exclusive` or `background`), `__studio.tasks.cancel(id)`.
- **VFX skill jobs** (dev and preview only, `tools/vite-studio-vfx.ts`): the Hồ sơ tab buttons run four scripts from `.agents/skills/aaa-combat-vfx/scripts/` (`capture`, `measure`, `compare`, `audit`) on this machine's Vite server. One job at a time; a second job gets 409.
  - `POST /__studio/vfx/job` with `{"tool": "audit", "args": [...]}`; the arguments are checked first (only flags in the script's Usage section, characters and moves must be in `capture.json`, write paths must be under `work/vfx-ref/`, read paths must be real files); otherwise 400.
  - `capture` and `measure` hold `work/.perf-lock` like `tools/test/locked.sh` but do not wait: if the lock is taken, 409 right away.
  - `GET /__studio/vfx/job` gives `state` (`idle`, `running`, `done`, `failed`), `tool`, `args`, `code` and the last 200 log lines.
  - Dossiers: `GET /__studio/vfx/effects`, `GET` and `POST /__studio/vfx/effect`, `GET`/`PUT /__studio/vfx/file` (brief.md, spec.json, perf.md, job results; the previous version is kept as `<tên>.r<n>.<đuôi>`). Paths outside `work/vfx-ref/`, aimed at `log.md` or from another machine: 403. `STUDIO_VFX_REF` changes the root.
  - Tests: `bash tools/test/locked.sh node tests/vfx-job.mjs`; the `dossier` and `jobs` parts of `tests/studio-vfx.mjs`.

## Where data is saved

- **The store on the machine** (SQLite in AAA_HOME): catalog, project notes, sounds, presets, stage state on **Lưu trên máy**; notes on frames in the selected project’s annotations folder. See [data.md](../operations/data.md).
- **Browser, per project**: keys start with the project id, for example `studio-demo:vesper_studio_notes_v1` (fallback notes, shader and skill presets, collapsed tree groups, reference video settings, the stage of each workspace, recent commands, the **Phòng tập** HUD); So sánh baselines in the IndexedDB `studio-demo:studio-baselines`, the fallback notes' pictures in `studio-demo:vesper_studio_notes_v1:pictures`. Every key goes through `projectKey()` and `projectDatabase()` in `apps/studio/project/storage.ts`.
- **Browser, shared**: layout, the theme (`aaa_studio_theme_v1`, nothing kept under **Theo máy**), single-key shortcuts, the performance strip, audio levels and mute (`vesper_audio_mix_v1`), **Giảm chớp**, the VFX room stage tone (`vesper_room_stage_v1`).

## Console commands

`window.__studio` (version `"3.0.0"`) lets tests, tools and agents use the same commands as the interface. The list of `data-*` hooks, the members and how to change the contract are in [studio-hooks.md](../development/studio-hooks.md); agents doing interface work read the [studio-ui](../../.agents/skills/studio-ui/SKILL.md) skill.

- `__studio.commands.list()`, `run("play.replay")`, `run("fx.play", "E")`, `run("ui.show", "dock:Hiệu năng")`. Each button carries `data-cmd` with its command id.
- `__studio.ui.list()`, `show(id)`, `toggle(id)`: `ws:vfx`, `tab:Ghi chú`, `dock:Hiệu năng`, `panel:inspector`, `panel:scene`; bare names work too (`show("Rig")`). `__studio.ui.viewport()` is the viewport box (`DOMRect`); the CSS variables `--vp-left`, `--vp-top`, `--vp-width`, `--vp-height` on `<html>` are that same box.
- `__studio.snapshot()` gives the Studio state (workspace, item, stage, clip, time, move, step, speed, **Lặp**, **Tại chỗ**, camera angle, camera, Bloom, sharpness, dummy, tab, held uniforms); `restore(s)` returns to it and returns `{ applied, skipped }`; `link()` gives the address of it.
- `__studio.history.undo()`, `redo()`, `list()`; `__studio.palette.open()`, `find("do tat")`, `run(id)`.
- By panel: `__studio.rig`, `inspect`, `ref`, `measure`, `compare`, `replay`, `shader`, `skill`, `perf`, `qa`, `practice`, `characters`, `arena`, `stage`, `vfx`. `__studio.subject()` is what the timeline and the measuring tools take: its kind (`stand`, `prop`, `boss`, `fighter`), root, clip count, foot bones and where the stage floor stands; `__studio.motion.carry(samples)` is the **mang** of any samples.
- Xưởng nhân vật: `__studio.avatar.state()` (characters, the chosen one, its step, the request, the log), `refresh()`, `api` (the data client), `stage()` (the step on the stage and what it holds on the GPU), `agent` (the mock's agent with `?avatars=mock`: `begin`, `progress`, `complete`, `fail`, `idle`; null on the project's routes), `free` (the free request's kind, words and switch).
