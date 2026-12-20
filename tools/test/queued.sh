#!/usr/bin/env bash
# Run a command while holding one of the two test slots, first come first served.
#   bash tools/test/queued.sh <command...>
#   LOCK_EXCLUSIVE=1 bash tools/test/queued.sh <command...>   both slots: full gates and frame-time measurements
# Slot A is work/.perf-lock, the file tools/test/locked.sh takes, so a locked.sh run holds slot A; slot B is
# work/.perf-lock-b. locked.sh retries every 5 s and whoever tries at the right moment wins (waits of over an hour
# were seen on 2026-12-20); here waiters take a ticket in work/.perf-queue/ and the two oldest tickets may take a
# free slot. An exclusive waiter tries only when it is the oldest, and keeps the first slot that frees while it
# waits for the other. Tickets of waiters that died are dropped. Two runs at once share the GPU: frame times are only fair under LOCK_EXCLUSIVE.
# A test that starts its server with strictPort fails with "port ... in use" when the same test runs in the other
# slot at that moment: run it again. Hold a slot only for browser tests and measurements, not tsc, deadcode, docs
# or builds. The command runs in the caller's folder, so a worktree may call this script by the main checkout's
# path; the slots live in the script's own checkout (in a worktree, work/ links to the main checkout's).
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
A="$ROOT/work/.perf-lock"
B="$ROOT/work/.perf-lock-b"
MSG="${LOCK_NAME:-test} $$ $(date '+%F %T')"
Q="$ROOT/work/.perf-queue"
mkdir -p "$Q"
TICKET="$Q/$(date +%s%N)-$$"
echo "$MSG" > "$TICKET"
HELD=()
GOT_A=
GOT_B=
cleanup() {
  rm -f "$TICKET"
  for s in "${HELD[@]}"; do [ "$(cat "$s" 2>/dev/null)" = "$MSG" ] && rm -f "$s"; done
}
trap cleanup EXIT
trap 'exit 130' INT TERM
take() { ( set -o noclobber; echo "$MSG" > "$1" ) 2>/dev/null && HELD+=("$1"); }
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
      # Keep whichever slot frees first, so later waiters cannot take it before both are ours.
      [ -z "$GOT_A" ] && take "$A" && GOT_A=1
      [ -z "$GOT_B" ] && take "$B" && GOT_B=1
      [ -n "$GOT_A" ] && [ -n "$GOT_B" ] && break
    fi
  elif [ "$rank" = 1 ] || [ "$rank" = 2 ]; then
    take "$A" && break
    take "$B" && break
  fi
  sleep 2
done
# Holding a slot: leave the queue so the next waiter moves up.
rm -f "$TICKET"
"$@"
