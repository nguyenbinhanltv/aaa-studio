#!/usr/bin/env bash
# Merge a batch of Studio round branches and run one full gate on the result. main moves only on green.
#   bash tools/studio/merge-batch.sh <name> [<branch>...]
# <name> names the gate: the build goes to work/<name>, the log to work/logs/<name>.log.
# Run it in the main checkout, on main, with a clean tree. It merges each branch (--no-ff) into
# codex/studio-batch-<name>, runs
#   bash tools/test/suite.sh <name>   (each browser test queues for a test slot by itself)
# and on green fast-forwards main to the batch branch and deletes that branch. On red, main is where it was
# and the batch branch stays: fix on it, then run this again with the name alone.
# A conflict stops the batch before the gate. Merge codex/studio-batch-<name> into the round's branch in its own
# worktree, resolve there, then run this again with the branches still to merge.
# Where tools/blender/out/qingxiao-anim.glb is absent (outside git, written only by Blender), a gate whose
# only failure is tests/team.mjs counts as green once tools/studio/team-noraw.mjs passes on the same build
# (user, 2026-12-19). Nothing here pushes.
# Where other sessions share the main checkout (the Windows machine), run it instead in a worktree of its own
# on codex/studio-batch-<name> (bash tools/studio/worktree.sh add batch-<name> makes codex/studio-batch-<name>):
# the main checkout never switches branch, and on green main takes the batch with git merge (a fast-forward
# when nobody committed meanwhile), which leaves other sessions' uncommitted files alone.
set -u
cd "$(git rev-parse --show-toplevel)" || exit 2
[ $# -ge 1 ] || { sed -n 2,4p "$0"; exit 2; }
NAME="$1"
shift
BATCH="codex/studio-batch-$NAME"
# Resume a pre-existing round without renaming its branch.
if ! git show-ref --verify --quiet "refs/heads/$BATCH" && git show-ref --verify --quiet "refs/heads/studio-v2-batch-$NAME"; then
  BATCH="studio-v2-batch-$NAME"
fi
LOG="work/logs/$NAME.log"
die() { echo "merge-batch: $*" >&2; exit 2; }

MAIN="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
[ -z "$(git status --porcelain)" ] || die "the tree is not clean"
HERE="$(git branch --show-current)"
OWN=
if [ "$(git rev-parse --show-toplevel)" != "$MAIN" ]; then
  [ "$HERE" = "$BATCH" ] || die "in a worktree, run this on $BATCH"
  OWN=1
  git merge -q --no-edit main || { git merge --abort; die "main no longer merges into $BATCH: resolve by hand"; }
elif git show-ref --verify --quiet "refs/heads/$BATCH"; then
  [ "$HERE" = main ] || [ "$HERE" = "$BATCH" ] || die "on $HERE: switch to main first"
  git switch -q "$BATCH" || exit 2
  git merge -q --no-edit main || { git merge --abort; git switch -q main; die "main no longer merges into $BATCH: resolve by hand"; }
else
  [ "$HERE" = main ] || die "on $HERE: switch to main first"
  git switch -q -c "$BATCH" || exit 2
fi
for branch in "$@"; do
  git show-ref --verify --quiet "refs/heads/$branch" || { [ -n "$OWN" ] || git switch -q main; die "no branch $branch"; }
  if ! git merge --no-ff --no-edit -m "Merge $branch (Studio batch)" "$branch"; then
    git merge --abort
    [ -n "$OWN" ] || git switch -q main
    echo "merge-batch: $branch conflicts with $BATCH. In its worktree: git merge $BATCH, resolve, commit; then run this again with the branches from $branch on." >&2
    exit 3
  fi
done

bash tools/test/suite.sh "$NAME"
RC=$?
if [ $RC != 0 ] && [ ! -f tools/blender/out/qingxiao-anim.glb ]; then
  FAILED="$(sed -n '/^=== FAILED:/,$p' "$LOG" | sed 1d | sed 's/^  //')"
  if [ "$FAILED" = "node tests/team.mjs" ]; then
    echo "=== only tests/team.mjs failed and Blender's raw export is absent: node tools/studio/team-noraw.mjs" | tee -a "$LOG"
    if LOCK_EXCLUSIVE=1 LOCK_NAME=studio-loops bash tools/test/queued.sh env DIST="work/$NAME" node tools/studio/team-noraw.mjs >> "$LOG" 2>&1; then
      echo "=== GREEN BUT FOR THE RAW-FILE CHECK OF tests/team.mjs" | tee -a "$LOG"
      RC=0
    else
      echo "=== team-noraw failed as well" | tee -a "$LOG"
    fi
  fi
fi
if [ -n "$(git status --porcelain)" ]; then
  git status --short
  die "the gate changed tracked files; still on $BATCH, main unchanged"
fi
if [ $RC = 0 ] && [ -n "$OWN" ]; then
  git -C "$MAIN" merge -q --no-edit -m "Merge $BATCH (Studio batch)" "$BATCH" || die "could not merge $BATCH into main in $MAIN"
  echo "merge-batch: GREEN, main at $(git -C "$MAIN" rev-parse --short main); remove this worktree, then git branch -d $BATCH"
elif [ $RC = 0 ]; then
  git switch -q main && git merge -q --ff-only "$BATCH" && git branch -q -d "$BATCH" || die "could not fast-forward main to $BATCH"
  echo "merge-batch: GREEN, main at $(git rev-parse --short HEAD)"
else
  [ -n "$OWN" ] || git switch -q main
  echo "merge-batch: RED, main unchanged at $(git rev-parse --short HEAD). Fix on $BATCH, then: bash tools/studio/merge-batch.sh $NAME"
  exit 1
fi
