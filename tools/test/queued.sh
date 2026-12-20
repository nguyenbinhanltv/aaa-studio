#!/usr/bin/env bash
# Run a command while holding work/.perf-lock, first come first served.
#   bash tools/test/queued.sh <command...>
# Same lock file as tools/test/locked.sh, so the two exclude each other. locked.sh retries every 5 s and whoever
# tries at the right moment wins (waits of over an hour were seen on 2026-12-20); this one takes a ticket in
# work/.perf-queue/ and only tries the lock while its ticket is the oldest. Tickets of waiters that died are
# dropped. Hold the lock only for what needs it: browser tests and measurements, not tsc, deadcode, docs or builds.
# The command runs in the caller's folder, so a worktree may call this script by the main checkout's path; the
# lock lives in the script's own checkout (in a worktree, work/ links to the main checkout's, so it is the same).
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOCK="$ROOT/work/.perf-lock"
MSG="${LOCK_NAME:-test} $$ $(date '+%F %T')"
Q="$ROOT/work/.perf-queue"
mkdir -p "$Q"
TICKET="$Q/$(date +%s%N)-$$"
echo "$MSG" > "$TICKET"
cleanup() {
  rm -f "$TICKET"
  [ "$(cat "$LOCK" 2>/dev/null)" = "$MSG" ] && rm -f "$LOCK"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
while :; do
  # Drop tickets whose waiter is gone (killed without its trap running).
  for f in "$Q"/*; do
    [ -e "$f" ] || continue
    pid="${f##*-}"
    kill -0 "$pid" 2>/dev/null || rm -f "$f"
  done
  head="$(ls "$Q" 2>/dev/null | sort | head -n 1)"
  if [ "$head" = "${TICKET##*/}" ] && ( set -o noclobber; echo "$MSG" > "$LOCK" ) 2>/dev/null; then
    break
  fi
  sleep 2
done
# Holding the lock: leave the queue so the next waiter becomes the head.
rm -f "$TICKET"
"$@"
