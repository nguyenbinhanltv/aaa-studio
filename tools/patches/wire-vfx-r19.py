"""VFX loop round 19 (work/vfx-loop/BACKLOG.md item 15): Rin's base-form glass crescents read cyan glass,
not pale white, like the video's (cyan share 0.2-0.4% against the video's 7%).

    python tools/patches/wire-vfx-r19.py            put the changes in
    python tools/patches/wire-vfx-r19.py --remove   take them out again

Why: the glass arcs (arc mode 0, round 1: base chain stages, plunge arcs) take their colours from the
palette's light colours, which are near white; the ink layer under them is the palette's dark ink, a
grey. On the pale floor the pane reads white with a grey shadow, not as blue glass.

What (src/formvfx2.ts, arc fragment, mode 0 only; the Sovereign modes 1 and 2 unchanged):
  - ink layer: a deep teal at the back of the pane to a sea blue toward the edge (as round 9 did for the
    Sovereign band, a shade greener for the base form);
  - light layer: red cut and green kept, so the rim and body read cyan; the white-hot core line keeps
    most of its white.
Needs round 13 (its line is the anchor): apply wire-vfx-r13.py first; remove this round before round 13.

Backup before the first run: work/kit/backup-vfx-r19/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

V2 = "src/formvfx2.ts"

SWAPS = [
    (
        V2,
        "// vfx-r19: the base-form glass",
        """ if(ink>.5&&mode>1.5)gl_FragColor.a=min(1.,gl_FragColor.a*1.25);}`,
""",
        """ if(ink>.5&&mode>1.5)gl_FragColor.a=min(1.,gl_FragColor.a*1.25);
 // vfx-r19: the base-form glass reads cyan: deep teal ink behind it, red cut from its light but the core line.
 if(ink>.5&&mode<.5)gl_FragColor.rgb=mix(vec3(.02,.16,.3),vec3(.04,.42,.7),smoothstep(.2,.95,vUv.y));
 if(ink<.5&&mode<.5)gl_FragColor.rgb*=mix(vec3(.38,.86,1.),vec3(1.),smoothstep(.955,.99,vUv.y)*.6);}`,
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r19")

def backup():
    if REMOVE or os.path.isdir(BACKUP):
        return
    import hashlib, shutil
    os.makedirs(BACKUP)
    lines = []
    for f in sorted({e[0] for e in SWAPS}):
        src = os.path.join(ROOT, f)
        shutil.copy2(src, os.path.join(BACKUP, os.path.basename(f)))
        lines.append("%s  %s" % (hashlib.md5(open(src, "rb").read()).hexdigest(), f))
    open(os.path.join(BACKUP, "MANIFEST"), "w").write("\n".join(lines) + "\n")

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

backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
