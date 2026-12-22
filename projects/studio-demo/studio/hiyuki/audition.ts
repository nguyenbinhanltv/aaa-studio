// Optional local audition. The baked file lives outside Git and is never a build asset.
import { say } from "../../../../packages/project-api/words";
import { CUES } from "../../content/characters/hiyuki-katana/sfx-cues";
import { h } from "../../../../packages/project-api/elements";
import {studio} from "../services";

const labels = { vote: say("By the vote", "Theo phiếu"), explore: "Explore", original: say("Original", "Gốc") };
type Mode = keyof typeof labels;

function unpack(data: ArrayBuffer) {
  const bytes = new DataView(data);
  const size = bytes.getUint32(0, true);
  if (size > 4096) throw Error("Invalid Iai header");
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
  if (header.format !== "iai-1" || header.sr !== 48000) throw Error("Invalid Iai format");
  const clips = new Map<string, AudioBuffer>();
  let offset = 4 + size;
  for (const [key, length] of header.rows) {
    const cue = CUES.find(c => c.id === (key === "opener" ? "cut1-air" : key));
    if (!cue || clips.has(key) || length !== Math.round(cue.sec * header.sr)) throw Error("Invalid Iai cue");
    const b = new AudioBuffer({ numberOfChannels: 2, sampleRate: header.sr, length });
    for (let ch = 0; ch < 2; ch++) {
      const dst = b.getChannelData(ch);
      for (let i = 0; i < length; i++) dst[i] = bytes.getInt16(offset + 4*i + 2*ch, true) / 32768;
    }
    offset += length * 4;
    clips.set(key, b);
  }
  if (offset !== data.byteLength || !clips.has("opener") || !clips.has("cut1-air")) throw Error("Incomplete Iai mix");
  return clips;
}

export function iaiAudition(clip: string) {
  const query = new URLSearchParams(location.search).get("iai");
  let mode: Mode = query === "original" || query === "explore" ? query : "vote";
  let clips: Map<string, AudioBuffer> | undefined;
  let started = false;
  const status = h("small", { role: "status" }, say("Loading the Iai sounds…", "Đang tải âm thanh Iai…"));
  const controls = h("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap" } });
  const panel = h("div", {
    style: { display: "grid", gap: "6px", padding: "8px 0", flex: "none" },
    role: "group", "aria-label": say("Iai sounds", "Âm thanh Iai"),
  }, status, controls);

  const buttons = (Object.keys(labels) as Mode[]).map(id => {
    const b = studio.button({
      size: "sm", disabled: true,
      attrs: { data: { iai: id }, style: { flex: "1", padding: "0 6px" }, title: say(`Play from the start · ${labels[id]}`, `Phát từ đầu · ${labels[id]}`) },
      onClick: () => {
        mode = id;
        sync();
        void studio.commands.run("clip.play", clip);
      },
    }, labels[id]);
    controls.append(b);
    return { id, b };
  });
  function sync() {
    status.textContent = mode === "vote" ? say("Draw: Samurai · The rest: Explore", "Rút kiếm Samurai · Còn lại Explore") :
      mode === "explore" ? say("Katana · 4 Explore samples", "Katana · 4 mẫu Explore") : say("Original · CC0 and synthesised sounds", "Bản gốc · CC0 và âm tổng hợp");
    for (const { id, b } of buttons) {
      b.disabled = false;
      b.dataset.variant = id === mode ? "default" : "outline";
      b.setAttribute("aria-pressed", String(id === mode));
    }
  }
  async function load() {
    if (started) return;
    started = true;
    try {
      const res = await fetch("/work/sfx-pilot/iai/mix.bin", { signal: AbortSignal.timeout(3000), cache: "no-store" });
      if (!res.ok || res.headers.get("content-type")?.includes("text/html")) throw Error("No local Iai mix");
      clips = unpack(await res.arrayBuffer());
      sync();
    } catch {
      // A clean checkout has no private material. Keep the regular Iai player intact.
      controls.remove();
      if (query) status.textContent = say("The trial set is not on this computer · Using the original", "Không có bộ thử trên máy này · Đang dùng bản gốc");
      else panel.style.display = "none";
    }
  }
  return {
    tools: { panel, revision: 0 },
    load,
    buffer(id: string, openingDraw = true) {
      if (mode === "original") return;
      return clips?.get(openingDraw && mode === "vote" && id === "cut1-air" ? "opener" : id);
    },
  };
}
