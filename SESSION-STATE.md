# Trạng thái phiên làm việc — 2026-12-15 10:46

Lần cập nhật này (15-12) thêm: studio `/studio`, vòng lặp VFX 22 vòng. Các mục cũ của 14-12 giữ nguyên, tôi chưa kiểm lại chúng.

File này để một session mới (account khác) đọc và làm tiếp mà không cần lịch sử chat. Chi tiết kỹ thuật từng phần nằm trong `README.md`; ở đây chỉ ghi cái gì đang ở đâu, quyết định nào còn hiệu lực và việc gì còn dở.

## 1. Dự án

- `D:\METAGRIT\aaa-game-threejs` — "Vesper • Resonance Training", Three.js 0.180 / Vite 7 / TS 5.9. Hai nhân vật chơi được: Rin và Qingxiao (user gọi là "Xiao"), đánh với boss.
- **Có git cục bộ từ 15-12** (không có remote; user duyệt ở đợt dọn dẹp `work/cleanup/PLAN.md`). Git theo dõi `src/`, `tools/`, `tests/`, `public/` và tài liệu; `work/`, `dist/`, `exports/` thì không. **Từ 16-12 (user duyệt): các patch `tools/patches/wire-*.py` đã cài được đóng băng ở tag git `patches-frozen`; quay lui bằng git, không dùng `--remove` nữa** (xem `tools/patches/FROZEN.md`). Sửa code mới thì sửa thẳng và commit nhỏ, chỉ commit file của mình; các agent khác có thể đang sửa dở.
- **Đợt dọn dẹp + tối ưu (15–16/12):** tiến độ và số đo trong `work/cleanup/PLAN.md`; cách chạy bộ test đầy đủ và các công cụ đo ở README mục "Maintenance".
- Nhiều agent cùng sửa một thư mục: Claude (session này và session vũ khí/boss cáo), Codex, AGY (Antigravity). Không ghi đè cả file của người khác, không restore cả file.
- User làm việc bằng tiếng Việt.

## 2. Quyết định của user còn hiệu lực

| Việc | Quyết định |
|---|---|
| Render lại trailer | "Chưa cần". Không chạy `scripts/render-trailer.mjs` (script không có `--help`; cờ lạ sẽ render đè `exports/`). Các MP4/WAV trong `exports/` phải giữ nguyên. |
| Chữ trên badge | "Giữ nguyên". |
| `dist/` | Chỉ build khi user bảo. Lần gần nhất user bảo là 16-12 (code ở commit `d21d0a1`, sau studio bước 8); trùng từng byte với bản đã test `work/dist-studio-p3`. |
| VFX | Làm tương tự reference về chất lượng, không sao chép y nguyên nhân vật / chiêu / lời thoại của game khác. Không tải dữ liệu wiki hay file voice; SFX chỉ tổng hợp bằng Web Audio. |
| Hiệu năng | Giữ 60–120 FPS. |
| Tiếng game khi test | Phải tắt. Quy tắc đầy đủ trong `AGENTS.md`. |
| Âm thanh | "Các hiệu ứng âm thanh quay về Web Audio API Procedural và tiếp tục nâng cấp chất lượng"; file audio "chỉ để làm nhạc nền". SFX không bao giờ tải từ file; chỉ 4 track BGM trong `public/assets/bgm` dùng file. |
| Studio | Duyệt kế hoạch `work/studio/PLAN.md` bản 2: studio ở đường dẫn `/studio`, bản build có kèm studio, phím dev bị tắt trong game, giao diện studio bằng tiếng Việt. |
| VFX 2 nhân vật | Vòng lặp nâng cấp theo video đã học (`work/vfx-loop/BRIEF.md`). Mục 13 (`src/actors.ts`) và 14 (`weaponkit.ts`) nằm ngoài danh sách file được sửa: cần user cho phép. |
| Phần mềm/dịch vụ trả phí | Không chạy Tripo, Dreamina, fal.ai (anymove) khi chưa có user duyệt từng lần. |
| Animation Xiao | "Đòn dựng tay, di chuyển xét sau" · "Dài và nặng như Rin" · "Làm hết rồi duyệt một lần". Đã làm xong, **đang chờ user xem và duyệt**. |

