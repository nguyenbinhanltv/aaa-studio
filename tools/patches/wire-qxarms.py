"""Hook for Qingxiao's redone stance and run arms (tools/blender/qingxiao_arms.py)
in tools/blender/qingxiao.py, a file other sessions also edit. Safe to run again.

    python tools/patches/wire-qxarms.py            put the hook in
    python tools/patches/wire-qxarms.py --remove   take it out again

The hook installs qingxiao_arms into the flying-sword module right after
qingxiao.py imports it: the hand behind the back and the hanging right hand of
the stances move clear of the body, and the run, sprint, run start/stop and
pivot get a fore-and-aft arm swing. QX_ARMS=0 switches it off at export time.
Backup of the file before the first run: work/kit/backup-qx-arms/.
"""
import io
import os
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

OLD = "import qingxiao_flysword as flysword  # noqa: E402\n"
NEW = (OLD + "import qingxiao_arms  # noqa: E402  (tools/patches/wire-qxarms.py)\n\n"
       "qingxiao_arms.install(flysword)\n")
MARK = "qingxiao_arms.install(flysword)"


def swap(path, marker, old, new):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if REMOVE:
        old, new = new, old
        if marker not in s:
            return
    elif marker in s:
        return
    if s.count(old) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, old, s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(("removed " if REMOVE else "") + path + ": " + marker)


swap("tools/blender/qingxiao.py", MARK, OLD, NEW)
print("\n".join(done) if done else ("not wired" if REMOVE else "already wired"))
