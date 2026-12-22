// Checks that an effect is a pure function of the frame (references/frame-authoring.md). No browser needed.
// Usage: node seek-check.mjs <module.mjs> [--export create] [--options '{"impact":40}']
// Exit 0: consistent, 1: problems found, 2: the module could not be loaded or does not follow the contract.
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { check } from "../../../../packages/vfx/seek.mjs";

export { snapshot, check } from "../../../../packages/vfx/seek.mjs";

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), flag = (name, d) => (args.includes(name) ? args[args.indexOf(name) + 1] : d);
    if (!args[0] || args[0].startsWith("--")) throw Error("Usage: node seek-check.mjs <module.mjs> [--export create] [--options '{...}']");
    const T = await import("three");
    const mod = await import(pathToFileURL(resolve(args[0])).href);
    const factory = mod[flag("--export", "create")];
    if (typeof factory !== "function") throw Error("The module has no export named " + flag("--export", "create"));
    const options = JSON.parse(flag("--options", "{}"));
    const report = check(T, () => factory(T, options));
    console.log(JSON.stringify(report, null, 2));
    if (report.errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
