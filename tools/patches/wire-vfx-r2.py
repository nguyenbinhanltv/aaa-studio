"""VFX loop round 2 (work/vfx-loop/BACKLOG.md item 2): Qingxiao's Severing Note: Judgement lands as thin,
sharp light on the target, like the reference.

    python tools/patches/wire-vfx-r2.py            put the changes in
    python tools/patches/wire-vfx-r2.py --remove   take them out again

Why: Judgement's guqin event (t 0.108, before the hit) still drew the guqin strings and their sound-wave ring
over the target, with a pressure pulse: a white bloom with gold-cyan rings that covers the boss for about
half a second (work/kit/shots/vfx/cB2-judgement-*.jpg). The reference puts a small sharp star and a long thin
line on the target instead.

What (src/team.ts, new lines only; the blocks of tools/patches/wire-qxvfx.py stay byte for byte):
  - Judgement leaves QX_STRING_CLIPS: its guqin event plays the pluck only, with no strings, ring or pulse.
    Heavy, Reckoning, the intro and Victory keep theirs.
  - On a Judgement hit near the target: a small pierce star (spawnPierce 0.8) where it lands. The long thin
    thread cut (9.5 m) and the qxCut along the swing are unchanged.
Damage, reach, timings, audio and Rin are untouched.

Backup of src/team.ts before the first run: work/kit/backup-vfx-r2/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

TEAM = "src/team.ts"

SWAPS = [
    (
        TEAM,
        "vfx-r2: Judgement draws no strings",
        """
export function team(
""",
        """
/** vfx-r2: Judgement draws no strings: its guqin event plays the pluck only (see tools/patches/wire-vfx-r2.py). */
QX_STRING_CLIPS.delete('Severing_Note_Judgement')

export function team(
""",
    ),
    (
        TEAM,
        "vfx-r2: a small star where Judgement lands",
        """    swarm.struck(a.kind, a.stage, near ? target : null, pos, s.alt)
""",
        """    swarm.struck(a.kind, a.stage, near ? target : null, pos, s.alt)
    if (a.kind === 'judgement' && near) xianxia.spawnPierce(center, 0.8) // vfx-r2: a small star where Judgement lands
""",
    ),
]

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


for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
