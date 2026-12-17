import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { build } from "esbuild";
const root = dirname(fileURLToPath(import.meta.url));
export async function gallery() {
  const manifest = JSON.parse(
    readFileSync(join(root, "00gamedevs/manifest.json")),
  );
  manifest.assets.forEach(({ id, sha256 }) => {
    if (!/^[a-z0-9-]+$/.test(id)) throw Error("Invalid id");
    const path = "./00gamedevs/" + id + ".js";
    const bytes = readFileSync(join(root, path));
    if (
      createHash("sha256").update(bytes).digest("hex") !== sha256 ||
      !bytes.includes("The MIT License")
    )
      throw Error("Invalid export " + id);
  });
  const out = await build({
    entryPoints: [join(root, "gallery.mjs")],
    bundle: true,
    write: false,
    minify: true,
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
  const code = out.outputFiles[0].text;
  if (!code.includes("Copyright (c) 2026 00GameDevs"))
    throw Error("Missing MIT notice");
  return readFileSync(join(root, "gallery.html"), "utf8").replace(
    "/*BUNDLE*/",
    () => "/*" + license + "*/\n" + code.replace(/<\/script/gi, "<\\/script"),
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  writeFileSync(process.argv[2], await gallery(), { flag: "wx" });
