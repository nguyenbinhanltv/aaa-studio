import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
export async function bundle(kind = "lab") {
  if (
    ![
      "lab",
      "arts",
      "brush",
      "tempest",
      "bloom",
      "moon",
      "wyrm",
      "trinity",
      "koi",
      "prism",
    ].includes(kind)
  )
    throw Error("Invalid scene");
  const out = await build({
    entryPoints: [
      fileURLToPath(
        new URL(
          kind === "lab" ? "./lab.mjs" : "./" + kind + "-lab.mjs",
          import.meta.url,
        ),
      ),
    ],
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
  return readFileSync(
    new URL("./" + kind + ".html", import.meta.url),
    "utf8",
  ).replace(
    "/*BUNDLE*/",
    () =>
      "/*" +
      license +
      "*/\n" +
      out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url) &&
  process.argv[2]?.endsWith(".html")
)
  writeFileSync(process.argv[2], await bundle(process.argv[3]), { flag: "wx" });
