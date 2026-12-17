import fs from "node:fs";
import path from "node:path";
import { buildSync } from "esbuild";
import { fileURLToPath } from "node:url";
import { cues } from "./cues.js";
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] || "work/rin-fx");
const track = fs.readFileSync(path.join(out, "track.json"), "utf8");
const bundle = buildSync({
  entryPoints: [path.join(here, "preview.js")],
  bundle: true,
  write: false,
  minify: true,
  define: { TRACK_DATA: track },
}).outputFiles[0].text;
fs.writeFileSync(
  path.join(out, "index.html"),
  fs
    .readFileSync(path.join(here, "page.html"), "utf8")
    .replace("/*BUNDLE*/", () => bundle),
);
fs.writeFileSync(
  path.join(out, "beats.csv"),
  "frame,seconds,type,x,y,radius,angle\n" +
    cues
      .map((c) =>
        [
          Math.round(c.time * 60),
          c.time,
          c.type,
          c.x,
          c.y,
          c.size,
          c.angle,
        ].join(","),
      )
      .join("\n"),
);
if (process.argv[3])
  fs.copyFileSync(
    process.argv[3],
    path.join(out, "rin1.mp4"),
    fs.constants.COPYFILE_EXCL,
  );
console.log(cues.length, "accents");
