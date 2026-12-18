#!/bin/bash
# bash tools/audit/board.sh <glb> <out.jpg> "ClipA,ClipB" [frames] [events.json] [side|front] : one row of frames per clip, picked around its hits
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; R="$(cd "$(dirname "$0")/../.." && pwd -W)"
rm -rf "$R/work/kit/qsheet-tmp"
"$B" -b --python "$R/tools/audit/glbsheet.py" -- "$1" "$R/work/kit/qsheet-tmp" "$3" "${4:-8}" "${5:-$R/public/assets/qingxiao-frostblade/qingxiao-frostblade-events.json}" "${6:-side}" 2>&1 | grep -E "Error|Traceback"
python "$R/tools/audit/boardrows.py" "$R/work/kit/qsheet-tmp" "$2" "$3"
