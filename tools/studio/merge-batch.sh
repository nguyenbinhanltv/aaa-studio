#!/usr/bin/env bash
# Merge branches; auto-resolve STUDIO_LOOP_LOG.md (keep both); stop on any other conflict.
# Usage: bash tools/studio/merge-batch.sh studio-v2-l4 studio-v2-a2 ... (see docs/studio-v2-agents.md)
cd "$(git rev-parse --show-toplevel)" || exit 1
finish_log() { perl -ni -e 'print unless /^(<<<<<<< |=======$|>>>>>>> )/' STUDIO_LOOP_LOG.md; git add STUDIO_LOOP_LOG.md; }
u=$(git diff --name-only --diff-filter=U)
if [ -n "$u" ]; then
  [ "$u" = "STUDIO_LOOP_LOG.md" ] || { echo "UNRESOLVED: $u"; exit 1; }
  finish_log; git commit -q --no-edit || exit 1; echo "finished pending merge"
fi
for b in "$@"; do
  git rev-parse -q --verify "refs/heads/$b" >/dev/null || { echo "NO SUCH BRANCH: $b"; exit 1; }
  git merge-base --is-ancestor "refs/heads/$b" HEAD && { echo "$b already in"; continue; }
  echo "== $b"
  git merge --no-ff -q -m "Merge $b (Studio v2 batch)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" "refs/heads/$b" >/dev/null 2>&1
  u=$(git diff --name-only --diff-filter=U)
  if [ -n "$u" ]; then
    if [ "$u" = "STUDIO_LOOP_LOG.md" ]; then finish_log; git commit -q --no-edit; echo "merged (log resolved)"; else echo "UNRESOLVED: $u"; exit 1; fi
  else echo "merged"; fi
done
