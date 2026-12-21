# Khả năng chuyển sang WebGPU

Chi phí nếu chuyển Studio từ `WebGLRenderer` (WebGL2) sang `WebGPURenderer` của three 0.180. Chỉ là nghiên cứu: chưa đổi renderer, chưa thêm dependency. Đo ngày 2026-12-19.

**Khuyến nghị: giữ WebGL2, không lên lịch chuyển.** Bản thử không cho thấy lợi tốc độ với một cảnh Studio, còn 32 file mã nguồn, chuỗi hậu kỳ và mọi hiệu ứng của thư viện VFX là GLSL mà `WebGPURenderer` không chạy được. Mục 6 ghi điều kiện để xem lại.

## 1. Tóm tắt theo phần

"Dòng" là số dòng khớp của `git grep -c`, lệnh ở mục 2. Một "vòng" là vài commit, mỗi commit qua tsc, deadcode và docs, cộng một lượt cổng đầy đủ.

| Phần | Hiện nay | Với `WebGPURenderer` | Việc | Vòng |
|---|---|---|---|---|
| Khởi tạo renderer, `renderer()` trong `packages/renderer/render.ts` | Constructor đồng bộ, bóng PCF mềm, ACES, sRGB | Cần `await renderer.init()`; các thiết lập đều có. `compileAsync` dựng cho target canvas nhưng khung vẽ vào target half-float nội bộ, nên pipeline bị dựng lại (mục 3) | Khởi động bất đồng bộ; làm nóng vào target của khung | 1 |
| Chuỗi hậu kỳ, `packages/renderer/render.ts` | `EffectComposer`: `RenderPass`, `UnrealBloomPass`, một `ShaderPass`, `SMAAPass`, `OutputPass`; target méo nửa độ phân giải half-float | `PostProcessing` với `pass()`, `bloom()`, `smaa()`, `renderOutput()` (đều có trong three 0.180). Shader hậu kỳ GLSL 35 dòng (khúc xạ, xung sắc sai, chỉnh màu, mười kiểu chớp) phải viết lại bằng TSL | Port và so từng khung với ảnh chuẩn | 2 |
| Vật liệu tùy biến trong mã nguồn | Tại `56820f0`: 32 trong 89 file `.ts` của `src/`: 63 dòng `ShaderMaterial` trong 29 file, 11 `onBeforeCompile` trong 9 file, 30 bản vá chunk GLSL trong 10 file (như `packages/vfx/blade-style.ts` thay `void main()`) | `ShaderMaterial` báo `NodeMaterial: Material "ShaderMaterial" is not compatible.`; `onBeforeCompile` không bao giờ được gọi (đường WebGPU của three không tham chiếu tới), nên vật liệu đã vá mất dáng vẻ mà không báo lỗi | Viết lại từng cái bằng TSL; dáng vẻ đã duyệt (cel shading của Qingxiao, lưỡi kiếm) cần so ảnh chuẩn | 6 đến 7 |
| Lớp phủ trọng số, `apps/studio/rig.ts` | Một `ShaderMaterial`, 8 dòng `#include` cho skinning | Như trên | Node material TSL đọc `skinIndex`, `skinWeight` | ½ (cùng hàng dưới) |
| Công cụ đo của Studio | `tools/studio/warm-audit.mjs` móc `WebGL2RenderingContext.shaderSource`; test và HUD hiệu năng đọc `renderer.info.programs` | Không có lệnh WebGL, không có `info.programs`; backend WebGPU đếm cả lượt vẽ bóng (73 draw so với 37 của WebGL trên cùng khung); info tự reset theo vòng animation của renderer, không theo mỗi `render()` | Móc `GPUDevice.createRenderPipeline` và `createRenderPipelineAsync` (bản thử đã làm, có nhãn); `info.autoReset = false`; đặt lại các ngưỡng draw call | 1 |
| Thư viện VFX riêng (các phòng) | 175 dòng `ShaderMaterial` trong 31 file, 28 `onBeforeCompile` trong 21 file, 45 bản vá chunk trong 21 file; 12 file tự tạo `WebGLRenderer` | Không chạy nếu chưa port | Phòng có canvas riêng nên giữ WebGL cạnh khung chính WebGPU được (0 vòng); port hết khoảng 3 file mỗi vòng | 0, hoặc 8 đến 10 |
| 98 hiệu ứng tham khảo (`vendor/00gamedevs`) | Viết cho three 0.187.0 và WebGL2: 801 dòng `ShaderMaterial` trong 98 file, 465 dòng `onBeforeCompile` trong 65, 310 bản vá chunk trong 66, render target trong 73 | Không chạy. File của bên thứ ba, giữ nguyên byte theo manifest, không port tại chỗ được | Giữ renderer WebGL mãi. Đặt vào cảnh sẽ cần canvas WebGL thứ hai phủ lên khung WebGPU | không port được |
| Bundle khởi động | `three.core.min.js` + `three.module.min.js` 720 032 B | `three.core.min.js` + `three.webgpu.min.js` 960 904 B (+240 872 B); cả hai renderer 1 299 812 B | File minify thô, trước tree-shaking | — |

