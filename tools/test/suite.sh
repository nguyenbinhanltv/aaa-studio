#!/usr/bin/env bash
# The full test gate: type-check, build into work/<name> (never dist/), run every game test on that
# build, then the Studio's interface baseline. Headless and muted.
#   bash tools/test/suite.sh <name> [build|nobuild] [--failed] [--only <text>]... [--keep]
# Takes over 10 minutes. Log: work/logs/<name>.log. Exits 1 if any part failed and lists the parts.
# Run it without a lock: each browser test queues for a test slot on its own (q, tools/test/queued.sh), so other
# runs go between them, and the tests that measure frame times take every slot (qx). Type-check, build, docs and
# the file checks need no slot.
# Each step runs through tools/test/step.mjs: its time goes on its "--- exit" line and in work/logs/<name>.times.tsv
# (start, kind, run s, wait s, exit, step), and a step over its time limit is stopped with its browsers (exit 124).
# Limits: STEP_TIMEOUT (default 900 s) and, for the frame-time steps, QX_TIMEOUT (default 1200 s); 0 means none.
# The failed steps are listed in work/logs/<name>.failed. --failed runs only those again, --only only the steps whose
# command contains the text (repeatable); both add to the log instead of starting it over. Pass nobuild with them to
# test the build already in work/<name>.
# Two builds: work/<name> with the projects this checkout has, and work/<name>-harbour with only harbour, the small
# package of tests/fixtures/projects that the Studio's own tests run on. A test that belongs to harbour goes to a copy
# of the checkout by itself (tests/lib/harbour.mjs); a tool goes there with $IN_HARBOUR (tools/test/harbour.mjs).
# When every step has passed, the builds the gate made are deleted (about 50 MB, and nothing else removes them); the
# reports and screenshots beside them stay. --keep leaves them, for a golden baseline or a look in the browser. A run
# with --only, or with nobuild and no --failed, never deletes a build.
set -u
cd "$(dirname "$0")/../.."
[ $# -ge 1 ] || { sed -n 2,20p "$0"; exit 2; }
NAME="$1"
shift
export DIST="work/$NAME"
HARBOUR="$DIST-harbour"
IN_HARBOUR="node tools/test/harbour.mjs"
MODE=build
case "${1:-}" in build | nobuild) MODE="$1"; shift ;; esac
ONLY=()
RERUN_FAILED=
KEEP=
while [ $# -gt 0 ]; do
  case "$1" in
    --failed) RERUN_FAILED=1 ;;
    --keep) KEEP=1 ;;
    --only) [ $# -ge 2 ] || { echo "suite.sh: --only needs a text" >&2; exit 2; }; ONLY+=("$2"); shift ;;
    *) echo "suite.sh: unknown argument $1" >&2; exit 2 ;;
  esac
  shift
done
set -- "$NAME" # the steps below name their outputs after $1
LOG="work/logs/$NAME.log"
TIMES="work/logs/$NAME.times.tsv"
FAILED_LIST="work/logs/$NAME.failed"
REC="work/logs/$NAME.step.json"
mkdir -p work/logs
PICK=()
if [ -n "$RERUN_FAILED" ]; then
  [ -s "$FAILED_LIST" ] || { echo "suite.sh: no failed steps recorded in $FAILED_LIST" >&2; exit 2; }
  while IFS= read -r line; do [ -n "$line" ] && PICK+=("$line"); done < "$FAILED_LIST" # no mapfile in macOS bash 3.2
