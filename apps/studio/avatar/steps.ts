// Xưởng nhân vật (round A3, docs/planning/charakuru.md section 2): the workflow the workspace shows, kept 1:1 with the
// Charakuru kit 2.0.0. Seven steps in a fixed order, then Đã xong; nine kinds of agent request, each made from one step
// and moving the character to another when the agent reports `complete`. The ids are the kit's (project.json
// `app.step`, the request kinds of charakuru/scripts/requests/kinds), so the data stays readable by the kit; the words
// are the Studio's. Only two things change the step: a request's `complete`, or "Làm lại từ bước N" (remake).

/** The kit's step ids, in order. */
export const STEP_IDS = ["source", "images", "candidates", "proportion", "rig", "expressions", "review"] as const;
export type StepId = (typeof STEP_IDS)[number];
/** Where a character stands on the strip: one of the seven steps, or finished. */
export type Place = StepId | "finished";
export const PLACES: readonly Place[] = [...STEP_IDS, "finished"];

export interface Step {
  id: Place;
  /** 1..7; 0 for Đã xong. */
  n: number;
  label: string;
  /** What the user does on screen at this step. */
  does: string;
  /** What the step needs to be done (the kit's complete check, in words). */
  done: string;
  /** The request kinds made from this step, the one that moves on first. */
  kinds: readonly KindId[];
}

export const KIND_IDS = ["images", "image-fix", "models", "regenerate", "materials", "rig", "expressions", "expressions-redo", "free"] as const;
export type KindId = (typeof KIND_IDS)[number];
export interface Kind {
  id: KindId;
  /** The step it is made from and the one `complete` moves to (null: the step stays, the free request). */
  from: Place;
  to: StepId | null;
  /** The button's words and the request's title. */
  title: string;
  /** What the agent makes, one line. */
  makes: string;
}

export const STEPS: readonly Step[] = [
  { id: "source", n: 1, label: "Nguồn", does: "Tải ảnh gốc (PNG, JPEG, WebP, tới 20 MB) và ghi những đặc điểm cần giữ.", done: "Đủ 8 ảnh.", kinds: ["images"] },
  { id: "images", n: 2, label: "Ảnh", does: "Đánh dấu chỗ cần sửa trên ảnh (bút, vòng, mũi tên, ghim hoặc cả ảnh) kèm ghi chú.", done: "Có một mesh đầu và một mesh thân.", kinds: ["models", "image-fix"] },
  { id: "candidates", n: 3, label: "Kiểm mesh", does: "Xoay xem mesh, chọn làm lại đầu hoặc thân.", done: "Có bản ghép.", kinds: ["materials", "regenerate"] },
  { id: "proportion", n: 4, label: "Tỉ lệ", does: "Chỉnh tỉ lệ và vị trí đầu, thân bằng gizmo, đặt ảnh ba mặt.", done: "Đã chuyển trọng số, có lò xo và VRM xem thử.", kinds: ["rig"] },
  { id: "rig", n: 5, label: "Rig", does: "Thử khớp, lắc để xem lò xo.", done: "Đã gắn biểu cảm và có VRM xem thử.", kinds: ["expressions"] },
  { id: "expressions", n: 6, label: "Biểu cảm", does: "Xem biểu cảm, chỉnh tầm nhìn, ghi chú nếu cần làm lại. Tự chuyển sang Chạy thử khi đã ưng.", done: "Người dùng tự chuyển sang bước 7.", kinds: ["expressions-redo"] },
  { id: "review", n: 7, label: "Chạy thử", does: "Phát chuyển động đi bộ, đứng và VRMA riêng; điền thông tin VRM; bấm Hoàn tất.", done: "Có VRM xem thử.", kinds: [] },
  { id: "finished", n: 0, label: "Đã xong", does: "Xem trước, xuất VRM hoặc .charakit; nhờ agent sửa màu, hình, độ lắc, mặt hay việc khác.", done: "Có VRM xem thử.", kinds: ["free"] },
];

export const KINDS: readonly Kind[] = [
  { id: "images", from: "source", to: "images", title: "Vẽ 8 ảnh và 3 ảnh ba mặt", makes: "Đầu và thân, mỗi phần bốn hướng, cùng ba mặt chính diện, cạnh phải, sau lưng." },
  { id: "image-fix", from: "images", to: "images", title: "Vẽ lại ảnh đã đánh dấu", makes: "Chỉ những ảnh có dấu; ảnh khác giữ nguyên." },
  { id: "models", from: "images", to: "candidates", title: "Dựng mesh đầu và thân", makes: "Mesh xám, chưa có texture, một cho đầu và một cho thân." },
  { id: "regenerate", from: "candidates", to: "candidates", title: "Dựng lại đầu hoặc thân", makes: "Chỉ phần đã chọn; phần kia giữ nguyên." },
  { id: "materials", from: "candidates", to: "proportion", title: "Tách phần, UV, texture và ghép", makes: "Texture 4K, ghép đầu và thân, vật liệu MToon." },
  { id: "rig", from: "proportion", to: "rig", title: "Rig VRM, trọng số và lò xo", makes: "Rig VRM, chuyển trọng số từ rig mẫu, xương tóc và lò xo." },
  { id: "expressions", from: "rig", to: "expressions", title: "Dựng 26 biểu cảm", makes: "Biểu cảm dựng trong Blender, gắn vào VRM xem thử." },
  { id: "expressions-redo", from: "expressions", to: "expressions", title: "Làm lại biểu cảm", makes: "Sửa biểu cảm theo ghi chú; biểu cảm khác giữ nguyên." },
  { id: "free", from: "finished", to: null, title: "Việc tự do", makes: "Sửa màu, hình, độ lắc, mặt hay việc khác trên nhân vật đã xong." },
];

