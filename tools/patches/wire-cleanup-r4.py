"""Cleanup loop, round 4 (stage 3 of work/cleanup/PLAN.md): skip hidden top-level subtrees in the
renderer's per-frame matrix update.

    python tools/patches/wire-cleanup-r4.py            put the change in
    python tools/patches/wire-cleanup-r4.py --remove   take it out again

work/cleanup/scenecount.mjs counted 3081 objects in the scene during play, about 1900 of them under
hidden direct children of the scene that never move while hidden: the afterimage and ghost pools of
Rin (rinblend.ts), Kaede (kaedeghost.ts) and Qingxiao (stringblade.ts), the colossal fox, the chase and
law_incarnate sets. three.js walks and recomputes every one of them each frame (updateMatrixWorld is
the largest three.js item in work/cleanup/profile.mjs).

The scene's own updateMatrixWorld now skips a direct child that is hidden, unless it is called with
force (scene.updateMatrixWorld(true) still reaches everything). A child is updated again on the frame
it is shown, before it is drawn: the renderer runs scene.updateMatrixWorld() first. The code that reads
a hidden object's matrixWorld calls updateWorldMatrix / updateMatrixWorld(true) on it first
(rinforms.ts, rinblend.ts, kaedeghost.ts spawn), so it does not depend on this pass.

Backup before the first run: work/kit/backup-cleanup-r4/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

SWAPS = [
    ("src/render.ts", "// cleanup-r4: hidden",
     "    scene = new T.Scene();\n",
     "    scene = new T.Scene();\n"
     "  // cleanup-r4: hidden direct children (ghost and afterimage pools, off-stage boss sets) skip the\n"
     "  // per-frame matrix pass; they are updated on the frame they are shown, and with force as before.\n"
     "  // three's own pass forces every child each frame (updateMatrix marks the scene dirty); this one\n"
     "  // does the same for shown children and reaches hidden ones only when the caller passes force.\n"
     "  scene.updateMatrixWorld = function (force?: boolean) {\n"
     "    if (this.matrixAutoUpdate) this.updateMatrix();\n"
     "    this.matrixWorld.copy(this.matrix);\n"
     "    this.matrixWorldNeedsUpdate = false;\n"
     "    for (const child of this.children) if (force || child.visible) child.updateMatrixWorld(true);\n"
     "  };\n"),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-cleanup-r4")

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
    done.append(path + ": " + marker)

backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
