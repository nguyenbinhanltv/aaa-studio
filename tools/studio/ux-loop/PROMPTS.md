# Studio UX Loop · Bộ prompt độc lập

Mở Claude Code ở thư mục gốc của repo. Các lệnh dưới đây dùng đường dẫn tương đối nên có thể dán trực tiếp. Để sao chép bằng nút, mở [trang chọn prompt](index.html) từ máy của bạn. Khi dùng cho ứng dụng khác, giữ [quy trình](PLAYBOOK.md) và [bộ câu hỏi](LENSES.md) cạnh nhau rồi dùng đường dẫn tuyệt đối tới PLAYBOOK.md.

## Cách dùng

1. Mở Claude Code trong workspace đích, ưu tiên nhánh hoặc thư mục làm việc riêng. Cho phép đọc hai tệp prompt nếu Claude hỏi. Dán prompt 01 để khảo sát. Chọn 04 nếu muốn thử đúng một lần sửa.
2. Chọn **một** trong hai cách chạy. Dán 02 vào phiên Claude Code để chạy mỗi 30 phút, hoặc tạo một tác vụ Local trên Claude Desktop trong thư mục đích với nội dung 03 và lịch Hourly. Đặt tên riêng để dễ tìm và hủy. Dùng thư mục làm việc riêng ổn định qua các lần chạy để đọc đúng bộ nhớ.
3. Mỗi lần muốn chuyển hướng, dán một lệnh FOCUS. Chỉ thị này thay mục tiêu cho các lượt sau. Không tạo thêm vòng lặp. Lệnh AUDIT riêng chỉ quan sát một lần và không thay đổi lịch STEP. Nếu chỉ muốn khảo sát lâu dài, dùng nội dung lệnh 05 có thêm tiền tố /loop 30m thay cho lệnh 02.
4. Dùng 11 để phản biện, 12 để xem tiến độ, 13 để tạm dừng, 14 để khôi phục bộ nhớ, 15 để dừng. Chỉ dùng lại lệnh 02 khi đã xác nhận không còn lịch trùng. Không dùng phím Esc để coi như đã hủy lịch cố định.
5. Lịch có thể tiêu tốn quota dù không sửa mã. Có thể bắt đầu bằng 60 phút hoặc chạy theo ca. Phân biệt lượt có bằng chứng đã cải thiện với lượt chỉ khảo sát.

## Giới hạn vận hành

Theo tài liệu Claude Code, lịch /loop có thời hạn, chạy trong phiên và đợi lượt đang thực hiện kết thúc. Bản 2.1.330 trở lên có thời hạn 30 ngày cho lịch lặp mới. Để chạy dài hạn trên máy cá nhân, dùng Scheduled tasks ở chế độ Local. Máy cần thức, ứng dụng cần mở và còn đủ quyền, quota. Đọc lại tài liệu nếu phiên bản thay đổi.

