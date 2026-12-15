"""VFX loop round 35 (the user, 2026-12-15: "Làm lần lượt cả 5 mục", item 4 of 5): Rin's ultimate, the arena
as a line drawing. Needs wire-vfx-r34.py.

    python tools/patches/wire-vfx-r35.py            put the changes in
    python tools/patches/wire-vfx-r35.py --remove   take them out again

The line-drawing look drew white lines on a pale grey paper, so after the first frame the arena was nearly blank.
It now draws dark ink lines over a light paper that keeps the scene's own values (her figure reads in grey), and the
brightest light (the beam to the enemy) stays white over the paper.

Backup before the first run: work/kit/backup-vfx-r35/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RT = "src/render.ts"
SWAPS = [
    (
        RT,
        "// vfx-r35: dark lines on light paper",
        """  vec3 paper=vec3(.6,.62,.66)+min(y0,1.)*.12;c=mix(c,mix(paper,vec3(1.3),smoothstep(.035,.13,e)),sketch);}
""",
        """  // vfx-r35: dark lines on light paper that keeps the scene's values; the brightest light stays white.
  vec3 paper=mix(vec3(.4,.43,.5),vec3(.92,.94,.97),smoothstep(.03,.45,y0));paper=mix(paper,vec3(1.35),smoothstep(.85,1.6,y0));
  c=mix(c,mix(paper,vec3(.1,.12,.18),smoothstep(.03,.12,e)*(1.-smoothstep(.85,1.4,y0))),sketch);}
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r35")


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
