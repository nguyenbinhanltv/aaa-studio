"""VFX loop round 16 (work/vfx-loop/BACKLOG.md item 18): Qingxiao's skill hits draw a thinner, shorter
string-cut thread, so the white lines over her small swords thin out.

    python tools/patches/wire-vfx-r16.py            put the changes in
    python tools/patches/wire-vfx-r16.py --remove   take them out again

Why: round 12 showed the white lines over the small swords are not the swarm's streaks. On every hit of
Transcendence, Judgement, Ascendant and Heavy the hit handler also draws a "guqin-string cut thread"
(Havoc `cut`, 6.4 m, 9.5 m for Judgement, 0.095 wide), at a new angle each hit, through the target, so a
multi-hit skill leaves a fan of long white lines through the frame. The qxvfx step C cut (qxCut, one per
hit along the swing) is wire-qxvfx.py's and is not touched; Havoc's shader (src/havoc.ts) is outside
the brief's list.

What (src/team.ts, that thread only): 4.2 m (6.5 m for Judgement), 0.05 wide, 0.22 s (was 0.28). Its
colours, jag and gap are unchanged. This round doubles as attribution: if the near-white share does not
fall, these threads are not the source either.

Backup before the first run: work/kit/backup-vfx-r16/ (MANIFEST).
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
        "a.kind === 'judgement' ? 6.5 : 4.2, // vfx-r16",
        """        a.kind === 'judgement' ? 9.5 : 6.4,
        0.095,
        0.28,
""",
        """        a.kind === 'judgement' ? 6.5 : 4.2, // vfx-r16: a thinner, shorter thread
        0.05,
        0.22,
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r16")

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
