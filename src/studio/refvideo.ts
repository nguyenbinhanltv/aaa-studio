// The studio's reference video (plan C1): a video from this computer (xiao.mp4, a capture of the original), beside the
// stage or laid over it, held on the same frame as the clip on the timeline: same ½ and ¼ speeds, same frame steps.
// The file is read in this browser only (an object URL): it is never uploaded and never part of a build.
// Plan: STUDIO_PLAN.md, part C1.
import "./lab.css";
import { bind, commands } from "./ui/commands";

export type RefMode = "side" | "over" | "off";
interface RefHost {
  /** The clip on the timeline: seconds in, none for loops and gait. */
  now(): { name: string; t?: number };
  /** The timeline is held (paused or stepping). */
  stopped(): boolean;
  speed(): number;
  /** The stage's free rectangle, between the panels. */
  safe(): { left: number; top: number; right: number; bottom: number };
}
interface Saved {
  mode: RefMode;
  opacity: number;
  size: number;
  diff: boolean;
  /** Per file name: where clip frame 0 falls in the video, its frame rate, and the character's height in its pixels (crown to sole). */
  files: Record<string, { offset: number; fps: number; tall?: number }>;
}
const KEY = "studio-ref-v1";
/** How far a playing video may drift from the clip before it is put back, in frames. */
const DRIFT = 2;

function load(): Saved {
  const base: Saved = { mode: "side", opacity: 0.5, size: 0.42, diff: false, files: {} };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return base;
  }
}

