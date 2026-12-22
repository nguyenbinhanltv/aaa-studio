#!/usr/bin/env bash
# Run a command in one of the test slots, first come first served.
#   bash tools/test/queued.sh <command...>
#   LOCK_EXCLUSIVE=1 bash tools/test/queued.sh <command...>   every slot: frame-time measurements
# PERF_SLOTS slots (default 6, at most 8). Slot 0 is work/.perf-lock, the file tools/test/locked.sh takes, so a
# locked.sh run holds slot 0; slot 1 is work/.perf-lock-b, slot 2 work/.perf-lock-c, and so on. Slots 0 to 2 are
# always open; a higher slot is taken only while the machine has PERF_MIN_FREE_MB (default 4000) of free memory, so
# a crowded machine falls back to three runs at once. Waiters take a ticket in work/.perf-queue/ and the oldest
# PERF_SLOTS tickets may take a free slot. An exclusive waiter tries only when it
# is the oldest, and keeps each slot that frees until it has them all; nobody behind it takes a slot meanwhile.
# A slot whose holder process is gone is freed by the next waiter. Tickets of waiters that died are dropped.
# The command gets PERF_SLOT (0, 1, ...) and loads tests/lib/slot-ports.mjs into every Node process, which gives
# each slot from 1 up its own ports above 20000, so two runs of the same test do not collide. Runs share the GPU:
# frame times are fair only under LOCK_EXCLUSIVE. Hold a slot only for browser tests and measurements, not tsc,
# deadcode, docs or builds, and queue each test on its own rather than a long script.
# The command runs in the caller's folder, so a worktree may call this script by the main checkout's path; the
# slots live in the primary worktree even when the current checkout keeps its own build directory.
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
MAIN_WORKTREE="$(git -C "$ROOT" worktree list --porcelain 2>/dev/null | sed -n '1s/^worktree //p')"
SHARED="${MAIN_WORKTREE:-$ROOT}/work"
N="${PERF_SLOTS:-6}"
MINFREE="${PERF_MIN_FREE_MB:-4000}"
SLOTS=("$SHARED/.perf-lock")
for l in b c d e f g h; do SLOTS+=("$SHARED/.perf-lock-$l"); done
[ "$N" -ge 1 ] && [ "$N" -le ${#SLOTS[@]} ] || { echo "queued.sh: PERF_SLOTS must be 1 to ${#SLOTS[@]}" >&2; exit 2; }
MSG="${LOCK_NAME:-test} $$ $(date '+%F %T')"
Q="$SHARED/.perf-queue"
mkdir -p "$Q"
NOW="$(date +%s%N)"
case "$NOW" in *[!0-9]*) NOW="$(node -p 'Date.now() + "000000"')" ;; esac # macOS date has no %N
TICKET="$Q/$NOW-$$"
echo "v2 ${LOCK_EXCLUSIVE:+exclusive }$MSG" > "$TICKET"
HELD=()
cleanup() {
  rm -f "$TICKET"
  for s in "${HELD[@]}"; do [ "$(cat "$s" 2>/dev/null)" = "$MSG" ] && rm -f "$s"; done
}
trap cleanup EXIT
trap 'exit 130' INT TERM
take() { ( set -o noclobber; echo "$MSG" > "${SLOTS[$1]}" ) 2>/dev/null && HELD+=("${SLOTS[$1]}"); }
# Tickets start "v2" since slots 3 and up exist; a waiter started by an older copy of this script (no "v2") only
# knows slots 0 to 2. For slot 0 to 2 a waiter counts every ticket ahead of it; for slot 3 and up only the "v2"
# ones, since the others will never take those slots.
# rank_in <all|v2>: my place among those tickets. exclusive_ahead <all|v2>: an exclusive waiter among them is ahead
# of me, gathering slots, so let it have them.
ahead() {
  if [ "$1" = all ]; then ls "$Q" 2>/dev/null; else grep -l '^v2 ' "$Q"/* 2>/dev/null | sed 's#.*/##'; fi |
    awk -v me="${TICKET##*/}" '$0 < me'
}
rank_in() { echo $(( $(ahead "$1" | wc -l) + 1 )); }
exclusive_ahead() {
  local pat='^(v2 )?exclusive '
  [ "$1" = v2 ] && pat='^v2 exclusive '
  [ -n "$(grep -lE "$pat" "$Q"/* 2>/dev/null | sed 's#.*/##' | awk -v me="${TICKET##*/}" '$0 < me')" ]
}
# Free memory in MB: /proc/meminfo in Git Bash and on Linux; the system's own free share on macOS; elsewhere plenty.
free_mb() {
  local level
  if level=$(sysctl -n kern.memorystatus_level 2>/dev/null) && [ -n "$level" ]; then
    echo $((level * ($(sysctl -n hw.memsize) / 1048576) / 100))
    return
  fi
  awk '/^MemFree:/ { print int($2 / 1024); f = 1 } END { if (!f) print 999999 }' /proc/meminfo 2>/dev/null || echo 999999
}
mine() { [ "$(cat "${SLOTS[$1]}" 2>/dev/null)" = "$MSG" ]; }
SLOT=
while :; do
  # Drop tickets whose waiter is gone (killed without its trap running).
  for f in "$Q"/*; do
    [ -e "$f" ] || continue
    pid="${f##*-}"
    kill -0 "$pid" 2>/dev/null || rm -f "$f"
  done
  # Free slots whose holder is gone (killed hard, so its trap never ran). The second word of a slot is the holder's
  # pid: a Git Bash pid from this script or locked.sh, or a Windows pid from the Studio's capture (studio-vfx).
  for s in "${SLOTS[@]}"; do
    held="$(cat "$s" 2>/dev/null)" || continue
    pid="$(echo "$held" | awk '{ print $2 }')"
    case "$pid" in '' | *[!0-9]*) continue ;; esac
    [ "$pid" = $$ ] && continue
    kill -0 "$pid" 2>/dev/null && continue
    ps -W 2>/dev/null | awk -v p="$pid" 'NR > 1 && ($1 == p || $4 == p) { f = 1 } END { exit !f }' && continue
    [ "$(cat "$s" 2>/dev/null)" = "$held" ] && rm -f "$s" && echo "queued.sh: freed $(basename "$s"), its holder ($held) is gone" >&2
  done
  rank=$(ls "$Q" 2>/dev/null | sort | grep -n -x -F "${TICKET##*/}" | cut -d: -f1)
  if [ -n "${LOCK_EXCLUSIVE:-}" ]; then
    if [ "$rank" = 1 ]; then
      all=1
      for ((i = 0; i < N; i++)); do mine $i || take $i || all=; done
      [ -n "$all" ] && { SLOT=0; break; }
    fi
  else
    if [ "$(rank_in all)" -le "$N" ] && ! exclusive_ahead all; then
      for ((i = 0; i < 3 && i < N; i++)); do take $i && { SLOT=$i; break 2; }; done
    fi
    if [ $N -gt 3 ] && [ "$(rank_in v2)" -le "$N" ] && ! exclusive_ahead v2 && [ "$(free_mb)" -ge "$MINFREE" ]; then
      for ((i = 3; i < N; i++)); do take $i && { SLOT=$i; break 2; }; done
    fi
  fi
  sleep 2
done
# Holding a slot: leave the queue so the next waiter moves up.
rm -f "$TICKET"
export PERF_SLOT="$SLOT"
HERE="$(cd "$ROOT" && { pwd -W 2>/dev/null || pwd; })"
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--import=file:///${HERE#/}/tests/lib/slot-ports.mjs"
"$@"
