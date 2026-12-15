"""VFX loop round 4 (work/vfx-loop/BACKLOG.md item 4): the glass ribbons behind Qingxiao's circling swords
read like the reference's wide, curved glass bands with light running along the edge.

    python tools/patches/wire-vfx-r4.py            put the changes in
    python tools/patches/wire-vfx-r4.py --remove   take them out again

Why: in the reference (ref-04, 0:14.33) the swords circling her leave wide, clear, curved bands. The game's
ribbons from Severing Note: Ascendant (swarm.orbit) were 0.45 m wide and lit only on a hairline at each rim:
thin and faint (PLAN-video C4).

What (src/qingswarm.ts):
  - orbit: the ribbon's half width 0.15 -> 0.28 (x sword size 1.5: about 0.85 m wide).
  - glass ribbon shader: rims a little brighter, a faint tinted body (0.03 -> 0.05) so the band reads as a
    pane, and a pulse of light that runs along both rims toward the tail.
Only orbit sets trail kind 2, so streak trails and every other move are untouched. Damage, timings, audio
and Rin are untouched.

Backup of src/qingswarm.ts before the first run: work/kit/backup-vfx-r4/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

SW = "src/qingswarm.ts"

SWAPS = [
    (
        SW,
        "bl.tw = 0.28 // vfx-r4",
        """      bl.trail = 2
      bl.tw = 0.15
""",
        """      bl.trail = 2
      bl.tw = 0.28 // vfx-r4: a wide glass band (0.15 before)
""",
    ),
    (
        SW,
        "vfx-r4: light running along both rims",
        """          float rim = pow(x, 7.) * .8 + pow(x, 2.) * .07;
          float sheen = smoothstep(.85, 1., sin(vAlong * 9. - time * 6.) * .5 + .5) * .25;
          col = mix(vec3(.30, .92, .90), vec3(.88, 1., .98), pow(x, 4.)) * (rim + .03 + sheen * (1. - x) * .6) * life;
""",
        """          // vfx-r4: light running along both rims, and a faint tinted body so the band reads as a pane.
          float rim = pow(x, 7.) * .95 + pow(x, 2.) * .09;
          float run = pow(smoothstep(.7, 1., sin(vAlong * 6. - time * 9.) * .5 + .5), 2.) * pow(x, 5.) * .9;
          float sheen = smoothstep(.85, 1., sin(vAlong * 9. - time * 6.) * .5 + .5) * .25;
          col = mix(vec3(.30, .92, .90), vec3(.88, 1., .98), pow(x, 4.)) * (rim + run + .05 + sheen * (1. - x) * .6) * life;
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
