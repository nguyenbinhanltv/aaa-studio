import { h } from "./ui/dom";
import { byId } from "../core/dom";
// Vietnamese labels for the game's own debug controls, which move into the
// studio's drawers whole (their ids and handlers stay src/main.ts's). The game
// itself keeps its English at ?qa. Studio v3 B3: they are built in code and still out of the page here
// (src/studio/arenas/legacy-game-arena/hud/page.ts): byId() finds them.
/** Replace a control's own text, leaving its icons and spans. */
function word(id: string, text: string) {
  const n = byId(id);
  if (!n) return;
  const own = [...n.childNodes].find((c) => c.nodeType === 3 && c.textContent!.trim());
  if (own) own.textContent = text;
}

/** A control whose text the game rewrites: translate it every time. */
function live(id: string, words: Record<string, string>) {
  const n = byId(id);
  if (!n) return;
  const put = () => {
    const t = words[n.textContent!.trim()];
    if (t) n.textContent = t;
  };
  put();
  new MutationObserver(put).observe(n, { childList: true, characterData: true, subtree: true });
}

const each = (root: HTMLElement | null, key: string, words: Record<string, string | [string, string]>) => {
  for (const [id, w] of Object.entries(words)) {
    const n = root?.querySelector<HTMLElement>(`[data-${key}="${id}"]`);
    if (!n) continue;
    const [name, what] = typeof w === "string" ? [w, ""] : w,
      kbd = n.querySelector("kbd");
    n.replaceChildren(...(kbd ? [kbd] : []), h("span", null, name), ...(what ? [h("em", null, what)] : []));
  }
};

/** Call before the controls move into the (still detached) drawers. */
export function vietnamese() {
  word("test", "Cho boss đánh");
  word("reset", "Đặt lại trận đấu");
  byId("theme")?.querySelector("span")?.before("Bảng màu:");
  each(byId("bossPick"), "boss", { tacet: "Tacet Construct", fox: "Suhsin" });
  live("mapBloom", { "Bloom on": "Bloom: bật", "Bloom off": "Bloom: tắt" });
  live("mapQuality", { Auto: "Độ nét: tự động", Full: "Độ nét: đầy đủ", "75%": "Độ nét: 75%" });
  byId("mapQuality")?.setAttribute("title", "Đổi độ phân giải khung hình");
  const mix = byId("audioMix")?.querySelector("summary");
  if (mix) mix.textContent = "Âm lượng";
  for (const [id, text] of [
    ["volMaster", "Tổng"],
    ["volSfx", "Hiệu ứng"],
  ]) {
    const l = byId("audioMix")?.querySelector(`label[for="${id}"]`);
    if (l) l.textContent = text;
  }
  live("audioMuteBtn", { "Mute Audio": "Tắt tiếng", "Unmute Audio": "Bật tiếng" });
  // Studio v2 L1: "Giảm chớp" moves into the Cảnh drawer.
  const flash = byId("reduceFlash")?.parentElement;
  const own = flash && [...flash.childNodes].find((c) => c.nodeType === 3 && c.textContent!.trim());
  if (own) own.textContent = " Giảm chớp";
}
