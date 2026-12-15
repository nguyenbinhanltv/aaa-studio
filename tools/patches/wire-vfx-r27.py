"""VFX loop round 27 (work/vfx-loop/BACKLOG.md item 25, "12b"): team() exposes how hard Qingxiao is dashing,
so main.ts can widen the lens 3-5 deg with it (PLAN-video step E, the half round 22 left).

    python tools/patches/wire-vfx-r27.py            put the changes in
    python tools/patches/wire-vfx-r27.py --remove   take them out again

Why: round 22 drew the speed lines from team.ts; their strength (0..1, eased in and out in about 0.1 s
while Xiao plays Judgement, Sword_Dodge or the flight glide) is what a FOV kick should follow. The camera
is main.ts's, so this round only exposes the number; the main session adds the one main.ts line.

What (src/team.ts): a getter `dash` on team()'s returned object, after `smearing`, returning round 22's
`dashLinesMat.uniforms.k.value`. Nothing reads it until main.ts does; no visual change by itself.
Needs round 22: apply wire-vfx-r22.py first; remove this round before round 22.

Backup before the first run: work/kit/backup-vfx-r27/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

TM = "src/team.ts"

SWAPS = [
    (
        TM,
        "// vfx-r27: how hard Xiao is dashing",
        """    get smearing() {
      return qSmearing
    },
""",
        """    get smearing() {
      return qSmearing
    },
    // vfx-r27: how hard Xiao is dashing, 0..1 (round 22's speed lines); main.ts may widen the lens with it.
    get dash() {
      return dashLinesMat.uniforms.k.value as number
    },
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r27")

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
