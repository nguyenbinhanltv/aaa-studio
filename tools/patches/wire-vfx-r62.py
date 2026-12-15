"""VFX loop round 62: the galaxy suit's stars again larger, the nebula in bigger clouds.

    python tools/patches/wire-vfx-r62.py            put the changes in
    python tools/patches/wire-vfx-r62.py --remove   take them out again

r61's 4.5 cm stars still vanished under the sequence's bloom and soft pass at the floating shot's distance. Now
11 cm and 28 cm cells (dots up to 4-8 cm, a glow round the large ones), and the nebula at half the frequency so its
violet and cyan clouds are body-sized.
Backup before the first run: work/kit/backup-vfx-r62/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RF = "src/rinforms.ts"
SWAPS = [
    (RF,
     'gNoise(gp*1.6+vec3(0.,gt*.07,0.))*.55 // vfx-r62',
     '  float n=gNoise(gp*3.1+vec3(0.,gt*.07,0.))*.55+gNoise(gp*7.3-vec3(gt*.05))*.3+gNoise(gp*16.)*.15;\n',
     '  float n=gNoise(gp*1.6+vec3(0.,gt*.07,0.))*.55 // vfx-r62: body-sized clouds (r59 3.1, 7.3, 16)\n   +gNoise(gp*3.7-vec3(gt*.05))*.3+gNoise(gp*9.)*.15;\n'),
    (RF,
     'gStars(gp,9.,.72,gt)*3.+gStars(gp,3.6,.86,gt*.7)*5.; // vfx-r62',
     '  gal+=vec3(.9,.94,1.)*(gStars(gp,22.,.8,gt)*3.5+gStars(gp,8.3,.9,gt*.7)*6.); // vfx-r61: 4.5 and 12 cm cells (r60 1.4, 4)\n  {vec3 hc=fract(gp*8.3)-.5;gal+=vec3(.5,.7,1.2)*step(.9,gHash(floor(gp*8.3)))*exp(-length(hc)*9.)*1.5;} // vfx-r61: halo\n',
     '  gal+=vec3(.9,.94,1.)*(gStars(gp,9.,.72,gt)*3.+gStars(gp,3.6,.86,gt*.7)*5.); // vfx-r62: 11 and 28 cm cells (r61 4.5, 12)\n  {vec3 hc=fract(gp*3.6)-.5;gal+=vec3(.5,.7,1.2)*step(.86,gHash(floor(gp*3.6)))*exp(-length(hc)*7.)*1.2;} // vfx-r62: halo\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r62")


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
