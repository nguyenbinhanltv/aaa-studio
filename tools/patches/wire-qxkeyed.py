"""Re-apply the game-side hook for Qingxiao's hand-keyed, retimed attacks after
another edit removes it. Safe to run again.

    python tools/patches/wire-qxkeyed.py

A retimed clip carries `power` in qingxiao-events.json: how much later than
before it can be cancelled into the next move (tools/blender/qingxiao_keyed.py).
Its hits deal that much more, so a chained combo does the damage per second it
did before the clips grew longer.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
done = []


def swap(path, marker, old, new):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if marker in s:
        return
    if s.count(old) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, old, s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker)


swap("src/stringblade.ts", "power?: number",
     "  cancel?: number\n  speed?: number\n",
     "  cancel?: number\n  speed?: number\n  /** Damage scale of a retimed clip (see tools/blender/qingxiao_keyed.py). */\n  power?: number\n")
swap("src/team.ts", "(a.meta.power ?? 1)",
     "      weight * (s.trans ? 1.36 : 1) * clarityMul,\n",
     "      weight * (a.meta.power ?? 1) * (s.trans ? 1.36 : 1) * clarityMul,\n")
print("\n".join(done) if done else "already wired")
