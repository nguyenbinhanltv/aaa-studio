// Generate this index only when assigning a new source. --check never rewrites the catalog.
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
const file = resolve(root, "projects/studio-demo/catalog/assets.json");
const read = (p) => readFileSync(resolve(root, p));
function walk(dir) {
  return readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap(
    (e) => {
      const p = dir + "/" + e.name;
      return e.isFile() ? [p] : e.isDirectory() ? walk(p) : [];
    },
  );
}
const sources = [
  ...walk("public/assets"),
  ...walk("projects/studio-demo/content/characters").filter((p) =>
    /\/hiyuki-[^/]+\/.*\.(wav|mp3|ogg|gz)$/.test(p),
  ),
  "projects/studio-demo/content/animation/xiao-performance.glb",
  "projects/studio-demo/content/animation/xiao-ultimate.glb",
  "projects/studio-demo/content/audio/foley-bank.wav",
  "projects/studio-demo/content/audio/foley-index.json",
].sort();
function describe(path) {
  const type = path.includes("/vfx/")
    ? "vfx"
    : path.includes("/env/")
      ? "environments"
      : /\.(ogg|mp3|wav)$|\/foley-index/.test(path)
        ? "audio"
        : /\.(vrma|gz|json)$|\/animation\//.test(path)
          ? "animations"
          : "models";
  const key = path
    .replace("projects/studio-demo/content/characters/", "")
    .replace("projects/studio-demo/content/", "")
    .replace(/^(public\/assets|apps\/studio|packages)\//, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const bytes = read(path);
  return {
    id: key,
    category: type,
    source: path,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}
const optional = new Set([
  "public/assets/hiyuki/HIYUKI.glb",
  "public/assets/qingxiao/qingxiao.glb",
  "public/assets/qingxiao-frostblade/qingxiao-frostblade.glb",
  "public/assets/xueli/xueli.vrm",
]);
if (process.argv.includes("--write")) {
  for (const source of optional)
    if (!sources.includes(source))
      throw Error("Install external file before indexing " + source);
  const assets = sources.map(describe);
  if (new Set(assets.map((a) => a.id)).size !== assets.length)
    throw Error("Duplicate asset key");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    JSON.stringify(
      { project: "studio-demo", scope: "private", assets },
      null,
      2,
    ) + "\n",
  );
}
const { assets, project, scope } = JSON.parse(readFileSync(file));
if (project !== "studio-demo" || scope !== "private")
  throw Error("Wrong owner");
const keys = new Set();
let missing = 0;
for (const entry of assets) {
  if (keys.has(entry.id) || !/^[a-z0-9-]{1,64}$/.test(entry.id))
    throw Error("Invalid asset ID " + entry.id);
  keys.add(entry.id);
  if (!existsSync(resolve(root, entry.source))) {
    if (!optional.has(entry.source)) throw Error("Missing " + entry.source);
    missing++;
  } else {
    if (!sources.includes(entry.source))
      throw Error("Unowned file " + entry.source);
    const actual = describe(entry.source);
    if (Object.entries(actual).some(([key, value]) => entry[key] !== value))
      throw Error("Changed source " + entry.source);
  }
}
for (const source of sources)
  if (!assets.some((a) => a.source === source))
    throw Error("Unassigned " + source);
console.log(
  "studio-demo:",
  assets.length,
  "assets,",
  missing,
  "external files not installed",
);
