"""Camera lens kick on Qingxiao dashes (VFX BACKLOG item 25, approved by the user 2026-12-15).

    python tools/patches/wire-cam-dash.py            put the change in
    python tools/patches/wire-cam-dash.py --remove   take it out again

What (src/main.ts): the gameplay camera FOV gets + 4 deg * party.dash (0..1, from wire-vfx-r27.py).
Needs round 27: apply wire-vfx-r27.py first; remove this patch before round 27.

Backup before the first run: work/kit/backup-cam-dash/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

MAIN = "src/main.ts"

SWAPS = [
    (
        MAIN,
        "// cam-dash: lens kick",
        "    gameView.fov = 52 + fp * 9 + pb * 2.5;\n",
        "    gameView.fov = 52 + fp * 9 + pb * 2.5 + 4 * party.dash; // cam-dash: lens kick on Xiao's dashes (VFX item 25)\n",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-cam-dash")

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
