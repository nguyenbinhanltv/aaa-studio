"""Vite dev server: do not watch work/, dist/ or exports/ (user OK 2026-12-15).


    python tools/patches/wire-vite-watch.py            put the change in
    python tools/patches/wire-vite-watch.py --remove   take it out again

Why: side builds into work/dist-* (VFX loop, studio tests) made the dev server on 5173 crash with EBUSY
while chokidar tried to watch a .glb that was still being written. The game never imports from those folders.
What (vite.config.ts): server.watch.ignored for **/work/**, **/dist/**, **/exports/**.

Backup before the first run: work/kit/backup-vite-watch/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

CFG = "vite.config.ts"

SWAPS = [
    (
        CFG,
        "// vite-watch:",
        """  build: {
    copyPublicDir: false,
""",
        """  // vite-watch: side builds and renders land in these folders; watching them crashed the dev server (EBUSY).
  server: {
    watch: { ignored: ['**/work/**', '**/dist/**', '**/exports/**'] },
  },
  build: {
    copyPublicDir: false,
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vite-watch")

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
