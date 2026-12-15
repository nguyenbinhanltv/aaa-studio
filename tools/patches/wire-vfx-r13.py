"""VFX loop round 13 (work/vfx-loop/BACKLOG.md item 21): the Sovereign band and X (rounds 9 and 11) read
deep blue with a bright edge, not as a pale haze under a white rim.

    python tools/patches/wire-vfx-r13.py            put the changes in
    python tools/patches/wire-vfx-r13.py --remove   take them out again

Why: in arc mode 2 (round 9) the ink body is deep blue, but the additive light layer lays its pale fill
(0.22 of the form's light colour) over the whole body and a white edge 2.4x bright, so the band read pale
with a white rim (near-white share up to twice the video's: ref-18 3.6%, ref-19 1.4%).

What (src/formvfx2.ts, arc fragment, mode 2 only; glass arcs and crossWaves unchanged):
  - light layer: the body's fill down to about a tenth, the edge tinted toward azure (0.35, 0.6, 0.9);
  - ink layer: alpha x1.25 (capped at 1), so the deep blue holds while the band fades.
Needs round 9: apply wire-vfx-r9.py first; remove this round before removing round 9.

Backup before the first run: work/kit/backup-vfx-r13/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

V2 = "src/formvfx2.ts"

SWAPS = [
    (
        V2,
        "// vfx-r13: mode 2's light",
        """ if(ink>.5&&mode>1.5)gl_FragColor.rgb=mix(vec3(.02,.1,.42),vec3(.08,.5,.95),smoothstep(.2,.95,vUv.y));}`,
""",
        """ if(ink>.5&&mode>1.5)gl_FragColor.rgb=mix(vec3(.02,.1,.42),vec3(.08,.5,.95),smoothstep(.2,.95,vUv.y));
 // vfx-r13: mode 2's light only on the edge, tinted azure; its ink a little more opaque.
 if(ink<.5&&mode>1.5)gl_FragColor.rgb*=vec3(.35,.6,.9)*(.1+.9*pow(smoothstep(.78,1.,vUv.y),2.));
 if(ink>.5&&mode>1.5)gl_FragColor.a=min(1.,gl_FragColor.a*1.25);}`,
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r13")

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
