// Moved to packages/vfx/frame-sample.mjs (the shared package the Studio and this skill both import). Kept as a
// re-export for callers of the old path until they switch; `node scripts/seek-check.mjs assets/effect.sample.mjs` still works.
export * from "../../../../packages/vfx/frame-sample.mjs";
