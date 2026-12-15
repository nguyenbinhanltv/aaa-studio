"""VFX loop round 23 (work/vfx-loop/BACKLOG.md item 22, "15b"): Rin's base-form glass crescents get a wider,
more opaque cyan body, closer to the video's (round 19 brought cyan from 0.2-0.5% to about 1%; video 7%).

    python tools/patches/wire-vfx-r23.py            put the changes in
    python tools/patches/wire-vfx-r23.py --remove   take them out again

Why: after round 19 the crescents read blue but stay a thin rim over a faint pane: the band runs from 60%
of the radius out (inner 0.6 growing to 0.92), the ink body is at most 0.75 opaque and the light layer
fills the body at 0.13.

What (src/formvfx2.ts, glass arcs in mode 0 only; the Sovereign waves, modes 1-2, unchanged):
  - update(): mode-0 glass starts at 46% of the radius (was 60%), growing as before (+0.32 over its life);
  - arc fragment: the teal ink x1.35 opaque (capped at 1); the light layer adds a cyan fill
    (0, 0.16, 0.24) over the body, faded with the arc.
Needs round 19 (its line is the anchor): apply wire-vfx-r19.py first; remove this round before round 19.

Backup before the first run: work/kit/backup-vfx-r23/ (MANIFEST).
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
        "// vfx-r23: a wider, more opaque",
        """ if(ink<.5&&mode<.5)gl_FragColor.rgb*=mix(vec3(.38,.86,1.),vec3(1.),smoothstep(.955,.99,vUv.y)*.6);}`,
""",
        """ if(ink<.5&&mode<.5)gl_FragColor.rgb*=mix(vec3(.38,.86,1.),vec3(1.),smoothstep(.955,.99,vUv.y)*.6);
 // vfx-r23: a wider, more opaque cyan body for the base-form glass (video: a solid glass crescent).
 if(ink>.5&&mode<.5)gl_FragColor.a=min(1.,gl_FragColor.a*1.35);
 if(ink<.5&&mode<.5)gl_FragColor.rgb+=vec3(0.,.16,.24)*smoothstep(.2,.9,vUv.y)*ends*fade;}`,
""",
    ),
    (
        V2,
        "// vfx-r23: base-form glass wider",
        """      uniformOf(g.light, "inner").value = 0.6 + 0.32 * u;
""",
        """      uniformOf(g.light, "inner").value = (uniformOf(g.light, "mode").value < 0.5 ? 0.46 : 0.6) + 0.32 * u; // vfx-r23: base-form glass wider
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r23")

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