**Tổng:** riêng khung chính (năm hàng đầu) khoảng 11 vòng; port cả thư viện riêng khoảng 20. 98 hiệu ứng tham khảo vẫn là WebGL, nên Studio WebGPU luôn là Studio hai renderer.

## 2. Lệnh kiểm kê

Chạy từ gốc dự án. `git grep -c` đếm dòng khớp theo file; chú thích là kết quả trên `56820f0`. Các lệnh grep đọc chính commit đó (khi ấy mã nằm trong `src/` và thư viện VFX nằm trong skill), nên vẫn cho cùng kết quả dù HEAD đã khác. Thư mục thư viện được tìm qua file prism-lab.mjs nó từng chứa.

```sh
R=56820f0; L=$(git ls-tree -r --name-only $R | grep '/prism-lab\.mjs$' | xargs dirname); V=$L/00gamedevs
c(){ git grep -cE "$1" $R -- "${@:2}" | awk -F: '{s+=$NF; n++} END{printf "%d lines / %d files\n", s, n}'; }
c 'new [A-Za-z_.]*ShaderMaterial\(' src           # 63 lines / 29 files
c 'new [A-Za-z_.]*ShaderMaterial\(' $L ":!$V"    # 175 lines / 31 files
c 'new [A-Za-z_.]*ShaderMaterial\(' $V           # 801 lines / 98 files
c 'RawShaderMaterial' src $L                      # 1 lines / 1 files (một file vendor)
c 'onBeforeCompile *=' src                        # 11 lines / 9 files
c 'onBeforeCompile *=' $L ":!$V"                  # 28 lines / 21 files
c 'onBeforeCompile *=' $V                         # 465 lines / 65 files
c 'WebGLRenderTarget|new [A-Za-z_.]*RenderTarget\(' $V   # 140 lines / 73 files
git grep -l 'new T.WebGLRenderer\|new THREE.WebGLRenderer\|new WebGLRenderer' $R -- $L ":!$V" | wc -l   # 12
git grep -lE 'new [A-Za-z_.]*ShaderMaterial\(|onBeforeCompile *=|\.replace\(\s*["'"'"'`](#include|void main)' $R -- src | wc -l   # 32
git ls-tree -r --name-only $R -- src | grep -c '\.ts$'   # 89
```

Bản vá chunk GLSL, tức `.replace(` có đối số đầu là chuỗi `#include <chunk>` hoặc `void main` (kể cả lời gọi trải nhiều dòng), đếm trên một checkout của `56820f0`:

```sh
p(){ git ls-files -z "$@" | xargs -0 perl -0777 -ne '$c+=()=/\.replace\(\s*["\x27`](?:#include\s*<\w+>|void main)/g; $f++ if /\.replace\(\s*["\x27`](?:#include\s*<\w+>|void main)/; END{print "$c patches / ".($f+0)." files\n"}'; }
p src            # 30 patches / 10 files
p $L ":!$V"      # 45 patches / 21 files
p $V             # 310 patches / 66 files
```

Chuỗi hậu kỳ, shader trọng số, phiên bản và kích thước, trên cây hiện tại:

```sh
grep -oE "new (EffectComposer|RenderPass|UnrealBloomPass|ShaderPass|SMAAPass|OutputPass)" packages/renderer/render.ts   # sáu lớp, theo thứ tự đó
sed -n '/fragmentShader: `uniform sampler2D tDiffuse/,/gl_FragColor=vec4(c,1.);}`/p' packages/renderer/render.ts | wc -l   # 35
grep -c "#include" apps/studio/rig.ts              # 8
grep -rl onBeforeCompile node_modules/three/src/renderers/common node_modules/three/src/materials/nodes node_modules/three/src/nodes | wc -l   # 0
node -p "require('./node_modules/three/package.json').version"   # 0.180.0
git show $R:$V/manifest.json | node -p "const m=JSON.parse(require('fs').readFileSync(0,'utf8')); m.three+' '+m.assets.length"   # 0.187.0 98
wc -c node_modules/three/build/three.core.min.js node_modules/three/build/three.module.min.js node_modules/three/build/three.webgpu.min.js   # 381124, 338908, 579780
powershell -NoProfile -c "(Get-Item 'C:\Program Files\Google\Chrome\Application\chrome.exe').VersionInfo.ProductVersion"   # 159.0.8154.59
```

## 3. Bản thử

`work/x1-webgpu/` (ngoài Git như toàn bộ `work/`): `work/x1-webgpu/index.html`, `work/x1-webgpu/main.js` và `work/x1-webgpu/run.mjs`, kèm bản sao model skinned của nhân vật thứ hai dự án có lúc đó (35 mesh, 2 skin, 45 clip; đã gỡ khỏi dự án ngày 2026-12-20). Một cảnh: model phát clip đứng, sàn xám, lưới, đèn bán cầu và một đèn chính đổ bóng 2048 px, 1366 x 768, pixel ratio 1, không hậu kỳ. Cùng cảnh chạy ba cách: `WebGLRenderer` (hiện nay), `WebGPURenderer` trên backend WebGPU, và `WebGPURenderer` với `forceWebGL` (backend WebGL2). Một script ở đầu trang đếm `GPUDevice.createRenderPipeline`, `createRenderPipelineAsync`, `createShaderModule` và `WebGL2RenderingContext.linkProgram` trước khi three nạp.

Các bước: làm nóng như `packages/renderer/render.ts` (`compileAsync` với một probe ẩn được hiện, rồi hai khung), một lần "chuyển" (đổi sang clip `Run` và hiện probe đã làm nóng trong 30 khung), một probe lạnh thêm sau khi làm nóng (chứng minh bộ đếm thấy được một lần link), 240 khung đo giờ, 120 khung liền có đồng bộ GPU, rồi `renderer.info` của một khung.

```sh
bash tools/test/locked.sh node work/x1-webgpu/run.mjs 2
```

Chrome hệ thống headless, `--mute-audio`, cổng 14297; ghi `work/x1-webgpu/results.json`. Query `r=webgpu`, `r=webgpu-gl` hoặc `r=webgl` chọn renderer; `warm=fb` dựng vào target khung nội bộ của renderer WebGPU; `glsl=1` thêm một `ShaderMaterial` GLSL.

### Số đếm (giống hệt ở ba lượt cuối)

| | `WebGLRenderer` | `WebGPURenderer`, WebGPU | `WebGPURenderer`, backend WebGL2 |
|---|---|---|---|
| Tạo bởi `compileAsync` | 10 program | 39 pipeline (37 async), 48 shader module | 37 program |
| Tạo ở khung đầu | 6 (depth của bóng) | 20 | 1 |
| Tạo trong lần chuyển, làm nóng thường | **0** | **1** (probe `MeshPhysicalMaterial`) | **0** |
| Tạo trong lần chuyển, làm nóng vào target khung (`warm=fb`) | — | **0** (khung đầu: 1, lượt output) | **0** |
| Probe lạnh (kiểm bộ đếm) | 1 | 1 pipeline, 2 module | 1 |
| `renderer.info`, một khung | 37 call, 151 730 tam giác, 39 geometry, 18 texture, 17 program | 73 draw, 303 459 tam giác, 40 geometry, 19 texture, không có `programs`; 59 pipeline trong cache | 38 draw, 151 731 tam giác, 40 geometry, 19 texture, không có `programs`; 39 pipeline trong cache |
| Một `ShaderMaterial` GLSL (`glsl=1`) | Vẽ được | Lỗi `NodeMaterial: Material "ShaderMaterial" is not compatible.` | Cùng lỗi |

Vì sao lần chuyển trên WebGPU link một pipeline: khi có tone mapping hoặc đầu ra sRGB, `WebGPURenderer` vẽ vào target khung nội bộ rồi chép ra, nhưng `compileAsync` dựng cho target hiện tại là canvas. Pipeline được khóa theo định dạng target, nên thứ đã làm nóng bị dựng lại lần dùng đầu: 20 pipeline của khung đầu là sàn, lưới, hai vật liệu của model và lượt output, theo nhãn. Đặt `_getFrameBufferTarget()` (thành viên private) làm target trong lúc `compileAsync` sẽ sửa được (lần chuyển: 0). Khác với `WebGLRenderer.compile` duyệt cả vật thể ẩn, `compileAsync` chỉ dựng vật thể đang hiện, nên bước lật pool ẩn trong `warmup()` vẫn cần.

### Thời gian (chỉ ghi lại)

Khoảng giá trị của sáu mẫu trong ba lượt cuối của lệnh trên. Số thay đổi theo tải máy; chỉ thứ tự giữa các renderer có nghĩa.

| | `WebGLRenderer` | `WebGPURenderer`, WebGPU | `WebGPURenderer`, backend WebGL2 |
|---|---|---|---|
| `init()` | 7,1–8,0 ms | 23,9–29,3 ms | 7,1–8,5 ms |
| `compileAsync` | 30,6–114,9 ms | 420,6–465,6 ms | 215,7–397,5 ms |
| Thời gian CPU trong `render()`, trung vị | 0,9–1,1 ms | 1,5–1,7 ms | 1,2–2,0 ms |
| 120 khung có đồng bộ GPU, mỗi khung | 0,51–0,66 ms | 0,56–0,81 ms | 0,81–1,98 ms |
| Khoảng cách animation frame, trung vị | 9,7–9,9 ms | 9,7–9,8 ms | 9,6–9,9 ms |

Khoảng cách animation frame là nhịp riêng của Chrome headless; với một nhân vật, không renderer nào chạm tới nó. `WebGLRenderer.compile` nhanh ở trang thứ hai của một lượt vì Chrome giữ program đã biên dịch theo tiến trình trình duyệt. Lần chạy đầu sau khi chép bản thử chậm hơn với mọi renderer (cache shader lạnh).

### Chrome headless trên máy này

Chrome 159.0.8154.59 (`work/x1-webgpu/run.mjs` cũng in qua `browser.version()`). Headless chỉ với `--mute-audio`, `navigator.gpu` cho adapter phần cứng: vendor `nvidia`, kiến trúc `ampere`, không phải fallback, `maxTextureDimension2D` 16384, 16 storage buffer mỗi stage, 22 feature gồm `timestamp-query`, `shader-f16`, `subgroups` và `texture-compression-bc`. WebGL2 là ANGLE trên Direct3D 11, NVIDIA GeForce RTX 3060 Ti. Cổng có thể thử WebGPU trên máy này không cần cờ thêm; máy khác có thể chỉ có adapter fallback hoặc không có.

## 4. So với quy tắc của Studio

- **`compileAsync` và 0 program link giữa các lần chuyển** (quy tắc làm nóng). Đạt được, nhưng chỉ qua thành viên private `_getFrameBufferTarget`, và chỉ sau một khung đầy đủ vì lượt output dựng ở lần vẽ đầu. Với lời gọi thường Studio đang dùng, backend WebGPU link 1 pipeline trong một lần chuyển.
- **`renderer.info`.** Không còn `info.programs`; đếm pipeline cần `_pipelines.caches` private hoặc móc `GPUDevice`. Số draw và tam giác đổi nghĩa (tính cả lượt bóng, 73 so với 37), nên ngưỡng cứng "draw call bằng `renderer.info.render` của cùng khung" và mọi mốc đã ghi phải đặt lại. Info phải reset tay (`autoReset = false`) vì renderer reset theo vòng animation riêng.
- **98 hiệu ứng tham khảo và thư viện riêng.** Toàn GLSL cho WebGL: không chạy trên backend WebGPU, và file vendor không được sửa. Mỗi phòng có renderer WebGL riêng nên vẫn sống dưới dạng WebGL; trộn khung chính WebGPU với phòng WebGL nghĩa là hai loại GPU context, không chia sẻ texture.
- **Phiên bản Chrome.** Bản 159 trên máy này hỗ trợ WebGPU headless trên GPU thật, nên trình duyệt không phải trở ngại.

## 5. Rủi ro nếu chuyển

- Dáng vẻ đổi âm thầm: `onBeforeCompile` bị bỏ qua không cảnh báo, bản vá sót chỉ lộ ra ở pixel. Mọi nhân vật và sân cần ảnh chuẩn trước và sau (`tools/studio/golden.mjs`).
- Dựa vào thành viên private của three (`_getFrameBufferTarget`, `_pipelines`), có thể đổi ở bất kỳ bản three nào.
- Khởi động chậm hơn: `compileAsync` khoảng 4 đến 15 lần của WebGL trên cảnh này, và nhiều pipeline hơn program WebGL (40 pipeline khi làm nóng vào target khung so với 16 program), nên làm nóng và đổi mục lâu hơn.
- Hai renderer mãi mãi (hiệu ứng vendor): hai lần làm nóng, hai ngân sách bộ nhớ, và phải tính lại giới hạn hai WebGL context.
- Bundle +240 872 B thô cho bản WebGPU, hoặc +579 780 B nếu phát kèm cả hai renderer.
- Việc chuyển chạm `apps/studio/boot.ts` và `packages/renderer/render.ts`; bản thử không được biến thành bản chuyển.

## 6. Điều kiện để xem lại

Xem lại khi một trong các điều sau đúng, và chạy lại lệnh bản thử trước:

1. Người dùng cần thứ WebGL2 làm không tốt: compute shader (mô phỏng hạt trên GPU ở quy mô hạt CPU không đạt), storage buffer hoặc indirect draw, và có số đo cho thấy nhu cầu.
2. Hiệu ứng tham khảo có bản TSL hoặc WebGPU, hoặc thư viện riêng đằng nào cũng viết lại bằng TSL.
3. Nâng three (hiệu ứng vendor đã nhắm 0.187.0) và bản mới dựng vào target khung từ `compileAsync`, báo số pipeline qua API công khai.
4. Có số đo cho thấy một khung Studio bị giới hạn bởi việc gửi draw trên CPU (thời gian CPU trong `render()`, không phải GPU), nơi render bundle của WebGPU có thể giúp.
