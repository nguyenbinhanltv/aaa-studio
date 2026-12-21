# HIYUKI

HIYUKI là avatar VRM của người dùng, làm bằng Charakuru và xuất thành GLB riêng. Cô chỉ có trong Studio, không phải đấu thủ: đứng ở chỗ riêng trên đĩa sàn của mình, không vào Phòng tập, không có phím ra đòn hay sát thương. Mọi dữ liệu của cô tải lần đầu khi chọn HIYUKI.

**Có chớp sáng nhanh** ở nhiều bộ kiếm. Bật **Giảm chớp** trong bảng Âm thanh để hạ ánh sáng của vệt, hạt và lớp lóe ở Iai, Combat, Twin và R1. Studio phải tắt tiếng khi kiểm thử: bấm `M` hoặc nút loa trước khi phát.

## Xem trong Studio

| Muốn xem | Workspace → chỗ chọn |
|---|---|
| Mọi clip (diễn, kiếm, Combat) | **Hoạt ảnh** → ô **Nhân vật** chọn HIYUKI → danh sách clip, theo nhóm bên dưới. Ô **Tìm clip** nhận "Tuyết Mai" để lọc các bộ kiếm |
| Chiêu kiếm có mốc chạm | **Kỹ năng VFX** → HIYUKI → danh sách chiêu. Nhóm **Chiêu hoàn chỉnh** gồm 13 bản: Iai, 7 chiêu Twin, 2 biến thể Hồng Nguyệt và 3 chiêu R1. Các nhóm khác chứa động tác Combat và đoạn con |
| Cue âm của Iai | **Thư viện SFX** → cue HIYUKI, kèm khung bắt đầu trên clip kiếm |
| Model, rig, điểm gắn | **Nhân vật** → Sổ nhân vật → HIYUKI |

Mở thẳng một clip bằng địa chỉ, ví dụ bài diễn Combat: `/?project=studio-demo&ws=animation&item=hiyuki&clip=HYK_DEMO&loop=1`. Đổi `clip` thành tên clip trong các bảng dưới.

Trên hàng transport, góc **Toàn thân** theo máy quay riêng của chiêu. **Tại chỗ** trừ quãng tiến trên mặt sàn nhưng giữ nhún hông và độ cao bật nhảy; tắt nó để xem quãng tiến thật. Bỏ chọn **VFX** trong bảng của chiêu để xem tay, chân và mũi kiếm.

## Model và đạo cụ

