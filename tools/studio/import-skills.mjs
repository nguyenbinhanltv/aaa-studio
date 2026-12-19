// Local media only. Run from the repository root after re-exporting a study.
import { copyFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

const folder = "assets/studio-skills";
mkdirSync(folder, { recursive: true });
for (const [id, source] of Object.entries({
  prism: "prism-study/prism",
  emberfall: "emberfall/emberfall",
  umbra: "umbra/umbra",
  eclipse: "echo13/Effects",
})) {
  copyFileSync("work/" + source + ".mp4", folder + "/" + id + ".mp4");
}
// Independent files let native seeking, looping and audio stop at the same cut.
for (const name of ["01-eclipse", "02-solar", "03-ion", "04-violet", "05-nova", "06-embers"]) {
  execFileSync("ffmpeg", [
    "-v", "error", "-y", "-i", "work/echo13/Kit/Effects/" + name + ".mov",
    "-filter_complex", "color=c=0x06070c:s=1280x720:r=60[bg];[bg][0:v]overlay=alpha=straight:shortest=1:format=yuv444,format=yuv420p[v]",
    "-map", "[v]", "-map", "0:a:0", "-c:v", "libx264", "-crf", "15", "-preset", "fast",
    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", folder + "/" + name + ".mp4",
  ], { stdio: "inherit" });
}