- [Lệnh /loop](https://code.claude.com/docs/en/scheduled-tasks)
- [Lịch cục bộ trong Claude Desktop](https://code.claude.com/docs/en/desktop-scheduled-tasks)

## 01 · Khởi động và lập bản đồ

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Chạy một lượt INIT. Tự nhận diện sản phẩm, các nhóm người dùng và 5 hành trình chính từ bằng chứng sẵn có. Bắt đầu bằng tác vụ cốt lõi được lặp nhiều nhất. Chưa sửa mã. Trả về vị trí bộ nhớ và một mục nên xử lý đầu tiên.
```

## 02 · Lặp tự động trong Claude Code

```text
/loop 30m Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Chạy đúng một STEP cải thiện UI/UX cục bộ. Tiếp tục từ bộ nhớ, chỉ sửa một vấn đề đã tái hiện, so trước và sau, ghi kết quả rồi kết thúc lượt. Nếu đang khóa, tạm dừng hoặc không có tín hiệu mới, chỉ báo trạng thái.
```

## 03 · Lặp dài hạn bằng Claude Desktop

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Đây là một lần chạy của lịch Studio UX Loop. Nếu chưa có trạng thái, chạy INIT. Nếu đã có, thực hiện đúng một STEP. Không tự tạo lịch. Giữ nguyên quyền hiện tại. Kết thúc sau khi cập nhật bộ nhớ.
```

## 04 · Thử một lượt không tạo lịch

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Chạy một STEP. Ưu tiên chi tiết làm gián đoạn tác vụ chính. Tôi cho phép sửa cục bộ một nguyên nhân nhỏ đã tái hiện, kèm test phù hợp. Giữ nguyên mọi thay đổi ngoài phạm vi. Không xuất bản.
```

## 05 · Chỉ quan sát, không sửa

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Chạy AUDIT cho một luồng, chỉ đọc mã và kiểm tra với dữ liệu giả. Tìm thời điểm người dùng cần dừng lại để đoán thao tác tiếp theo. Ghi phát hiện, ảnh hoặc bước tái hiện và điều kiện nghiệm thu. Không sửa ứng dụng.
```

## 06 · Soi từng chi tiết thị giác

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Đặt FOCUS cho 8 lượt tới vào nhóm K và L. Mỗi lượt chỉ chọn một chi tiết về phân cấp thị giác, đường căn, khoảng cách, chữ, trạng thái chọn hoặc tương phản. Chụp cùng vùng trước và sau. Nếu chỉ khác sở thích, giữ nguyên.
```

## 07 · Tăng tốc thao tác chuyên nghiệp

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Đặt FOCUS cho 6 lượt tới vào nhóm C, D, J và Q. Theo dõi một người dùng thành thạo lặp tác vụ nhiều lần. Mỗi lượt chọn một cú click thừa, lần phải rời bàn phím, lần mất lựa chọn hoặc phải tìm lại vị trí. Đo số thao tác và bảo toàn cách làm hiện tại.
```

## 08 · Soi một thành phần ở mọi trạng thái

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Đặt FOCUS cho 10 lượt tới vào [TÊN MÀN HÌNH / THÀNH PHẦN]. Lập ma trận trạng thái thực sự có mặt. Lần lượt thử bình thường, hover, focus, đang bấm, đã chọn, vô hiệu, trống, đang chờ, lỗi, khôi phục. Một trạng thái mỗi lượt. Nếu hết trạng thái áp dụng, trả quyền chọn cho hệ thống.
```

## 09 · Tìm lỗi trong tình huống khó

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Đặt FOCUS cho 6 lượt tới vào nhóm I, M, N và O. Dùng dữ liệu thử và giả lập độ trễ. Mỗi lượt thử đúng một trường hợp hủy, nhấn hai lần, thử lại, đổi đối tượng, đóng giữa chừng hoặc phục hồi sau lỗi. Cấm chạm dữ liệu thật.
```

## 10 · Tập trung canvas và timeline

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Đặt FOCUS cho 6 lượt tới vào nhóm G, H và P nếu ứng dụng có canvas hoặc timeline. Kiểm tra giật khi kéo, vị trí thả, zoom quanh con trỏ, đồng bộ khung, lớp che và khả năng đọc. Mỗi lượt chọn một tình huống, đo trước khi tối ưu.
```

## 11 · Phản biện các thay đổi gần đây

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Chạy REVIEW. Xem xét tối đa 10 lượt gần nhất như một reviewer độc lập. Tìm chỗ chuyển bất tiện từ người này sang người khác, thay đổi thẩm mỹ không có lợi ích hoặc chi phí hiệu năng bị bỏ sót. Tái kiểm một trường hợp có nguy cơ cao. Không tự sửa thêm.
```

## 12 · Báo cáo tiến độ

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Chạy STATUS. Cho biết đã kiểm tra bao nhiêu thao tác riêng biệt, đã xác minh bao nhiêu cải thiện, mục nào tốt sẵn, mục nào còn chặn và năm vùng chưa kiểm tra ưu tiên nhất. Không đếm số commit thay cho tiến bộ.
```

## 13 · Tạm dừng

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Chạy PAUSE. Lưu tình trạng hiện tại, bao gồm mọi phép thử chưa kết thúc. Không bắt đầu lượt sửa mới. Lịch có thể còn thức dậy cho đến khi bị hủy.
```

## 14 · Khôi phục sau khi đổi phiên

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Chạy RESUME. Đọc lại trạng thái, kiểm tra diff và tiến trình cũ. Cho biết việc nào đã xong, việc nào phải xác minh và bước kế tiếp. Kiểm tra lịch đang có trong phiên trước khi đề nghị tạo lịch mới. Không tự đặt lịch.
```

## 15 · Dừng và hủy đúng vòng lặp

```text
Đọc lại "tools/studio/ux-loop/PLAYBOOK.md". Chạy STOP. Hủy đúng lịch /loop của Studio UX Loop trong phiên này có nội dung dẫn đến PLAYBOOK.md trên. Không hủy lịch khác. Nếu có nhiều lịch trùng, liệt kê ID để phân biệt. Nếu lịch thuộc Desktop, nói rõ tôi cần tắt tác vụ đó trong Scheduled. Báo công việc dở và trạng thái lịch sau khi kiểm tra.
```
