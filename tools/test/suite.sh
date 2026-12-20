#!/usr/bin/env bash
# The full test gate: type-check, build into work/<name> (never dist/), run every game test on that
# build, then the Studio's interface baseline. Headless and muted.
#   bash tools/test/locked.sh bash tools/test/suite.sh <name> [build|nobuild]
# Takes over 10 minutes. Log: work/logs/<name>.log. Exits 1 if any part failed and lists the parts.
# On a busy machine the frame-time checks fail at random: compare with the previous build, run in turn.
set -u
cd "$(dirname "$0")/../.."
[ $# -ge 1 ] || { sed -n 2,6p "$0"; exit 2; }
export DIST="work/$1"
MODE="${2:-build}"
LOG="work/logs/$1.log"
mkdir -p work/logs
: > "$LOG"
FAILED=()
run() {
  echo "=== $*" | tee -a "$LOG"
  "$@" >> "$LOG" 2>&1
  local rc=$?
  echo "--- exit $rc" | tee -a "$LOG"
  [ $rc = 0 ] || FAILED+=("$*")
  return $rc
}
finish() {
  if [ ${#FAILED[@]} = 0 ]; then echo "=== ALL PASSED" | tee -a "$LOG"; exit 0; fi
  echo "=== FAILED: ${#FAILED[@]}" | tee -a "$LOG"
  printf '  %s\n' "${FAILED[@]}" | tee -a "$LOG"
  exit 1
}
if [ "$MODE" = build ]; then
  run npx tsc --noEmit
  run npx vite build --outDir "$DIST" --emptyOutDir || finish # nothing to test without a build
fi
[ -f "$DIST/index.html" ] || { echo "no build in $DIST" | tee -a "$LOG"; exit 2; }
run node tools/test/docs.mjs
run node tools/test/deadcode.mjs
run node tests/vfxlib.mjs # Studio v2 V2: the library modules in src/vfxlib
run node tests/vfx-vendor.mjs "$DIST" # Studio v2 V3: the 98 reference effects, byte for byte, none in the build
run node tests/combat-assets.mjs
run node tools/studio/manifest-test.mjs
run node tools/studio/manifest.mjs --quiet
run node tests/vfx-job.mjs
for t in no-game team golden-eclipse cinema studio studio-lab practice; do run node "tests/$t.mjs"; done
run node tools/studio/load-budget.mjs "$DIST"
run node tests/studio-ui.mjs "$DIST" baseline
run node tests/studio-ui.mjs "$DIST" keys
run node tests/studio-ui.mjs "$DIST" tokens
run node tests/studio-ui.mjs "$DIST" shell # Studio v2 L4: the docked shell
run node tests/studio-ui.mjs "$DIST" dock # Studio v2 L5: the dock's tables, lanes and Compare row
run node tests/studio-ui.mjs "$DIST" fields # Studio v2 L6: inspector controls, the tree's roles, undo and redo
run node tests/studio-ui.mjs "$DIST" state # Studio v2 L7: state round trips, links, baselines, the Phòng tập, Ctrl+K
run node tests/studio-ui.mjs "$DIST" viewport # Studio v2 L9: the canvas is the viewport cell, one resize a frame, ultra-wide
run node tests/studio-ui.mjs "$DIST" workspaces # Studio v3 W1: the seven workspaces, their contracts, Alt+1..7, old links
run node tests/studio-vfx.mjs "$DIST" # Studio v2 V1: effect sources
run node tests/studio-sfx.mjs "$DIST" # Studio v3 W5: the Thư viện SFX: every sound listed, measured twice the same, lazy, silent, nothing written
run node tests/vfx-library.mjs "$DIST" # Studio v2 V4: the reference card grid, its thumbnails, "Đặt vào cảnh", effect cost
run node tests/vfx-prism.mjs "$DIST" # Studio v2 V9: Bàn phối, three material samples, every room in turn, 1024 x 768
run node tests/studio-kit.mjs "$DIST"
run node tests/studio-workshops.mjs "$DIST" arena # Studio v2 A1: the test arenas
run node tests/studio-workshops.mjs "$DIST" character # Studio v2 A2: the book of characters, the rig modes, local models
run node tests/studio-workshops.mjs "$DIST" inspect # Studio v2 A3: clip rates, bone and foot-lock markers, quick attach
run node tests/studio-workshops.mjs "$DIST" skill # Studio v2 A4: layers, uProgress held, seed, speed curve, preset files
run node tests/studio-workshops.mjs "$DIST" qa # Studio v2 A5: hit-stop and shake, the Perf HUD, GPU memory, P, frame runs, the QA bundle
run node tools/studio/warm-audit.mjs
finish
