// Studio Demo's controls (packages/project-api/controls.ts): the settings and buttons of its old panel (#panel,
// page.ts), described for the Studio, which builds elements of its own for them: Bloom, Độ nét and Giảm chớp in its Cảnh
// layer, Cho boss đánh and Đặt lại trận đấu in the Phòng tập's browser, the volumes and the mute button in its Âm thanh
// layer. The words are the Studio's language (Vietnamese); the old panel keeps its English on ?qa. Each control acts
// through what the game wires already: the renderer's `look`, the fight's own buttons (fight/frame.ts), the Audio Mix
// and Giảm chớp (studio/audio/audio-ui.ts). On a Studio page the old panel leaves the HUD (the Studio has the controls).
import type { Control, ControlsCapability } from "../../../../../packages/project-api";
import type { renderer } from "../../../../../packages/renderer/render";
import { $, byId } from "../../../runtime/hud/dom";
import { combatAudio } from "../../../runtime/audio/combatAudioEngine";
import { mute, muted } from "../../../runtime/audio/sound";
import { hudPage } from "./page";

type Look = ReturnType<typeof renderer>["look"];
const QUALITY = [
  { value: "auto", label: "Độ nét: tự động", en: "Auto" },
  { value: "full", label: "Độ nét: đầy đủ", en: "Full" },
  { value: "75", label: "Độ nét: 75%", en: "75%" },
];

/** The old panel's Bloom and Độ nét buttons (the ?qa page) on the renderer's look; returns what keeps their text in step. */
export function lookButtons(look: Look) {
  const q = byId("mapQuality"),
    glow = byId("mapBloom");
  const paint = () => {
    if (q) q.textContent = QUALITY[look.preset()].en;
    if (glow) {
      glow.textContent = look.bloom() ? "Bloom on" : "Bloom off";
      glow.setAttribute("aria-pressed", String(look.bloom()));
    }
  };
  if (q)
    q.onclick = () => {
      look.preset(((look.preset() + 1) % 3) as 0 | 1 | 2);
      paint();
    };
  if (glow)
    glow.onclick = () => {
      look.bloom(!look.bloom());
      paint();
    };
  return paint;
}

const box = (id: string) => byId(id) as HTMLInputElement;
const slider = (bus: "master" | "sfx" | "voice", id: string, label: string): Control => ({
  kind: "range",
  id,
  place: "audio",
  label,
  min: 0,
  max: 100,
  get: () => Math.round(combatAudio.getMixState()[bus] * 100),
  set(value) {
    combatAudio.unlock();
    combatAudio.setVolume(bus, value / 100);
  },
  unit: "%",
});

/** What the Studio shows of the game's settings and fight buttons. */
export function hudControls(look: Look, paint: () => void): ControlsCapability {
  hudPage().querySelector("#panel")?.remove();
  const list: Control[] = [
    {
      kind: "action",
      id: "test",
      place: "practice",
      label: "Cho boss đánh",
      key: "T",
      command: { id: "fight.test", title: "Cho boss đánh", group: "Phòng tập" },
      run: () => $("test").click(),
      pressed: () => $("test").classList.contains("on"),
    },
    {
      kind: "action",
      id: "reset",
      place: "practice",
      label: "Đặt lại trận đấu",
      key: "X",
      command: { id: "fight.reset", title: "Đặt lại trận đấu", group: "Phòng tập" },
      run: () => $("reset").click(),
    },
    {
      kind: "toggle",
      look: "switch",
      id: "mapBloom",
      place: "scene",
      label: (on) => (on ? "Bloom: bật" : "Bloom: tắt"),
      command: { id: "scene.bloom", title: "Bật hoặc tắt Bloom", group: "Cảnh" },
      undo: "Bloom",
      link: "bloom",
      get: () => look.bloom(),
      set(on) {
        look.bloom(on);
        paint();
      },
    },
    {
      kind: "choice",
      id: "mapQuality",
      place: "scene",
      hint: "Đổi độ phân giải khung hình",
      options: QUALITY.map(({ value, label }) => ({ value, label })),
      command: { id: "scene.quality", title: "Đổi độ phân giải khung hình", group: "Cảnh" },
      undo: "Độ nét",
      link: "q",
      get: () => QUALITY[look.preset()].value,
      set(value) {
        const at = QUALITY.findIndex((o) => o.value === value);
        if (at >= 0) look.preset(at as 0 | 1 | 2);
        paint();
      },
    },
    {
      kind: "toggle",
      look: "check",
      id: "reduceFlash",
      place: "scene",
      label: "Giảm chớp",
      command: { id: "scene.reduceFlash", title: "Giảm chớp", group: "Cảnh" },
      get: () => box("reduceFlash").checked,
      set(on) {
        box("reduceFlash").checked = on;
        box("reduceFlash").dispatchEvent(new Event("change"));
      },
    },
    slider("master", "volMaster", "Tổng"),
    slider("sfx", "volSfx", "Hiệu ứng"),
    slider("voice", "volVoice", "Lời thoại"),
    {
      kind: "toggle",
      look: "button",
      id: "audioMuteBtn",
      place: "audio",
      label: (on) => (on ? "Bật tiếng" : "Tắt tiếng"),
      command: { id: "audio.mixMute", title: "Tắt hoặc bật tiếng (bảng âm lượng)", group: "Âm thanh" },
      get: () => muted,
      set(on) {
        if (on !== muted) mute();
      },
    },
  ];
  return {
    list,
    status: {
      audio() {
        const s = combatAudio.getStatus();
        return `${s.slotCount} âm chiến đấu, ${!s.warmed ? "chưa dựng" : s.mode === "Hybrid" ? "có mẫu ghi âm" : "chỉ âm tổng hợp"}`;
      },
    },
    watch(changed) {
      // The old panel's own elements change with the game (the fight's T and X, the mixer, a press here): watch them.
      const seen = new MutationObserver(() => changed());
      seen.observe($("panel"), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "aria-pressed"] });
      const mix = combatAudio.subscribe(() => changed());
      return () => (seen.disconnect(), mix());
    },
  };
}
