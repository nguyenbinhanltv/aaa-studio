#!/usr/bin/env bash
# One worktree per Studio round, on macOS, Linux and Windows (Git Bash).
#   bash tools/studio/worktree.sh add <round>      .claude/worktrees/<round> on branch codex/studio-<round>, cut from main
#   bash tools/studio/worktree.sh remove <round>   takes the links out first, then the worktree; the branch stays
#   bash tools/studio/worktree.sh link             run inside a worktree someone else made: links and models only
# A new worktree holds only what git tracks. `add` and `link` link node_modules, apps/node_modules, apps/docs/node_modules, work,
# assets and tools/blender/out (those the main checkout has) to the main checkout's, so every worktree shares one
# work/.perf-lock, and copy in the models that are outside git (a clone on APFS, so they take no room).
# `remove` deletes the links as links: a recursive delete that follows one would empty the main checkout's folder.
# A package installed in projects/ is a Git repository of its own: `add` gives the worktree one of its worktrees, on a branch
# of the same name, and `remove` takes that out first. It stops when something there is not committed.
# On Windows the links are junctions (New-Item -ItemType Junction) and `remove` takes each out with rmdir, which removes the
# junction and never what it points to; `git worktree remove --force` alone would follow them.
set -u
CALLER="$(git rev-parse --show-toplevel 2>/dev/null)"
cd "$(dirname "$0")/../.." || exit 2
MAIN="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
cd "$MAIN" || exit 2
WIN=
case "$(uname -s)" in MINGW* | MSYS* | CYGWIN*) WIN=1 ;; esac
# Windows: a junction from PowerShell (Git Bash would rewrite mklink's /J as a path); cmd's rmdir removes only the junction.
mklink() { if [ -n "$WIN" ]; then powershell -NoProfile -Command "New-Item -ItemType Junction -Path '$(cygpath -w "$2")' -Target '$(cygpath -w "$1")'" > /dev/null; else ln -s "$1" "$2"; fi; }
unlink_dir() { if [ -n "$WIN" ]; then cmd //c rmdir "$(cygpath -w "$1")"; elif [ -L "$1" ]; then rm "$1"; fi; }
[ $# = 2 ] || [ "${1:-}" = link ] || { sed -n 2,5p "$0"; exit 2; }
DIR=".claude/worktrees/${2:-}"
BRANCH="codex/studio-${2:-}"
# Resume a pre-existing round without renaming its branch.
if ! git show-ref --verify --quiet "refs/heads/$BRANCH" && git show-ref --verify --quiet "refs/heads/studio-v2-${2:-}"; then
  BRANCH="studio-v2-${2:-}"
fi
LINKS="node_modules apps/node_modules apps/docs/node_modules work assets tools/blender/out"
# The models outside git: what each installed project lists as "optional" in its catalog/sources.json, in its own public/.
MODELS="$(node -e 'const fs=require("fs");for(const d of fs.existsSync("projects")?fs.readdirSync("projects"):[]){const f="projects/"+d+"/catalog/sources.json";if(fs.existsSync(f))for(const p of JSON.parse(fs.readFileSync(f,"utf8")).optional??[])console.log("projects/"+d+"/"+p)}')"
PACKAGES="$(for d in projects/*/; do [ ! -e "$d.git" ] || echo "${d%/}"; done)"
fill() {
  # The links are files to git, so the folder rules of .gitignore miss them: keep them out of every status.
  EXCLUDE="$(git rev-parse --git-common-dir)/info/exclude"
  for rule in /node_modules /apps/node_modules /apps/docs/node_modules /work /assets /tools/blender/out /.claude/worktrees/; do
    grep -qxF "$rule" "$EXCLUDE" 2>/dev/null || echo "$rule" >> "$EXCLUDE"
  done
  for link in $LINKS; do
    if [ -e "$MAIN/$link" ] && [ ! -e "$1/$link" ]; then mkdir -p "$1/$(dirname "$link")" && mklink "$MAIN/$link" "$1/$link"; fi
  done
  for package in $PACKAGES; do
    [ ! -e "$1/$package" ] || continue
    if git -C "$MAIN/$package" show-ref --verify --quiet "refs/heads/$2"; then git -C "$MAIN/$package" worktree add --quiet "$1/$package" "$2" || exit 1
    else git -C "$MAIN/$package" worktree add --quiet -b "$2" "$1/$package" || exit 1; fi
  done
  for model in $MODELS; do
    if [ -f "$model" ] && [ ! -e "$1/$model" ]; then mkdir -p "$1/$(dirname "$model")" && { cp -c "$model" "$1/$model" 2>/dev/null || cp "$model" "$1/$model"; }; fi
  done
}
case "$1" in
add)
  if git show-ref --verify --quiet "refs/heads/$BRANCH"; then
    git worktree add "$DIR" "$BRANCH" || exit 1
  else
    git worktree add -b "$BRANCH" "$DIR" main || exit 1
  fi
  fill "$MAIN/$DIR" "$BRANCH"
  echo "$MAIN/$DIR on $BRANCH"
  ;;
link)
  [ -n "$CALLER" ] && [ "$CALLER" != "$MAIN" ] || { echo "worktree.sh: run link inside a worktree, not in the main checkout" >&2; exit 2; }
  fill "$CALLER" "$(git -C "$CALLER" rev-parse --abbrev-ref HEAD)"
  echo "$CALLER: node_modules, work and the models are in place"
  ;;
remove)
  [ -d "$DIR" ] || { echo "worktree.sh: no $DIR" >&2; exit 2; }
  for link in $LINKS; do
    if [ -e "$DIR/$link" ] || [ -L "$DIR/$link" ]; then unlink_dir "$DIR/$link" || { echo "worktree.sh: could not unlink $DIR/$link; stopping before git follows it" >&2; exit 1; }; fi
  done
  for package in $PACKAGES; do
    [ ! -e "$DIR/$package" ] || git -C "$MAIN/$package" worktree remove "$MAIN/$DIR/$package" || { echo "worktree.sh: $DIR/$package has work that is not committed; stopping" >&2; exit 1; }
  done
  git worktree remove --force "$DIR" || exit 1
  rm -rf "$MAIN/node_modules/.vite/${2:?}" # its dev server's cache (cacheDir in vite.config.ts)
  echo "removed $DIR; branch $BRANCH stays"
  ;;
*)
  sed -n 2,5p "$0"
  exit 2
  ;;
esac