export const stepOf = (id: Place) => STEPS.find((s) => s.id === id)!;
export const kindOf = (id: KindId) => KINDS.find((k) => k.id === id)!;
/** Position on the strip: 0..6 for the steps, 7 for Đã xong. */
export const placeIndex = (p: Place) => PLACES.indexOf(p);
/** "Bước 3 · Kiểm mesh", or "Đã xong". */
export const placeName = (p: Place) => {
  const s = stepOf(p);
  return s.n ? `Bước ${s.n} · ${s.label}` : s.label;
};

/** The request's stages (charakuru/scripts/requests/store.mjs): draft (`preview`, not kept), copied, locked, running,
 *  failed; the request then ends as done, cancelled or dismissed (the kit's `ended` reasons). */
export type Stage = "preview" | "copied" | "lock" | "run" | "failed";
export const STAGE_WORDS: Record<Stage, string> = { preview: "Nháp", copied: "Đã chép, chờ agent", lock: "Agent đã nhận, đang khóa", run: "Agent đang chạy", failed: "Lỗi" };
/** Stages in which the character is locked: every write is refused (409 locked). */
export const RUNNING: readonly Stage[] = ["lock", "run"];
export type Ended = "done" | "cancelled" | "dismissed";
export const ENDED_WORDS: Record<Ended, string> = { done: "Xong", cancelled: "Đã hủy", dismissed: "Đã đóng" };

/** Round A7: the work list each kind reports through, in the Studio's words, one line for each line of the kit's
 *  (apps/api/avatar/requests/kinds, `progress --step i/n` points into it). The server sends the list in its store's
 *  language (a project's store answers in English), so the screen shows these when the counts match. */
export const WORK: Record<KindId, readonly string[]> = {
  images: ["Đọc ảnh gốc và đặc điểm cần giữ", "Vẽ đầu bốn hướng", "Vẽ thân bốn hướng", "Vẽ ba mặt", "Ghi ảnh vào nhân vật"],
  "image-fix": ["Đọc dấu và ghi chú", "Vẽ lại ảnh có dấu", "Ghi ảnh vào nhân vật"],
  models: ["Gửi 8 ảnh lên Tripo", "Dựng mesh đầu", "Dựng mesh thân", "Nhận và ghi mesh"],
  regenerate: ["Gửi 4 ảnh lên Tripo", "Dựng lại mesh", "Nhận và thay mesh"],
  materials: ["Tách đầu và thân thành phần", "Phân loại phần", "Trải UV", "Vẽ ảnh mẫu texture", "Vẽ texture cho từng phần", "Ghép", "Chỉnh sơ tỉ lệ"],
  rig: ["Đặt xương", "Chuyển trọng số", "Dựng phần đung đưa", "Kiểm chuyển động"],
  expressions: ["Dựng biểu cảm", "Chỉnh mắt và miệng", "Kiểm chớp mắt và hướng nhìn", "Gắn vào thân và ghi VRM"],
  "expressions-redo": ["Dựng biểu cảm", "Chỉnh mắt và miệng", "Kiểm chớp mắt và hướng nhìn", "Gắn vào thân và ghi VRM"],
  free: ["Đọc việc cần làm và ảnh kèm", "Sửa trong bản Blend làm việc", "Làm lại VRM xem thử", "Chạy kiểm tra tự động"],
};
/** The work list to show: the Studio's words, or the server's when a kind's list is not the one known here. */
export const workList = (r: { kind: KindId; steps: readonly string[] }) => (WORK[r.kind]?.length === r.steps.length ? WORK[r.kind] : r.steps);
/** A request past its time limit (the server's `stale`): copied, locked or running with no sign from the agent. */
export const STALE_WORDS = "Quá hạn, agent chưa báo";
/** What a free request is about (the kit's SKILLS: color, shape, sway, face, other). */
export const FREE_SKILLS = [
  ["color", "Màu và hoa văn", "Màu tóc, màu áo, hoa văn"],
  ["shape", "Sửa dáng nhỏ", "Lọn tóc, độ dài tay áo"],
  ["sway", "Phần đung đưa", "Cách đung đưa, độ cứng"],
  ["face", "Thêm hoặc sửa biểu cảm", "Biểu cảm mới, dáng mắt"],
  ["other", "Việc khác", "Viết tự do điều cần làm"],
] as const;
export type FreeSkill = (typeof FREE_SKILLS)[number][0];
