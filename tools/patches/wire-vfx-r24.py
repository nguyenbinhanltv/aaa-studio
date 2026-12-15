"""VFX loop round 24 (work/vfx-loop/BACKLOG.md item 24, "18b"): the lead sword's swing trail reads as a cyan
glass streak, not a white hairline over the small swords.

    python tools/patches/wire-vfx-r24.py            put the changes in
    python tools/patches/wire-vfx-r24.py --remove   take them out again

Why: Xiao's swings draw no crescent at the hilt (team.ts 'smear': qxvfx step C); the swing is the lead
sword's own trail (src/flysword.ts): a white hairline along the tip path (0.92, 1, 0.98 at x1.5) in a
narrow cyan glow (x0.5). Over the small swords and the bright floor the white core is what shows, so the
swings read as white streaks (rounds 12 and 16 ruled out the swarm streaks and only partly the cut threads).

What (src/flysword.ts, trail fragment only): the core a pale cyan (0.5, 0.95, 1) at x1.0, the glow wider
(power 6, was 10) and x0.7, its colour a deeper cyan (0.1, 0.78, 0.86), the sheet toward the grip x0.08.
Trail length, life and sampling unchanged.

Backup before the first run: work/kit/backup-vfx-r24/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

FS = "src/flysword.ts"

SWAPS = [
    (
        FS,
        "// vfx-r24: a cyan glass streak",
        """          float core = pow(vInfo.x, 60.) * 1.5;
          float edge = pow(vInfo.x, 10.) * .5;
          float sheet = pow(vInfo.x, 3.) * .05;
          if (s * (core + edge + sheet) < .004) discard;
          gl_FragColor = vec4((vec3(.14, .86, .82) * (edge + sheet) + vec3(.92, 1., .98) * core) * s, 1.);
""",
        """          // vfx-r24: a cyan glass streak: pale cyan core, a wider deeper glow (the white hairline read as white streaks).
          float core = pow(vInfo.x, 60.) * 1.0;
          float edge = pow(vInfo.x, 6.) * .7;
          float sheet = pow(vInfo.x, 3.) * .08;
          if (s * (core + edge + sheet) < .004) discard;
          gl_FragColor = vec4((vec3(.1, .78, .86) * (edge + sheet) + vec3(.5, .95, 1.) * core) * s, 1.);
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r24")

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
