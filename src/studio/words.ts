// Vietnamese labels for the game's own debug controls, which move into the
// studio's drawers whole (their ids and handlers stay src/main.ts's). The game
// itself keeps its English at ?qa.
const el = (tag: string, text: string) => {
  const n = document.createElement(tag);
  n.textContent = text;
  return n;
};

/** Replace a control's own text, leaving its icons and spans. */
function word(id: string, text: string) {
  const n = document.getElementById(id);
  if (!n) return;
  const own = [...n.childNodes].find((c) => c.nodeType === 3 && c.textContent!.trim());
  if (own) own.textContent = text;
}

/** A control whose text the game rewrites: translate it every time. */
function live(id: string, words: Record<string, string>) {
  const n = document.getElementById(id);
  if (!n) return;
  const put = () => {
    const t = words[n.textContent!.trim()];
    if (t) n.textContent = t;
  };
  put();
  new MutationObserver(put).observe(n, { childList: true, characterData: true, subtree: true });
}

const each = (key: string, words: Record<string, string | [string, string]>) => {
  for (const [id, w] of Object.entries(words)) {
    const n = document.querySelector<HTMLElement>(`[data-${key}="${id}"]`);
    if (!n) continue;
    const [name, what] = typeof w === "string" ? [w, ""] : w,
      kbd = n.querySelector("kbd");
    n.replaceChildren(...(kbd ? [kbd] : []), el("span", name), ...(what ? [el("em", what)] : []));
  }
};

/** Call before the controls move into the (still detached) drawers. */
export function vietnamese() {
  word("test", "Cho boss đánh");
  word("reset", "Đặt lại trận đấu");
  document.querySelector("#theme span")?.before("Bảng màu:");
  each("boss", { tacet: "Tacet Construct", fox: "Suhsin" });
  each("fox", {
    torii: ["Cổng Torii", "Pha 1: đánh ở đấu trường"],
    chase: ["Cầu", "Rượt đuổi trên cầu"],
    islands: ["Đảo bay", "Đu dây qua các đảo"],
    colossal: ["Khổng lồ", "Dạng khổng lồ, còn nửa máu"],
    duel: ["Đấu tay đôi", "Màn cuối, còn một phần ba máu"],
  });
  each("scene", { intro: "Mở màn", phase2: "Sang pha 2", clash: "Clash Finisher", victory: "Chiến thắng" });
  const summary = document.querySelector("#scenes summary");
  if (summary) summary.textContent = "Cutscene";
  live("mapBloom", { "Bloom on": "Bloom: bật", "Bloom off": "Bloom: tắt" });
  live("mapQuality", { Auto: "Độ nét: tự động", Full: "Độ nét: đầy đủ", "75%": "Độ nét: 75%" });
  document.getElementById("mapQuality")?.setAttribute("title", "Đổi độ phân giải khung hình");
  const mix = document.querySelector("#audioMix summary");
  if (mix) mix.textContent = "Âm lượng";
  for (const [id, text] of [
    ["volMaster", "Tổng"],
    ["volBgm", "Nhạc nền"],
    ["volSfx", "Hiệu ứng"],
  ]) {
    const l = document.querySelector(`label[for="${id}"]`);
    if (l) l.textContent = text;
  }
  live("audioMuteBtn", { "Mute Audio": "Tắt tiếng", "Unmute Audio": "Bật tiếng" });
}
