# Chọn SFX miễn phí có sẵn trên ElevenLabs

**Mục tiêu là tìm bản thay thế nghe hay hơn cho từng lớp trong [kho 53 mẫu CC0](../LICENSES/foley.md).** Chỉ xét âm đã có trên ElevenLabs, ngân sách thêm **0 credit**. Đã dựng so sánh ưu tiên 1 và katana để người dùng nghe riêng trên máy. Chưa quyết định thay mẫu trong sản phẩm.

## Bản nghe hiện có

Mở `work/sfx-pilot/library.html` để so hai cột dưới đây. Chọn cặp khác trong menu để đối chiếu từng ứng viên với bản hiện tại, bản CC0 chỉnh lại hoặc hai bản đã sinh ở [vòng trước](elevenlabs-sfx-plan.md). Thứ tự A/B được xáo độc lập, số 1 và 2 dưới đây là số ứng viên, không cố định bên nghe.

| Lớp | Thư viện 1 | Thư viện 2 |
|---|---|---|
| Rin · [Chain](https://elevenlabs.io/sound-effects/chain) | Mắt xích chạm nhau | Kéo xích nặng |
| Xiao · [Strings](https://elevenlabs.io/sound-effects/strings) | Đầu nốt đàn hạc | Đầu nốt cello gảy |
| Va nặng · [Punch](https://elevenlabs.io/sound-effects/punch) | Bao đấm | Đích đấm đệm |
| HIYUKI · [Ice](https://elevenlabs.io/sound-effects/ice) | Mảng băng nứt mạnh | Khối băng vỡ giòn, vụn nhẹ |

**Katana** có trang riêng ở `work/sfx-pilot/katana.html`. Bốn mẫu [Samurai](https://elevenlabs.io/sound-effects/samurai) lấy từ trang công khai. Bốn mẫu Explore là WAV người dùng tải và gửi trực tiếp. Không dùng các mục có lời hoặc tiếng người trong mô tả ở [Katana](https://elevenlabs.io/sound-effects/katana). Nghe cảnh 09 và 10 để so cả bộ. Quay về 01–08 để xác định lớp nào đáng giữ. Có thể chấm riêng bản đối chứng CC0. Không trộn ba nguồn vào cùng một kho phân phối.

Kiểm ngoại tuyến đã đo 30 bản katana với chênh lệch trong từng cảnh dưới 0,1 LU, đỉnh cao nhất −1,5 dBTP. Trang thư viện có 48 bản, chênh lệch tối đa 0,2 LU và đỉnh cao nhất −4,3 dBTP. Mã nguồn dựng trang và hướng dẫn ở [phòng nghe](../tools/audio/pilot/README.md). Chờ phiếu nghe trước khi mở rộng.

## 1. Cách tìm đúng nguồn

Duyệt mục **Sound Effects → Explore** theo [hướng dẫn ElevenLabs](https://elevenlabs.io/docs/eleven-creative/playground/sound-effects) hoặc các trang chủ đề bên dưới. Dùng nút **Download** của mẫu có sẵn. Bỏ qua Generate, tạo biến thể, remix và mọi thao tác yêu cầu trả phí. Công cụ MCP `creative_get_available_assets` tìm tài sản đã nằm trong workspace. Khi khảo sát chưa thấy công cụ MCP chuyên tìm toàn bộ thư viện cộng đồng.

Các trang chủ đề giới thiệu âm tải miễn phí. Xác nhận từng mục tải không yêu cầu credit hoặc nâng gói trước khi lấy. Nếu chưa rõ giá, chỉ ghi liên kết để đối chiếu. Không tự sinh bản thay thế khi thiếu mẫu. Ưu tiên WAV nếu có. Với MP3, giữ file gốc và giải mã một lần, tránh chuyển mã lặp.

## 2. Danh sách tuyển mẫu

Tên tiếng Anh là từ khóa hoặc nhãn để tìm lại trên từng trang. Danh mục có thể thay đổi. Mỗi dòng thử hai ứng viên khác chất liệu. Loại ngay bản có giọng, nhạc, nhiều cú dính liền không cắt được, tiếng phòng kéo dài hoặc méo ở đầu âm.

| Ưu tiên | Nguồn có sẵn trên ElevenLabs | Lớp cần vượt qua | Cách chọn và thử |
|---|---|---|---|
| 1 · Rin | [Chain](https://elevenlabs.io/sound-effects/chain) · Clinking metal chain links, Dragging heavy chain pull | `buckle` và R1 | Cắt 60–130 ms siết hoặc chạm mắt xích. Giữ gió và phần hồi của code. Nghe nhẹ, nặng và đổi hướng. Loại tiếng xe đạp, bánh răng hoặc kéo lê nền quá rõ. |
| 1 · Phòng tập | [Punch](https://elevenlabs.io/sound-effects/punch) · Fist striking punching bag, Powerful punching pad strike | `punch0–3`, sau đó `tap0–3` và P1 | Lấy thân đích đặc, khô. Thử một cú nhẹ và hai cú nặng ở cùng mức, rồi sau đỡ phá thế. Cần còn lực ở loa nhỏ. |
| 1 · HIYUKI | [Ice](https://elevenlabs.io/sound-effects/ice) · Realistic ice freezing crackle, Ice crystal impact burst | `ice0–4` và H1 | Tách rạn mảnh, mảng tách và vụn. Thử Iai f88 và Hồng Tinh f212 trước. Kiểm nhát giữa không che nhát kết. Loại tiếng ly và viên đá trong nước. |
| 1 · Xiao | [Strings](https://elevenlabs.io/sound-effects/strings) · Delicate harp string pluck, Deep cello string pluck | Lớp ma sát đầu dây X1 | Chỉ lấy 15–45 ms đầu, tránh giữ nốt nhạc của nhạc cụ khác. Giữ dây đàn tổng hợp của Xiao. So bốn cao độ rồi nghe khi có kiếm bay. Đây là lớp bổ sung, kho cũ chưa có mẫu cổ cầm. |
| 2 · Kiếm bay | [Sword](https://elevenlabs.io/sound-effects/sword) · quick sword slash, clean air whoosh | `wind1–13`, `draw0–2` | Ưu tiên gió mảnh, không kèm tiếng trúng. So bỏ hẳn tiếng rút dao trước. Thử 12 nhát, kiểm hướng trái phải và tránh tiếng giống nhau liên tiếp. |
| 2 · Đỡ và katana | [Sword](https://elevenlabs.io/sound-effects/sword) · Metallic sword parry clash | `blade0–3`, `edge0–2` | Lấy một đầu thép, một đuôi bị tay hãm. Loại chất điện tử nếu lấn âm cảnh báo. So đỡ đơn, đỡ kèm phá thế sau 32 ms và Iai f17,5/f28. |
| 3 · Vải | [Cloth](https://elevenlabs.io/sound-effects/cloth) · soft fabric rustle | `cloth0–2` | Nghe kỹ để loại giọng thì thầm hoặc âm hát gắn với mô tả. Chọn tiếng áo đổi hướng đủ ngắn cho né và hãm. |
| 3 · Chân | [Footstep](https://elevenlabs.io/sound-effects/footstep) · heavy stomp, feet dragging, landing | `boot0–3`, `foot0–3`, `jump` | Tách gót, đế và cú tiếp đất. So chuỗi 20 bước. Gạt âm cỏ, sỏi hoặc chân trần nếu không đúng mặt sân. |
| 3 · Đá | [Destruction](https://elevenlabs.io/sound-effects/destruction) · rubble collapse, wall collapse | `rock0–3` | Cắt mảnh rơi rời, kiểm đập đất và khối đá dịch của Suhsin. Tránh tiếng nổ lớn che báo né. |

Đã lấy **tám ứng viên ưu tiên 1**. Katana là phần bổ sung riêng theo yêu cầu. Những nhóm còn lại ở ưu tiên 2 và 3 chờ người nghe chốt nhóm còn yếu. Không cần thay đủ 53 âm. Với các slot có nhiều biến thể, giữ các biến thể CC0 tốt cho đến khi có đủ mẫu thắng ở nhiều lần lặp.

## 3. Tách nguồn miễn phí khỏi kho CC0

Theo [ElevenCreative Terms, Exhibit 4, mục 1–2](https://elevenlabs.io/creative-terms), điều kiện dùng SFX áp dụng cả với mẫu cộng đồng. Quyền dùng thương mại phụ thuộc gói và điều khoản. Âm được kết hợp vào sản phẩm có quy định riêng về phân phối. Việc cung cấp âm rời hoặc tập hợp thành thư viện bị hạn chế. Xem thêm [ghi nguồn và quyền theo gói](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform).

- Lưu cục bộ URL chi tiết hoặc ID, nhãn, tác giả nếu có, ngày lấy, định dạng, bằng chứng giá tải, gói và điều khoản lúc lấy, SHA-256, điểm cắt, mức chỉnh và lớp đích. Giữ nguyên thông tin xuất xứ dù tải miễn phí.
- Lưu mẫu và bản thử ngoài Git. Không nhập mẫu vào WAV có bảng offset công khai, trang tải 53 mẫu CC0, thư mục public hoặc gói stem. Giữ kho cũ để dự phòng. Không đưa trang nghe riêng lên mạng.
- Trước khi tích hợp, kiểm quyền theo cách đóng gói thực tế. Nếu còn vướng việc phân phối file có thể trích mẫu, chỉ giữ thử nghiệm trên máy và tiếp tục dùng CC0 trong bản phát hành.

## 4. Phép thử quyết định

Dùng lại [phòng nghe A/B](../tools/audio/pilot/README.md) với bộ kết quả mới, mã lưu mới và bảng ánh xạ ứng viên riêng. Bộ dữ liệu vòng đầu phải còn nguyên để mở lại. Mỗi lần chỉ đổi một lớp.

1. So hai ứng viên có sẵn trên ElevenLabs với nhau. Chọn theo chất liệu và độ dễ chịu ở nhát đơn. Giữ phương án bỏ cả hai.
2. So bản thắng với bản CC0 tốt hơn giữa bản hiện tại và bản chỉnh miễn phí. Dùng cùng lịch, cao độ, hướng, reverb và giới hạn số giọng. Đo WAV cuối trong ±0,5 LU mỗi cảnh và true peak ≤ −1 dBTP.
3. So riêng với bản ElevenLabs đã sinh được thích nhất ở cùng lớp. Kiểm cả đoạn chính và cả cảnh, tai nghe, mono và lọc dưới 180 Hz. Người nghe chấm lực, tự nhiên và dễ chịu từ 1–5, ghi lỗi theo giây.
4. Đề xuất thay khi ABX đạt ít nhất 7/8, được thích hơn bản CC0 trong cả hai cảnh của nhóm, đạt ít nhất 4/5 về chất liệu và không giảm độ rõ báo đòn hoặc thoại. Nếu hai bản ElevenLabs ngang nhau, ghi nhận cả hai nguồn. Nếu ngang CC0, giữ CC0 để đơn giản hóa phát hành.

Bàn giao bảng kết quả theo từng lớp, ghi rõ **giữ CC0**, **đề xuất mẫu thư viện**, **giữ mẫu đã sinh** hoặc **cần tìm tiếp**. Chỉ thay âm trong sản phẩm sau khi người dùng duyệt.
