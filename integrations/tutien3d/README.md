# Tu Tiên

Đây là hợp đồng thử tích hợp. Theo [ranh giới của Studio Demo](../../docs/planning/studio-demo.md), hợp đồng nằm dưới integrations và không tự tạo dự án Tu Tiên trong kho mới. Các lệnh thử dùng kho riêng.

[motion.json](motion.json) là hợp đồng chuyển động do game xuất từ tt-motion/1. API đọc cả hai role. Gói thử tích hợp dùng sáu clip của đối thủ và hiệu ứng guardian.sweep.v1. Luật trận, triển khai renderer và lock của game thuộc repo tutien3d.

Kiểm `npm.cmd run studio:check` ở repo game trước khi cập nhật hợp đồng. Đối chiếu JSON, chạy kiểm thử API và xác minh giao gói từ kho phục hồi theo [hướng dẫn](../../docs/operations/local.md). Không chép source game, file riêng hoặc token vào đây.
