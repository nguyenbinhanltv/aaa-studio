// Studio timeline (step 4): the clip list of the fighter on the stage, a
// scrub bar with frame steps, speed, loop and "in place".
const FPS = 30;

export interface Clip {
  name: string;
  dur: number;
}
export interface TimelineHost {
  /** Every clip the active fighter can play. */
  clips(): Clip[];
  /** Start a clip from its first frame. */
  play(name: string): void;
  /** What is playing: name, seconds in, length (none for loops and gait). */
  now(): { name: string; t?: number; dur?: number };
  /** Move the playing clip to `t` seconds. */
  seek(t: number): void;
  rate(r?: number): number;
  /** Hold the fighter on the spot (no root motion). */
  inPlace(on: boolean): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

export function timeline(host: TimelineHost, list: HTMLElement, bar: HTMLElement) {
  let clip: Clip | null = null,
    speed = 1,
    stopped = false,
    loop = true,
    still = true,
    filter = "";

  // ---- Clip list ------------------------------------------------------------
  const search = el("input", "st-search");
  search.placeholder = "Tìm clip…";
  search.oninput = () => {
    filter = search.value.toLowerCase();
    drawList();
  };
  search.onkeydown = (e) => e.stopPropagation();
  const rows = el("div", "st-clips");
  list.prepend(search, rows);
  function drawList() {
    rows.replaceChildren();
    for (const c of host.clips()) {
      if (filter && !c.name.toLowerCase().includes(filter)) continue;
      const b = el("button", "st-clip");
      b.dataset.clip = c.name;
      b.append(el("span", "", c.name.replace(/_/g, " ")), el("em", "", c.dur.toFixed(2) + " s · " + Math.round(c.dur * FPS) + "f"));
      b.classList.toggle("on", clip?.name === c.name);
      b.onclick = () => pick(c);
      rows.append(b);
    }
  }

  // ---- Bar ------------------------------------------------------------------
  const play = el("button", "st-tl-play", "❚❚"),
    back = el("button", "", "◀"),
    fwd = el("button", "", "▶"),
    scrub = el("input", "st-scrub"),
    label = el("span", "st-tl-time", "—"),
    speeds = el("div", "st-tl-speed"),
    loopB = el("button"),
    stillB = el("button");
  // On a narrow window only the icon shows (studio.css).
  for (const [b, icon, word, what] of [
    [loopB, "⟲", "Lặp", "Lặp lại clip"],
    [stillB, "⊙", "Tại chỗ", "Giữ nhân vật đứng yên một chỗ"],
  ] as const) {
    b.append(icon, el("span", "st-word", " " + word));
    b.title = what;
    b.setAttribute("aria-label", what);
  }
  play.dataset.act = "play";
  back.dataset.act = "back";
  fwd.dataset.act = "fwd";
  loopB.dataset.act = "loop";
  stillB.dataset.act = "still";
  back.title = "Lùi 1 frame (←)";
  fwd.title = "Tới 1 frame (→)";
  play.title = "Dừng hoặc chạy tiếp";
  scrub.type = "range";
  scrub.min = "0";
  scrub.step = String(1 / FPS);
  for (const [r, text] of [
    [1, "1x"],
    [0.5, "½"],
    [0.25, "¼"],
  ] as [number, string][]) {
    const b = el("button", "", text);
    b.dataset.speed = String(r);
    b.onclick = () => {
      speed = r;
      if (!stopped) host.rate(speed);
      sync();
    };
    speeds.append(b);
  }
  const track = el("div", "st-track");
  track.append(scrub);
  bar.append(play, back, track, fwd, label, speeds, loopB, stillB);

  function pick(c: Clip) {
    clip = c;
    stopped = false;
    host.play(c.name);
    host.rate(speed);
    drawList();
    sync();
  }
  function stop(on: boolean) {
    stopped = on;
    host.rate(on ? 0 : speed);
    sync();
  }
  function step(frames: number) {
    if (!clip) return;
    if (!stopped) stop(true);
    const n = host.now(),
      t = n.name === clip.name && n.t !== undefined ? n.t : 0;
    seek(t + frames / FPS);
  }
  function seek(t: number) {
    if (!clip) return;
    t = Math.min(Math.max(0, t), clip.dur - 1e-3);
    if (host.now().name !== clip.name) host.play(clip.name);
    host.seek(t);
    sync();
  }
  play.onclick = () => (clip ? stop(!stopped) : undefined);
  back.onclick = () => step(-1);
  fwd.onclick = () => step(1);
  scrub.oninput = () => {
    if (!stopped) stop(true);
    seek(Number(scrub.value));
  };
  loopB.onclick = () => {
    loop = !loop;
    sync();
  };
  stillB.onclick = () => {
    still = !still;
    host.inPlace(still);
    sync();
  };
  host.inPlace(still);
  queueMicrotask(() => sync());

  addEventListener(
    "keydown",
    (e) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT") && t !== scrub) return;
      if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        if (!clip) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        step(e.code === "ArrowLeft" ? -1 : 1);
      }
    },
    true,
  );

  function sync() {
    const n = host.now(),
      mine = clip && n.name === clip.name,
      t = mine && n.t !== undefined ? n.t : 0,
      dur = clip?.dur ?? 0;
    scrub.max = String(dur || 1);
    scrub.value = String(t);
    scrub.disabled = !clip;
    label.textContent = clip
      ? `${t.toFixed(2)} s · frame ${Math.round(t * FPS)}/${Math.round(dur * FPS)}`
      : "Chưa chọn clip";
    label.title = clip ? "" : "Chọn một clip ở ngăn Hoạt ảnh";
    play.textContent = stopped ? "▶" : "❚❚";
    for (const b of speeds.children) (b as HTMLElement).classList.toggle("on", Number((b as HTMLElement).dataset.speed) === speed);
    loopB.classList.toggle("on", loop);
    loopB.setAttribute("aria-pressed", String(loop));
    stillB.classList.toggle("on", still);
    stillB.setAttribute("aria-pressed", String(still));
    document.documentElement.dataset.studioClip = clip?.name ?? "";
  }

  return {
    /** The fighter changed: new clip list, nothing selected. */
    reset() {
      clip = null;
      stopped = false;
      host.rate(speed);
      drawList();
      sync();
    },
    /** Each frame: keep the clip looping and the bar in step. */
    frame() {
      if (!clip) return;
      const n = host.now();
      // The game ends a clip by going back to its idle: start it again.
      if (n.name !== clip.name && loop && !stopped) host.play(clip.name);
      sync();
    },
    pick: (name: string) => {
      const c = host.clips().find((x) => x.name === name);
      if (c) pick(c);
      return !!c;
    },
    seek: (t: number) => (stop(true), seek(t)),
    stop,
    step,
    get clip() {
      return clip?.name ?? null;
    },
    get stopped() {
      return stopped;
    },
    get speed() {
      return speed;
    },
    markers(times: number[]) {
      // Notes on this clip, as ticks above the bar.
      track.querySelectorAll(".st-tl-mark").forEach((m) => m.remove());
      if (!clip) return;
      for (const t of times) {
        const m = el("i", "st-tl-mark");
        m.style.setProperty("--at", String(t / clip.dur));
        m.title = t.toFixed(2) + " s";
        track.append(m);
      }
    },
  };
}
