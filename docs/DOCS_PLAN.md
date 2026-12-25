# Trang /docs: kế hoạch triển khai

**Trạng thái: P0, P1 và P2 đã làm xong và chạy trên site thật (2026-12-25), theo lời người dùng: "Làm toàn bộ".** Việc chỉ người dùng làm được nằm ở [mục 10](#10-còn-lại-cho-người-dùng). Cách viết và chạy site: [trang phát triển](development/docs-site.md). Trang này viết bằng tiếng Việt và nằm ở `docs/` theo yêu cầu của người dùng, khác với [quy tắc chung](decisions/organization.md) (tiếng Anh, trong `docs/planning/`).

Quy ước: đường dẫn trong `khung mã` đã có trong repo lúc viết kế hoạch; đường dẫn *in nghiêng* là thứ kế hoạch tạo ra.

**Khi làm, những chỗ này khác với kế hoạch.** Phần dưới giữ lý do ban đầu; chỗ nào lệch thì bảng này đúng.

| Kế hoạch | Đã làm |
|---|---|
| Theme `starlight-theme-black` và plugin llms.txt | CSS, *llms.txt*, bản `.md` và bộ kiểm link tự viết, không thêm gói phụ thuộc |
| Tách `docs/studio/guide.md` thành nhiều tệp | Vẫn một tệp; *sync.mjs* cắt theo từng tiêu đề thành các trang tham chiếu |
| Trang hợp đồng do script *contract-doc.mjs* viết | Trang viết tay, bảng trường lấy thẳng từ schema; *tests/docs-contracts.mjs* giữ schema khớp với code |
| Proxy `/docs` khi phát triển | Studio trên máy chuyển `/docs` sang site công khai |
| *modules/sfx*, *reference/shortcuts*, *reference/glossary* | *modules/sfx-library*, *reference/studio/shortcuts*, *start/glossary* |
| Ảnh cho cả bảy workspace | Sáu trang module và trang màn hình. Phòng tập không có ảnh: màn hình đó hiện Tacet Construct, mà ảnh chỉ được có HIYUKI |
| *llms-small.txt* bỏ phần API và MCP | Chỉ gồm cài đặt, dự án đầu tiên, nối agent và các tệp tự viết, để dưới 100 KB |

## 1. Quyết định chính

| Chủ đề | Chọn |
|---|---|
| Công cụ | **Astro Starlight**, nội dung MDX, xuất HTML tĩnh |
| Vị trí | Gói riêng *apps/docs*, có `package.json` và lockfile riêng, không import gì từ `apps/studio` |
| Địa chỉ | `/docs` tiếng Anh, `/docs/vi` tiếng Việt, không đuôi `.html`, không gạch chéo cuối |
| Phục vụ | Chương trình `landing` công khai đang chạy, không thêm pod, không đi qua cổng đăng nhập |
| Giao diện | Đen trắng theo bảng màu neutral của shadcn/ui, font Geist, 3 cột |
| Tìm kiếm | Pagefind (chạy trong trình duyệt), mở bằng `Cmd+K` / `Ctrl+K` |
| Cho AI agent | *llms.txt*, *llms-full.txt*, bản `.md` của từng trang |
| Nguồn nội dung | Trang tham chiếu lấy từ `docs/` lúc build; hướng dẫn viết riêng cho site |

## 2. Hiện trạng và hệ quả

| Đã thấy trong repo | Hệ quả cho /docs |
|---|---|
| Vite 7.3.8, TypeScript, Tailwind 4.3.5, Three.js; không có React hay Vue | Công cụ kéo theo React/Next là một stack thứ hai phải nuôi |
| `apps/host/server.ts` có hai chương trình: `landing` công khai, `studio` sau đăng nhập. `k8s/ingress.yaml` mở từng đường dẫn | `/docs` phải thêm vào ingress dạng `Prefix`, nếu không khách sẽ gặp trang đăng nhập |
| `landing` chỉ biết danh sách trang cố định và tệp trong `/landing/` | Cần thêm luật tìm *index.html* của từng trang dưới `/docs` |
| `robots.txt` đang `Disallow: /` và cho phép từng trang | Thêm `Allow: /docs` và sitemap thứ hai |
| `docs/` có 85 trang tiếng Anh, trong đó 19 trang API và MCP do script viết từ code | Tái dùng, không chép tay |
| `tools/test/layout.mjs` đòi mọi `.md` trong `apps/` phải có trong mục lục, và cấm tên có `new`, `old`, `copy`, `backup`, `v1` | Nội dung site dùng `.mdx`; slug tránh các từ đó |
| Quy tắc: mỗi chủ đề một trang gốc | Site không được là bản sao thứ hai của [hướng dẫn Studio](studio/guide.md) |
| [Kế hoạch SEO](planning/seo.md) ghi "Not planned: llms.txt" | Yêu cầu mới thay dòng đó; sửa trong PR của P0 |
| ElevenLabs mới chỉ được **nghe thử**; điều khoản cấm phát hành mẫu rời ([kế hoạch âm thanh](planning/audio.md)) | Không có pipeline ElevenLabs để mô tả; trang này chỉ nói quy trình thủ công và quyền sử dụng |

## 3. Kiến trúc

### 3.1 So sánh công cụ

Phiên bản đọc từ npm ngày 2026-12-25.

| | Starlight 0.43.4 | VitePress 1.6.4 | Fumadocs 17.0.6 |
|---|---|---|---|
| Nền | Astro 7.5, Vite 8 | Vue, Vite 5 (bản 2.0 dùng Vite 8 còn alpha) | React 19 + Next 16, hoặc TanStack Start / React Router |
| Runtime gửi tới người đọc | HTML tĩnh, JS nhỏ cho từng phần | Ứng dụng Vue | Ứng dụng React |
| Anh / Việt | Có sẵn, trang chưa dịch tự lùi về bản gốc | Có sẵn | Có sẵn |
| Tìm kiếm khi xuất tĩnh | Pagefind, tải từng mảnh chỉ mục | Chỉ mục cục bộ | Chỉ mục tải về trình duyệt |
| `llms.txt` | Plugin | Plugin | Có sẵn |
| Gần shadcn/ui | Theme `starlight-theme-black` | Phải tự viết | Gần nhất |
| Hợp với repo | **Cao** | Trung bình | Thấp |

**Chọn Starlight** vì xuất HTML tĩnh đúng kiểu `landing` đang phục vụ, có sẵn hai ngôn ngữ, và không đưa React hay Vue vào repo. VitePress vướng ở chỗ bản ổn định còn Vite 5. Chỉ nên đổi sang Fumadocs nếu sau này docs cần nhiều thành phần React tương tác.

### 3.2 Đã thử thật

Bản nháp dựng ngoài repo, nạp 19 trang API/MCP thật của repo, đo bằng Chrome headless.

| Kiểm | Kết quả |
|---|---|
| Cài với `--ignore-scripts` như `Dockerfile` | Được; 331 gói, 208 MB, chỉ nằm ở bước build |
| Build 45 trang tại `/docs`, hai ngôn ngữ | Khoảng 5 giây; 5,8 MB, trong đó chỉ mục tìm kiếm 1,1 MB |
| JavaScript lần mở đầu (gzip) | 32 KB |
| Tổng tải lần mở đầu (gzip) | 55 KB khi chưa có theme; 118 KB với theme đen và 3 tệp font Geist |
| `Cmd+K` | Mở hộp tìm kiếm |
| Cuộn ngang ở 320, 375, 768, 1024, 1440 px | Không có |
| Địa chỉ không đuôi, canonical, hreflang | Đúng khi dùng `format: 'directory'` và `trailingSlash: 'never'` |

Bốn lỗi lộ ra, đã đưa vào lộ trình:

1. **58 link tương đối** trong 19 trang tham chiếu bị bộ kiểm link từ chối. Đã thử viết lại khi đồng bộ: hết lỗi.
2. **Gõ không dấu bị trượt ở chữ "đ".** "hoat anh" tìm ra, "khung trung don" thì không. Đã thử thêm bản không dấu ẩn vào chỉ mục: tìm ra.
3. **Trang chưa dịch bị nhân đôi** tại `/docs/vi/…` với canonical trỏ về chính nó, dù nội dung là tiếng Anh.
4. **Theme đen tải Geist từ mạng lúc build.** Phải thay bằng font nằm trong gói npm.

### 3.3 Build và phục vụ

```text
MDX viết tay ──────┐
                   ├─ astro build ─ HTML tĩnh ─┐
docs/ ── đồng bộ ──┘                           ├─ một image ─ landing ─ /docs
Studio, trang chủ ─ vite build (không đổi) ────┘
```

- **Tách khỏi bundle chính:** hai lần build độc lập. `vite.config.ts` không import *apps/docs*; Astro dùng Vite 8 trong `node_modules` của riêng nó.
- **Image:** `tools/host-image.mjs` chạy thêm bản build docs và đặt kết quả vào thư mục *docs* của bản build `landing`. `Dockerfile` cài thêm lockfile của *apps/docs*.
- **Máy chủ:** `landing()` nhận mọi địa chỉ dưới `/docs`: đúng tệp, nếu không thì *index.html* của thư mục đó, nếu không thì trang 404 của docs. Danh sách tệp vẫn đọc một lần khi khởi động nên không đi ra ngoài thư mục được. Tệp có mã băm trong tên được giữ cache lâu dài (hiện `apps/host/files.ts` chỉ nhận kiểu tên của Vite).
- **Địa chỉ gốc của site** lấy từ `AAA_SITE` như trang chủ.
- **Khi phát triển:** chạy riêng tại `http://localhost:4321/docs`. P1 thêm proxy để `/docs` mở được từ cổng của Studio.

### 3.4 Nguồn nội dung

| Lớp | Trang gốc | Lên site bằng cách |
|---|---|---|
| Tham chiếu: HTTP API, MCP, trang cho agent | `docs/reference/`, `docs/studio/agents/`, `docs/studio/ask-an-agent.md` | Script đồng bộ chép lúc build, viết lại link; bản chép không vào Git |
| Đặc tả JSON | Code và schema (mục 6) | Script viết ra `docs/reference/` rồi đồng bộ |
| Hướng dẫn: Quickstart, module, pipeline | *apps/docs*, viết tay | Trực tiếp |
| Kế hoạch, nghiên cứu, vận hành, quyết định | `docs/` | **Không lên site** |

Script đồng bộ dùng **danh sách cho phép**, không quét cả `docs/`. Link tới trang ngoài danh sách trỏ sang GitHub.

Để không có hai trang gốc: trang module trên site chỉ dạy **cách làm việc** và dẫn tới `docs/studio/guide.md` cho mô tả từng nút. P1 tách tệp 112 KB đó theo workspace rồi đồng bộ làm phần tham chiếu của module.

**Ngôn ngữ:** trang viết tay có cả Anh và Việt. Trang tham chiếu chỉ có tiếng Anh; tại `/docs/vi` chúng có dòng báo chưa dịch, canonical trỏ về bản Anh và không nằm trong sitemap.

### 3.5 Cấu trúc thư mục

```text
apps/
└── docs/
    ├── package.json            phiên bản ghim chính xác
    ├── package-lock.json
    ├── astro.config.mjs        base /docs, ngôn ngữ, thanh bên, plugin
    ├── tsconfig.json
    ├── sync.mjs                docs/ → reference/, danh sách cho phép, viết lại link
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── content.config.ts   kiểm frontmatter
        ├── styles/
        │   └── theme.css       token shadcn neutral, sáng và tối
        ├── fonts/              Geist latin + vietnamese (OFL)
        ├── components/         Head, ThemeSelect, CopyPage, SchemaTable
        ├── plugins/            chữ đ không dấu cho chỉ mục, canonical trang chưa dịch
        ├── pages/              llms.txt, bản .md của từng trang
        └── content/
            └── docs/
                ├── index.mdx
                ├── start/      viết tay
                ├── modules/    viết tay
                ├── pipeline/   viết tay
                ├── contracts/  sinh ra, ngoài Git
                ├── reference/  sinh ra, ngoài Git
                └── vi/         cùng cây, tiếng Việt
tests/
└── docs-site.mjs               toàn bộ checklist mục 8
```

Các tệp có sẵn phải sửa ở P0: `apps/host/server.ts`, `apps/host/files.ts`, `tools/front-page.ts` (robots), `tools/host-image.mjs`, `tools/host-check.mjs`, `k8s/ingress.yaml`, `Dockerfile`, `.github/workflows/studio.yml`, `tests/hosted.mjs`, `tools/test/docs.mjs` (đọc thêm `.mdx`), `tools/test/suite.sh`, `tools/studio/worktree.sh` (link `node_modules` mới), `.gitignore`, `docs/planning/seo.md`.

## 4. UI/UX

### 4.1 Bố cục

```text
┌──────────────────────────────────────────────────────────────────┐
│ AAA Studio   Docs                 [ Tìm…  ⌘K ]  EN/VI  ◐  GitHub │ 56px, dính
├──────────────┬────────────────────────────────────┬──────────────┤
│ Bắt đầu      │ Module / Animation                 │ Trên trang   │
│ Module       │ # Animation        [Chép trang ▾]  │  Mở một clip │
│  Character   │ Đoạn mở đầu một câu                │  Soi khung   │
│ ▌Animation   │ …                                  │  Đo chân     │
│  Skill VFX   │ ┌ mã ───────────────── [chép] ┐    │              │
│ Pipeline     │ └─────────────────────────────┘    │              │
│ JSON         │ ← Trước                    Sau →   │              │
└──────────────┴────────────────────────────────────┴──────────────┘
     256px              tối đa 720px                     224px
```

| Bề rộng | Cột trái | Nội dung | Mục lục trang |
|---|---|---|---|
| Từ 1152 px | Dính | Có | Dính bên phải |
| 800 đến 1151 px | Dính | Có | Nút gấp trên đầu bài |
| Dưới 800 px | Ngăn kéo toàn màn | Tràn lề 16 px | Nút gấp trên đầu bài |

### 4.2 Token

| Token | Sáng | Tối |
|---|---|---|
| Nền / chữ | `#ffffff` / `#0a0a0a` | `#0a0a0a` / `#fafafa` |
| Nền phụ (mã, mục đang chọn) | `#f5f5f5` | `#262626` |
| Chữ phụ | `#525252` | `#a3a3a3` |
| Viền trang trí | `#e5e5e5` | `#262626` |
| Viền ô nhập, nút, vòng tiêu điểm | `#737373` | `#737373` |
| Nút chính | nền `#171717`, chữ `#fafafa` | nền `#fafafa`, chữ `#171717` |

- **Không màu nhấn.** Link phân biệt bằng gạch chân, mục đang chọn bằng nền và độ đậm. Hộp ghi chú, cảnh báo, nguy hiểm phân biệt bằng biểu tượng và nhãn chữ. Mã nguồn dùng tô màu xám (`min-light`, `min-dark`).
- **Font:** Geist và Geist Mono, có bộ chữ tiếng Việt, phục vụ từ chính site. Bo góc 8 px, không đổ bóng, không gradient, không chuyển động trang trí.
- **Sáng/tối:** theo máy ở lần đầu; dùng chung khóa `aaa_studio_theme_v1` với Studio nên đổi ở đâu cũng khớp; không nháy khi mở trang.
- **Hình:** theo quyết định cho trang chủ, chỉ HIYUKI được xuất hiện, dạng ảnh và đoạn lặp ngắn; không Tạ Hồi Yến, không Tacet Construct.

### 4.3 Tìm kiếm

`Cmd+K`, `Ctrl+K` và `/` mở hộp thoại; mũi tên, Enter, Esc dùng được bằng phím. Mỗi ngôn ngữ một chỉ mục. Tìm được khi gõ không dấu, kể cả "đ". Chỉ mục chỉ tải khi mở hộp tìm.

### 4.4 Cho AI agent

| Địa chỉ | Nội dung | Giai đoạn |
|---|---|---|
| */docs/llms.txt* | Mô tả ngắn, cách bắt đầu, các bộ tài liệu theo phần | P0 |
| */docs/llms-full.txt* | Toàn bộ, tiếng Anh | P0 |
| */docs/llms-small.txt* | Bỏ phần API và MCP. Bản nháp để nguyên thì vẫn nặng 266 KB, gần bằng bản đầy đủ | P0 |
| */llms.txt* | Ở gốc site, dẫn tới bản trong `/docs` và trang `/agents` | P1 |
| *&lt;trang&gt;.md* và nút **Chép trang** | Markdown sạch của từng trang; *llms.txt* liệt kê từng trang | P1 |

**Điều kiện ngoài code:** theo [khảo sát SEO](planning/seo.md) ngày 2026-12-23, Cloudflare thêm luật yêu cầu ChatGPT-User, Claude-User và Perplexity-User tránh cả site. Người dùng đã đổi ngày 2026-12-25: `robots.txt` không còn chặn ba trợ lý này, agent tôn trọng nó đọc được `llms.txt`.

## 5. Sitemap

Mỗi dòng là một trang ở cả `/docs/…` và `/docs/vi/…`, trừ phần Tham chiếu.

### Bắt đầu

| Slug | Nội dung | Nguồn | Khi |
|---|---|---|---|
| (gốc) | AAA Studio là gì, ba lối vào: chạy trên máy, nối agent, đọc hợp đồng JSON | `README.md` | P0 |
| *start/quickstart* | Node 24, ba lệnh, mở Studio Demo, xem clip đầu tiên | `README.md` | P0 |
| *start/first-project* | Tạo dự án, thả GLB/VRM (tối đa 90 MB), lưu, khôi phục | `docs/studio/guide.md` | P0 |
| *start/connect-agent* | Claude Code, Codex, MCP trên máy và trên server | `docs/studio/ask-an-agent.md` | P0 |
| *start/interface* | Bảy workspace, phím tắt, bảng lệnh, link sâu | `docs/studio/guide.md` | P1 |
| *start/troubleshooting* | Thiếu model, kho không trả lời, sai phiên bản Node | `docs/operations/local.md` | P1 |

### Module

| Slug | Nội dung | Khi |
|---|---|---|
| *modules/overview* | Bảy workspace ghép với nhau thế nào, module nào cần `capabilities` gì | P0 |
| *modules/character* | Sổ nhân vật, rig, vật liệu, LOD, ngân sách | P1 |
| *modules/character-workshop* | Từ một ảnh tới VRM: bảy bước, ba nguồn lưới, yêu cầu cho agent | P1 |
| *modules/animation* | Timeline, soi clip, chạm chân, đối chiếu video, đo | P1 |
| *modules/skill-vfx* | Nguồn hiệu ứng, lớp, shader, preset, hồ sơ | P1 |
| *modules/vfx-library* | Lọc, chỉnh, đặt hiệu ứng lên nhân vật; giấy phép hai nguồn | P1 |
| *modules/sfx* | Nghe, mức âm, sổ đăng ký âm, foley và âm tổng hợp | P1 |
| *modules/training-room* | **Sandbox:** đối thủ, điều khiển, hit-stop, chụp khung, gói QA | P1 |
| *modules/notes-and-versions* | Ghi chú, hoàn tác, lịch sử, hai cửa sổ cùng mở | P1 |

"Sandbox" trong yêu cầu là workspace **Training room / Phòng tập**. Trang giữ tên trên giao diện, ghi "sandbox" trong phần mô tả để tìm ra được.

### Asset Pipeline

| Slug | Nội dung | Khi |
|---|---|---|
| *pipeline/overview* | Nguồn → `work/` → `public/` → danh mục → build; luật 5 MB; quyền sử dụng | P0 |
| *pipeline/blender-setup* | Phiên bản, chạy nền, đơn vị mét, trục, quy ước tên | P1 |
| *pipeline/blender-character* | Dựng nhân vật bằng script, xương, lò xo, biểu cảm, xuất VRM, LOD | P1 |
| *pipeline/blender-animation* | Retarget, chạm đất, xuất VRMA/GLB | P1 |
| *pipeline/blender-vfx* | Lưới hiệu ứng, thuộc tính riêng, flipbook | P1 |
| *pipeline/optimize* | Nén meshopt không mất dữ liệu, WebP, những tệp **không** được lượng tử hóa | P1 |
| *pipeline/audio-foley* | Kho CC0, trộn, căn đỉnh âm với khung chạm, đo LUFS | P1 |
| *pipeline/audio-voice* | VOICEVOX, AivisSpeech, ghi công | P1 |
| *pipeline/audio-elevenlabs* | **Tùy chọn, thủ công:** quyền và điều khoản, nơi để mẫu, nghe mù, cách thêm một dòng vào sổ âm; nói rõ Studio không gọi dịch vụ và bản phát hành không chứa mẫu nào | P1 |
| *pipeline/verify* | Kiểm danh mục, ngân sách, chụp hình đối chiếu | P1 |

### JSON Manifest Contract

Chi tiết ở mục 6.

| Slug | Khi |
|---|---|
| *contracts/overview*, *contracts/project* | P0 |
| *contracts/sources*, *contracts/assets*, *contracts/budgets*, *contracts/contents* | P1 |
| *contracts/workspace*, *contracts/release-bundle*, *contracts/asset-manifest*, *contracts/qa-bundle* | P1 |

### Tham chiếu (tiếng Anh, sinh tự động)

| Slug | Nguồn | Khi |
|---|---|---|
| *reference/http-api* và 17 trang con | `docs/reference/http-api.md` | P0 |
| *reference/mcp-tools* | `docs/reference/mcp-tools.md` | P0 |
| *reference/agents* và các trang con | `docs/studio/agents.md` | P1 |
| *reference/project-api* | `packages/project-api` | P2 |
| *reference/shortcuts*, *reference/glossary* | Bảng lệnh và từ vựng của Studio | P2 |

## 6. Đặc tả JSON Manifest Contract

Repo **không có một manifest duy nhất** mà có chín hợp đồng, do các phần khác nhau đọc và ghi.

| Hợp đồng | Ai ghi | Nơi kiểm | Có schema máy đọc? |
|---|---|---|---|
| `project.json` của gói | Người làm gói | `apps/api/registry.ts` (`parseManifest`) | Không, kiểm bằng code |
| `sources.json`: tệp phát hành, URL ghim, quyền | Người làm gói | `tools/studio/project-catalog.mjs` | Không |
| `assets.json`: id, loại, cỡ, SHA-256 | Script | `vite.config.ts`, `tools/studio/project-catalog.mjs` | Không |
| `budgets.json`: tam giác, xương, texture, byte | Người làm gói | `tools/studio/manifest.mjs` | Không |
| `contents.json`: item, clip, đòn, hiệu ứng, âm | `tools/studio/contents.mjs` | `apps/api/registry.ts` | Một phần |
| workspace.json: tài liệu làm việc, định dạng 1 và phần mở rộng | Studio | `apps/api/editor.ts` | Có (zod) |
| Gói phát hành `tt-bundle/1` | `apps/api/release.ts` | `apps/api/routes/store.ts` | Có (zod) |
| Báo cáo `studio-manifest/1` và gói `vesper-studio-qa` | Công cụ | `tools/studio/manifest.mjs`, `apps/studio/qa.ts` | Không |

Trang *contracts/overview* phải cảnh báo một chỗ dễ nhầm: thư mục nhân vật của Xưởng nhân vật cũng có tệp tên `project.json`, nhưng đó là dữ liệu nội bộ, không được sửa tay.

### 6.1 Mỗi trang hợp đồng có

1. Dùng để làm gì, ai ghi, ai đọc, nằm ở đâu.
2. Ví dụ tối thiểu chạy được và ví dụ thật từ Studio Demo.
3. Bảng trường: tên, kiểu, bắt buộc, mặc định, luật, từ bản nào.
4. Quan hệ với hợp đồng khác (id, SHA-256, đường dẫn).
5. Bảng lỗi: câu báo, nguyên nhân, cách sửa.
6. Cách hợp đồng thay đổi và link tải JSON Schema.

### 6.2 `project.json` (viết đủ ngay ở P0)

| Trường | Bắt buộc | Luật |
|---|---|---|
| `id` | Có | Trùng tên thư mục; `[a-z0-9][a-z0-9_-]{0,63}`; không bắt đầu bằng `local-` |
| `name` | Có | 1 đến 80 ký tự |
| `integration` | Để mở được | Đúng chuỗi `studio/index.ts`, tệp phải có; thiếu thì gói là "unsupported" |
| `entry` | Không | Chỉ nhận `/projects/<id>/index.html`; bỏ trống thì Studio cấp trang |
| `front` | Không | Một trang HTML của gói, khác *index.html*; toàn repo tối đa một gói |
| `capabilities` | Không | Trong `vfx-library`, `vfx-jobs`, `asset-budgets`, `practice`, `avatar`, `audio`; không lặp |
| `catalog` | Không | Tệp JSON nằm trong gói |
| `storage` | Không | Chỉ `local` |
| `lightItem` | Không | Id một item |
| `legacy` | Không | Đúng/sai; toàn repo tối đa một gói |
| `qa.golden` | Không | Danh sách id item |

Trường lạ bị **từ chối**, và `asset-budgets` đòi có `sources.json` cùng `budgets.json`. Riêng `$schema` được nhận, để trình soạn thảo gợi ý và báo lỗi.

### 6.3 Giữ đặc tả khớp với code

- Hợp đồng đã có zod: sinh JSON Schema từ chính zod đó.
- Hợp đồng kiểm bằng code: viết JSON Schema tay, rồi chạy **cùng một bộ ví dụ đúng và sai** qua cả code lẫn schema; lệch là test đỏ.
- Bảng trường do script *tools/studio/contract-doc.mjs* viết từ schema, cùng kiểu với `tools/studio/api-doc.mjs`: chạy không tham số để so, `--write` để ghi.
- Schema công bố tại */docs/schemas/&lt;tên&gt;.schema.json*.

## 7. Lộ trình

Người dùng cho phép tự mở PR, tự merge và deploy cho riêng việc này. P0 là một PR; P1 và P2 là một PR.

### P0 · Site chạy được tại /docs

| # | Việc | Xong khi |
|---|---|---|
| P0.1 | Gói *apps/docs*: cấu hình, token đen trắng, font tại chỗ, hai ngôn ngữ, bố cục 3 cột, `Cmd+K` | Build từ bản clone sạch; ảnh sáng/tối ở 375, 768, 1440 px được người dùng duyệt |
| P0.2 | Script đồng bộ: danh sách cho phép, viết lại link, tiêu đề, canonical trang chưa dịch; `docs.mjs` đọc `.mdx` | 0 link hỏng; sửa một trang trong `docs/reference/` thì site đổi theo |
| P0.3 | Phục vụ: `landing`, ingress, robots, sitemap, image, CI, sửa `seo.md` | `tests/hosted.mjs` xanh với `/docs` công khai; mọi địa chỉ riêng tư vẫn đóng |
| P0.4 | Nội dung: gốc, 3 trang bắt đầu, 2 trang tổng quan, *contracts/overview* và *contracts/project*, *llms.txt* | Một người chưa biết dự án làm theo Quickstart và mở được clip đầu tiên |
| P0.5 | *tests/docs-site.mjs* chạy checklist mục 8, thêm vào `suite.sh` | Cả gate xanh |

P0.2 và P0.4 làm song song được sau P0.1. P0.3 làm sau P0.1.

### P1 · Đủ nội dung

| # | Việc | Xong khi |
|---|---|---|
| P1.1 | Tách `docs/studio/guide.md` theo workspace, giữ đường dẫn cho MCP và skill | Test của MCP xanh, không mất mục nào |
| P1.2 | 8 trang module, Anh và Việt, ảnh chụp bằng script | Mỗi trang có một việc làm trọn từ đầu tới cuối, đã làm thử trên Studio |
| P1.3 | 9 trang pipeline | Mọi lệnh trong trang được chạy thử, hoặc ghi rõ cần gì mới chạy được |
| P1.4 | *contract-doc.mjs*, JSON Schema, 8 trang hợp đồng | Test khớp code và schema xanh |
| P1.5 | Tìm không dấu với "đ", bản `.md` từng trang, nút **Chép trang**, */llms.txt* ở gốc | Mục Tìm kiếm và AI của checklist đạt đủ |
| P1.6 | Link tới docs từ trang chủ, `/agents`, Studio; proxy khi phát triển | Từ mỗi nơi tới docs bằng một lần bấm |

### P2 · Hoàn thiện

| # | Việc | Xong khi |
|---|---|---|
| P2.1 | Tham chiếu project API, phím tắt, từ vựng sinh từ code | So với code trong gate |
| P2.2 | Cho phép `$schema` trong `project.json` | Trình soạn thảo gợi ý và báo lỗi trường |
| P2.3 | Kiểm link ra ngoài theo lịch, không chặn PR | Có báo cáo khi link chết |
| P2.4 | Ảnh chia sẻ, dữ liệu có cấu trúc, đo Search Console | Theo vòng S3 và S5 của [kế hoạch SEO](planning/seo.md) |
| P2.5 | So ảnh giao diện giữa hai lần build | Thay đổi ngoài ý muốn bị phát hiện |

**Chưa làm:** tài liệu theo phiên bản (Studio chưa có bản phát hành), bình luận, chatbot trong trang, phân tích hành vi người đọc.

## 8. Checklist verification

Chạy hết trong *tests/docs-site.mjs*, trừ dòng ghi "tay". Mức P là lúc dòng đó bắt đầu bắt buộc.

**Build**
- [x] P0 · `npm ci --ignore-scripts` rồi build được từ bản clone sạch, ngoài npm không cần mạng (font nằm trong gói)
- [x] P0 · Kiểm kiểu của Astro 0 lỗi; frontmatter thiếu tiêu đề hoặc mô tả làm build dừng
- [x] P0 · Build ra `work/<tên>`, không ra `dist/`; *.astro* và nội dung sinh ra không vào Git
- [x] P0 · **Bundle chính không đổi:** danh sách tệp và mã băm của `vite build` giống hệt trước và sau khi có *apps/docs*
- [x] P0 · Image không có model riêng tư (`tools/host-image.mjs` tự dừng)

**Link hỏng**
- [x] P0 · 0 link nội bộ và neo hỏng, cả hai ngôn ngữ
- [x] P0 · 0 link trỏ tới trang ngoài danh sách cho phép mà không qua GitHub
- [x] P0 · `node tools/test/docs.mjs` và `node tools/test/layout.mjs` xanh, có tính `.mdx`
- [x] P0 · Địa chỉ sai dưới `/docs` trả 404 với trang 404 của docs, không phải trang đăng nhập
- [x] P2 · Link ra ngoài được kiểm theo lịch

**Responsive**
- [x] P0 · Không cuộn ngang ở 320, 375, 414, 768, 800, 1024, 1152, 1440, 1920 px; bảng và mã tự cuộn trong khung
- [x] P0 · Cột trái và mục lục hiện đúng bảng ở mục 4.1; ngăn kéo mở, đóng, giữ tiêu điểm bằng phím
- [x] P0 · Cỡ chữ 200% không tràn ngang; vùng chạm tối thiểu 40 px
- [ ] P0 · Tay: mở trên một điện thoại thật. Đã thử trên site thật bằng Chrome 375 px và WebKit (lõi của Safari) cỡ iPhone 15, dọc và ngang, sáng và tối: không tràn ngang, menu và tìm kiếm bằng chạm đều được

**Sáng / tối**
- [x] P0 · Theo máy ở lần đầu, nhớ lựa chọn, khớp với Studio, không nháy khi tải
- [x] P0 · Axe 0 lỗi nghiêm trọng ở cả hai chế độ; chữ từ 4,5:1, viền điều khiển từ 3:1
- [x] P0 · Không có màu ngoài bảng token, trừ trong ảnh
- [x] P0 · Ảnh giao diện có bản sáng và tối, hiện đúng bản

**Tìm kiếm**
- [x] P0 · `Cmd+K`, `Ctrl+K`, `/` mở; chọn kết quả và đóng bằng phím
- [x] P0 · 10 câu mẫu mỗi ngôn ngữ có trang đúng trong 3 kết quả đầu
- [x] P1 · "khung trung don" ra cùng trang với "khung trúng đòn"

**AI agent**
- [x] P0 · Ba tệp *llms* trả 200, `text/plain`, mọi link bên trong mở được
- [x] P0 · Không lẫn trang tiếng Việt hay trang chưa dịch; bản nhỏ dưới 100 KB
- [x] P1 · Bản `.md` của mỗi trang khớp nội dung HTML
- [x] P1 · Tay: một agent chỉ có địa chỉ *llms.txt* viết được `project.json` hợp lệ

**Tốc độ** (gzip, lần mở đầu)
- [x] P0 · JavaScript tối đa 40 KB, tổng tối đa 150 KB chưa kể ảnh, không tải chỉ mục tìm kiếm trước khi mở hộp tìm
- [x] P0 · Không gọi tới tên miền nào khác

**Trên site thật**, sau mỗi lần deploy:
- `node tools/host-check.mjs <địa chỉ>` xanh: `/docs` mở cho mọi người, phần riêng tư vẫn đóng
- Canonical và hreflang đúng; sitemap không có trang chưa dịch

## 9. Rủi ro

| Rủi ro | Cách giữ |
|---|---|
| Starlight chưa tới 1.0, bản nhỏ cũng có thể đổi cấu hình (bản nháp đã gặp với thanh bên) | Ghim phiên bản chính xác, nâng bằng PR riêng chạy đủ checklist |
| Docs lệch với Studio | Tham chiếu sinh từ code; ảnh chụp bằng script; `docs.mjs` kiểm đường dẫn, lệnh, và mọi tên in đậm trong các bước phải có thật trên màn hình Studio |
| Vite 7 và Vite 8 lẫn nhau khi cài | Lockfile riêng; dòng "bundle chính không đổi" bắt được |
| Đưa nhầm tài liệu vận hành lên site | Danh sách cho phép, và test đếm đúng số trang tham chiếu |

## 10. Còn lại cho người dùng

1. **Cloudflare** · xong 2026-12-25: "Agent" là Allow, trợ lý AI đọc được `llms.txt`.
2. **Google Search Console** · đã gửi `https://studio3d.alandev.io.vn/docs/sitemap-index.xml` ngày 2026-12-25. Còn lại: yêu cầu lập chỉ mục cho `/`, `/vi`, `/docs`, `/docs/vi`, rồi xem số trang `/docs` được lập chỉ mục, theo vòng S5 của [kế hoạch SEO](planning/seo.md).
3. **Điện thoại thật:** mở `/docs/vi` một lần, thử menu và ô tìm.

Đã theo: trang ElevenLabs chỉ mô tả quy trình thủ công, và hình trong docs giữ luật của trang chủ (chỉ HIYUKI).

## Nguồn

Starlight: [ngôn ngữ](https://starlight.astro.build/guides/i18n/), [cấu hình](https://starlight.astro.build/reference/configuration/) · [plugin llms.txt, chỉ để tham khảo](https://delucis.github.io/starlight-llms-txt/configuration) · Fumadocs: [xuất tĩnh](https://www.fumadocs.dev/docs/tanstack-start/deploying/static), [LLM](https://www.fumadocs.dev/docs/tanstack-start/integrations/llms)
