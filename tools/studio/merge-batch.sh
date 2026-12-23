#!/usr/bin/env bash
# Merge a batch of Studio round branches and run one full gate on the result. main never moves here: a green batch
# reaches it through a pull request the user merges (AGENTS.md).
#   bash tools/studio/merge-batch.sh <name> [<branch>...]
# <name> names the gate: the build goes to work/<name>, the log to work/logs/<name>.log.
# Run it in the main checkout, on main, with a clean tree. It merges each branch (--no-ff) into
# codex/studio-batch-<name>, runs
#   bash tools/test/suite.sh <name>   (each browser test queues for a test slot by itself)
# and on green prints the two commands that push the batch branch and open its pull request. On red it names the
# branch to fix: fix on it, then run this again with the name alone. The batch branch stays either way.
# A conflict stops the batch before the gate. Merge codex/studio-batch-<name> into the round's branch in its own
# worktree, resolve there, then run this again with the branches still to merge.
# Nothing here pushes. (The fallback for tests/team.mjs without Blender's raw export, tools/studio/team-noraw.mjs,
# went with Qingxiao on 2026-12-21.)
# Where other sessions share the main checkout (the Windows machine), run it instead in a worktree of its own
# on codex/studio-batch-<name> (bash tools/studio/worktree.sh add batch-<name> makes codex/studio-batch-<name>):
# the main checkout never switches branch, so other sessions' uncommitted files stay as they are.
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
if [ -n "$(git status --porcelain)" ]; then
  git status --short
  die "the gate changed tracked files; still on $BATCH, main unchanged"
fi
TIP="$(git rev-parse --short "$BATCH")"
[ -n "$OWN" ] || git switch -q main
if [ $RC != 0 ]; then
  echo "merge-batch: RED at $TIP, main unchanged. Fix on $BATCH, then: bash tools/studio/merge-batch.sh $NAME"
  exit 1
fi
echo "merge-batch: GREEN at $TIP, main unchanged. To send it to main:"
echo "  git push -u origin $BATCH"
echo "  gh pr create --base main --head $BATCH"
echo "Once the pull request is merged, remove the batch's worktree if it has one, then: git branch -d $BATCH"
