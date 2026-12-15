"""VFX loop round 52: after r51's review against the clip (C:/Users/PC/Videos/1215/1215-1.mp4).

    python tools/patches/wire-vfx-r52.py            put the changes in
    python tools/patches/wire-vfx-r52.py --remove   take them out again

In the void she was still a dark figure: her base body is black armour, and the clip has her in light by then. The
Sovereign body now dissolves in under the white star (0.52 s, the frame is white; r47 waited for the flash at 2.66 s,
because at 0 s the dissolve covered shot 1). The void's mottling is fainter and less regular (r51 read as a tiled
pattern). Skyrend's colour return opens with a starburst, with fewer glass bubbles (10 -> 4) over it.
Backup before the first run: work/kit/backup-vfx-r52/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
SWAPS = [
    (DF,
     '// vfx-r52: fainter, less regular',
     '   float m1=sin(vUv.x*90.+sin(vUv.y*55.+time*.5)*2.)*sin(vUv.y*60.+sin(vUv.x*70.-time*.4)*2.); // vfx-r51: mottled water all over (r50 one band)\n   col+=vec3(.06,.3,.85)*.45*pow(abs(m1),3.)*smoothstep(-.5,.4,e)+vec3(.1,.45,1.)*.12*smoothstep(.6,0.,abs(e-.08));}',
     '   float m1=sin(vUv.x*90.+sin(vUv.y*55.+time*.5)*2.+sin(vUv.x*23.+vUv.y*31.)*3.)*sin(vUv.y*60.+sin(vUv.x*70.-time*.4)*2.+sin(vUv.y*17.-vUv.x*41.)*3.); // vfx-r52: fainter, less regular; vfx-r51: mottled water all over (r50 one band)\n   col+=vec3(.06,.3,.85)*.22*pow(abs(m1),4.)*(.6+.4*sin(vUv.x*7.+vUv.y*11.))*smoothstep(-.5,.4,e)+vec3(.1,.45,1.)*.12*smoothstep(.6,0.,abs(e-.08));}'),
    (DF,
     'dressLater = 0.5; // vfx-r52',
     '      dressLater = 2.66; // vfx-r47: her base body (and katana) until the white flash\n',
     '      dressLater = 0.5; // vfx-r52: the Sovereign body dissolves in under the white star (r47 waited for the flash at 2.66)\n'),
    (DF,
     'cine.burst(at(1.3, u1), 5, 0.7); // vfx-r52',
     '    shapes.blobs(at(1.3, u1), 10, 5.5, 0.55, 0.7); // vfx-r36 (was 10, 4.5, 0.55, 0.75); vfx-r32: glass water\n',
     '    shapes.blobs(at(1.3, u1), 4, 5.5, 0.55, 0.7); // vfx-r52: 4 (10); vfx-r36 (was 10, 4.5, 0.55, 0.75); vfx-r32: glass water\n    cine.burst(at(1.3, u1), 5, 0.7); // vfx-r52: the colour return opens on a starburst, as the clip\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r52")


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