## 3. Trạng thái hiện tại

- **Xiao**: 37/47 clip dựng tay kiểu Rin, đã xuất vào `public/assets/qingxiao/qingxiao.glb` + `qingxiao-events.json` (13:26). Chi tiết: README mục "Qingxiao: hand-keyed clips".
- **Rin**: bản đã dọn chuyển động (`public/assets/hero.glb`, 12:05). README mục "Motion clean-up".
- **Vũ khí mới** (session vũ khí làm): `public/assets/weapons/*.glb`, `src/weaponkit.ts`, sửa `src/rinforms.ts` và `src/stringblade.ts`.
- **Âm thanh** (15:20): 37 SFX + `step`/`rise` tổng hợp bằng code, stereo 48 kHz, chạy trong worker lúc load (~2 s), có reverb dùng chung. BGM vẫn là 4 file `.ogg`. Chi tiết: README mục "Audio: synthesized effects, file music". User bảo "Build dist/" lúc 15:33: `dist/` build 15:33 đã có thay đổi này.
  - Bộ test đầy đủ đã chạy trên `work/dist-form` 15:11 và **qua hết** (combat-assets, dualform, smoke, stress, cutscenes, team, 3 chế độ, `tools/audio/check-runtime.mjs`): 120 FPS, p99 8,5 ms.
  - Chưa ai **nghe** bộ SFX mới: tôi chỉ soát bằng số đo và spectrogram. Nghe thử: mở `work/audio-preview/index.html`.
- **`dist/`** (bản 14-12, đã được thay ngày 16-12, xem bảng trên): build lúc **15:33** theo lời user, trùng từng byte với `work/dist-form` 15:11 (`diff -rq`), tức là bản đã qua bộ test đầy đủ; `tools/audio/check-runtime.mjs dist` cũng qua. Gồm cả vũ khí mới (14:08–14:19) và animation Xiao dựng tay.
- **Hook của tôi còn nguyên** (kiểm 14:35): `python tools/patches/wire-qxmotion.py` và `wire-qxkeyed.py` đều báo "already wired".
- **Server**: lúc 15:33 có một dev server trên cổng 5173 (PID 20508), không phải của session này. Không còn file tạm `work/form-*.mjs`.

- **Studio `/studio`** (15-12, xong cả 9 bước của PLAN.md):
  - Mở `http://localhost:5173/studio` (dev) hoặc `/studio` trong bản build; `?studio` cũng được. Cách dùng: `work/studio/HUONG-DAN.md`.
  - Có: nhân vật (Rin, Sovereign, Qingxiao, Kaede: clip, thanh thời gian kéo từng frame, VFX từng chiêu, hình nộm); boss (Suhsin 7 clip + 4 đòn, dạng khổng lồ 3 clip, Tacet Construct 2 đòn); 6 cutscene xem lại và tua được; 9 vũ khí trên bàn xem; ghi chú có ảnh (phím N).
  - Mã: `src/studio/*` (studio.ts, camera.ts, stage.ts, notes.ts, timeline.ts, fxlist.ts, clips.ts (nhóm clip, cutscene), weapons.ts, guide.ts, toast.ts, tree.ts, words.ts, studio.css; nâng cấp theo `work/studio/PLAN-3.md`, xong cả 8 bước ngày 16-12), `tools/vite-studio-notes.ts`, `tools/studio-notes-core.mjs`, CLI `node tools/studio-note.mjs list|set`. Nối vào game qua `tools/patches/wire-studio.py`, `-2` … `-6` (sửa `src/main.ts`, `src/team.ts`, `src/foxboss.ts`, `src/style.css`, `index.html`, `vite.config.ts`, `tests/smoke.mjs`, `tests/cutscenes.mjs`).
  - Game ở `/`: không tải mã studio (chunk `studio-*.js` 44 KB riêng), ẩn bảng dev và phím dev (T, I, X, B, ⇧2, 3, 4, C). `?qa`, `?teamQA`, `?formQA` vẫn bật lại.
  - Ghi chú của user nằm ở `work/studio/notes/` (`notes.json`, `notes.md`, ảnh `shots/`).
  - Kiểm cuối (15-12 khoảng 03:05) trên `work/dist-studio`: bộ test game đủ 8 phần qua, p99 8,5 ms; `work/studio/step1.mjs` … `step7.mjs` đều qua. Log: `work/studio/final.log`, `suite-final.log`.
  - User chưa thử bản nâng cấp trên dev server.
