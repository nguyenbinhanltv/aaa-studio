import { num, t } from "./lang";
import "./skill-viewer.css";

import type { EffectsCapability } from "../../packages/project-api/effects";
type Videos = NonNullable<EffectsCapability["videos"]>;
const group = t("My skills");
/** The tree rows of the project's skill videos (dev pages only). */
export const skillRows = (videos: Videos | undefined) => (import.meta.env.DEV && videos ? videos.sets.map(([id, name, sub]) => ({ id: "skill:" + id, name, sub, group })) : []);

export function skillViewer(rate: (r?: number) => number, { sets, clips, chapter, folder }: Videos) {
  const dialog = document.createElement("dialog");
  dialog.className = "skill-viewer";
  dialog.dataset.dialog = "skill";
  dialog.setAttribute("aria-label", group);
  dialog.innerHTML = `
    <header><strong>${group}</strong><button type="button">${t("Close")} ×</button></header>
    <div class="skill-layout">
      <nav aria-label="${t("Skill sets")}"></nav>
      <section>
        <h2></h2>
        <video muted playsinline controls preload="none"></video>
        <p hidden>${t("The video did not load. Run node tools/studio/import-skills.mjs to bring in the exports again.")}</p>
        <div class="skill-controls">
          <button aria-label="${t("Previous frame")}">−1</button><output></output><button aria-label="${t("Next frame")}">+1</button>
          <select aria-label="${t("Speed")}"><option value=".25">${num(0.25)}×</option><option value=".5">${num(0.5)}×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
          <label><input type="checkbox" checked> ${t("Loop")}</label>
          <span></span>
        </div>
      </section>
    </div>`;
  const video = dialog.querySelector("video")!;
  const nav = dialog.querySelector("nav")!;
  const speed = dialog.querySelector("select")!;
  const repeat = dialog.querySelector("input")!;
  const output = dialog.querySelector("output")!;
  const error = dialog.querySelector("p")!;
  const [close, prev, next] = dialog.querySelectorAll("button");
  let before = 1, active = "prism", animation = 0;
  const buttons = clips.map(([id, name], i) => {
    if (i === sets.length) {
      const label = document.createElement("small");
      label.textContent = chapter;
      nav.append(label);
    }
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => show(id);
    nav.append(button);
    return button;
  });
  function show(id = active) {
    const index = clips.findIndex(([key]) => key === id);
    if (index < 0) return;
    if (!dialog.open) {
      before = rate();
      rate(0);
      video.muted = true;
      dialog.showModal();
      animation = requestAnimationFrame(update);
    }
    active = id;
    const [, name, sub] = clips[index];
    dialog.querySelector("h2")!.textContent = name + " · " + sub;
    dialog.querySelector(".skill-controls span")!.textContent = index >= 3 ? t("With sound") : t("No sound");
    buttons.forEach((button, i) => button.setAttribute("aria-current", String(index === i)));
    error.hidden = true;
    video.src = folder + id + ".mp4";
    video.loop = repeat.checked;
    video.defaultPlaybackRate = video.playbackRate = Number(speed.value);
    void video.play().catch(() => { /* Native controls remain available if autoplay is blocked. */ });
  }
  function update() {
    const count = Math.round(video.duration * 60);
    const label = count ? Math.min(count, Math.floor(video.currentTime * 60) + 1) + " / " + count : "…";
    if (output.value !== label) output.value = label;
    animation = requestAnimationFrame(update);
  }
  function step(direction: number) {
    if (!video.readyState) return;
    video.pause();
    const last = Math.round(video.duration * 60) - 1;
    const now = Math.min(last, Math.floor(video.currentTime * 60));
    video.currentTime = (Math.max(0, Math.min(last, now + direction)) + .5) / 60;
  }
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  speed.onchange = () => { video.playbackRate = Number(speed.value); };
  repeat.onchange = () => { video.loop = repeat.checked; };
  video.onerror = () => { if (dialog.open && video.hasAttribute("src")) error.hidden = false; };
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    cancelAnimationFrame(animation);
    video.pause();
    video.removeAttribute("src");
    video.load();
    rate(before);
  };
  document.body.append(dialog);
  return { show, get open() { return dialog.open; } };
}
