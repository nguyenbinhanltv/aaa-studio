#!/usr/bin/env bash
# The full test gate: type-check, build into work/<name> (never dist/), run every game test on that
# build, then the Studio's interface baseline. Headless and muted.
#   bash tools/test/suite.sh <name> [build|nobuild]
# Takes over 10 minutes. Log: work/logs/<name>.log. Exits 1 if any part failed and lists the parts.
# Run it without a lock: each browser test queues for a test slot on its own (q, tools/test/queued.sh), so other
# runs go between them, and the tests that measure frame times take every slot (qx). Type-check, build, docs and
# the file checks need no slot.
set -u
cd "$(dirname "$0")/../.."
[ $# -ge 1 ] || { sed -n 2,6p "$0"; exit 2; }
export DIST="work/$1"
MODE="${2:-build}"
LOG="work/logs/$1.log"
mkdir -p work/logs
: > "$LOG"
FAILED=()
runl() {
  local label="$1"
  shift
  echo "=== $label" | tee -a "$LOG"
  "$@" >> "$LOG" 2>&1
  local rc=$?
  echo "--- exit $rc" | tee -a "$LOG"
  [ $rc = 0 ] || FAILED+=("$label")
  return $rc
}
run() { runl "$*" "$@"; }
q() { runl "$*" env LOCK_NAME="gate-${DIST#work/}" bash tools/test/queued.sh "$@"; }
qx() { runl "$*" env LOCK_EXCLUSIVE=1 LOCK_NAME="gate-${DIST#work/}" bash tools/test/queued.sh "$@"; }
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
run node tools/test/layout.mjs
run node tools/test/deadcode.mjs
run node tools/studio/project-catalog.mjs
run node tests/project-server.mjs
run node tests/avatar-workflow.mjs # Xưởng nhân vật A0: the kit's workflow as test data, against the plan and the kit's own code
run node tests/avatar-proportion.mjs # Xưởng nhân vật A5: step 4 Tỉ lệ's saved measurements and positions against the kit's own code
q node tests/project.mjs "$DIST"
q node tests/project-storage.mjs "$DIST" # P6: browser data keyed by project, old data adopted into studio-demo once
q node tests/project-lifecycle.mjs "$DIST" # P6: public/ copies, lost save answer, API restart, 10 open/close rounds, memory
run node tests/vfxlib.mjs # Studio v2 V2: the library modules in packages/vfx/library
run node tests/vfx-vendor.mjs "$DIST" # Studio v2 V3: the 98 reference effects, byte for byte, none in the build
run node tests/combat-assets.mjs
run node tests/huyet-hoa.mjs
run node tests/avatar-engine.mjs # Charakuru A1: the engine in the repo: create, requests, the 9 kinds, remake, save, .charakit
run node tests/avatar-export.mjs # Round A6: the exported VRM opens in the Studio (three-vrm) and the kit (its validators); .charakit back in with the same sha256
run node tests/avatar-store.mjs # Xưởng nhân vật A2: per-project store, legacy import by copy, dev/preview/local API, SQLite index
run node tools/studio/manifest-test.mjs
run node tools/studio/manifest.mjs --quiet
q node tests/vfx-job.mjs
q node tests/no-game.mjs
q node tests/studio-boot.mjs "$DIST" # Studio v3 B1: the frame at 0.5 s, the stepped loading screen, the error screen
qx node tests/team.mjs # frame times
qx node tests/studio.mjs # frame times
qx node tests/studio-lab.mjs # frame times
q node tests/practice.mjs
q node tools/studio/load-budget.mjs "$DIST"
q node tests/studio-ui.mjs "$DIST" baseline
q node tests/studio-ui.mjs "$DIST" keys
q node tests/studio-ui.mjs "$DIST" tokens
q node tests/studio-ui.mjs "$DIST" shell # Studio v2 L4: the docked shell
q node tests/studio-ui.mjs "$DIST" dock # Studio v2 L5: the dock's tables, lanes and Compare row
q node tests/studio-ui.mjs "$DIST" fields # Studio v2 L6: inspector controls, the tree's roles, undo and redo
q node tests/studio-ui.mjs "$DIST" state # Studio v2 L7: state round trips, links, baselines, the Phòng tập, Ctrl+K
q node tests/studio-ui.mjs "$DIST" viewport # Studio v2 L9: the canvas is the viewport cell, one resize a frame, ultra-wide
q node tests/studio-ui.mjs "$DIST" workspaces # Studio v3 W1: the seven workspaces, their contracts, Alt+1..7, old links
q node tests/studio-ui.mjs "$DIST" a11y # Studio v3 F2: axe on 11 states, 0 serious or critical, no old English words
q node tests/studio-ui.mjs "$DIST" keyboard # Studio v3 F2: the main tasks by keyboard only, the key count, docs key table
qx node tests/studio-vfx.mjs "$DIST" # Studio v2 V1: effect sources
q node tests/studio-sfx.mjs "$DIST" # Studio v3 W5: the Thư viện SFX: every sound listed, measured twice the same, lazy, silent, nothing written
q node tests/vfx-library.mjs "$DIST" # Studio v2 V4: the reference card grid, its thumbnails, "Đặt vào cảnh", effect cost
q node tests/vfx-prism.mjs "$DIST" # Studio v2 V9: Bàn phối, three material samples, every room in turn, 1024 x 768
q node tests/studio-kit.mjs "$DIST"
q node tests/studio-workshops.mjs "$DIST" arena # Studio v2 A1: the test arenas
q node tests/studio-stagekit.mjs "$DIST" # Studio v3 N1: the shared stage, the same backdrop for every item, Sáng and Tối; N3: the VFX library's room; audit rows 11, 18: every VFX room through look
q node tests/studio-stagekit-vrm.mjs # Studio v3 N3: the old VRM workshop's (vrm.legacy) 3D view on the stage (dev server, the avatar engine in the repo)
q node tests/studio-charakuru.mjs # Charakuru A1: the old workshop on the repo engine, temp data folder
q node tests/studio-guard.mjs # Charakuru A1: the Studio endpoints refuse a foreign Origin, Host or form POST
q node tests/studio-avatar.mjs "$DIST" # Round A3: Xưởng nhân vật on the mock API: shell, steps, one WebGL context, memory, browser, requests, undo, poll
q node tests/studio-avatar-step4.mjs "$DIST" # Round A5: step 4 Tỉ lệ on the mock: gizmo by mouse, numbers, guides, undo, read-only, a11y, one WebGL context, memory
q node tests/studio-avatar-steps13.mjs "$DIST" # Round A4: steps 1-3 (Nguồn, Ảnh, Kiểm mesh) on the mock API and its sample data: upload, marks, requests, meshes, GPU, idle, axe
q node tests/studio-avatar-steps57.mjs "$DIST" # Round A6: steps 5-7 and Đã xong on the mock: VRM on stage, rig test, expressions, gaze range saved and undone, motions, memory
q node tests/studio-workshops.mjs "$DIST" character # Studio v2 A2: the book of characters, the rig modes, local models
q node tests/studio-character.mjs "$DIST" # Studio v3 W2: Nhân vật: every item's model, triangles, bones, textures; Vật liệu, LOD, labels
q node tests/studio-workshops.mjs "$DIST" inspect # Studio v2 A3: clip rates, bone and foot-lock markers, quick attach
q node tests/studio-workshops.mjs "$DIST" skill # Studio v2 A4: layers, uProgress held, seed, speed curve, preset files
qx node tests/studio-workshops.mjs "$DIST" qa # Studio v2 A5: hit-stop and shake, the Perf HUD, GPU memory, P, frame runs, the QA bundle
q node tools/studio/warm-audit.mjs
q node tests/studio-sweep.mjs "$DIST" strict boot ui items commands dev --out "work/logs/$1-sweep.json" # Studio v3 S0, blocking since F1: every target, layer, item, command and choice, the dev server
finish
