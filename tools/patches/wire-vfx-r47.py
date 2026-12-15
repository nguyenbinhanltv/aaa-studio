"""VFX loop round 47: framing for the new clip Transform_In_Cine (r46). Her head now bows deeper and she floats up to
0.45 m, so shot 1 (above her head) showed only hair over the arena, and shot 6 (low orbit) sat between her legs.

    python tools/patches/wire-vfx-r47.py            put the changes in
    python tools/patches/wire-vfx-r47.py --remove   take them out again

Shot 1 from in front and a little above, her face and crossed wrists in frame; the void from the first beat (was the
water closing at 0.42); her base body and katana until the white flash, where the clip changes her outfit
(the dissolve buried shot 1 in shards; tests/dualform.mjs allows the later start, tests/combat-assets.mjs counts 61 clips); shot 6 further out and higher, looking up at the raised blade.
Backup before the first run: work/kit/backup-vfx-r47/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RC = "src/rincinematics.ts"
TD = "tests/dualform.mjs"
TA = "tests/combat-assets.mjs"
SWAPS = [
    (RC, '[0.0, 2.05, 2.15], // vfx-r47',
     '        [0.02, 2.5, 1.5],\n        [0.02, 2.36, 1.32],\n      ],\n      look: [[0, 1.6, 0]],\n      lift: 1,\n      fov: [36, 33],',
     '        [0.0, 2.05, 2.15], // vfx-r47: in front, a little above (was over her head at 2.5)\n        [0.0, 1.96, 1.9],\n      ],\n      look: [[0, 1.48, 0]],\n      lift: 1,\n      fov: [40, 37],'),
    (RC, '[-1.45, 0.82, 1.35], // vfx-r47',
     '        [-1.0, 0.55, 1.0], // vfx-r45: closer\n        [-1.3, 0.62, 0.08],\n        [-0.7, 0.78, -1.0],\n      ],\n      look: [[0, 1.75, 0]],',
     '        [-1.45, 0.82, 1.35], // vfx-r47: out and up (r45 sat between her legs once she floats)\n        [-1.8, 0.9, 0.1],\n        [-1.05, 1.02, -1.4],\n      ],\n      look: [[0, 1.98, 0]],'),
    (DF, 'cine.room(pos, 2.62); // vfx-r47',
     '    if (cue === "wrists") {\n',
     '    if (cue === "wrists") {\n      cine.room(pos, 2.62); // vfx-r47: the void from the first beat to the white flash\n      cine.lens(0.6, 0.6, 2.62);\n'),
    (DF, '// vfx-r47: the void starts at the wrists',
     '      cine.room(pos, 2.3); // vfx-r45: the void, until the white flash\n      cine.lens(0.7, 0.75, 2.3);\n',
     '      cine.lens(0.7, 0.75, 2.22); // vfx-r47: the void starts at the wrists (r45 opened it here)\n'),
    (DF, 'let dressLater = 0; // vfx-r47',
     '  const cine = rinCine(glow, add); // vfx-r45: void, shaft, light swords, glass blade, lens\n',
     '  const cine = rinCine(glow, add); // vfx-r45: void, shaft, light swords, glass blade, lens\n  let dressLater = 0; // vfx-r47: seconds before the Sovereign body may dissolve in (the clip changes at the flash)\n'),
    (DF, '&& dressLater <= 0; // vfx-r47',
     '    const wears = asc() && on && !host.busy();\n',
     '    const wears = asc() && on && !host.busy() && dressLater <= 0; // vfx-r47\n'),
    (DF, 'if (dressLater > 0) dressLater -= real; // vfx-r47',
     '    cine.update(real, camera); // vfx-r45\n',
     '    cine.update(real, camera); // vfx-r45\n    if (dressLater > 0) dressLater -= real; // vfx-r47\n'),
    (DF, 'dressLater = 0; // vfx-r47: clear',
     '    cine.clear(); // vfx-r45\n',
     '    cine.clear(); // vfx-r45\n    dressLater = 0; // vfx-r47: clear\n'),
    (DF, 'dressLater = 0; // vfx-r47: the body changes under the white flash',
     '      host.frame(8, 2 * qa.stretch);\n',
     '      host.frame(8, 2 * qa.stretch);\n      dressLater = 0; // vfx-r47: the body changes under the white flash\n'),
    (DF, 'dressLater = 2.66; // vfx-r47',
     "      held.left = 0; // vfx-r46: Transform_In_Cine runs the whole sequence (r44 held Transform_In's end 2.7 s)\n",
     "      held.left = 0; // vfx-r46: Transform_In_Cine runs the whole sequence (r44 held Transform_In's end 2.7 s)\n      dressLater = 2.66; // vfx-r47: her base body (and katana) until the white flash\n"),
    (TD, 's.left > 8.5 && s.left <= 12); // vfx-r47',
     '  assert(s.left > 11 && s.left <= 12);\n',
     '  assert(s.left > 8.5 && s.left <= 12); // vfx-r47: she grows at the white flash (2.66 s in), so more of the 12 s is spent\n'),
    (TA, 'hero.animations.length, 61); // vfx-r47',
     'assert.equal(hero.animations.length, 60);\n',
     'assert.equal(hero.animations.length, 61); // vfx-r47: + Transform_In_Cine (tools/patches/rin-transform-cine.py)\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r47")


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
