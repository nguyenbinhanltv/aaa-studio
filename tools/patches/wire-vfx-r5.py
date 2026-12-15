"""VFX loop round 5 (work/vfx-loop/BACKLOG.md item 5): Rin's counter, which is also her swap-in, opens with
two crossing glass crescents and a chain of five rings to the target that ends in a four-point star.

    python tools/patches/wire-vfx-r5.py            put the changes in
    python tools/patches/wire-vfx-r5.py --remove   take them out again

Why: in the reference (ref-21, 0:49-0:53) the light form's entry is two glass crescents, then a chain of
vortex rings lighting one after another and bursting into a four-point star. The shape library has had
`ringChain` since D1, but no move fired it. Swapping Rin in plays Dodge_Counter (src/main.ts swap()), and
so does a perfect-dodge counter; both get the marks.

What (src/dualform.ts, Dodge_Counter hit in strike()):
  - two crescents facing the camera (arcFacing, from round 1), crossing: one at once, one 70 ms later;
  - ringChain: 5 rings (1.35 m) from her chest toward the target, spread over the distance (2.5-6.5 m);
  - src/formvfx2.ts ringChain (fired by nothing else): each ring holds 0.24 s instead of 0.11 s and its
    burst lasts 0.1 s instead of 0.06 s, so the chain reads at full speed;
  - a star on the target 0.32 s later, as the last ring bursts.
The four quick cuts, damage, energy and timings are unchanged. Needs round 1 (arcFacing): apply
wire-vfx-r1.py first; removing round 1 needs this round removed before it.

Backup of src/dualform.ts and src/formvfx2.ts before the first run: work/kit/backup-vfx-r5/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"

V2 = "src/formvfx2.ts"

SWAPS = [
    (
        V2,
        "0.24 * slow.value, at, quat); // vfx-r5",
        """      sprite(p, size, 1, 0.11 * slow.value, at, quat);
      sprite(p, size * 1.5, 0, 0.06 * slow.value, at + 0.06 * slow.value);
""",
        """      sprite(p, size, 1, 0.24 * slow.value, at, quat); // vfx-r5: held long enough to read
      sprite(p, size * 1.5, 0, 0.1 * slow.value, at + 0.2 * slow.value);
""",
    ),
    (
        DF,
        "vfx-r5: the entry",
        """        // Four quick cuts where the classic counter has one.
""",
        """        // vfx-r5: the entry (also the swap-in): two crossing glass crescents, then a chain of five
        // rings to the target that bursts into a four-point star.
        arcFacing(2.4, -0.6, 2.0, 0.3, 1.05, 1.2, 0.8);
        later(0.07, () => arcFacing(2.4, Math.PI + 0.6, 2.0, 0.3, 1.05, 1.2, 0.8));
        u1.copy(pos).setY(1.2 + s.alt);
        u2.copy(target).sub(pos).setY(0);
        if (u2.lengthSq() < 0.01) u2.copy(fwd);
        const span = Math.min(6.5, Math.max(2.5, u2.length()));
        shapes.ringChain(u1, u2.normalize(), 5, span / 5, 1.35);
        later(0.32, () => starAt(1.3));
        // Four quick cuts where the classic counter has one.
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
