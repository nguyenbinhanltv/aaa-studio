#!/usr/bin/env bash
# Run a command while holding work/.perf-lock (waits for any other holder).
#   bash tools/test/locked.sh <command...>
cd "$(dirname "$0")/../.."
MSG="${LOCK_NAME:-test} $$ $(date '+%F %T')"
until ( set -o noclobber; echo "$MSG" > work/.perf-lock ) 2>/dev/null; do sleep 5; done
# Remove the lock only if it is still ours.
trap '[ "$(cat work/.perf-lock 2>/dev/null)" = "$MSG" ] && rm -f work/.perf-lock' EXIT
"$@"
