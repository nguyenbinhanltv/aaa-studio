import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
const dir = process.argv[2] || "work/rin-pure";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--mute-audio", "--enable-unsafe-swiftshader"],
});
// 90 frames each at 60 Hz, aligned with integer frames in both source videos.
const starts = [18.75, 23, 31.9, 37, 44.6, 63, 71.25, 75, 82.4, 89.85];
const full = process.argv.includes("--full");
const output = dir + (full ? "/full.mp4" : "/shader.mp4");
const encoder = spawn(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    "-f",
    "image2pipe",
    "-framerate",
    "60",
    "-i",
    "-",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "14",
    "-pix_fmt",
    "yuv420p",
    output,
  ],
  { stdio: ["pipe", "inherit", "inherit"] },
);
const done = once(encoder, "exit");
try {
  const page = await browser.newPage();
  const faults = [];
  page.on("pageerror", (e) => faults.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") faults.push(e.text());
  });
  await page.goto(pathToFileURL(dir + "/index.html").href);
  await page.evaluate(
    (full) =>
      window.testRin.renderer.setSize(
        full ? 1280 : 960,
        full ? 720 : 540,
        false,
      ),
    full,
  );
  for (const t of full ? [0] : starts) {
    for (let i = 0; i < (full ? 5773 : 90); i++) {
      if (faults.length) throw Error(faults.join("\n"));
      if (full && i % 600 === 0) console.log(i);
      const data = await page.evaluate(
        (t) => {
          window.testRin.render(t);
          return document
            .querySelector("canvas")
            .toDataURL("image/jpeg", 0.95)
            .split(",")[1];
        },
        t + i / 60,
      );
      if (!encoder.stdin.write(Buffer.from(data, "base64")))
        await once(encoder.stdin, "drain");
    }
    console.log(t);
  }
} finally {
  encoder.stdin.end();
  await browser.close();
}
if ((await done)[0]) throw Error("encoder");
const cut = starts
  .map(
    (t) =>
      "between(n," + Math.round(t * 60) + "," + (Math.round(t * 60) + 89) + ")",
  )
  .join("+");
if (!process.argv[3] || process.argv[3] === "--full") process.exit(0);
const graph = `[0:v]${full ? "" : "select='" + cut + "',"}settb=1/60,setpts=N,scale=960:540,setsar=1[a];[1:v]settb=1/60,setpts=N,scale=960:540,setsar=1[b];[a][b]hstack=inputs=2:shortest=1[code]`;
const opts = [
  "-an",
  "-c:v",
  "libx264",
  "-preset",
  "veryfast",
  "-crf",
  "16",
  "-pix_fmt",
  "yuv420p",
  "-movflags",
  "+faststart",
];
const proc = spawn(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    "-i",
    process.argv[3],
    "-i",
    output,
    "-filter_complex",
    graph,
    "-map",
    "[code]",
    ...opts,
    dir + (full ? "/full-compare.mp4" : "/code-compare.mp4"),
  ],
  { stdio: "inherit" },
);
if ((await once(proc, "exit"))[0]) throw Error("comparison");
