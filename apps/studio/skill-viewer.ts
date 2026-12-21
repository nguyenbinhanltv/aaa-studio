import "./skill-viewer.css";

const sets = [
  ["prism", "Prism", "Lăng kính"],
  ["emberfall", "Emberfall", "Thiên Hỏa Giáng Thế"],
  ["umbra", "Nhật Thực", "Thất Kiếm Phán Quyết"],
  ["eclipse", "Eclipse", "Toàn bộ · 6 phần"],
];
const clips = [...sets,
  ["01-eclipse", "01 · Nhật thực", "Solar Eclipse"],
  ["02-solar", "02 · Phán quyết", "Golden Judgment"],
  ["03-ion", "03 · Sét xanh", "Azure Lightning"],
  ["04-violet", "04 · Quá tải", "Violet Overload"],
  ["05-nova", "05 · Siêu tân tinh", "Supernova"],
  ["06-embers", "06 · Tàn lửa", "Burning Aftermath"],
];
const group = "Skill của tôi";
export const skillRows = import.meta.env.DEV
  ? sets.map(([id, name, sub]) => ({ id: "skill:" + id, name, sub, group }))
  : [];

export function skillViewer(rate: (r?: number) => number) {
  const dialog = document.createElement("dialog");
  dialog.className = "skill-viewer";
  dialog.setAttribute("aria-label", group);
  dialog.innerHTML = `
    <header><strong>Skill của tôi</strong><button type="button">Đóng ×</button></header>
    <div class="skill-layout">
      <nav aria-label="Các bộ skill"></nav>
      <section>
        <h2></h2>
        <video muted playsinline controls preload="none"></video>
        <p hidden>Không tải được video. Chạy node tools/studio/import-skills.mjs để nhập lại các bản xuất.</p>
        <div class="skill-controls">
          <button aria-label="Khung trước">−1</button><output></output><button aria-label="Khung sau">+1</button>
          <select aria-label="Tốc độ"><option value=".25">0,25×</option><option value=".5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
          <label><input type="checkbox" checked> Lặp</label>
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
      label.textContent = "Eclipse · từng phần";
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
    dialog.querySelector(".skill-controls span")!.textContent = index >= 3 ? "Có SFX" : "Không âm thanh";
    buttons.forEach((button, i) => button.setAttribute("aria-current", String(index === i)));
    error.hidden = true;
    video.src = "/assets/studio-skills/" + id + ".mp4";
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
