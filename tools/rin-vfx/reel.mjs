import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
const dir = process.argv[2] || "work/rin-fx";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--mute-audio", "--enable-unsafe-swiftshader"],
});
// 90 frames each at 60 Hz, aligned with integer frames in both source videos.
const starts = [18.75, 23, 31.9, 37, 44.6, 63, 71.25, 75, 82.4, 89.85];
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
    dir + "/shader.mp4",
  ],
  { stdio: ["pipe", "inherit", "inherit"] },
);
const done = once(encoder, "exit");
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(dir + "/index.html").href);
  await page.evaluate(() => window.testRin.renderer.setSize(960, 540, false));
  for (const t of starts) {
    for (let i = 0; i < 90; i++) {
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
const graph = `[0:v]select='${cut}',settb=1/60,setpts=N,scale=960:540,setsar=1,split[a][a2];[1:v]select='${cut}',settb=1/60,setpts=N,format=gbrp[b];[2:v]settb=1/60,setpts=N,split[c1][c2];[c1]format=gbrp[c];[b][c]blend=all_mode=screen:all_opacity=0.48,format=yuv420p,setsar=1[d];[a][d]hstack=inputs=2:shortest=1[mix];[a2][c2]hstack=inputs=2:shortest=1[code]`;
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
    dir + "/rin1.mp4",
    "-i",
    dir + "/light.mp4",
    "-i",
    dir + "/shader.mp4",
    "-filter_complex",
    graph,
    "-map",
    "[mix]",
    ...opts,
    dir + "/compare.mp4",
    "-map",
    "[code]",
    ...opts,
    dir + "/code-compare.mp4",
  ],
  { stdio: "inherit" },
);
if ((await once(proc, "exit"))[0]) throw Error("comparison");
