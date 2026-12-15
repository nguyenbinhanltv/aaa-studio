"""VFX loop round 18 (work/vfx-loop/BACKLOG.md item 20, what round 14 left): the white cone of Qingxiao's
ultimate beam reads deep cyan glass, not a white wedge.

    python tools/patches/wire-vfx-r18.py            put the changes in
    python tools/patches/wire-vfx-r18.py --remove   take them out again

Why: after round 14 the peak frames (11-12% near-white, video 0.65%) are a white wedge from Xiao toward
the target: the beam's core cone (0.46 -> 1.85 m, additive) seen from behind her, over its two crossed
blade sheets, also additive. Each alone is cyan; stacked over the bright sky they add up to white.

What (src/qingvfx.ts, beam layers 1 and 2; round 8's lines):
  - core: a deeper cyan (0.1, 0.72, 0.88 for 0.24, 1, 0.96), the white share of the helix halved, x0.4 (was x0.55);
  - blade sheets: x0.8 (was x1.1); the white spine and the gold rim unchanged.
The ink sheath, muzzle rings, timing and sweep are unchanged.
Needs round 8: apply wire-vfx-r8.py first; remove this round before removing round 8.

Backup before the first run: work/kit/backup-vfx-r18/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

QV = "src/qingvfx.ts"

SWAPS = [
    (
        QV,
        "// vfx-r18: deep cyan core",
        """        vec3 col = mix(cyan, white, 0.12 + 0.3 * helix) * (0.78 + 0.38 * turb) * 0.55; // vfx-r8: mostly cyan, dimmer
""",
        """        // vfx-r18: deep cyan core, less white, dimmer (stacked over the blade sheets it read as a white cone).
        vec3 col = mix(vec3(0.1, 0.72, 0.88), white, 0.06 + 0.15 * helix) * (0.78 + 0.38 * turb) * 0.4;
""",
    ),
    (
        QV,
        "* 0.8 * env, clamp((wing + goldRim * 0.6)",
        """        gl_FragColor = vec4(col * 1.1 * env, clamp((wing + goldRim * 0.6) * len * env, 0.0, 1.0)); // vfx-r8: was 2.15
""",
        """        gl_FragColor = vec4(col * 0.8 * env, clamp((wing + goldRim * 0.6) * len * env, 0.0, 1.0)); // vfx-r18: was 1.1 (r8), 2.15
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r18")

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
