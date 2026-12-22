// Checks an effect spec (references/effect-spec.md). Exit 0: consistent, 1: problems found, 2: unreadable input.
// The checks live in packages/vfx/spec.mjs (no Node import, so the Studio's "Hồ sơ" tab runs the same ones); this file is the command line.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { check } from "../../../../packages/vfx/spec.mjs";

export * from "../../../../packages/vfx/spec.mjs";

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!process.argv[2]) throw Error("Usage: node spec-check.mjs spec.json");
    const report = check(JSON.parse(readFileSync(process.argv[2], "utf8")));
    console.log(JSON.stringify(report, null, 2));
    if (report.errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
