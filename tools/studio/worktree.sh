#!/usr/bin/env bash
# One worktree per Studio v2 round, on macOS and Linux.
#   bash tools/studio/worktree.sh add <round>      .claude/worktrees/<round> on branch studio-v2-<round>, cut from main
#   bash tools/studio/worktree.sh remove <round>   takes the links out first, then the worktree; the branch stays
#   bash tools/studio/worktree.sh link             run inside a worktree someone else made: links and models only
# A new worktree holds only what git tracks. `add` and `link` link node_modules, work, assets and
# tools/blender/out (those the main checkout has) to the main checkout's, so every worktree shares one
# work/.perf-lock, and copy in the models that are outside git (a clone on APFS, so they take no room).
# `remove` deletes the links as links: a recursive delete that follows one would empty the main checkout's folder.
# On Windows the links are junctions and this script refuses to run: see SESSION-STATE.md.
set -u
CALLER="$(git rev-parse --show-toplevel 2>/dev/null)"
cd "$(dirname "$0")/../.." || exit 2
MAIN="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
cd "$MAIN" || exit 2
case "$(uname -s)" in MINGW* | MSYS* | CYGWIN*) echo "worktree.sh: not on Windows (junctions, see SESSION-STATE.md)" >&2; exit 2 ;; esac
[ $# = 2 ] || [ "${1:-}" = link ] || { sed -n 2,5p "$0"; exit 2; }
DIR=".claude/worktrees/${2:-}"
BRANCH="studio-v2-${2:-}"
LINKS="node_modules work assets tools/blender/out"
MODELS="src/rin04/Rin04.glb public/assets/qingxiao-frostblade/qingxiao-frostblade.glb public/assets/qingxiao/qingxiao.glb"
fill() {
  # The links are files to git, so the folder rules of .gitignore miss them: keep them out of every status.
  EXCLUDE="$(git rev-parse --git-common-dir)/info/exclude"
  for rule in /node_modules /work /assets /tools/blender/out /.claude/worktrees/; do
    grep -qxF "$rule" "$EXCLUDE" 2>/dev/null || echo "$rule" >> "$EXCLUDE"
  done
  for link in $LINKS; do
    if [ -e "$MAIN/$link" ] && [ ! -e "$1/$link" ]; then mkdir -p "$1/$(dirname "$link")" && ln -s "$MAIN/$link" "$1/$link"; fi
  done
  for model in $MODELS; do
    if [ -f "$model" ] && [ ! -e "$1/$model" ]; then mkdir -p "$1/$(dirname "$model")" && { cp -c "$model" "$1/$model" 2>/dev/null || cp "$model" "$1/$model"; }; fi
  done
  if [ -f studio.local.json ] && [ ! -e "$1/studio.local.json" ]; then cp studio.local.json "$1/"; fi
}
case "$1" in
add)
  if git show-ref --verify --quiet "refs/heads/$BRANCH"; then
    git worktree add "$DIR" "$BRANCH" || exit 1
  else
    git worktree add -b "$BRANCH" "$DIR" main || exit 1
  fi
  fill "$DIR"
  echo "$MAIN/$DIR on $BRANCH"
  ;;
link)
  [ -n "$CALLER" ] && [ "$CALLER" != "$MAIN" ] || { echo "worktree.sh: run link inside a worktree, not in the main checkout" >&2; exit 2; }
  fill "$CALLER"
  echo "$CALLER: node_modules, work and the models are in place"
  ;;
remove)
  [ -d "$DIR" ] || { echo "worktree.sh: no $DIR" >&2; exit 2; }
  for link in $LINKS; do
    if [ -L "$DIR/$link" ]; then rm "$DIR/$link"; fi
  done
  git worktree remove --force "$DIR" || exit 1
  echo "removed $DIR; branch $BRANCH stays"
  ;;
*)
  sed -n 2,5p "$0"
  exit 2
  ;;
esac