fi
if [ -z "$RERUN_FAILED" ] && [ ${#ONLY[@]} = 0 ]; then
  : > "$LOG"
  printf 'start\tkind\trun_s\twait_s\texit\tstep\n' > "$TIMES"
else
  echo "=== rerun $(date '+%F %T'): ${RERUN_FAILED:+failed steps }${ONLY[*]:-}" | tee -a "$LOG"
  [ -f "$TIMES" ] || printf 'start\tkind\trun_s\twait_s\texit\tstep\n' > "$TIMES"
fi
FAILED=()
RAN=()
# wanted <label>: the step is in this run (every step, the failed ones, or those matching --only).
wanted() {
  local p
  [ -n "${ALWAYS:-}" ] && return 0
  if [ -n "$RERUN_FAILED" ]; then
    for p in "${PICK[@]}"; do [ "$p" = "$1" ] && return 0; done
    return 1
  fi
  [ ${#ONLY[@]} = 0 ] && return 0
  for p in "${ONLY[@]}"; do case "$1" in *"$p"*) return 0 ;; esac; done
  return 1
}
# macOS date has no %N and leaves a letter in the answer.
now_ms() {
  local t
  t=$(date +%s%3N)
  case "$t" in *[!0-9]*) node -p 'Date.now()' ;; *) echo "$t" ;; esac
}
# runl <label> <kind> <limit s> <command...>: the command is either the step itself or queued.sh around step.mjs.
runl() {
  local label="$1" kind="$2" limit="$3"
  shift 3
  wanted "$label" || return 0
  RAN+=("$label")
  echo "=== $label" | tee -a "$LOG"
  local t0 started
  t0=$(now_ms)
  started=$(date '+%F %T')
  rm -f "$REC"
  "$@" >> "$LOG" 2>&1
  local rc=$?
  local wall=$(($(now_ms) - t0)) ran
  ran=$(node -e 'try { process.stdout.write(String(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).ms)) } catch { process.stdout.write("") }' "$REC")
  [ -n "$ran" ] || ran=$wall
  local wait=$((wall > ran ? wall - ran : 0))
  [ "$kind" = run ] && wait=0 # no queue: the rest is starting node
  local secs
  secs=$(awk -v r="$ran" -v w="$wait" 'BEGIN { printf "%.1f\t%.1f", r / 1000, w / 1000 }')
  local note="run ${secs%%$'\t'*} s, wait ${secs##*$'\t'} s"
  [ $rc = 124 ] && note="timed out after $limit s; $note"
  echo "--- exit $rc ($note)" | tee -a "$LOG"
  printf '%s\t%s\t%s\t%s\t%s\n' "$started" "$kind" "$secs" "$rc" "$label" >> "$TIMES"
  [ $rc = 0 ] || FAILED+=("$label")
  return $rc
}
STEP="node tools/test/step.mjs --record $REC"
run() { runl "$*" run "${STEP_TIMEOUT:-900}" $STEP --timeout "${STEP_TIMEOUT:-900}" -- "$@"; }
q() { runl "$*" slot "${STEP_TIMEOUT:-900}" env LOCK_NAME="gate-${DIST#work/}" bash tools/test/queued.sh $STEP --timeout "${STEP_TIMEOUT:-900}" -- "$@"; }
qx() { runl "$*" exclusive "${QX_TIMEOUT:-1200}" env LOCK_EXCLUSIVE=1 LOCK_NAME="gate-${DIST#work/}" bash tools/test/queued.sh $STEP --timeout "${QX_TIMEOUT:-1200}" -- "$@"; }
# The verdict stays the last lines of the log (tools/studio/merge-batch.sh reads the list after "=== FAILED:").
# A rerun keeps the earlier failures it did not run again in the list, and reports on the whole list.
ran_now() { local r; for r in ${RAN[@]+"${RAN[@]}"}; do [ "$r" = "$1" ] && return 0; done; return 1; }
# Only what `vite build` writes, by name: the reports the steps left in $DIST stay.
clear_build() {
  [ -z "$KEEP" ] && [ ${#ONLY[@]} = 0 ] || return 0
  [ "$MODE" = build ] || [ -n "$RERUN_FAILED" ] || return 0
  local d
  for d in "$DIST" "$HARBOUR"; do rm -rf "$d/assets" "$d/projects" "$d/studio" "$d/index.html" "$d/editor.html"; done
  rmdir "$HARBOUR" 2> /dev/null
  echo "Deleted the builds in $DIST and $HARBOUR, kept their reports (--keep leaves the builds)" | tee -a "$LOG"
}
finish() {
  rm -f "$REC"
  local f
  if [ -n "$RERUN_FAILED" ] || [ ${#ONLY[@]} -gt 0 ]; then
    if [ -f "$FAILED_LIST" ]; then
      while IFS= read -r f; do
        [ -n "$f" ] || continue
        ran_now "$f" || FAILED+=("$f")
      done < "$FAILED_LIST"
    fi
  fi
  printf '%s\n' ${FAILED[@]+"${FAILED[@]}"} | sed '/^$/d' > "$FAILED_LIST"
  node tools/test/times.mjs "$NAME" --top 10 | tee -a "$LOG"
  if [ ${#FAILED[@]} = 0 ]; then
    clear_build
    echo "=== ALL PASSED" | tee -a "$LOG"
    exit 0
  fi
  echo "Run only the failed steps again: bash tools/test/suite.sh $NAME nobuild --failed" | tee -a "$LOG"
  echo "=== FAILED: ${#FAILED[@]}" | tee -a "$LOG"
  printf '  %s\n' "${FAILED[@]}" | tee -a "$LOG"
  exit 1
}
if [ "$MODE" = build ]; then
  ALWAYS=1 run npx tsc --noEmit
  ALWAYS=1 run npx tsc -p apps/host
  ALWAYS=1 run npx vite build --outDir "$DIST" --emptyOutDir || finish # nothing to test without a build
  ALWAYS=1 run $IN_HARBOUR npx vite build --outDir "$HARBOUR" --emptyOutDir || finish
fi
for d in "$DIST" "$HARBOUR"; do [ -f "$d/index.html" ] || { echo "no build in $d" | tee -a "$LOG"; exit 2; }; done
run $IN_HARBOUR npx tsc --noEmit # the package the tests run on, with the Studio around it
run node tools/test/docs.mjs
run node tools/test/layout.mjs
run node tools/test/project-boundary.mjs
run node tools/test/project-boundary.mjs --self-test # the seeded wrong import, Studio DOM use, project without combat, missing capability
q node tests/agent-guide.mjs # the pages for agents that use the Studio: their commands and scripts, run as printed, on harbour
q node tests/independent.mjs
q node tests/independent.mjs "$DIST"
q node tests/studio-one-shell.mjs "$HARBOUR" # U4.8: a project made in the Studio in the one docked shell, with nothing of the installed project
run node .agents/skills/studio-ui/scripts/check-ui.mjs # no colour outside tokens.css, in CSS or in TypeScript; the glossary's words
run node tools/test/studio-hooks.mjs --self-test # every hook a test uses is on the hooks page; no test looks for a class
run node tools/studio/skill-pointers.mjs # every skill has its pointer for Claude Code, with an English description, and the package in plugins/ the same text
run node tools/test/deadcode.mjs
run node tools/test/words.mjs # every t() has its Vietnamese, and no new Vietnamese text in the code
run $IN_HARBOUR node tools/test/projects.mjs # harbour: its manifest and its catalog; no project at all fails
run node tools/test/projects.mjs # per installed project: manifest, catalog, projects/<id>/tests
run node tests/project-server.mjs # the development server: its list of projects, its bridge to the store, a build with no project
q node tests/projects-matrix.mjs # copies with no project, the minimal fixture, alpha and beta: build, checks, editor, isolation
run node tests/avatar-workflow.mjs # Xưởng nhân vật A0: the kit's workflow as test data, against the plan and the kit's own code
run node tests/avatar-proportion.mjs # Xưởng nhân vật A5: step 4 Tỉ lệ's saved measurements and positions against the kit's own code
run node tests/api-calls.mjs # some 500 calls to the store's server and the Studio's answer as before, and as the table of addresses says (apps/api/routes); then every example of the API's pages
run npm --prefix apps test # the store's rules, its backups, saves at the same moment, the API's lists, what agents change and undo, its stream of saves, its refusals, the user's notes, the table of routes
run node tests/server-store.mjs # the same rules on PostgreSQL and SeaweedFS, two accounts, two servers at once; needs Docker
run node tests/hosted-store.mjs # the hosted Studio on both: an old store moved to an account, the same answers from two servers; needs Docker
q node tests/hosted-accounts.mjs # people sign in there by invitation: two accounts and every address, the limits, the pages in Chrome; needs Docker
q node tests/hosted-deliveries.mjs # a project that comes from the person's computer: ticket, their yes on the site, files, the end; needs Docker
q node tests/hosted-sending.mjs # a project from a Studio on this computer to that one, with the tool send_project: the first time, again, a stranger's ticket, a broken line; needs Docker
q node tests/hosted-programs.mjs # their programs: keys for the API, OAuth and the tools for agents, what a forger tries; needs Docker
q node tests/hosted-payment.mjs # Premium paid through payOS (a stand-in): too little, twice, too late, given back, forged; needs Docker
q node tests/hosted-sharing.mjs # a project shared there: a link to look, people who edit together, and everybody else at every address; needs Docker
run node tools/studio/api-doc.mjs # docs/reference/http-api.md and the pages beside it say what that table does
run node tests/mcp.mjs # the MCP server as an agent's program sees it: tools, answers, notes, private models, the API it starts, a clone without packages
run node tests/connect.mjs # connecting Claude Code and Codex once, and taking it back; the package in plugins/ installs in both
run node tools/studio/mcp-doc.mjs # docs/reference/mcp-tools.md says what its tools are
q node tests/project-registry.mjs # the one project registry: Vite, the API and the avatar routes give the same answer; a build with a wrong package stops
run node tests/project-session.mjs # a project's lifecycle and the workspaces its capabilities open
run node tests/e-sources.mjs # 14 seeded breaks of harbour's sources manifest are caught
run node tests/attachments.mjs # what a project puts in a character's hands
run node tests/e-vfx-shared.mjs # packages/vfx on its own, and the skill's old paths
q node tests/project.mjs "$HARBOUR"
run node tests/studio-effects-contract.mjs # the effects capability: a project's layers and rooms by its own names
run node tests/studio-shader-keys.mjs # the Shader tab's material keys stay with their material
q node tests/studio-render-hooks.mjs "$HARBOUR" # U4.1: one registry for the scene's render hooks, in the code and on the page
run node tests/studio-mount.mjs # U4.2: the parts of mount()
run node tests/studio-history.mjs # U4.4: undo and redo by scope
run node tests/vfx-follow.mjs # V7: effects that follow a move, on a rig whose blade and feet move by formula (Node)
q node tests/studio-vfx-hosts.mjs "$HARBOUR" # U4.3: the VFX player's two hosts, in the code and on the page
run node tests/project-extensions.mjs # a tool's part of a project's document, kept with and without the tool
q node tests/project-storage.mjs "$HARBOUR" # P6: browser data keyed by project, old data adopted once by the package that claims it
run node tests/project-rebase.mjs # U4.5: two windows' edits of one project joined field by field, and what counts as another view
q node tests/studio-agent.mjs "$HARBOUR" # AX6: a window the user opened to agents: the switch, Esc, silence, the marks of every command
q node tests/studio-ask.mjs "$HARBOUR" # AX9: Ask an agent: the text for each kind of place in both languages, a private model's id alone, the window by the keys
q node tests/studio-faults.mjs "$HARBOUR" # MC1, MC2: the motion check, on a figure whose arms go wrong where the test says: the stage as it was, since last time, meant, VRM, Mixamo and VRoid names, agents
q node projects/studio-demo/tests/browser/hiyuki-faults.mjs "$DIST" # MC1: HIYUKI's 47 places as a second calculation had them, none in a calm clip
q node tests/clip-versions.mjs "$HARBOUR" # CP3: a clip as it was, over or beside the one it is: one clock, what differs, notes, a file, a VRM
q node projects/studio-demo/tests/browser/hiyuki-versions.mjs "$DIST" # CP3: the same for a clip the fight's own rig plays, and the effects of its skill
q node tests/project-windows.mjs "$HARBOUR" # U4.5: closing with unsaved work, the notice in a second window, the question about one field changed twice
q node tests/project-lifecycle.mjs "$HARBOUR" # P6: public/ copies, lost save answer, API restart, 10 open/close rounds, memory
run node tests/vfxlib.mjs # Studio v2 V2: the library modules in packages/vfx/library, by the hashes they were sealed with
run node tests/vfx-vendor.mjs "$HARBOUR" # Studio v2 V3: the 100 reference effects, byte for byte, none in the build
run node tests/avatar-fbx.mjs # an FBX keeps its size: the unit the assemble step writes, no pictures in Node, 64-bit records
run node tests/avatar-engine.mjs # Charakuru A1: the engine in the repo: create, requests, the 9 kinds, remake, save, .charakit
run node tests/avatar-export.mjs # Round A6: the exported VRM opens in the Studio (three-vrm) and the kit (its validators); .charakit back in with the same sha256
run node tests/avatar-lod.mjs # the three levels of a finished character and their check table
run node tests/avatar-scripted.mjs # a character built by scripts, from the recipe to the review VRM (Blender; skipped without it)
run node tests/avatar-store.mjs # Xưởng nhân vật A2: per-project store, legacy import by copy, dev/preview/local API, SQLite index
run node tests/avatar-versions.mjs # Xưởng nhân vật A8: finished VRM versions on the local API and in SQLite, going back to an earlier one
run node tests/avatar-requests.mjs # Xưởng nhân vật A7: every state of an agent request on the real routes, a simulated agent (agent-session.mjs), time limit, errors
run node tests/avatar-sources.mjs # the three mesh sources: Tripo, the agent's scripts, the user's own FBX files
run $IN_HARBOUR node tools/studio/manifest-test.mjs # the tool that measures models, on files of its own and on harbour's
run node tools/studio/manifest.mjs --quiet # the installed project's models inside their budgets
q $IN_HARBOUR node tools/studio/contents.mjs "$HARBOUR" # projects/*/catalog/contents.json, the list the API gives of a project, is what the Studio shows
q node tools/studio/contents.mjs "$DIST" # the same for the installed project's
q node tests/vfx-job.mjs
q node tests/no-game.mjs "$HARBOUR"
run node tests/landing.mjs "$HARBOUR" files # The front page at `/`, one part a line: no picture, film, sound or model in it or its build, both languages
q node tests/landing.mjs "$HARBOUR" dev # its development server gives every file, the scene's among them
q node tests/landing.mjs "$HARBOUR" page # an address a language, the theme before the first paint, what loads and when, nothing moves, axe, the language kept
q node tests/landing.mjs "$HARBOUR" plain # every word without scripts, without WebGL and with WebGL in software
q node tests/landing.mjs "$HARBOUR" widths # 320 to 2560 px in both languages, played and still
q node tests/landing.mjs "$HARBOUR" story # every chapter's picture and words on a desktop and a phone, the budget of a frame
q node tests/landing.mjs "$HARBOUR" cuts # both sides of every cut
q node tests/landing.mjs "$HARBOUR" hands # the keyboard, the pause, every control, a lost WebGL context
q node tests/landing.mjs "$HARBOUR" places # the chapter somebody reads stays: links, reload, back, a turned phone, a lost card; words that are searched
q node tests/landing.mjs "$HARBOUR" still # reduced motion: one picture a chapter and no frame after them
q node tests/landing.mjs "$HARBOUR" flashes # no more than three flashes a second at any speed
q node tests/docs-site.mjs # The docs at /docs, built and served as on the server: links and anchors, both languages, texts for agents, widths, themes, axe, search
run node tests/docs-contracts.mjs # The JSON Schemas at /docs/schemas and the code that reads the same files refuse the same mistakes; the examples on the pages are valid
q node tests/hosted.mjs # The Studio on a server: the folder of its image, the public front page and the Studio behind its login
run node tests/host-copies.mjs # Its nightly copies brought to the user's machine, against a stand-in kubectl
q node tests/studio-boot.mjs "$HARBOUR" # Studio v3 B1: the frame at 0.5 s, the stepped loading screen, the error screen
q node projects/studio-demo/tests/browser/start.mjs "$DIST" # The demo's warm-up and cast on the loading screen, no trace of the old game, ?practice and ?qa
qx node tests/studio.mjs "$HARBOUR" # frame times
q node projects/studio-demo/tests/browser/moves.mjs "$DIST" # The construct's strikes and HIYUKI's moves: played, layered, the hit-stop probe
qx node tests/studio-lab.mjs "$HARBOUR" # frame times
q node projects/studio-demo/tests/browser/lab.mjs "$DIST" # The demo in the Lab: what a page loads, hidden materials, a take in So sánh, HIYUKI's walk
q node projects/studio-demo/tests/browser/practice.mjs "$DIST"
q $IN_HARBOUR node tools/studio/load-budget.mjs "$HARBOUR" # what the Studio itself loads
q node tools/studio/load-budget.mjs "$DIST" # and the pages of Studio Demo, against its own budget
q node tests/studio-ui.mjs "$HARBOUR" baseline
q node tests/studio-ui.mjs "$HARBOUR" keys
q node tests/studio-ui.mjs "$HARBOUR" tokens # the light theme
q node tests/studio-ui.mjs "$HARBOUR" tokens dark
q node tests/studio-ui.mjs "$HARBOUR" language # languages L1: the switch, the same frame after it, English without vi.json
q node tests/studio-ui.mjs "$HARBOUR" screens # languages L8: every screen in English and Vietnamese, no foreign or cut-off text
q node tests/studio-ui.mjs "$HARBOUR" screens dark
q node tests/studio-ui.mjs "$HARBOUR" search # one name typed six ways finds the same rows in every search box
q node tests/studio-ui.mjs "$HARBOUR" theme # UX2: first paint, the switch, following the computer
q node tests/studio-ui.mjs "$HARBOUR" shell # Studio v2 L4: the docked shell
q node tests/studio-ui.mjs "$HARBOUR" dock # Studio v2 L5: the dock's tables, lanes and Compare row
q node tests/studio-ui.mjs "$HARBOUR" fields # Studio v2 L6: inspector controls, the tree's roles, undo and redo
q node tests/studio-ui.mjs "$HARBOUR" state # Studio v2 L7: state round trips, links, baselines, Ctrl+K
q node tests/studio-ui.mjs "$HARBOUR" palette # U3.12: ranked matches, marks, recents, one row a target
q node tests/studio-ui.mjs "$HARBOUR" links # U1.6: portable stage mode, kept parameters, project in every link, item before ws
q node tests/studio-ui.mjs "$HARBOUR" viewport # Studio v2 L9: the canvas is the viewport cell, one resize a frame, ultra-wide
q node tests/studio-ui.mjs "$HARBOUR" workspaces # Studio v3 W1: the workspaces, their contracts, Alt+1..7, old links
q node tests/studio-ui.mjs "$HARBOUR" a11y # Studio v3 F2: axe on nine states, 0 serious or critical, no old English words
q node tests/studio-ui.mjs "$HARBOUR" a11y dark
q node tests/studio-ui.mjs "$HARBOUR" keyboard # Studio v3 F2: the main tasks by keyboard only, the key count, docs key table
q node tests/studio-ui.mjs "$HARBOUR" tasks # U1.4, U1.7: a long job locks the others and says so, the top bar's task, the hold's end
q node tests/studio-ui.mjs "$HARBOUR" errors # U1.1, U1.3: forced throws show error messages; the messages' live region, timers and axe
q node projects/studio-demo/tests/browser/studio-ui.mjs "$DIST" training # the Phòng tập: rail, contract, controls, HUD, live control and back
q node projects/studio-demo/tests/browser/studio-ui.mjs "$DIST" training-axe # axe there, on its four grounds and with the controls captured
q node projects/studio-demo/tests/browser/studio-ui.mjs "$DIST" training-axe dark
q node tools/studio/keys-doc.mjs "$DIST" # the key table of docs/studio/guide.md is the guide's, with the Phòng tập and the stages in it
q node projects/studio-demo/tests/browser/studio-ui.mjs "$DIST" clips # a boss's clips by the fight's clock, the agent on his and HIYUKI's, every button
q node projects/studio-demo/tests/browser/studio-ui.mjs "$DIST" screens # the Phòng tập, HIYUKI's tools and Huyết Hoa in both languages
q node tests/studio-notes.mjs "$HARBOUR" # U1.5: notes read again while shown, agent fixes told, cards by keyboard, discard asks, offline pictures in IndexedDB
qx node tests/studio-vfx.mjs "$HARBOUR" # Studio v2 V1: effect sources
qx node projects/studio-demo/tests/browser/effect-sources.mjs "$DIST" # HIYUKI's clips and the construct's strikes as sources, step 20 on a take, ?qa without room code
q node tests/studio-sfx.mjs "$HARBOUR" # Studio v3 W5: the Thư viện SFX: every sound listed, measured twice the same, lazy, silent, nothing written
q node projects/studio-demo/tests/browser/sound-library.mjs "$DIST" # its registry, Foley bank and cues as rows, its four volumes, a bank that does not come
q node tests/studio-video.mjs "$HARBOUR" # VD1: a clip as an MP4: every frame, the stage's pictures, the size said before, Stop, 18 s; VD3: its sound
q node projects/studio-demo/tests/browser/hiyuki-video.mjs "$DIST" # VD1, VD3: a fight and a held move are not filmed; a move's own floor, sky and recorded track
q node tests/timeline-effects.mjs "$HARBOUR" # TL2: effects as rows of the timeline: drag, keys, undo, the real rate of a saved model
q node tests/timeline-sounds.mjs "$HARBOUR" # TL3: sounds on frames of a clip: their start against its clock at three speeds, mute, hold, rows, library, kept
q node tests/studio-reference.mjs "$HARBOUR" # CP1, CP2: a reference video kept with a clip, and beside the stage for an agent
q node tests/vfx-library.mjs "$HARBOUR" # Studio v2 V4: the reference card grid, its thumbnails, "Đặt vào cảnh", effect cost; U1.2: blocked chunks, fast picks
q node projects/studio-demo/tests/browser/effects-place.mjs "$DIST" # the pictures of its rooms, an effect at HIYUKI's grip and at the blade of the fight
q node tests/vfx-prism.mjs "$HARBOUR" # Studio v2 V9: Bàn phối, three material samples, every room in turn, 1024 x 768
q node tests/studio-kit.mjs "$HARBOUR"
q node tests/studio-workshops.mjs "$HARBOUR" arena # Studio v2 A1: the test arenas
q node projects/studio-demo/tests/browser/arenas.mjs "$DIST" # Sân thủy mặc, the backdrops, the fight HUD
q node tests/studio-stagekit.mjs "$HARBOUR" # Studio v3 N1: the shared stage, the same backdrop for every item, Sáng and Tối; N3: the VFX library's room; audit rows 11, 18: every VFX room through look
q node projects/studio-demo/tests/browser/stagekit.mjs "$DIST" # its old arena and test backdrops, the library's room beside the main scene, Huyết Hoa
q node tests/studio-avatar-dev.mjs # Round A9: Xưởng nhân vật on the dev server's real routes: list, pick, source saved, leave, guard, engine unchanged
q node tests/studio-guard.mjs # Charakuru A1: the Studio endpoints refuse a foreign Origin, Host or form POST
q node tests/studio-avatar.mjs "$HARBOUR" # Round A3: Xưởng nhân vật on the mock API: shell, steps, one WebGL context, memory, browser, requests, undo, poll
q node tests/studio-avatar-step4.mjs "$HARBOUR" # Round A5: step 4 Tỉ lệ on the mock: gizmo by mouse, numbers, guides, undo, read-only, a11y, one WebGL context, memory
q node tests/studio-avatar-steps13.mjs "$HARBOUR" # Round A4: steps 1-3 (Nguồn, Ảnh, Kiểm mesh) on the mock API and its sample data: upload, marks, requests, meshes, GPU, idle, axe
q node tests/studio-avatar-steps57.mjs "$HARBOUR" # Round A6: steps 5-7 and Đã xong on the mock: VRM on stage, rig test, expressions, gaze range saved and undone, motions, memory
q node tests/studio-avatar-project.mjs "$HARBOUR" # Round A8: a character finished in the workshop opens in Nhân vật and Hoạt ảnh; versions 1 and 2, going back to 1; U2.7 one VRM look
q node tests/studio-project-models.mjs "$HARBOUR" pictures # the models' pictures, drawn once and shown by every browser
q node tests/studio-project-models.mjs "$HARBOUR" versions # their versions: look, compare, go back; put back, delete for good
q node tests/studio-project-models.mjs "$HARBOUR" rights # their rights: only here at first, what sharing asks for, a file that forbids it, a file replaced meanwhile
q node tests/studio-project-models.mjs "$HARBOUR" list # one list: the workshop's finished characters beside them, narrowed by rights, and what uses a model
q node tests/studio-project-models.mjs "$HARBOUR" stage # U2.3, U2.6: models saved through Tài nguyên are tree items after a reload; a VRM's walk, a GLB's own clips in Hoạt ảnh
q node tests/studio-project-models.mjs "$HARBOUR" deleted # the model on stage deleted and saved: nothing unsaved is left, and the project opens again without a message
q node tests/studio-avatar-requests.mjs "$HARBOUR" # Round A7: the request dialog, lock, progress, stop, fail, time limit, free request with the view's picture, error words, on the real routes with a simulated agent
q node tests/studio-undo.mjs "$HARBOUR" # U4.4: scoped undo: Ctrl+Z in Nhân vật cannot undo a workshop field, notices, workspace steps across items, per-character steps, redo per scope
q node tests/studio-avatar-client.mjs "$HARBOUR" # U4.9: the one /avatars client: every error code in Vietnamese words (no code, status or English in a toast), single-flight polling, abort on leave
q node tests/studio-workshops.mjs "$HARBOUR" character # Studio v2 A2: the book of characters, the rig modes, local models
q node tests/studio-character.mjs "$HARBOUR" # Studio v3 W2: Nhân vật: every item's model, triangles, bones, textures; Vật liệu, LOD, labels
q node projects/studio-demo/tests/browser/items.mjs "$DIST" # The demo's figures on stage as their files have them, a file that is missing, the Phòng tập
q node tests/studio-workshops.mjs "$HARBOUR" inspect # Studio v2 A3: clip rates, bone and foot-lock markers, quick attach
q node tests/studio-workshops.mjs "$HARBOUR" skill # Studio v2 A4: layers, uProgress held, seed, speed curve, preset files
qx node tests/studio-workshops.mjs "$HARBOUR" qa # Studio v2 A5: hit-stop and shake, the Perf HUD, GPU memory, P, frame runs, the QA bundle
q node tests/studio-sweep.mjs "$HARBOUR" strict boot ui items commands controls dev --out "work/logs/$1-sweep.json" # Studio v3 S0, blocking since F1: every target, layer, item, command and choice, the controls inside the panels, the dev server
q node projects/studio-demo/tests/browser/sweep.mjs "$DIST" strict boot ui items commands controls dev --out "work/logs/$1-sweep-demo.json" # the same over the demo
finish
