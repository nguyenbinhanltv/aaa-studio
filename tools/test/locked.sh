#!/usr/bin/env bash
# Run a command while holding work/.perf-lock (waits for any other holder).
#   bash tools/test/locked.sh <command...>
cd "$(dirname "$0")/../.." || exit 2
ROOT="$PWD"
MAIN_WORKTREE="$(git -C "$ROOT" worktree list --porcelain 2>/dev/null | sed -n '1s/^worktree //p')"
SHARED="${MAIN_WORKTREE:-$ROOT}/work"
mkdir -p "$SHARED" || exit 2
LOCK="$SHARED/.perf-lock"
MSG="${LOCK_NAME:-test} $$ $(date '+%F %T')"
until ( set -o noclobber; echo "$MSG" > "$LOCK" ) 2>/dev/null; do sleep 5; done
# Remove the lock only if it is still ours.
trap '[ "$(cat "$LOCK" 2>/dev/null)" = "$MSG" ] && rm -f "$LOCK"' EXIT
"$@"
