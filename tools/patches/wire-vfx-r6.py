"""VFX loop round 6 (work/vfx-loop/BACKLOG.md item 6): Qingxiao's small flying swords read as glowing cyan
crystal, like the reference's, instead of dark glass.

    python tools/patches/wire-vfx-r6.py            put the changes in
    python tools/patches/wire-vfx-r6.py --remove   take them out again

Why: in the reference (ref-08, ref-09) the summoned swords are luminous cyan crystal from hilt to tip, with a
brighter edge. The game's small swords (src/qingswarm.ts) were a dark abyss-blue body (up to 72% cover) with
a celadon rim only where the blade turns edge-on, so in flight they read as grey-white slivers. Their size
(1.5-3.4x, 0.8-1.8 m) already matches the reference (step 6), so only the material changes.

What (src/qingswarm.ts, small-sword fragment shader):
  - the body is lighter and tinted toward celadon (abyss mixed halfway to 0.45 x celadon, cover .42-.72 ->
    .32-.55);
  - the glow is cyan across the whole face, not only at the rim (base .34 -> .6, ice share .3 -> .45);
  - the white rim and the edge line while a sword gathers are unchanged.
The main sword (src/flysword.ts) and Rin are untouched. Damage, timings and audio are untouched.

Backup of src/qingswarm.ts before the first run: work/kit/backup-vfx-r6/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

SW = "src/qingswarm.ts"

SWAPS = [
    (
        SW,
        "vfx-r6: luminous cyan crystal",
        """        vec3 glow = mix(celadon, ice, .3 + .7 * fres) * (.34 + .7 * fres) + white * pow(fres, 3.) * .65 + lines * 1.7 * pulse;
        glow = glow * vGlow + vec3(.42, 1., .92) * 2.4 * edge;
        float body = .42 + .3 * (1. - ndv);
        gl_FragColor = vec4(abyss * body + glow * .86, clamp(body * .86, 0., .8));
""",
        """        // vfx-r6: luminous cyan crystal from hilt to tip (the reference), not dark glass with a rim.
        vec3 glow = mix(celadon, ice, .45 + .55 * fres) * (.6 + .6 * fres) + white * pow(fres, 3.) * .65 + lines * 1.7 * pulse;
        glow = glow * vGlow + vec3(.42, 1., .92) * 2.4 * edge;
        float body = .32 + .23 * (1. - ndv);
        gl_FragColor = vec4(mix(abyss, celadon * .45, .5) * body + glow * .86, clamp(body * .86, 0., .8));
""",
    ),
]

def swap(path, marker, old, new):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if REMOVE:
        if new not in s:
            return
        old, new = new, old
    elif marker in s:
        return
    if s.count(old) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, old, s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])


for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
