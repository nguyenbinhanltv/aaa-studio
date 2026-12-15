"""VFX loop round 61: the galaxy suit's stars big enough to see at the floating shot's distance.

    python tools/patches/wire-vfx-r61.py            put the changes in
    python tools/patches/wire-vfx-r61.py --remove   take them out again

r60's stars were 1.4 cm cells, under a pixel where the floating shot frames her (about 300 px for 1.78 m), so the suit
read as a flat blue silhouette. Now 4.5 cm and 12 cm cells with a soft halo round the larger ones, and the nebula's
bright patches stronger, so its clouds survive the storm grade's blue ramp.
Backup before the first run: work/kit/backup-vfx-r61/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RF = "src/rinforms.ts"
SWAPS = [
    (RF,
     'gStars(gp,22.,.8,gt)*3.5+gStars(gp,8.3,.9,gt*.7)*6.; // vfx-r61',
     '  gal=mix(gal,vec3(.08,.55,1.3),smoothstep(.58,.84,n)*.8);\n  gal+=vec3(.9,.94,1.)*(gStars(gp,70.,.8,gt)*4.+gStars(gp,24.,.95,gt*.7)*7.); // vfx-r60: denser, larger\n',
     '  gal=mix(gal,vec3(.2,.75,1.6),smoothstep(.6,.82,n)); // vfx-r61: brighter clouds (r60 .08,.55,1.3 at .8)\n  gal+=vec3(.9,.94,1.)*(gStars(gp,22.,.8,gt)*3.5+gStars(gp,8.3,.9,gt*.7)*6.); // vfx-r61: 4.5 and 12 cm cells (r60 1.4, 4)\n  {vec3 hc=fract(gp*8.3)-.5;gal+=vec3(.5,.7,1.2)*step(.9,gHash(floor(gp*8.3)))*exp(-length(hc)*9.)*1.5;} // vfx-r61: halo\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r61")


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
