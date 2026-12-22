// HIYUKI's clip and move names in English (docs/planning/languages.md). The names themselves come in Vietnamese with
// her motion data (jade.json.gz, kit.mjs, acting.json.gz…), which the pipelines write. A complete move keeps its name,
// with what it means after it. A name missing here shows as it is; ../../tests/clip-words.mjs lists those.
// words: list
import { say } from "../../../../packages/project-api/words";

const ENGLISH: Record<string, string> = {
  // complete moves
  "Ngọc Liệt": "Ngọc Liệt (Jade Shatter)", "Hồng Nguyệt": "Hồng Nguyệt (Crimson Moon)", "Tinh Liên": "Tinh Liên (Star Lotus)",
  "Hồng Tinh": "Hồng Tinh (Crimson Star)", "Tử Đoạn": "Tử Đoạn (Violet Sever)", "Lôi Trảm": "Lôi Trảm (Lightning Slash)",
  "Thủy Trảm": "Thủy Trảm (Water Slash)", "Lôi Giáng": "Lôi Giáng (Falling Thunder)", "Hỏa Luân": "Hỏa Luân (Fire Wheel)",
  "Ảnh Liệt": "Ảnh Liệt (Shadow Rend)",
  // their parts
  "Rút kiếm": "Draw", "Vòng dựng đứng": "Upright circle", "Quét trả": "Return sweep", "Đâm xuyên": "Thrust through",
  "Chém xiên": "Slanted cut", "Vòng ngang rộng": "Wide level circle", "Tụ ngọc": "Gather jade", "Phá tâm": "Break the core",
  "Quỹ đạo cầu": "Sphere orbit", "Xé không gian": "Tear space", "Dư chấn": "Aftershock", "Lấy đà": "Wind up",
  "Cung xiên": "Slanted arc", "Quét ngang nối": "Linked level sweep", "Vòng đứng": "Upright circle", "Vành kép": "Double ring",
  "Đổi trục": "Change of axis", "Sóng kết": "Closing wave", "Hãm thế": "Settle", "Thu kiếm": "Sheathe", "Đứng lại": "Stop",
  "Dồn lực": "Gather strength", "Lao tới": "Rush in", "Va chạm trên cao": "Clash up high", "Vòng co": "Closing circle",
  "Đổi mục tiêu": "Change of target", "Trở về tiền cảnh": "Back to the front", "Hãm đà": "Slow down", "Cận cảnh": "Close-up",
  "Chớp đảo sắc": "Inverted flash", "Chuỗi đòn trễ": "Delayed chain", "Hai cung khóa": "Two locking arcs", "Bổ kết": "Final downward cut",
  "Hồi thế": "Back to guard", "Nén và rút": "Coil and draw", "Cung mở": "Opening arc", "Chéo lên": "Diagonal up", "Cắt ngược": "Reverse cut",
  "Vòng thấp": "Low circle", "Xiên trả": "Slanted return", "Quét tới máy": "Sweep to the camera", "Ép lực lần hai": "Second press",
  "Mọc tinh thể": "Crystals grow", "Nâng kiếm": "Raise the sword", "Nhát mở": "Opening cut", "Cắt chéo": "Diagonal cut",
  "Nén thấp": "Low coil", "Hất trụ": "Column launch", "Xoay trên không": "Spin in the air", "Bổ vòng": "Circling downward cut",
  "Đóng hình": "Hold the pose", "Nện xuống": "Slam down", "Khai kiếm": "Open the sword", "Liên trảm": "Chain of cuts", "Bật cao": "Leap",
  "Giáng lôi": "Thunder falls", "Dẫn nước": "Lead the water", "Quét thấp": "Low sweep", "Lướt kép": "Double dash", "Thủy trụ": "Water column",
  // combat moves (kit.mjs)
  "Thủ kiếm": "Sword guard", "Quét ngang": "Level sweep", "Vớt ngược": "Rising reverse cut", "Chém hạ gối": "Kneeling cut", "Bổ trọng kiếm": "Heavy downward cut",
  "Lách trái": "Slip left", "Lách phải": "Slip right", "Lùi tránh": "Step back", "Gạt kiếm": "Deflect", "Phản một tay": "One-handed counter",
  "Xoay áp sát": "Spin in close", "Bổ chéo": "Diagonal downward cut", "Bật bổ": "Leaping downward cut", "Bật trả": "Leaping return",
  "Tuốt kiếm": "Unsheathe", "Tra kiếm": "Put the sword away",
  "Tam liên": "Three in a row", "Nhánh nặng": "Heavy branch", "Gạt và phản": "Deflect and counter", "Rút tầm và truy kích": "Give ground and chase",
  "Song kích trên không": "Two cuts in the air", "Lách trái và đánh trả": "Slip left and hit back", "Cắt chuỗi để né": "Break the chain to dodge",
  "Bài diễn liên hoàn": "Linked routine",
  // acting and gait
  "Biểu cảm": "Expressions", "Thế kiếm": "Sword stances", "Quyến rũ": "Charm", "Di chuyển": "Movement",
  "Chào đón": "Greeting", "Chạm vỏ kiếm": "Touch the scabbard", "Lắng nghe": "Listening", "Vào thế": "Into guard", "Thế thủ": "Guard",
  "Né ngang": "Side dodge", "Trúng đòn nhẹ": "Light hit", "An tâm": "At ease", "Đứng chờ": "Idle", "Đi bộ": "Walk", "Chạy nhẹ": "Jog",
  "Đi bộ → Chạy nhẹ → Đi bộ": "Walk → Jog → Walk", "Cổ vũ": "Cheer", "Ngồi vẫy tay": "Sit and wave", "Liếc nhìn": "Glance",
  "Vén tóc": "Tuck the hair", "Bí mật": "Secret", "Ngại ngùng": "Shy", "Ở lại thêm": "Stay a little", "Hẹn gặp lại": "See you again",
};

/** A name of her data in the page's language. */
export const named = (label: string) => (ENGLISH[label] ? say(ENGLISH[label], label) : label);
