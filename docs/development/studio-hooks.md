# Móc giao diện Studio

Những gì test, công cụ và agent bám vào trong trang Studio: thuộc tính `data-*`, hợp đồng `window.__studio` và luật đổi chúng. Tên class (`.st-*`, `.sh-*`, `.ui-*`) chỉ để trang trí và có thể đổi; script cần một phần tử thì dùng một móc dưới đây hoặc hỏi `__studio`. Skill [studio-ui](../../.agents/skills/studio-ui/SKILL.md) hướng dẫn agent làm giao diện giữ được các móc này. Cách dùng giao diện: [hướng dẫn Studio](../studio/guide.md).

## Vùng và bảng: `data-ui`

| Móc | Là gì |
|---|---|
| `[data-ui="top"]`, `rail`, `browser`, `viewport`, `transport`, `inspector`, `dock`, `status` | Tám vùng của vỏ gắn cố định (`apps/studio/ui/shell.ts`). Vùng đang hiện có `data-open="true"`. |
| `[data-ui="ws:<id>"]` | Tab của một workspace trên rail: `character`, `charakuru`, `animation`, `vfx`, `sfx`, `library`, `arena`. `#studio` mang workspace đang mở ở `data-ws`. |
| `[data-ui="tab:<tên>"]`, `[data-ui="dock:<tên>"]` | Tab của bảng Thuộc tính hoặc bảng dưới, theo tên tiếng Việt (`tab:Shader`, `dock:Hiệu năng`); tab đang mở có `aria-selected="true"`. Nội dung của nó là `section[data-pane="<tên>"]`. |
| `[data-ui="panel:<id>"]` | Nút hiện/ẩn bảng ở thanh trên (`browser`, `inspector`, `dock`) và các lớp nổi (`panel:scene`, `panel:audio`). |
| `[data-part="<phần>"]` | Một phần của bảng Danh mục mà hợp đồng workspace cho hiện (`tree`, `picker`, `clips`, `moves`, `rooms`, `charakuru`, `sfx`, `practice`; `apps/studio/workspaces.ts`). |
| `[data-ui="palette"]` | Nội dung bảng lệnh Ctrl+K, trong hộp thoại của nó. |

Các id này chính là id mà `__studio.ui.show(id)` nhận. Móc của các ngăn cũ (thuộc tính ngăn kéo và Lab, class cũ của bảng Thuộc tính, id `tab:Lab`, `tab:Cảnh`, `dock:Rig`) đã bỏ; dùng `panel:dock`, `panel:scene`, `tab:Rig`.

## Nút và dòng

| Móc | Là gì |
|---|---|
| `[data-cmd="<id>"]` | Mọi nút của Studio chạy một lệnh của `apps/studio/ui/commands.ts`; thuộc tính là id lệnh (`play.toggle`, `perf.measureAll`). Phần `keys` của `tests/studio-ui.mjs` báo lỗi khi một nút đang hiện không có nó. |
| `[data-act="<việc>"]` | Nút của một thanh mà lệnh không nhận mục: `play`, `back`, `fwd`, `loop`, `still`, `spin`, `dummy`, `again`, `hud`, `single-keys`, `practice` (vào Phòng tập), `leave` (thoát điều khiển), `place` (Đặt vào cảnh), `measure-run`, `measure-set-tall`, `ref-file`, `ref-follow`, `ref-match`, `ref-diff`. |
| `[data-item="<id>"]`, `[data-kind="<loại>"]` | Dòng của cây mục (`qing`, `suhsin`, `w:jian`…) và loại của nó. |
| `[data-clip="<tên>"]` | Dòng của danh sách clip; chữ là mã clip, có `translate="no"`. |
| `[data-fx="<id>"]` | Dòng của danh sách chiêu (`E`, `R`, `chain`); `[data-slow]`, `[data-loop]` là các nút nhỏ của dòng. |
| `[data-shot]`, `[data-speed]`, `[data-arena]`, `[data-ground]`, `[data-opponent]` | Góc máy, tốc độ, phông thử, Sáng và Tối của sân chung, đối thủ của Phòng tập. |
| `[data-uniform="<tên>"]` | Dòng của một uniform ở tab Shader; ô số của nó là `input[type=number]`. |
| `[data-table="<id>"]`, `th[data-col]` | Bảng của bộ thành phần (`apps/studio/ui/table.ts`): `perf`, `marks`, `compare`, `footlocks`…; tiêu đề cột sắp xếp được. |
| `[data-stat="<tên>"]` | Một số của Sổ nhân vật (`triangles`, `bones`, `meshes`…), đúng như hiện. |
| `[data-sfx="<id>"]` | Dòng của Thư viện SFX. |
| `[data-value]` | Tab của thành phần Tabs mang id ở đây (`apps/studio/ui/tabs.ts`). |
| `[data-state]` | Trạng thái mở, đóng, đang chọn, đã đánh dấu của bộ thành phần (theo cách Radix ghi). |
| `.st-guide section[data-src="keymap"]` | Một phần của thẻ hướng dẫn dựng từ bảng lệnh (`apps/studio/guide.ts`); `data-src="other"` cho chuột và phím của thành phần. |

