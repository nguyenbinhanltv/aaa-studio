"""VFX loop round 37 (the user, 2026-12-15: "Làm lần lượt cả 5 mục", item 3 of 5): Rin's ultimate, the
opening. Needs wire-vfx-r36.py.

    python tools/patches/wire-vfx-r37.py            put the changes in
    python tools/patches/wire-vfx-r37.py --remove   take them out again

1. Her three sigil blades, when none stands on the field, hover lit round her raised hand for the first second of
   the ultimate (the hand close-up and the long lens), swaying behind it (away from the close-up lens), tilted point-down, small; then they go as
   her echo blades streak across the sky. Their ring and beacon stay off, so each adds two draws only.
2. The storm is in from the first frame (was from 0.05 s, easing in), so the opening is not in day colours.

Backup before the first run: work/kit/backup-vfx-r37/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
SWAPS = [
    (
        DF,
        "      // vfx-r37: in the ultimate's opening",
        """      const up = blade.left > 0;
""",
        """      // vfx-r37: in the ultimate's opening, a blade not on the field hovers lit round her raised hand.
      const hover =
        fin && fin.hit < 0 && blade.left <= 0 ? smooth(fin.t, 0, 0.12) * (1 - smooth(fin.t, 0.85, 1.05)) : 0;
      blade.group.children[1].visible = blade.group.children[2].visible = hover <= 0;
      if (hover > 0) {
        const hl = bone("LeftHand"),
          hr = bone("RightHand");
        if (hl && hr) {
          hl.getWorldPosition(u1);
          hr.getWorldPosition(u2);
          if (u2.y > u1.y) u1.copy(u2);
        } else u1.copy(chestAt).setY(chestAt.y + 0.6);
        const an = blade.i * 2.094 + time.value * 0.7;
        blade.group.visible = true;
        blade.group.position
          .copy(u1)
          .addScaledVector(side, Math.cos(an) * 0.7)
          .addScaledVector(fwd, -0.5 - 0.2 * Math.sin(an)); // behind the hand, away from the close-up lens
        blade.group.position.y += -0.55 + 0.25 * blade.i + 0.05 * Math.sin(time.value * 2 + blade.i);
        blade.sword.position.y = 0;
        blade.sword.rotation.set(0.25 * Math.sin(an), -an, 0.32 * (blade.i - 1));
        blade.sword.scale.setScalar(0.42 * (0.7 + 0.3 * hover));
        blade.fades[0].uniforms.fade.value = hover;
        continue;
      }
      const up = blade.left > 0;
""",
    ),
    (
        DF,
        "storm.level = Math.max(storm.level, 0.9); // vfx-r37",
        """        shapes.sigil("squares", u3.copy(look).setY(look.y + 0.12), 0.42, 0.5);
""",
        """        shapes.sigil("squares", u3.copy(look).setY(look.y + 0.12), 0.42, 0.5);
        storm.level = Math.max(storm.level, 0.9); // vfx-r37: the storm is in from the first frame
""",
    ),
    (
        DF,
        "playing && tc >= 0) || f.hit >= 0 ? 1 : 0; // vfx-r37",
        """storm.want = (playing && tc >= 0.05) || f.hit >= 0 ? 1 : 0;
""",
        """storm.want = (playing && tc >= 0) || f.hit >= 0 ? 1 : 0; // vfx-r37 (was tc >= 0.05)
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r37")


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
