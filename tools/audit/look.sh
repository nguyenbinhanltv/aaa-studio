#!/bin/bash
# bash tools/audit/look.sh "ClipA,ClipB" [side|front] [name] : bake those keyed clips aside and write work/kit/look-<name>.jpg
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; R="$(cd "$(dirname "$0")/../.." && pwd -W)"
"$B" -b --python "$R/tools/audit/qxkeyed.py" -- "$R/work/kit/qx-look" "$1" 2>&1 | grep -E "^RETIME|^QCLIP|FAILED|Error|Traceback|  File" | cut -c1-200
bash "$R/tools/audit/board.sh" "$R/work/kit/qx-look/qingxiao-anim.glb" "$R/work/kit/look-${3:-a}.jpg" "$1" 8 "$R/work/kit/qx-look/qingxiao-events.json" "${2:-side}"