- **VFX loop** (phiên "VFX loop", 15-12, 22 vòng, đã tự dừng vì hết mục mở): mỗi vòng là `tools/patches/wire-vfx-rN.py` (gỡ bằng `--remove`, có thứ tự: r14 và r18 trước r8, r17 trước r7, r19 trước r13), backup `work/kit/backup-vfx-rN/`, bảng so sánh `work/vfx-loop/board-rN.jpg`, ghi chép `round-N.md`, tồn đọng `work/vfx-loop/BACKLOG.md`. Vòng 10 và 12 đã gỡ vì không tác dụng.
- **Camera mở rộng khi Qingxiao lướt** (mục 25, user đồng ý 15-12): `tools/patches/wire-cam-dash.py` thêm `+ 4 * party.dash` vào FOV ở `src/main.ts` (~dòng 2259); backup `work/kit/backup-cam-dash/`; gỡ trước `wire-vfx-r27.py`. Kiểm bằng `node work/studio/camdash.mjs` (headless, server Vite riêng cổng 4211): giữ +3,99° khi Judgement lướt; né mặt đất (`Dodge_Ground`) không mở rộng.
- **Server dev không theo dõi `work/`, `dist/`, `exports/` nữa** (user đồng ý 15-12): trước đó server cổng 5173 tự sập (EBUSY) khi có build vào `work/dist-*`. Sửa bằng `tools/patches/wire-vite-watch.py` (backup `work/kit/backup-vite-watch/`). Hệ quả: trang `work/*.html` mở qua server dev không tự tải lại khi file đổi.
- **Kaede** (Codex làm 4 mốc: mặt, tóc, thân, trang phục; ghi chú trong `work/face01`, `hair02`, `body03`, `dress04`): phiên "Kaede: tiếp tục các mốc của Codex" bật 15-12 để làm tiếp mốc 05 trở đi.
- **Khóa đo** `work/.perf-lock`: hai phiên dùng chung khi build và đo khung hình (`work/studio/locked.sh <lệnh>`). Lấy bằng noclobber, chỉ chủ khóa được xóa.

- **Xiao dựng lại từ concept sheet** (15-12, nằm riêng trong `work/xiao-rebuild/`; chưa đụng `public/` hay nhân vật đang chơi được): mốc 1 (mặt VRoid và Blender, 13 biểu cảm) **user đã duyệt**. Mốc 2 (tóc và phụ kiện đầu) mới ở bản thử, **user chê "Output gì chán vậy"** và bảo lưu state để Codex làm sau. Bàn giao đầy đủ: `work/xiao-rebuild/HANDOFF.md`.

## 4. Việc còn dở, theo thứ tự nên làm

