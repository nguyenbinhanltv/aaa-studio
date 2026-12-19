#!/usr/bin/env bash
# One worktree per Studio v2 round, on macOS and Linux.
#   bash tools/studio/worktree.sh add <round>      .claude/worktrees/<round> on branch studio-v2-<round>, cut from main
#   bash tools/studio/worktree.sh remove <round>   takes the links out first, then the worktree; the branch stays
# A new worktree holds only what git tracks. `add` links node_modules, work, assets and tools/blender/out
# (those the main checkout has) to the main checkout's, so every worktree shares one work/.perf-lock, and
# copies in the models that are outside git (a clone on APFS, so they take no room). `remove` deletes the
# links as links: a recursive delete that follows one would empty the main checkout's folder.
# On Windows the links are junctions and this script refuses to run: see SESSION-STATE.md.
set -u
cd "$(dirname "$0")/../.." || exit 2
MAIN="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
cd "$MAIN" || exit 2
case "$(uname -s)" in MINGW* | MSYS* | CYGWIN*) echo "worktree.sh: not on Windows (junctions, see SESSION-STATE.md)" >&2; exit 2 ;; esac
[ $# = 2 ] || { sed -n 2,4p "$0"; exit 2; }
DIR=".claude/worktrees/$2"
BRANCH="studio-v2-$2"
LINKS="node_modules work assets tools/blender/out"
MODELS="src/rin04/Rin04.glb public/assets/qingxiao-frostblade/qingxiao-frostblade.glb public/assets/qingxiao/qingxiao.glb"
case "$1" in
add)
  # The links are files to git, so the folder rules of .gitignore miss them: keep them out of every status.
  EXCLUDE="$(git rev-parse --git-common-dir)/info/exclude"
  for rule in /node_modules /work /assets /tools/blender/out /.claude/worktrees/; do
    grep -qxF "$rule" "$EXCLUDE" 2>/dev/null || echo "$rule" >> "$EXCLUDE"
  done
  if git show-ref --verify --quiet "refs/heads/$BRANCH"; then
    git worktree add "$DIR" "$BRANCH" || exit 1
  else
    git worktree add -b "$BRANCH" "$DIR" main || exit 1
  fi
  for link in $LINKS; do
    if [ -e "$MAIN/$link" ]; then mkdir -p "$DIR/$(dirname "$link")" && ln -s "$MAIN/$link" "$DIR/$link"; fi
  done
  for model in $MODELS; do
    if [ -f "$model" ]; then mkdir -p "$DIR/$(dirname "$model")" && { cp -c "$model" "$DIR/$model" 2>/dev/null || cp "$model" "$DIR/$model"; }; fi
  done
  if [ -f studio.local.json ]; then cp studio.local.json "$DIR/"; fi
  echo "$MAIN/$DIR on $BRANCH"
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
  sed -n 2,4p "$0"
  exit 2
  ;;
esac
