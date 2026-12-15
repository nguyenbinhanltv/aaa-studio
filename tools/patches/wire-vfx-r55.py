"""VFX loop round 55: after r54's review against the clip (C:/Users/PC/Videos/1215/1215-1.mp4).

    python tools/patches/wire-vfx-r55.py            put the changes in
    python tools/patches/wire-vfx-r55.py --remove   take them out again

The wider shaft (r54) burned to a white box with hard sides: it is dimmer (0.6) and falls off more softly from its
middle. The cut back to the arena is the clip's grey smear rather than two pure white frames: the soft edge at full
for 0.14 s under the white fade (0.2 s). tests/dualform.mjs waits for the transformation
sequence to end before the Sovereign chain (she now grows mid-sequence, r52).
Backup before the first run: work/kit/backup-vfx-r55/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
TD = "tests/dualform.mjs"
SWAPS = [
    (DF,
     '// vfx-r55: dimmer, softer sides',
     'k=pow(fc,1.3)*(.9+.1*sin(yy*23.-time*3.+vUv.x*12.))*smoothstep(0.,.12,yy)*smoothstep(1.,.75,yy)*mix(.5,1.4,yy)*(gl_FrontFacing?.4:1.); // vfx-r51: soft, no stripes',
     'k=.6*pow(fc,2.)*(.9+.1*sin(yy*23.-time*3.+vUv.x*12.))*smoothstep(0.,.12,yy)*smoothstep(1.,.75,yy)*mix(.5,1.4,yy)*(gl_FrontFacing?.4:1.); // vfx-r55: dimmer, softer sides; vfx-r51: soft, no stripes'),
    (DF,
     'cine.lens(0.9, 1, 0.14); // vfx-r55',
     '      host.frame(8, 2 * qa.stretch);\n      dressLater = 0; // vfx-r47: the body changes under the white flash\n      whiten(0.16);\n',
     "      cine.lens(0.9, 1, 0.14); // vfx-r55: the clip's grey smear at the cut (was two white frames)\n      dressLater = 0; // vfx-r47: the body changes under the white flash\n      whiten(0.2);\n"),
    (TD,
     'until the transformation sequence is over: vfx-r55',
     '  await until("she hovers", (s) => Math.abs(s.alt - 0.16) < 0.02);\n',
     '  await until("she hovers", (s) => Math.abs(s.alt - 0.16) < 0.02);\n  // Wait until the transformation sequence is over: vfx-r55 (she grows at 0.5 s since r52, mid-sequence, and input waits for its end)\n  await page.waitForSelector("#hud:not(.cinematic)", { timeout: 5000 });\n'),
    (TD,
     '// vfx-r52: she grows under the white star',
     '  assert(s.left > 8.5 && s.left <= 12); // vfx-r47: she grows at the white flash (2.66 s in), so more of the 12 s is spent\n',
     '  assert(s.left > 8.5 && s.left <= 12); // vfx-r52: she grows under the white star (0.5 s in); vfx-r47 allowed for 2.66 s\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r55")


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
