// Slim finished milestone folders (work/, assets/raw/) down to what cannot be made again.
//   node tools/work-prune.mjs <folder>...            list what would go, with sizes (deletes nothing)
//   node tools/work-prune.mjs <folder>... --apply    delete it, for good (no recycle bin)
//   --list <file>   also write every path that would go, one per line
//   --force         also take folders that hold a lock or changed in the last 24 hours
//   --builds        the folders are old builds: take each one whole, not only its frames. Refuses anything
//                   that is not a build inside work/ (index.html beside assets/) or that contains a link.
// What goes:
//   - EXR captures and caches (.exr .npz .npy .blend1 .pyc, __pycache__) and raw video frames (.rgb), at any depth;
//   - images (.png .jpg .jpeg .webp .tga .tif) in a subfolder that directly holds 40 or more of them
//     (frame sequences, turntables). Images directly in the milestone folder are review sheets and stay.
// What stays: everything else (.blend, .glb, .zip, .mp4, .md, .html, scripts, data), and any file whose
// name says final, approved, duyet or chot. Decided with the user on 2026-12-18 (work/cleanup/PLAN-3.md).
import { readdirSync, statSync, rmSync, writeFileSync, existsSync, realpathSync } from "node:fs";
import { join, extname, basename, relative, resolve, dirname, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const force = args.includes("--force");
const builds = args.includes("--builds");
const listAt = args.indexOf("--list");
const listFile = listAt >= 0 ? args[listAt + 1] : null;
const targets = args.filter((a, i) => !a.startsWith("--") && i !== listAt + 1);
if (!targets.length) {
  console.log(readFileHead());
  process.exit(2);
}
function readFileHead() {
  return "usage: node tools/work-prune.mjs <folder>... [--builds] [--apply] [--list file] [--force]";
}

const CACHE = new Set([".exr", ".npz", ".npy", ".blend1", ".pyc", ".rgb"]);
const IMAGE = new Set([".png", ".jpg", ".jpeg", ".webp", ".tga", ".tif", ".tiff"]);
const SEQUENCE = 40;
const KEEP_NAME = /final|approved|duyet|chot/i;
const DAY = 24 * 3600 * 1000;

const gb = (b) => (b / 1073741824).toFixed(2) + " GB";
const doomed = [];
let total = 0;
let count = 0;

function scan(root) {
  let newest = 0;
  let locked = false;
  const out = [];
  let bytes = 0;
  (function walk(dir, depth) {
    const entries = readdirSync(dir, { withFileTypes: true });
    const images = entries.filter((e) => e.isFile() && IMAGE.has(extname(e.name).toLowerCase())).length;
    for (const e of entries) {
      const p = join(dir, e.name);
      if (/\.lock$/i.test(e.name)) locked = true;
      if (e.isDirectory()) {
        if (e.name === "__pycache__") {
          const s = size(p);
          out.push(p);
          bytes += s;
          continue;
        }
        walk(p, depth + 1);
        continue;
      }
      if (!e.isFile()) continue;
      const st = statSync(p);
      newest = Math.max(newest, st.mtimeMs);
      const ext = extname(e.name).toLowerCase();
      if (KEEP_NAME.test(basename(e.name))) continue;
      const cache = CACHE.has(ext);
      const frame = depth > 0 && IMAGE.has(ext) && images >= SEQUENCE;
      if (cache || frame) {
        out.push(p);
        bytes += st.size;
      }
    }
  })(root, 0);
  return { out, bytes, newest, locked };
}
function size(p) {
  const st = statSync(p);
  if (!st.isDirectory()) return st.size;
  return readdirSync(p).reduce((n, f) => n + size(join(p, f)), 0);
}

// Why a folder is not a build that may go whole, or "" when it is one.
function notABuild(t) {
  // work/ of a worktree is a link to the main checkout's: compare real paths.
  const work = realpathSync(join(dirname(fileURLToPath(import.meta.url)), "..", "work"));
  const real = realpathSync(t);
  const inside = relative(work, real);
  if (!inside || inside.startsWith("..") || isAbsolute(inside)) return "not inside work/";
  if (relative(join(realpathSync(dirname(resolve(t))), basename(resolve(t))), real)) return "is a link";
  if (!existsSync(join(t, "index.html")) || !existsSync(join(t, "assets"))) return "not a build (no index.html beside assets/)";
  return hasLink(t) ? "contains a link" : "";
}
function hasLink(dir) {
  return readdirSync(dir, { withFileTypes: true }).some((e) => e.isSymbolicLink() || (e.isDirectory() && hasLink(join(dir, e.name))));
}
function whole(t) {
  let newest = 0, bytes = 0, files = 0, locked = false;
  (function walk(dir) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      const st = statSync(p);
      if (/\.lock$/i.test(e.name)) locked = true;
      newest = Math.max(newest, st.mtimeMs);
      bytes += st.size;
      files++;
    }
  })(t);
  return { out: [t], bytes, files, newest, locked };
}

for (const t of targets) {
  if (!existsSync(t) || !statSync(t).isDirectory()) {
    console.log(`skip ${t}: not a folder`);
    continue;
  }
  const no = builds && notABuild(t);
  if (no) {
    console.log(`skip ${t}: ${no}`);
    continue;
  }
  const r = builds ? whole(t) : scan(t);
  const recent = Date.now() - r.newest < DAY;
  if ((r.locked || recent) && !force) {
    console.log(`skip ${t}: ${r.locked ? "holds a lock" : "changed in the last 24 hours"}`);
    continue;
  }
  console.log(`${gb(r.bytes).padStart(9)}  ${String(r.files ?? r.out.length).padStart(6)} files  ${t}`);
  total += r.bytes;
  count += r.files ?? r.out.length;
  doomed.push(...r.out);
}
console.log(`${gb(total).padStart(9)}  ${String(count).padStart(6)} files  in all${apply ? "" : " (nothing deleted; --apply deletes)"}`);
if (listFile) writeFileSync(listFile, doomed.map((p) => relative(process.cwd(), p)).join("\n") + "\n");
if (apply) {
  for (const p of doomed) rmSync(p, { recursive: true, force: true });
  console.log("deleted");
}
