"""VFX loop round 20 (work/vfx-loop/BACKLOG.md item 20, what rounds 14 and 18 left): the beam's two muzzle
rings stop painting a pale disc of rings over Xiao at the peak of her ultimate.

    python tools/patches/wire-vfx-r20.py            put the changes in
    python tools/patches/wire-vfx-r20.py --remove   take them out again

Why: the muzzle rings are two 4.8 m discs (the second 1.35x) set across the beam axis 1.2 m and 3.6 m out.
Her camera looks down the beam from behind her, so they face it full on and their additive cyan rings
and twelve rays, 1.6x and 0.9x bright, stack over the beam into the pale wedge with rings at the peak
(10% near-white after round 18; video 0.65%).

What (src/qingvfx.ts, the muzzle fragment): a deeper cyan (0.12, 0.78, 0.9), rings x0.9 (was 1.6), rays
x0.45 (was 0.9), gold ring x1.0 (was 1.5). Sizes, timing and the beam are unchanged.

Backup before the first run: work/kit/backup-vfx-r20/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

QV = "src/qingvfx.ts"

SWAPS = [
    (
        QV,
        "// vfx-r20: muzzle rings",
        """        vec3 col = vec3(0.32, 1.0, 0.96) * (ring1 * 1.6 + rays * 0.9) + vec3(1.0, 0.84, 0.46) * ring2 * 1.5;
""",
        """        // vfx-r20: muzzle rings deeper cyan and dimmer; seen face-on down the beam they stacked into a pale disc.
        vec3 col = vec3(0.12, 0.78, 0.9) * (ring1 * 0.9 + rays * 0.45) + vec3(1.0, 0.84, 0.46) * ring2 * 1.0;
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r20")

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
