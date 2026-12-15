#!/usr/bin/env bash
# Render and stitch contact sheets:  tools/blender/sheets.sh <out dir> [Clip,Clip] [extra blender args]
set -e
OUT="$1"; ONLY="$2"; shift; shift || true
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
rm -rf "${OUT:?}"; mkdir -p "$OUT"
"$BLENDER" -b --python "$(dirname "$0")/rin_clips.py" -- --no-export --sheet "$OUT" ${ONLY:+--only "$ONLY"} "$@" 2>&1 | grep -E "^CLIP|Error|Traceback|File \"|assert|Exception" || true
python "$(dirname "$0")/stitch.py" "$OUT" >/dev/null
rm -f "${OUT:?}"/*_f*.png
ls "$OUT"
