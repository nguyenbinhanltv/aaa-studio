import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { ShaderLib, REVISION } from "three";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(dir, f), "utf8");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const { assets, sharedSHA256 } = JSON.parse(read("manifest.json"));
export async function compile() {
  const common = read("exports/shared.js");
  if (hash(common) !== sharedSHA256) throw Error("Shared source mismatch");
  const body = common.slice(
    common.indexOf("var __vfxModule ="),
    common.lastIndexOf("export {adapter,buildDemo,createEffect};"),
  );
  const loaders = [];
  for (const a of assets) {
    if (!/^[\w-]+$/.test(a.id)) throw Error("Invalid ID");
    const path = "./exports/" + a.id + ".js",
      source = read(path);
    const orig = a.shared
      ? source.replace(
          'import {adapter,buildDemo,createEffect} from "./shared.js";\n',
          () => body,
        )
      : source;
    if (
      hash(source) !== a.sha256 ||
      hash(orig) !== a.sourceSHA256 ||
      !source.includes("Copyright (c) 2026 00GameDevs") ||
      !source.includes("The MIT License")
    )
      throw Error("Check failed " + a.id);
    loaders.push(
      JSON.stringify(a.id) + ":()=>import(" + JSON.stringify(path) + ")",
    );
  }
  const native = JSON.parse(read("three-r180.json"));
  for (const [id, ref] of Object.entries(native)) {
    const [file, key] = ref.split("#");
    const spec = key
      ? (await import("three/addons/shaders/" + file))[key]
      : ShaderLib[file];
    if (!spec?.fragmentShader || !spec.vertexShader)
      throw Error("Missing " + id);
  }
  console.log(
    assets.length,
    "exports verified,",
    Object.keys(native).length,
    "local definitions on r" + REVISION,
  );
  const app = await build({
    stdin: {
      contents:
        "const loaders={" + loaders.join(",") + "};\n" + read("lab.mjs"),
      resolveDir: dir,
    },
    bundle: true,
    write: false,
    minify: true,
    format: "iife",
    legalComments: "inline",
  });
  const license = readFileSync(
    join(
      dirname(createRequire(import.meta.url).resolve("three")),
      "..",
      "LICENSE",
    ),
    "utf8",
  );
  const js = app.outputFiles[0].text;
  if (!js.includes("Copyright (c) 2026 00GameDevs"))
    throw Error("Missing vendor license");
  return read("lab.html").replace(
    "/*BUNDLE*/",
    () => "/*" + license + "*/\n" + js.replace(/<\/script/gi, "<\\/script"),
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (!process.argv[2]) throw Error("Provide a fresh HTML output path");
  writeFileSync(process.argv[2], await compile(), { flag: "wx" });
}
