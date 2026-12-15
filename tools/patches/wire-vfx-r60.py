"""VFX loop round 60: the galaxy suit (r59) readable inside the shaft of light.

    python tools/patches/wire-vfx-r60.py            put the changes in
    python tools/patches/wire-vfx-r60.py --remove   take them out again

r59's captures showed her pale blue with a bright outline: the shaft's additive light lay over the dark of space and
the storm grade took the violet out. Now: violet and cyan of the nebula far more saturated, stars denser and larger
(the clip's figure is thick with white points), the rim at two thirds, and the shaft at 0.65.
Backup before the first run: work/kit/backup-vfx-r60/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RF = "src/rinforms.ts"
RU = "src/rinult.ts"
SWAPS = [
    (RF,
     'vec3(.32,.06,.78),smoothstep(.36,.7,n)); // vfx-r60',
     '  vec3 gal=mix(vec3(.006,.01,.05),vec3(.16,.05,.38),smoothstep(.38,.72,n));\n  gal=mix(gal,vec3(.1,.42,.95),smoothstep(.6,.86,n)*.75);\n  gal+=vec3(.85,.9,1.)*(gStars(gp,95.,.9,gt)*2.6+gStars(gp,31.,.965,gt*.7)*4.);\n  gal+=vec3(.45,.75,1.3)*(pow(edge,2.6)*1.5+smoothstep(.82,.9,edge)*.8);\n',
     '  vec3 gal=mix(vec3(.004,.006,.035),vec3(.32,.06,.78),smoothstep(.36,.7,n)); // vfx-r60: saturated (r59 .16,.05,.38)\n  gal=mix(gal,vec3(.08,.55,1.3),smoothstep(.58,.84,n)*.8);\n  gal+=vec3(.9,.94,1.)*(gStars(gp,70.,.8,gt)*4.+gStars(gp,24.,.95,gt*.7)*7.); // vfx-r60: denser, larger\n  gal+=vec3(.45,.75,1.3)*(pow(edge,2.6)*1.+smoothstep(.82,.9,edge)*.5);\n'),
    (RU,
     '/ (beam.len / 3)) * 0.65; // vfx-r60',
     'Math.min(1, beam.left / (beam.len / 3));',
     'Math.min(1, beam.left / (beam.len / 3)) * 0.65; // vfx-r60: the galaxy suit shows through'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r60")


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
        sys.exit("%s: expected one %r, found %d" % (path, old[:90], s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])


backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