- **Xiao dựng lại, mốc 2 (tóc), dành cho Codex**: làm lại tóc theo `work/xiao-rebuild/HANDOFF.md` (lý do bản cũ bị chê và gợi ý cách làm), gửi user duyệt, rồi mới sang mốc 3–8.
- **Studio/VFX (15-12), chờ user:**
  - Thử studio và để ghi chú; sửa theo ghi chú bằng `node tools/studio-note.mjs list` rồi `set <id> fixed "trả lời"`.
  - Cho phép hay không mục 14 (lõi đại kiếm, `weaponkit.ts`). Mục 13 (lóe trắng trên boss, `src/actors.ts`) đã làm ở vòng 28 theo lời user: viền sáng tối đa 0,95 thay vì 1,6, lớp sáng ấm trên thân còn 40%; đỉnh trắng giảm 10–23%. Gỡ: `wire-vfx-r28.py --remove`.
  - Hai việc camera còn lại trong `src/main.ts` do phiên VFX đề xuất: làm dịu lóe toàn màn hình khi trúng tuyệt kỹ, camera cao hơn khi Rin né. (Mở góc nhìn khi Xiao lướt đã làm.)
  - Bốn chỗ còn kém video (cuối BACKLOG.md): 15b vệt lưỡi liềm của Rin còn mảnh, 17b đĩa xoáy vào trận còn nhỏ, 18b vệt vung kiếm của Xiao còn trắng, 12b góc nhìn khi lướt.
  - `tests/dualform.mjs` trượt ngẫu nhiên 2 lần ở bước "skill stage two" (chạy lại thì qua): có thể là canh giờ, chưa ai xem.

0. **Chờ user nghe và duyệt bộ SFX mới** (`work/audio-preview/index.html`), rồi quyết: xóa hay giữ 51 file `.ogg` trong `public/assets/sfx` (5,4 MB, không còn được tải, không còn được chép vào build). Chỉnh âm nào thì sửa trong `src/audio/sfxSynth.ts` (mức to: bảng `LOUD`), chạy `node tools/audio/render-sfx.mjs` để nghe lại.
1. **Chờ user duyệt animation Xiao.** Ảnh so sánh: `work/kit/qx-keyed-before-after.jpg`, `work/kit/qx-ingame-keyed.jpg`. Xem nhanh một clip: `bash work/kit/look.sh "Stringblade_1,Stringblade_2" side ten` → `work/kit/look-ten.jpg`.
3. **10 clip Xiao vẫn là mocap**: `Walk`, `Jump`, `Fall_Loop`, `Land_Soft`, `Sword_Flight_Takeoff`, `Sword_Flight_Land`, `Sword_Glide_Start`, `Sword_Glide_Stop`, `Victory_Sheathe`, `Outro_Depart`. Chạy (dựng tay) nối sang nhảy / cất cánh (mocap) là trộn hai phong cách. Năm khung khóa khớp còn lại nằm ở `Walk` và `Sword_Flight_Takeoff`.
4. **Chưa soi từng khung** chỗ nối giữa thế đứng chờ và khung đầu mỗi đòn của Xiao.
5. **`Sprint_Loop` của Xiao** bước 7,25 m/s (mocap cũ 6,09); game khớp tốc độ phát theo số này nhưng chưa xem riêng trong game.
6. **Session "Xiao: học video, lên plan kiếm bay"** (bật 14:55 theo yêu cầu user) đã xem `C:\Users\PC\Downloads\xiao.mp4` và viết plan vào `work/xiao-ref/PLAN.md`; user đã chọn phương án kiếm A, ẩn kiếm ảo khi đứng yên, bỏ bao kiếm. Lúc 15:30 nó **đang chờ user duyệt** concept A chi tiết (`work/xiao-ref/concepts/`) trước khi backup và dựng model qua Tripo: kiếm chính + kiếm nhỏ gọn, tinh xảo hơn; đòn đánh thành kiếm bay theo animation thay vì cầm tay. Chỉ lên plan, chưa sửa gì. Plan đó sẽ thay đổi các mục 3–5 và mục dưới đây.
7. **Session vũ khí tự báo còn dở** (tôi chưa kiểm): tua kiếm Qingxiao đứng yên; vệt chém của Qingxiao bắt đầu từ bone `blade_hilt` ở 0,17 — nằm trong cán kiếm mới (cán dài tới 0,289). Sửa thì phải dời bone trong `tools/blender/qingxiao.py` rồi xuất lại.
8. **Rin**: né và vài skill còn một khung xoay cổ tay 120–157° ở đầu clip.

## 5. Cách làm việc đã dùng (nên giữ)

