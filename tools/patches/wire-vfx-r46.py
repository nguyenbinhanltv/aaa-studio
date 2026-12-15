"""VFX loop round 46 (the user, 2026-12-15: "Làm cả A B C D", B = her poses): with the director, the transformation
plays the 2.9 s clip Transform_In_Cine (tools/patches/rin-transform-cine.py, installed by
tools/patches/rin-transform-cine-install.py: head bowed over crossed wrists, floating with her arms spread, the arm
raised as the greatsword forms) instead of holding Transform_In's last pose. Without the director nothing changes.
Needs wire-vfx-r45.py and the installed clip (src/clips.json names it, so TypeScript knows the pose).

    python tools/patches/wire-vfx-r46.py            put the changes in
    python tools/patches/wire-vfx-r46.py --remove   take them out again

Backup before the first run: work/kit/backup-vfx-r46/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RC = "src/rincinematics.ts"
SWAPS = [
    (DF, 'host.begin(host.play ? "Transform_In_Cine" : "Transform_In", 2); // vfx-r46',
     '    host.begin("Transform_In", 2);\n    move = null;\n    host.protect(1.1);',
     '    host.begin(host.play ? "Transform_In_Cine" : "Transform_In", 2); // vfx-r46: the staged clip with the director\n    move = null;\n    host.protect(1.1);'),
    (DF, 'held.left = 0; // vfx-r46',
     '      held.left = 2.7; // vfx-r44 (was 1.62)\n',
     "      held.left = 0; // vfx-r46: Transform_In_Cine runs the whole sequence (r44 held Transform_In's end 2.7 s)\n"),
    (RC, 'Transform_In_Cine (2.9 s) plays under',
     '// The clip Transform_In is 1.1 s long: the kit holds its last pose under the later shots (src/dualform.ts, dress),\n// while her clock and her effects run on.',
     '// vfx-r46: the clip Transform_In_Cine (2.9 s) plays under these shots, keyed on the same beats\n// (tools/patches/rin-transform-cine.py); Transform_In (1.1 s) is only for play without the director.'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r46")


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
        sys.exit("%s: expected one %r, found %d" % (path, old[:90], s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])


backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
