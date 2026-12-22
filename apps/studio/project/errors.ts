// U4.5: why the project's store refused or did not answer, in words. One table for every place that reads or saves the
// working document: Tài nguyên (panel.ts), the levels of the Thư viện SFX and the page as it opens. The codes are those
// of apps/api/editor.ts, db.ts, server.ts and the Vite bridge (tools/vite-project.ts), and NO_ANSWER and SLOW_ANSWER of
// session.ts request(). A code nobody listed is logged for the report and never shown as it is; an answer from the store
// is never called a lost connection.
const WORDS: Record<string, string> = {
  NO_ANSWER: 'Chưa kết nối được kho trên máy. Kiểm tra dịch vụ local và thử lại.',
  SLOW_ANSWER: 'Kho trên máy chưa trả lời sau 30 giây. Dữ liệu có thể lớn hoặc máy đang bận, thử lại.',
  STALE_BASE: 'Dự án liên tục được lưu ở cửa sổ khác nên chưa ghép được. Thử lưu lại.',
  SAVE_STOPPED: 'Chưa lưu. Thay đổi của bạn vẫn còn ở đây.',
  PROFILE_CONFLICT: 'Mã dự án đang thuộc hồ sơ khác. Kiểm tra kho trên máy.',
  PROJECT_CONFLICT: 'Dữ liệu trong kho không phải tài liệu của Studio. Kiểm tra kho trên máy, dự án chưa bị ghi đè.',
  WRONG_PROJECT: 'Kho trả về dữ liệu của dự án khác. Tải lại trang rồi thử lại.',
  UNKNOWN_MODEL: 'Một model trong danh sách không còn trong kho. Đóng bảng, mở lại rồi lưu.',
  BAD_MODEL: 'Tệp của một model trong kho không đọc được. Dự án vẫn giữ bản đã lưu trước.',
  NOT_FOUND: 'Không tìm thấy model này trong kho. Có thể nó vừa bị xóa ở cửa sổ khác.',
  CHECKSUM_FAILED: 'Một tệp trong kho bị hỏng (sai mã kiểm). Khôi phục kho từ bản sao lưu rồi thử lại.',
  INVALID_GLB: 'Tệp GLB hoặc VRM không hợp lệ.',
  EXTERNAL_URI: 'Model cần đóng gói toàn bộ dữ liệu trong một tệp.',
  DISK_FULL: 'Ổ đĩa không đủ chỗ.',
  BODY_LIMIT: 'Dữ liệu vượt giới hạn cho một lần lưu.',
  BACKUP_FAILED: 'Sao lưu không thành công. Dự án vẫn nguyên vẹn.',
  NO_BACKUP: 'Không tìm thấy bản sao lưu.',
  BAD_INPUT: 'Kho không nhận dữ liệu vừa gửi vì có phần sai định dạng. Dự án vẫn giữ bản đã lưu trước.',
  EXTENSION_LIMIT: 'Dữ liệu của một công cụ vượt hạn mức lưu. Dự án vẫn giữ bản đã lưu trước.',
  BAD_EXTENSION: 'Dữ liệu của một công cụ không hợp lệ. Dự án vẫn giữ bản đã lưu trước.',
  STORE_UNAVAILABLE: 'Kho trên máy có trả lời nhưng không mở được dữ liệu. Kiểm tra ổ đĩa và thư mục kho rồi thử lại.',
  WRITER_BUSY: 'Kho trên máy đang bận với một chương trình khác. Đợi một lát rồi thử lại.',
  BUSY: 'Kho trên máy đang bận với một chương trình khác. Đợi một lát rồi thử lại.',
  PROJECT_NOT_OPEN_IN_API: 'Dịch vụ local đang chạy chưa mở dự án này. Khởi động lại dịch vụ local rồi thử lại.',
  UNAUTHORIZED: 'Dịch vụ local từ chối khóa phiên. Khởi động lại dịch vụ local rồi thử lại.',
  FORBIDDEN: 'Trang này không được phép đọc kho. Mở Studio từ địa chỉ localhost.',
  NOT_EDITABLE: 'Dự án chỉ có dữ liệu, không có không gian chỉnh sửa Studio.',
  NO_STUDIO: 'Mở dự án trong Studio để xem model.',
}

/** `otherwise`: what to say of an error that is not the store's (a model file that does not read). */
export function projectErrorWords(error: unknown, otherwise = 'Kho trên máy báo một lỗi chưa rõ. Thử lại; nếu vẫn lỗi, xem chi tiết trong Console (F12).'): string {
  const e = error as { name?: string; message?: string }
  if (e.message && Object.hasOwn(WORDS, e.message)) return WORDS[e.message]
  if (e.name === 'QuotaExceededError') return 'Trình duyệt hết chỗ lưu nên chưa nhận được dữ liệu của dự án. Xóa bớt dữ liệu trang rồi thử lại.'
  console.error('project', error)
  return otherwise
}