- **Build riêng để test, không đụng `dist/`**: `npx vite build --outDir work/dist-form --emptyOutDir`.
- **Test từng cái một**, không để game mở trong Browser pane khi đo khung hình:
  - `node tests/combat-assets.mjs` (không cần build)
  - `DIST=work/dist-form node tests/dualform.mjs`
  - `node tests/studio.mjs work/dist-form` (studio `/studio`: mọi mục, mọi dòng VFX, cutscene và tua, nhóm clip, kit cũ, ghi chú, phím; khoảng 5 phút)
  - `suite.sh` luôn thoát với mã 0: đọc các dòng `--- exit` trong log. Khi máy bận (Chrome, Codex đang chạy), test đo khung hình có thể trượt ngẫu nhiên; so xen kẽ với bản cũ trước khi kết luận.
  - Các test dùng `preview()` (`smoke`, `team`, `stress`, `cutscenes`) mặc định đọc `dist/`. Muốn chạy trên bản riêng: `sed 's/await preview({ preview:/await preview({ build: { outDir: "work\/dist-form" }, preview:/' tests/X.mjs > work/form-X.mjs`, chạy, rồi xóa.
  - `node work/kit/modes.mjs` — nạp `?story=0&rin=classic&formQA`, `?showcase`, `?story=0&kit=classic` trên `work/dist-form`.
- **Xuất Xiao** (~40 s): `"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python tools/blender/qingxiao.py`, rồi `npx -y @gltf-transform/cli meshopt tools/blender/out/qingxiao-anim.glb public/assets/qingxiao/qingxiao.glb --level medium`.
  - `QX_OUT=<thư mục>` xuất ra chỗ khác; `QX_KEYED=0` chỉ mocap; `QX_KEYED=A,B` chỉ dựng tay các clip đó; `QX_RAW=1` bỏ bước ghim chân.
- **Xuất Rin** (~35 s): `blender -b --python tools/blender/rin_clips.py`, rồi meshopt `tools/blender/out/hero-anim.glb` → `public/assets/hero.glb`. `RIN_OUT`, `RIN_RAW` tương tự.
- **Đo chuyển động**: `blender -b --python work/kit/rigaudit.py -- <file.glb> <out.json>`; so hai lần đo: `python work/kit/auditdiff.py a.json b.json plantedPct,slideSpeed,popDeg,lockedFrames`. Số đo đã lưu trong `work/kit/audit/` (`qingxiao.json` = mocap ghim chân, `qingxiao-keyed.json` = bản hiện tại).
- **Âm thanh, không cần mở game**: `node tools/audio/render-sfx.mjs` (WAV + trang nghe + bảng số đo), `python tools/audio/spectro.py` (spectrogram), `node tools/audio/check-runtime.mjs work/dist-form` (worker, file được tải, tín hiệu qua bus và reverb; Chrome headless tắt tiếng).
- **Hook trong file của người khác:** trước 16-12 luôn nằm trong script chạy lại được ở `tools/patches/`. Từ 16-12 các script đó đã đóng băng (`tools/patches/FROZEN.md`): sửa thẳng, commit từng thay đổi, quay lui bằng `git revert`.
- **Máy này từ chối heredoc dài**: viết script ra file rồi chạy.
- `?showcase` và `?rin=classic` phải luôn chạy được.

## 6. Backup và cách quay lại

