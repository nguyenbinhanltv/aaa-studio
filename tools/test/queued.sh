#!/usr/bin/env bash
# Run a command while holding work/.perf-lock, first come first served.
#   bash tools/test/queued.sh <command...>
# Same lock file as tools/test/locked.sh, so the two exclude each other. locked.sh retries every 5 s and whoever
# tries at the right moment wins (waits of over an hour were seen on 2026-12-20); this one takes a ticket in
# work/.perf-queue/ and only tries the lock while its ticket is the oldest. Tickets of waiters that died are
# dropped. Hold the lock only for what needs it: browser tests and measurements, not tsc, deadcode, docs or builds.
cd "$(dirname "$0")/../.."
MSG="${LOCK_NAME:-test} $$ $(date '+%F %T')"
Q=work/.perf-queue
mkdir -p "$Q"
TICKET="$Q/$(date +%s%N)-$$"
echo "$MSG" > "$TICKET"
cleanup() {
  rm -f "$TICKET"
  [ "$(cat work/.perf-lock 2>/dev/null)" = "$MSG" ] && rm -f work/.perf-lock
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
  if [ "$head" = "${TICKET##*/}" ] && ( set -o noclobber; echo "$MSG" > work/.perf-lock ) 2>/dev/null; then
    break
  fi
  sleep 2
done
# Holding the lock: leave the queue so the next waiter becomes the head.
rm -f "$TICKET"
"$@"