export function studioRefVideo(pane: HTMLElement, shell: HTMLElement, host: RefHost) {
  const saved = load();
  const keep = () => localStorage.setItem(KEY, JSON.stringify(saved));
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };

  // ---- The video on the stage, under the panels ----
  const video = el("video", "st-ref");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.hidden = true;
  shell.prepend(video);

  // ---- The drawer ----
  const file = el("input");
  file.type = "file";
  file.accept = "video/*";
  file.hidden = true;
  file.dataset.act = "ref-file";
  const openB = el("button", "", "Nạp video…");
  openB.title = "Chọn một video trên máy. Video chỉ mở trong trình duyệt này, không tải lên đâu và không vào bản build";
  bind(openB, "ref.open");
  const name = el("span", "st-soon", "Chưa có video");
  const top = el("div", "chips");
  top.append(openB, name, file);

  const modes = el("div", "chips");
  for (const [m, text, what] of [
    ["side", "Cạnh", "Đặt video trong một khung ở góc sân khấu"],
    ["over", "Chồng", "Phủ video lên cả khung hình, chỉnh độ mờ để so kích thước và độ phủ"],
    ["off", "Ẩn", "Ẩn video (vẫn chạy theo clip)"],
  ] as [RefMode, string, string][]) {
    const b = el("button", "", text);
    b.dataset.refMode = m;
    b.title = what;
    bind(b, "ref.mode", m);
    modes.append(b);
  }
  const diffB = el("button", "", "Hiệu số");
  diffB.title = "Chỗ hai hình giống nhau thành tối, chỗ lệch sáng lên (chỉ khi Chồng)";
  diffB.dataset.act = "ref-diff";
  bind(diffB, "ref.diff");
  modes.append(diffB);

  const slider = (label: string, min: number, max: number, step: number, get: () => number, set: (v: number) => void, show: (v: number) => string) => {
    const row = el("div", "lab-row lab-body"),
      input = el("input"),
      out = el("output");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(get());
    out.textContent = show(get());
    input.oninput = () => {
      set(Number(input.value));
      out.textContent = show(Number(input.value));
      keep();
      draw();
    };
    input.onkeydown = (e) => e.stopPropagation();
    row.append(el("label", "", label), input, out);
    return row;
  };
  const opacityRow = slider("Độ mờ (Chồng)", 0.1, 1, 0.05, () => saved.opacity, (v) => (saved.opacity = v), (v) => Math.round(v * 100) + "%");
  const sizeRow = slider("Cỡ khung (Cạnh)", 0.2, 0.8, 0.02, () => saved.size, (v) => (saved.size = v), (v) => Math.round(v * 100) + "%");

  // Following the clip, or free to find the frame the move starts on.
  let follow = true;
  let fps = 30,
    offset = 0,
    tall = 0;
  const followB = el("button", "", "Theo clip");
  followB.dataset.act = "ref-follow";
  followB.title = "Video chạy cùng frame với clip. Tắt để tự tua video tìm frame bắt đầu chiêu, rồi bấm Khớp";
  bind(followB, "ref.follow");
  const matchB = el("button", "", "Khớp frame này");
  matchB.dataset.act = "ref-match";
  matchB.title = "Frame video đang hiện ứng với frame clip đang hiện (chỉnh độ lệch)";
  bind(matchB, "ref.match");
  const minus = el("button", "", "−1f"),
    plus = el("button", "", "+1f");
  minus.title = "Video sớm hơn clip 1 frame";
  plus.title = "Video muộn hơn clip 1 frame";
  bind(minus, "ref.nudge", -1);
  bind(plus, "ref.nudge", 1);
  const sync = el("div", "chips");
  sync.append(followB, matchB, minus, plus);

  // Free mode: the video's own scrub and frame steps.
  const own = el("div", "lab-row lab-body"),
    back = el("button", "", "◀ Video"),
    scrub = el("input"),
    fwd = el("button", "", "Video ▶");
  scrub.type = "range";
  scrub.min = "0";
  scrub.step = "any";
  scrub.onkeydown = (e) => e.stopPropagation();
  scrub.oninput = () => seekVideo(Number(scrub.value));
  back.title = "Video lùi 1 frame";
  fwd.title = "Video tới 1 frame";
  bind(back, "ref.step", -1);
  bind(fwd, "ref.step", 1);
  // Studio v2 L1: the drawer's buttons as commands.
  const group = "Tham khảo";
  commands.add(
    { id: "ref.open", title: "Nạp video tham khảo", group, run: () => file.click() },
    {
      id: "ref.mode",
      title: "Video cạnh sân khấu, chồng lên hình hoặc ẩn",
      group,
      run(m) {
        if (m !== "side" && m !== "over" && m !== "off") return;
        saved.mode = m;
        keep();
        draw();
      },
    },
    {
      id: "ref.diff",
      title: "Hiệu số (khi Chồng)",
      group,
      run() {
        saved.diff = !saved.diff;
        keep();
        draw();
      },
    },
    { id: "ref.follow", title: "Video theo clip", group, run: () => setFollow(!follow) },
    { id: "ref.match", title: "Khớp frame video với frame clip", group, run: () => match() },
    { id: "ref.nudge", title: "Lệch video 1 frame", group, run: (by) => nudge(Number(by) < 0 ? -1 : 1) },
    { id: "ref.step", title: "Video lùi hoặc tới 1 frame", group, run: (by) => stepVideo(Number(by) < 0 ? -1 : 1) },
  );
  const ownOut = el("output");
  own.append(el("label", "", "Tua video"), scrub, ownOut);
  sync.append(back, fwd);

  const rateRow = el("div", "lab-row lab-body"),
    rate = el("input");
  rate.type = "number";
  rate.min = "1";
  rate.max = "240";
  rate.step = "1";
  rate.onkeydown = (e) => e.stopPropagation();
  rate.onchange = () => {
    fps = Math.min(240, Math.max(1, Math.round(Number(rate.value)) || 30));
    remember();
    draw();
  };
  rate.title = "Số frame mỗi giây của video (xiao.mp4 thường là 30 hoặc 60)";
  rateRow.append(el("label", "", "FPS video"), rate);

  const readout = el("p", "st-soon");
  pane.append(top, modes, opacityRow, sizeRow, sync, own, rateRow, readout);

  // ---- State ----
  let url = "",
    fileName = "",
    loaded = false,
    shown = -1;
  function remember() {
    if (!fileName) return;
    saved.files[fileName] = { offset, fps, ...(tall ? { tall } : {}) };
    keep();
  }
  function setFollow(on: boolean) {
    follow = on;
    if (!on) video.pause();
    draw();
  }
  file.onchange = () => {
    const f = file.files?.[0];
    if (f) open(f, f.name);
    file.value = "";
  };
  function open(src: Blob, label: string) {
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(src);
    fileName = label;
    const was = saved.files[label];
    offset = was?.offset ?? 0;
    fps = was?.fps ?? 30;
    tall = was?.tall ?? 0;
    loaded = false;
    video.src = url;
    video.load();
    return new Promise<boolean>((ok) => {
      video.onloadeddata = () => {
        loaded = true;
        scrub.max = String(video.duration || 0);
        draw();
        ok(true);
      };
      video.onerror = () => {
        loaded = false;
        name.textContent = "Không mở được video này";
        draw();
        ok(false);
      };
    });
  }
  /** The frame a time falls in; a seek goes to its middle, so the decoder never shows the one before. */
  const frameAt = (t: number) => Math.floor(t * fps + 1e-4);
  function seekVideo(t: number) {
    if (!loaded) return;
    const n = Math.min(Math.max(0, frameAt(t)), Math.max(0, Math.ceil(video.duration * fps) - 1));
    if (n === shown && video.paused) return;
    shown = n;
    video.currentTime = (n + 0.5) / fps;
  }
  function stepVideo(by: number) {
    if (!loaded) return;
    if (follow) setFollow(false);
    video.pause();
    seekVideo((frameAt(video.currentTime) + by + 0.5) / fps);
    draw();
  }
  function clipT() {
    const n = host.now();
    return n.t;
  }
  function match() {
    const t = clipT();
    if (!loaded || t === undefined) return;
    offset = frameAt(video.currentTime) / fps - t;
    // Whole frames of the video, so the same clip frame always gives the same video frame.
    offset = Math.round(offset * fps) / fps;
    remember();
    setFollow(true);
  }
  function nudge(by: number) {
    offset = Math.round((offset + by / fps) * fps) / fps;
    remember();
    shown = -1;
    draw();
  }

  function place() {
    const s = host.safe();
    if (saved.mode === "over") {
      Object.assign(video.style, { left: "0px", top: "0px", width: "100vw", height: "100vh" });
    } else {
      const w = Math.max(80, (s.right - s.left) * saved.size),
        h = video.videoWidth ? (w * video.videoHeight) / video.videoWidth : (w * 9) / 16;
      Object.assign(video.style, { left: s.left + "px", top: s.top + 8 + "px", width: w + "px", height: h + "px" });
    }
  }
  function draw() {
    name.textContent = loaded ? fileName : fileName ? "Đang mở…" : "Chưa có video";
    for (const b of modes.querySelectorAll<HTMLElement>("[data-ref-mode]")) b.classList.toggle("on", b.dataset.refMode === saved.mode);
    diffB.classList.toggle("on", saved.diff);
    diffB.disabled = saved.mode !== "over";
    followB.classList.toggle("on", follow);
    followB.setAttribute("aria-pressed", String(follow));
    for (const b of [matchB, minus, plus, back, fwd, followB]) b.disabled = !loaded;
    scrub.disabled = !loaded;
    rate.value = String(fps);
    video.hidden = !loaded || saved.mode === "off";
    video.classList.toggle("over", saved.mode === "over");
    video.style.opacity = saved.mode === "over" ? String(saved.opacity) : "1";
    video.style.mixBlendMode = saved.mode === "over" && saved.diff ? "difference" : "normal";
    place();
    say();
  }
  function say() {
    ownOut.textContent = loaded ? String(frameAt(video.currentTime)) : "";
    if (!loaded) {
      readout.textContent = "Nạp video gốc (ví dụ xiao.mp4) để so kích thước, độ phủ và thời lượng hiệu ứng 1:1.";
      return;
    }
    const t = clipT(),
      v = frameAt(video.currentTime),
      lead = Math.round(offset * fps);
    readout.textContent =
      `Video ${video.currentTime.toFixed(2)} s · frame ${v}/${Math.round(video.duration * fps)}` +
      (t !== undefined ? ` · clip frame ${Math.round(t * 30)}` : "") +
      ` · lệch ${lead >= 0 ? "+" : ""}${lead}f` +
      (tall ? ` · 1 H = ${tall} px` : "") +
      (follow ? "" : " · đang tự tua");
  }

  /** Each frame, from the studio's loop: hold the video on the clip's frame, or let it play at the clip's speed. */
  function frame() {
    if (!loaded) return;
    if (saved.mode === "side") place();
    if (!follow) {
      scrub.value = String(video.currentTime);
      say();
      return;
    }
    const t = clipT();
    if (t === undefined) {
      if (!video.paused) video.pause();
      say();
      return;
    }
    const want = offset + t,
      end = video.duration - 0.5 / fps;
    if (host.stopped() || want < 0 || want > end) {
      if (!video.paused) video.pause();
      seekVideo(Math.min(Math.max(want, 0), end));
    } else {
      const r = host.speed();
      if (video.playbackRate !== r) video.playbackRate = r;
      if (Math.abs(video.currentTime - want) > DRIFT / fps) {
        shown = -1;
        video.currentTime = want;
      }
      if (video.paused) void video.play().catch(() => {});
      shown = -1;
    }
    scrub.value = String(video.currentTime);
    say();
  }
  draw();

  return {
    frame,
    /** For tests: open a video from a URL (the drawer's button takes a file). */
    async open(src: string, label = src.split("/").pop() ?? src) {
      const blob = await (await fetch(src)).blob();
      return open(blob, label);
    },
    mode(m: RefMode) {
      saved.mode = m;
      keep();
      draw();
    },
    follow: setFollow,
    match,
    nudge,
    step: stepVideo,
    /** What the measuring tools need (src/studio/measure.ts): the video while it follows the clip, and where it is on screen. */
    info() {
      if (!loaded) return null;
      const r = video.getBoundingClientRect();
      return { video, follow, offset, fps, tall, shown: !video.hidden, rect: { left: r.left, top: r.top, width: r.width, height: r.height } };
    },
    /** The character's height in the video's own pixels, kept with the file. */
    setTall(px: number) {
      tall = Math.max(0, Math.round(px));
      remember();
      draw();
    },
    setFps(n: number) {
      fps = n;
      remember();
      draw();
    },
    /** Plain numbers for tests. */
    state: () => ({
      loaded,
      name: fileName,
      mode: saved.mode,
      follow,
      fps,
      offsetFrames: Math.round(offset * fps),
      videoT: video.currentTime,
      videoFrame: loaded ? frameAt(video.currentTime) : null,
      paused: video.paused,
      rate: video.playbackRate,
      seeking: video.seeking,
      clipT: clipT() ?? null,
    }),
    /** The video's current picture, for tests that read the frame code. */
    video,
  };
}
