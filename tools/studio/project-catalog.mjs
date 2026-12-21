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
import { selectedPackage } from "./selected-package.mjs";
const { id, base, config } = selectedPackage();
const file = resolve(root, base + "/catalog/assets.json");
const read = (p) => readFileSync(resolve(root, p));
function walk(dir) {
  return readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap(
    (e) => {
      const p = dir + "/" + e.name;
      return e.isFile() ? [p] : e.isDirectory() ? walk(p) : [];
    },
  );
}
const optional = new Set(config.optional ?? []);
const sources = [
  ...config.public,
  ...(existsSync(resolve(root,base+"/content")) ? walk(base+"/content") : []).filter((p) =>
    /\.(wav|mp3|ogg|gz|glb|vrm|vrma|webp|png|jpg|bin|mp4)$|\/foley-index\.json$/i.test(p)),
].sort();
if (config.public.some(p=>!/^public\/assets\/[a-z0-9_./-]+$/i.test(p)||p.includes("..")) ||
    new Set(sources).size !== sources.length || [...optional].some(p=>!sources.includes(p)))
  throw Error("Invalid source declaration");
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
    .replace(base + "/content/characters/", "")
    .replace(base + "/content/", "")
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
if (process.argv.includes("--write")) {
  for (const source of optional)
    if (!existsSync(resolve(root,source)))
      throw Error("Install external file before indexing " + source);
  const assets = sources.map(describe);
  if (new Set(assets.map((a) => a.id)).size !== assets.length)
    throw Error("Duplicate asset key");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    JSON.stringify(
      { project: id, scope: "private", assets },
      null,
      2,
    ) + "\n",
  );
}
const { assets, project, scope } = JSON.parse(readFileSync(file));
if (project !== id || scope !== "private")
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
  id+":",
  assets.length,
  "assets,",
  missing,
  "external files not installed",
);
