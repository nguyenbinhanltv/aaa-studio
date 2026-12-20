#!/usr/bin/env bash
# Run a command in one of the test slots, first come first served.
#   bash tools/test/queued.sh <command...>
#   LOCK_EXCLUSIVE=1 bash tools/test/queued.sh <command...>   every slot: frame-time measurements
# PERF_SLOTS slots (default 6, at most 8). Slot 0 is work/.perf-lock, the file tools/test/locked.sh takes, so a
# locked.sh run holds slot 0; slot 1 is work/.perf-lock-b, slot 2 work/.perf-lock-c, and so on. Slots 0 to 2 are
# always open; a higher slot is taken only while the machine has PERF_MIN_FREE_MB (default 4000) of free memory, so
# a crowded machine falls back to three runs at once. Waiters take a ticket in work/.perf-queue/ and the oldest
# PERF_SLOTS tickets may take a free slot. An exclusive waiter tries only when it
# is the oldest, and keeps each slot that frees until it has them all; nobody behind it takes a slot meanwhile. Tickets of waiters that died are dropped.
# The command gets PERF_SLOT (0, 1, ...) and loads tests/lib/slot-ports.mjs into every Node process, which gives
# each slot from 1 up its own ports above 20000, so two runs of the same test do not collide. Runs share the GPU:
# frame times are fair only under LOCK_EXCLUSIVE. Hold a slot only for browser tests and measurements, not tsc,
# deadcode, docs or builds, and queue each test on its own rather than a long script.
# The command runs in the caller's folder, so a worktree may call this script by the main checkout's path; the
# slots live in the script's own checkout (in a worktree, work/ links to the main checkout's).
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
N="${PERF_SLOTS:-6}"
MINFREE="${PERF_MIN_FREE_MB:-4000}"
SLOTS=("$ROOT/work/.perf-lock")
for l in b c d e f g h; do SLOTS+=("$ROOT/work/.perf-lock-$l"); done
[ "$N" -ge 1 ] && [ "$N" -le ${#SLOTS[@]} ] || { echo "queued.sh: PERF_SLOTS must be 1 to ${#SLOTS[@]}" >&2; exit 2; }
MSG="${LOCK_NAME:-test} $$ $(date '+%F %T')"
Q="$ROOT/work/.perf-queue"
mkdir -p "$Q"
TICKET="$Q/$(date +%s%N)-$$"
echo "${LOCK_EXCLUSIVE:+exclusive }$MSG" > "$TICKET"
HELD=()
cleanup() {
  rm -f "$TICKET"
  for s in "${HELD[@]}"; do [ "$(cat "$s" 2>/dev/null)" = "$MSG" ] && rm -f "$s"; done
}
trap cleanup EXIT
trap 'exit 130' INT TERM
take() { ( set -o noclobber; echo "$MSG" > "${SLOTS[$1]}" ) 2>/dev/null && HELD+=("${SLOTS[$1]}"); }
# True while an exclusive waiter is ahead in the queue: it is gathering slots, so let it have them.
exclusive_ahead() {
  local f
  for f in $(ls "$Q" 2>/dev/null | sort); do
    [ "$f" = "${TICKET##*/}" ] && return 1
    grep -q '^exclusive ' "$Q/$f" 2>/dev/null && return 0
  done
  return 1
}
# Free memory in MB (Git Bash and Linux have /proc/meminfo; elsewhere report plenty).
free_mb() { awk '/^MemFree:/ { print int($2 / 1024); f = 1 } END { if (!f) print 999999 }' /proc/meminfo 2>/dev/null || echo 999999; }
mine() { [ "$(cat "${SLOTS[$1]}" 2>/dev/null)" = "$MSG" ]; }
SLOT=
while :; do
  # Drop tickets whose waiter is gone (killed without its trap running).
  for f in "$Q"/*; do
    [ -e "$f" ] || continue
    pid="${f##*-}"
    kill -0 "$pid" 2>/dev/null || rm -f "$f"
  done
  rank=$(ls "$Q" 2>/dev/null | sort | grep -n -x -F "${TICKET##*/}" | cut -d: -f1)
  if [ -n "${LOCK_EXCLUSIVE:-}" ]; then
    if [ "$rank" = 1 ]; then
      all=1
      for ((i = 0; i < N; i++)); do mine $i || take $i || all=; done
      [ -n "$all" ] && { SLOT=0; break; }
    fi
  elif [ -n "$rank" ] && [ "$rank" -le "$N" ] && ! exclusive_ahead; then
    for ((i = 0; i < N; i++)); do
      [ $i -ge 3 ] && [ "$(free_mb)" -lt "$MINFREE" ] && break
      take $i && { SLOT=$i; break 2; }
    done
  fi
  sleep 2
done
# Holding a slot: leave the queue so the next waiter moves up.
rm -f "$TICKET"
export PERF_SLOT="$SLOT"
HERE="$(cd "$ROOT" && { pwd -W 2>/dev/null || pwd; })"
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--import=file:///${HERE#/}/tests/lib/slot-ports.mjs"
"$@"
