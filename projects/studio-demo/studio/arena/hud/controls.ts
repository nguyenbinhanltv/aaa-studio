// Studio Demo's controls (packages/project-api/controls.ts): the settings and buttons of its old panel (#panel,
// page.ts), described for the Studio, which builds elements of its own for them: Bloom, Độ nét and Giảm chớp in its Cảnh
// layer, Đặt lại trận đấu in the Phòng tập's browser (whether the boss attacks is the opponent picked there, UX13), the volumes and the mute button in its Âm thanh
// layer. The words are the Studio's language (Vietnamese); the old panel keeps its English on ?qa. Each control acts
// through what the game wires already: the renderer's `look`, the fight's own buttons (fight/frame.ts), the Audio Mix
// and Giảm chớp (studio/audio/audio-ui.ts). On a Studio page the old panel leaves the HUD (the Studio has the controls).
import { say } from "../../../../../packages/project-api/words";
import type { Control, ControlsCapability } from "../../../../../packages/project-api";
import type { renderer } from "../../../../../packages/renderer/render";
import { $, byId } from "../../../runtime/hud/dom";
import { combatAudio } from "../../../runtime/audio/combatAudioEngine";
import { mute, muted } from "../../../runtime/audio/sound";
import { hudPage } from "./page";

type Look = ReturnType<typeof renderer>["look"];
const QUALITY = [
  { value: "auto", label: say("Sharpness: automatic", "Độ nét: tự động"), en: "Auto" },
  { value: "full", label: say("Sharpness: full", "Độ nét: đầy đủ"), en: "Full" },
  { value: "75", label: say("Sharpness: 75%", "Độ nét: 75%"), en: "75%" },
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
const slider = (bus: "master" | "sfx" | "voice" | "music", id: string, label: string): Control => ({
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
      id: "reset",
      place: "practice",
      label: say("Reset the fight", "Đặt lại trận đấu"),
      key: "X",
      command: { id: "fight.reset", title: say("Reset the fight", "Đặt lại trận đấu"), group: say("Training room", "Phòng tập") },
      run: () => $("reset").click(),
    },
    {
      kind: "toggle",
      look: "switch",
      id: "mapBloom",
      place: "scene",
      label: (on) => (on ? say("Bloom: on", "Bloom: bật") : say("Bloom: off", "Bloom: tắt")),
      command: { id: "scene.bloom", title: say("Turn Bloom on or off", "Bật hoặc tắt Bloom"), group: say("Scene", "Cảnh") },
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
      hint: say("Change the picture's resolution", "Đổi độ phân giải khung hình"),
      options: QUALITY.map(({ value, label }) => ({ value, label })),
      command: { id: "scene.quality", title: say("Change the picture's resolution", "Đổi độ phân giải khung hình"), group: say("Scene", "Cảnh") },
      undo: say("Sharpness", "Độ nét"),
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
      label: say("Reduce flashes", "Giảm chớp"),
      command: { id: "scene.reduceFlash", title: say("Reduce flashes", "Giảm chớp"), group: say("Scene", "Cảnh") },
      undo: say("Reduce flashes", "Giảm chớp"),
      get: () => box("reduceFlash").checked,
      set(on) {
        box("reduceFlash").checked = on;
        box("reduceFlash").dispatchEvent(new Event("change"));
      },
    },
    slider("master", "volMaster", say("Master", "Tổng")),
    slider("sfx", "volSfx", say("Effects", "Hiệu ứng")),
    slider("voice", "volVoice", say("Voice", "Lời thoại")),
    slider("music", "volMusic", say("Music", "Nhạc")),
    {
      kind: "toggle",
      look: "button",
      id: "audioMuteBtn",
      place: "audio",
      label: (on) => (on ? say("Sound on", "Bật tiếng") : say("Sound off", "Tắt tiếng")),
      command: { id: "audio.mixMute", title: say("Sound off or on (volume panel)", "Tắt hoặc bật tiếng (bảng âm lượng)"), group: say("Sound", "Âm thanh") },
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
        return say(`${s.slotCount} combat sounds, ${!s.warmed ? say("not built yet", "chưa dựng") : s.mode === "Hybrid" ? say("with recorded samples", "có mẫu ghi âm") : say("synthesised only", "chỉ âm tổng hợp")}`, `${s.slotCount} âm chiến đấu, ${!s.warmed ? say("not built yet", "chưa dựng") : s.mode === "Hybrid" ? say("with recorded samples", "có mẫu ghi âm") : say("synthesised only", "chỉ âm tổng hợp")}`);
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