| File | Nội dung |
|---|---|
| `public/assets/hiyuki/HIYUKI.glb` | 5 clip gốc (`idle`, `walk`, `cheer`, `wave_goodbye_01`, `ue_katana_iai`), 138 khớp, 26 morph mặt `EA_*` (chớp mắt hai bên và từng bên, mắt, mày, khóe môi, nguyên âm `EA_aa/ih/ou/ee/oh`), hai xương gắn `katana_grip.R` và `katana_hip.L`. Không có trong git: dựng lại theo [assets.md](../assets.md#hiyuki) |
| `public/assets/hiyuki/katana.glb`, `saya.glb` | Kiếm và vỏ trong hệ tọa độ tay cầm. Vỏ luôn ở hông trái. Khi clip cần kiếm trên tay, kiếm chuyển sang `katana_grip.R` |

`apps/studio/avatar.ts` nạp model, gắn kiếm, dựng danh sách clip và nạp các bộ dưới đây. Lúc nạp, `projects/studio-demo/content/characters/hiyuki-katana/fit.ts` chỉnh góc ngón trên các kênh cầm kiếm và nội suy trọng số vùng cổ trên GLB trong bộ nhớ. Khi xuất lại model, kiểm tên mesh, số đỉnh và tỉ lệ trong file này.

## Diễn và lời thoại

Mã: `projects/studio-demo/content/characters/hiyuki-performance/`. Chuyển động, nét mặt và mốc giọng nằm trong `acting.json.gz`, mỗi câu một WAV. Thân dựng bằng code trên vòng Idle, mặt dùng 26 morph sẵn có, khẩu hình theo nguyên âm của bản thu. Tua thì giọng dừng, tạm dừng thì miệng đứng yên, tắt tiếng thì không phát. Dựng lại và kiểm: [pipelines/hiyuki-iai](../../../pipelines/hiyuki-iai/README.md).

| Nhóm | Clip | Nhãn | Dài | Câu thoại |
|---|---|---|---:|---|
| Biểu cảm | `idle` | Đứng chờ | 12,3 s, lặp | |
| Biểu cảm | `walk` | Đi bộ | 11,2 s, lặp | |
| Biểu cảm | `cheer` | Cổ vũ | 11,6 s | ありがとう。 |
| Biểu cảm | `wave_goodbye_01` | Ngồi vẫy tay (có ghế và bệ chân) | 5,3 s | またね。 |
| Biểu cảm | `greet` | Chào đón | 2,4 s | おかえり。 |
| Biểu cảm | `idle_saya` | Chạm vỏ kiếm | 4,8 s | |
| Biểu cảm | `listen` | Lắng nghe | 2,0 s | うん、聞いてる。 |
| Thế kiếm | `ready` | Vào thế | 1,6 s | 行きます。 |
| Thế kiếm | `guard_idle` | Thế thủ | 3,2 s, lặp | |
| Thế kiếm | `evade_side` | Né ngang (tiến 35,4 cm khi tắt Tại chỗ) | 0,9 s | |
| Thế kiếm | `hit_light` | Trúng đòn nhẹ | 0,85 s | |
| Thế kiếm | `victory` | An tâm | 3,6 s | もう、大丈夫。 |
| Quyến rũ | `allure_glance` | Liếc nhìn | 4,0 s | ふふ…見とれてた？ |
| Quyến rũ | `allure_hair` | Vén tóc | 4,65 s | 近くで見ても、いいのよ？ |
| Quyến rũ | `allure_secret` | Bí mật | 4,23 s | …これは、内緒ね。 |
| Quyến rũ | `allure_tease` | Ngại ngùng | 4,75 s | そんなに見つめたら、照れちゃう。 |
| Quyến rũ | `allure_lean` | Ở lại thêm | 5,72 s | ねえ…もう少しだけ、そばにいて。 |
| Quyến rũ | `allure_bye` | Hẹn gặp lại | 4,42 s | また来てね。待ってるから。 |

Bốn clip đầu là preset Tripo đã retarget. Các clip còn lại và mọi nét mặt được dựng cho cô. Sáu clip Quyến rũ là lớp thân đặt lên đoạn cuối vòng Idle nên kết thúc đúng khung đầu của Idle. Tay kiếm bên trái để yên vì vỏ ở hông trái, cử chỉ dùng tay phải. Giới hạn nội dung: quyến rũ là tự tin, trêu nhẹ, ánh mắt và nhịp chậm, không có nội dung người lớn (điều khoản giọng 九州そら cấm dùng cho dịch vụ tình dục và trái 公序良俗).

## Bộ kiếm Tuyết Mai

Mọi bộ kiếm dùng chung rig, kiếm và vỏ trên sân HIYUKI, chạy ở 60 Hz (Iai 30 Hz), và cùng bảng màu Tuyết Mai. Mốc cam trên thanh thời gian là nhịp chạm.

### Iai

Clip `ue_katana_iai`, nhãn **Iai katana (9,9 s)**, nhóm **Tuyết Mai · Kiếm**: 297 khung ở 30 Hz, kiếm trên tay phải. Câu 「凍れ。」 vào ở f128. Hiệu ứng ở `projects/studio-demo/content/characters/hiyuki-katana/` (`fx.ts`, `prims.ts`, hình nộm trong `dummy.ts`, mốc trong `timing.ts`). Âm là cue tổng hợp trong `sfx-cues.ts`, render cùng bảng trong trình duyệt và ngoại tuyến bằng `node pipelines/audio/hiyuki-katana.mjs`. Trên localhost, bảng nghe thử (`audition.ts`) cho so các bản katana cục bộ; thiếu gói đó thì Studio dùng Foley CC0 và âm tổng hợp.

### Năm bộ Twin, Lôi Trảm và Thủy Trảm

Mã: `projects/studio-demo/content/characters/hiyuki-twin/`. Mỗi bộ có một clip liền trong nhóm **Tuyết Mai · Kiếm** và các đoạn con trong nhóm **Tuyết Mai · <tên bộ>**. Đoạn con cắt từ cùng đồng hồ của clip liền. Mỗi bộ có sân tối riêng, một bản phối âm sẵn và mã VFX chung với trình xem độc lập. Đổi sang clip khác thì sân cũ trở lại.

| Bộ | Clip | Khung | Đoạn con | Mốc chạm | Câu thoại |
|---|---|---:|---|---|---|
| Hồng Tinh | `Hiyuki_Rose` | 425 | U01–U12 | 87, 112, 125, 134, 150, 165, 209 | 見切った。 / 終わりね。 |
| Ngọc Liệt | `Hiyuki_Jade` | 992 | J01–J11 | 193, 239, 278, 325, 354, 583, 682 | 風よ、集え。 / 砕け。 / 静かに眠れ。 |
| Tử Đoạn | `Hiyuki_Violet` | 360 | D01–D12 | 61, 99, 120, 156, 179, 196, 208 | 逃がさない。 / 沈め。 / そこまで。 |
| Hồng Nguyệt | `Hiyuki_Moon` | 250 | N01–N10 | 30, 50, 76, 91, 122, 140, 220 | 舞え。 / 三日月。 / さらば。 |
| Tinh Liên | `Hiyuki_Star` | 340 | L01–L13 | 22, 36, 51, 74, 88, 99, 157, 204 | 行け。 / 輝け。 / 終わりよ。 |
| Lôi Trảm R3 | `Hiyuki_Lightning` | 326 | LT01–LT04 | 38, 58, 80, 104, 130, 158 | |
| Thủy Trảm R2 | `Hiyuki_Water` | 1080 | WS01–WS05 | 342, 529, 555, 656 | |

- Hồng Nguyệt có thêm `Hiyuki_Moon_02` và `Hiyuki_Moon_03` (nhóm **Tuyết Mai · Hồng Nguyệt · Biến thể**): cùng xương và thời gian, khác độ xước, tia chém và quầng sáng.
- Tinh Liên tự chuyển sang cảnh cận ở góc Toàn thân. Chớp mạnh ở Tử Đoạn f198–207 và Tinh Liên f153–169.
- Chuyển động dựng bằng keyframe và IK, lấy hướng vai, hông, độ co chân từ MediaPipe khi nhận diện đủ tin cậy. Phân tích video tham chiếu: [nghiên cứu video tham chiếu](../../research/hiyuki-references.md).
- Dựng lại và gói độc lập: [Song kiếm](../../../pipelines/hiyuki-twin/README.md), [Lôi Trảm](../../../pipelines/hiyuki-lightning/README.md), [Thủy Trảm](../../../pipelines/hiyuki-water/README.md). Lôi Trảm và Thủy Trảm vào Studio qua `node pipelines/hiyuki-twin/elements-pack.mjs`.

### Ba chiêu R1

Mã: `projects/studio-demo/content/characters/hiyuki-r1/`, nhóm **Tuyết Mai · Kiếm · R1**. Bảng của chiêu có góc **Điện ảnh** hoặc **Góc rộng**, nút **VFX**, và với Hỏa Luân thêm âm **B · Va chạm** (mặc định) hoặc **A · Gió xoáy**.

| Chiêu | Clip | Khung | Mốc xem | Câu thoại |
|---|---|---:|---|---|
| [Lôi Giáng](../../../pipelines/hiyuki-loi-giang/README.md) | `Hiyuki_Loi_Giang` | 416 | Bổ ở 231, sét ở 238 | 轟け！ |
| [Ảnh Liệt](../../../pipelines/hiyuki-anh-liet/README.md) | `Hiyuki_Anh_Liet` | 451 | Sáu nhát 195–240, chạm đất 288 | これで、終わり！ |
| [Hỏa Luân](../../../pipelines/hiyuki-hoa-luan/README.md) | `Hiyuki_Hoa_Luan` | 251 | Chạm 68, lóe 72, sóng lửa 79 | 咲け！ |

Đóng gói chuyển động, quỹ đạo kiếm và âm vào Studio: `node pipelines/hiyuki-student10/studio.mjs`.

### Combat

Mã: `projects/studio-demo/content/characters/hiyuki-combat/`, động tác và đường nối trong `projects/studio-demo/content/effects/hiyuki-combat/kit.mjs`. Hướng dẫn đầy đủ: [Kiếm chiến đấu](../../../pipelines/hiyuki-combat/README.md).

- Nhóm **Tuyết Mai · Combat · Phối hợp**: **Bài diễn liên hoàn** (`HYK_DEMO`, 18 động tác từ tuốt đến tra kiếm), **Tự nối đòn** (`HYK_LINK`) và bảy chuỗi: Tam liên, Nhánh nặng, Gạt và phản, Rút tầm và truy kích, Song kích trên không, Lách trái và đánh trả, Cắt chuỗi để né.
- Nhóm **Tuyết Mai · Combat · Động tác**: 16 clip `HYK_<mã>`.
- Bảng của bài có bốn chế độ bia (Không bia, Trong tầm, Đỡ kiếm, Ngoài tầm), tám góc máy, **Vệt kiếm** và **Điểm khớp**. **Tự nối đòn** nhận lệnh trong cửa nối hiện bên cạnh nút; tua ngược để rẽ nhánh, **Về thế thủ** để bắt đầu lại.

| Mã | Tên | Khung | Chạm | Nối |
|---|---|---:|---:|---|
| G | Thủ kiếm (lặp) | 120 | | mở mọi đòn |
| A1 | Quét ngang | 42 | 16 | A2 f24, né f28 |
| A2 | Vớt ngược | 40 | 13 | A3 hoặc H1 f23, né f27 |
| A3 | Chém hạ gối | 66 | 25 | né f50 |
| H1 | Bổ trọng kiếm | 78 | 40 | né f59 |
| EL / ER | Lách trái / Lách phải | 32 | | A1 f24 |
| EB | Lùi tránh | 38 | | S1 f30 |
| D1 | Gạt kiếm | 34 | | C1 f17 nếu gạt trúng |
| C1 | Phản một tay | 46 | 15 | né f34 |
| S1 | Xoay áp sát | 52 | 24 | S2 f35, né f40 |
| S2 | Bổ chéo | 60 | 26 | né f46 |
| J1 | Bật bổ | 68 | 40 | J2 f52, né f58 |
| J2 | Bật trả | 58 | 30 | né f48 |
| IN / OUT | Tuốt kiếm / Tra kiếm | 70 / 84 | | |

Một lệnh được nhận từ 6 khung trước đến 3 khung sau mốc nối. Gạt hụt khóa C1. Câu thoại: はっ！ (A1), そこっ！ (gạt), 遅い！ (C1 riêng), 断つ！ (H1), 逃がさない！ (J1). Mười bốn động tác (trừ IN, OUT) cũng được chuyển sang Tuyết Ly (xem [assets.md](../assets.md#tuyết-ly)).

## Giọng

Mọi câu trong Studio tổng hợp trên máy bằng **VOICEVOX:九州そら**: ノーマル (16), riêng sáu câu Quyến rũ dùng あまあま (15). Không có TTS lúc chạy. Video hay bản phát hành có giọng phải ghi công **VOICEVOX:九州そら**. Các gói Hồng Tinh và Ngọc Liệt độc lập (ngoài Studio) giữ giọng AivisSpeech コハク. Quy trình: [VOICEVOX](../../../pipelines/voice/voicevox/README.md), [AivisSpeech](../../../pipelines/voice/aivis/README.md).

## Bảng màu Tuyết Mai

Màu đặt trong `projects/studio-demo/content/characters/hiyuki-katana/prims.ts` và các hiệu ứng Combat, Twin, R1.

| Màu | Vai trò |
|---|---|
| Tuyết `#F5FCFF` | Lõi thép hẹp, điểm cắt sáng nhất |
| Lam băng `#82DEFF` | Thân vệt, chiều đi của kiếm |
| Tím sương `#A69AE8` | Đuôi nguội và bóng sau chuyển hướng |
| Hồng mai `#FF548C` | Nét nhấn ở nhát kết (A3, S2, H1, J2, nét cuối của Iai) và cánh mai |
| Kim sa `#FFD793` | Thép chạm thép, tia đỡ và gạt |

## Kiểm thử

Chạy headless tắt tiếng từ gốc repo:

| Lệnh | Kiểm |
|---|---|
| `node tests/hiyuki-performance.mjs` | Bộ diễn và Quyến rũ: đủ clip, mốc giọng, tua, tạm dừng, tắt tiếng |
| `node tests/hiyuki-kohaku.mjs` | Giọng và cue của Iai |
| `node tests/hiyuki-twin.mjs` | Năm bộ Twin, Lôi Trảm, Thủy Trảm |
| `node tests/hiyuki-r1.mjs` | Ba chiêu R1 |
| `node tests/hiyuki-combat.mjs` | Combat: chuyển bài, tua, nối, vị trí kiếm |
| `node tests/hiyuki-contacts.mjs` | 16 đòn, 95 cặp nối: ngón trên chuôi, cổ tay, chân trụ, cạnh cổ, mũi kiếm |

`tests/hiyuki-twin.mjs` và `tests/hiyuki-r1.mjs` nhận thêm đường dẫn thư mục build để kiểm bản đóng gói.

## Các mốc đã duyệt

- Bộ diễn (2026-12-20): người dùng duyệt đến Ngồi vẫy tay bản D và giao quyền tự duyệt phần còn lại; tám động tác Biểu cảm và Thế kiếm cùng sáu câu V01–V06 vào Studio.
- Quyến rũ (2026-12-20): người dùng chọn giọng あまあま cho cả sáu câu, duyệt thân và video tổng. Đo được: chân trượt ≤ 1,3 mm, môi lệch giọng ≤ 1 khung ở 60 fps.
- Combat: kế hoạch, bản độc lập và bản Studio đều được duyệt. Trúng bia ở f16 khi bia cách 1,25 m.
- Tuyết Mai (2026-12-20): chủ dự án duyệt và giao tự triển khai: sửa ngón xuyên chuôi (sâu nhất còn khoảng 1 mm), sửa vùng nối cổ, bảng màu chung, tám câu thoại chiến đấu.
- Iai: bản v12 sửa tiếp đất bằng IK hai đoạn; vệt băng, nét cắt chéo và tinh thể vỡ canh theo video tham chiếu.