## Trạng thái trang

- `canvas[data-ready]`: khung hình đầu đã vẽ; sau đó `await __studio.ready` (`{ item, set }`).
- `<html>` mang `data-studio-item`, `data-studio-shot`, và khi một clip hay chiêu đang ở thanh thời gian thì `data-studio-clip`, `data-studio-fx`.
- `#mute` (thanh trên) và `localStorage.vesper_audio_mix_v1.muted`: test tắt tiếng trước khi phát gì.

## `window.__studio`

`__studio.version` là `"3.0.0"`. Các thành viên mà test và công cụ gọi được khóa trong `tests/contracts/studio-api.json` và kiểm bằng `node tests/studio-ui.mjs <build> keys`. Bản 2 thêm `version`, `commands`, `ui`, `tasks`, `history`, `snapshot`, `restore`, `link` và `palette` (`apps/studio/api.ts`); bản 3 bỏ `safe` (ô viewport là `__studio.ui.viewport()`, một `DOMRect`).

Những thành viên script mới hay cần:

- `__studio.commands.list()`, `has(id)`, `run(id, args)`: mọi việc của Studio, đúng việc mà nút hay phím chạy.
- `__studio.ui.list()`, `show(id)`, `toggle(id)`, `has(id)`, `viewport()`, `workspace()`.
- `__studio.choose(id)`, `fx(id)`, `tl` (thanh thời gian: `pick`, `seek`, `step`, `clip`, `stopped`, `fps`), `now()`.
- `__studio.snapshot()`, `restore(s)`, `link()`; `__studio.palette.open()`, `find(text)`, `run(id)` (chạy một dòng theo id mà `find` cho).
- `__studio.history.undo()`, `redo()`, `list()`; `__studio.tasks.list()`, `cancel(id)`.

### Đổi hợp đồng

1. **Thêm** một thành viên hay một móc: thêm vào, ghi tên ở đây và trong `docs/studio/guide.md`, và dùng nó trong test phủ phần đó.
2. **Đổi tên hay bỏ** một cái: giữ tên cũ làm bí danh một vòng, kèm chú thích ghi vòng sẽ bỏ nó; chuyển mọi chỗ gọi trong `apps/`, `packages/`, `projects/`, `pipelines/`, `tests/`, `tools/` và script của các skill sang tên mới.
3. **Bỏ bí danh**: tăng phiên bản chính của `__studio.version` trong `apps/studio/api.ts`, sửa `tests/contracts/studio-api.json` (trường `about` ghi cái gì đã bỏ và khi nào) và phiên bản mà phần `keys` chờ, trong cùng một commit. Sau đó `grep -rn "<tên cũ>" apps packages projects pipelines tests tools` ra 0 dòng.
