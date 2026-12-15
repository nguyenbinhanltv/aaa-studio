"""VFX loop round 58: the water-glass greatsword readable (r57 put it in frame as a white blot).

    python tools/patches/wire-vfx-r58.py            put the changes in
    python tools/patches/wire-vfx-r58.py --remove   take them out again

Under the sequence's bloom the glass burned out: its grazing-angle light, ripples and front are about half as strong
(the clip's glass is dark inside with bright crinkled edges), it fades in to 0.8 (1.2), and it is 0.75 of the model's
3.4 m, so it crosses two thirds of the frame from her hand as in the clip instead of all of it.
Backup before the first run: work/kit/backup-vfx-r58/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RU = "src/rinult.ts"
SWAPS = [
    (DF,
     'k=fr*1.1+.02+cs*(.12+.45*fr)+front*1.4; // vfx-r58',
     '  k=fr*2.4+.05+cs*(.25+.9*fr)+front*2.6;',
     '  k=fr*1.1+.02+cs*(.12+.45*fr)+front*1.4; // vfx-r58: about half (it burned out under the bloom)\n '),
    (RU,
     'glass.scale.setScalar(0.75); // vfx-r58',
     '          glass.scale.setScalar(1);\n          glassMat.uniforms.grow.value = grow;\n          glassMat.uniforms.fade.value = Math.min(1, age / 0.08) * Math.min(1, blade.left / 0.18) * 1.2;\n',
     '          glass.scale.setScalar(0.75); // vfx-r58: two thirds of the frame from her hand (1)\n          glassMat.uniforms.grow.value = grow;\n          glassMat.uniforms.fade.value = Math.min(1, age / 0.08) * Math.min(1, blade.left / 0.18) * 0.8; // vfx-r58 (1.2)\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r58")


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