| Thư mục | Chứa gì |
|---|---|
| `work/kit/backup-motion/` | Mọi file trước lượt dọn chuyển động: bản 47 clip mocap gốc của AGY, `hero.glb` cũ, các script Blender. |
| `work/kit/backup-keyed/` | Trước lượt dựng tay: `qingxiao.glb` mocap đã ghim chân + events, `qingxiao-anim.glb`, `team.ts`, `stringblade.ts`, `team.mjs`, các script Blender. Lưu ý `stringblade.ts` ở đây là bản **trước** khi session vũ khí sửa — đừng chép đè cả file. |
| `work/kit/backup-studio-1/` … `-6/` | Trước từng bước nối studio vào game. Gỡ bằng `python tools/patches/wire-studio-N.py --remove`, từ 6 về 1. |
| `work/kit/backup-vfx-r1/` … `-r22/` | Trước từng vòng VFX. Gỡ bằng `wire-vfx-rN.py --remove` (thứ tự xem mục 3). |
| `work/kit/SESSION-STATE.before-studio.md` | File này trước lần cập nhật 15-12. |
| `work/kit/backup-audio/` | Trước lượt đưa SFX về tổng hợp (14:50): `combatAudioEngine.ts` bản Hybrid của AGY (55 file `.ogg`), `combatAudioSlots.ts`, `sound.ts`, `formsfx.ts`, `vite.config.ts`, `tests/team.mjs`. |

Quay Xiao về mocap: xuất lại với `QX_KEYED=0` rồi meshopt, hoặc chép `qingxiao.glb` + `qingxiao-events.json` từ `backup-keyed/`. Hệ số `power` trong `src/team.ts` tự thành 1 khi events không có trường đó.

## 7. File tôi tạo hoặc sửa

- **Mới**: `tools/blender/qingxiao_keyed.py`, `tools/blender/qingxiao_keyed_clips.py`, `tools/blender/qingxiao_plant.py`, `tools/patches/wire-qxmotion.py`, `tools/patches/wire-qxkeyed.py`, `AGENTS.md`, file này, và các công cụ trong `work/kit/` (`rigaudit.py`, `auditdiff.py`, `popcheck.py`, `glbsheet.py`, `board.sh`, `look.sh`, `qxkeyed.py`, `qxkeys.py`, `qxshots.mjs`, `modes.mjs`).
- **Âm thanh (15:20)** — mới: `src/audio/dsp.ts`, `src/audio/sfxSynth.ts`, `src/audio/sfxSynth.worker.ts`, `tools/audio/render-sfx.mjs`, `tools/audio/spectro.py`, `tools/audio/check-runtime.mjs`. Sửa file của AGY: `src/audio/combatAudioEngine.ts` (bỏ bộ tổng hợp cũ và đường tải file SFX, thêm worker + reverb), `src/audio/combatAudioSlots.ts` (bỏ `preferHybridLayer`), `src/formsfx.ts` (chú thích), `vite.config.ts` (chỉ quét `bgm`, không chép `public/assets/sfx` vào build), `tests/team.mjs` (4 file BGM thay vì 55; kiểm buffer SFX; cấm tải file SFX).
- **Sửa file dùng chung**: `tools/blender/rin_rig.py` (các pass SOFT/SNAP/ROLL; `Rig.bake` bỏ qua kênh tay clip không key), `tools/blender/qingxiao.py` và `qingxiao_mocap.py` (của AGY — chỉ thêm hook), `src/team.ts` + `src/stringblade.ts` (hệ số `power`), `README.md` (mục "Motion clean-up" và "Qingxiao: hand-keyed clips").

## 8. Các agent khác

- **Phiên "VFX loop: Rin và Qingxiao theo video tham khảo"** (Claude, do phiên chính bật 15-12): đã dừng sau vòng 22, không giữ khóa, không mở server. Brief: `work/vfx-loop/BRIEF.md`.

- **Session vũ khí / boss cáo** (Claude, "Fox Goddess boss: Suhsin // Vermilion Fox Incarnate"): dựng lại ba vũ khí, vẫn đang sửa `src/weaponkit.ts` và build `dist/`. Session này gắn với account cũ; sang account khác có thể không nhắn được cho nó.
- **AGY**: tác giả `qingxiao*.py`, `src/team.ts` và hệ thống audio 41 slot (`src/audio/*`); hết quota lúc đang làm audio, session này làm tiếp phần đó. Đã được dặn tạm ngừng sửa `qingxiao*.py` trong lúc dựng tay; chưa có ai báo cho AGY là đã xong.
- **Codex**: làm giao diện map; có thể đang sửa cùng thư mục.
- Quy tắc chung cho mọi agent: `AGENTS.md`.
