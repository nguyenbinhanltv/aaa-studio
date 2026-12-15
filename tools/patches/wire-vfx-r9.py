"""VFX loop round 9 (work/vfx-loop/BACKLOG.md item 9): Rin's Sovereign chain (stages 1-3) and heavy cut
with a wide deep-blue band with a bright edge, turned to the camera.

    python tools/patches/wire-vfx-r9.py            put the changes in
    python tools/patches/wire-vfx-r9.py --remove   take them out again

Why: in the reference (ref-18, 0:30-0:36) each greatsword cut leaves a wide band across the frame, deep
blue in the body and white-hot along the leading edge. Ours drew a level glass arc (a sliver from her
camera) and two thin white cuts. formvfx2's arc shader already has a blade-wave mode (an indigo body
under a bright edge, ink layer behind it); only crossWaves used it.

What:
  - src/formvfx2.ts glassArc: optional `wave` (after `normal`) draws the pane in the blade-wave mode;
    every other call keeps the glass mode.
  - src/dualform.ts arcFacing: optional `wave`, passed on.
  - the arc shader: mode 2 is the blade wave with its ink body deep blue at the back and azure toward
    the edge (the form's own ink colour is pale, so mode 1's body read as a grey haze).
  - Sovereign stages 1-3: the level arc replaced by a camera-facing mode-2 band, 5 m radius, 1.35 rad
    sweep (about 6.2 m across, nearly flat), from the floor to above her head, tilted the other way each
    stage, 0.32 s.
  - Sovereign heavy (Sov_Lunge): the same band, 5.6 m radius, 0.36 s, over the existing cuts.
  Pass 1 (mode 1, 3.4 m, 2.5 rad) drew a white dome over a grey haze; replaced by the above.
Needs round 1 (arcFacing, the `normal` argument): apply wire-vfx-r1.py first.

Backup before the first run: work/kit/backup-vfx-r9/ (MANIFEST).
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
        "wave = false, // vfx-r9",
        """    normal?: T.Vector3, // vfx-r1: facing. The pane's normal (e.g. toward the camera); roll is then unused.
  ) {
""",
        """    normal?: T.Vector3, // vfx-r1: facing. The pane's normal (e.g. toward the camera); roll is then unused.
    wave = false, // vfx-r9: draw the pane as a blade wave (indigo body, bright edge)
  ) {
""",
    ),
    (
        V2,
        'uniformOf(g.light, "mode").value = wave ? 2 : 0; // vfx-r9',
        """    uniformOf(g.light, "cup").value = 0.6;
""",
        """    uniformOf(g.light, "cup").value = 0.6;
    uniformOf(g.light, "mode").value = wave ? 2 : 0; // vfx-r9: 2 = blade wave with a deep-blue body
""",
    ),
    (
        V2,
        "if(ink>.5&&mode>1.5)gl_FragColor.rgb",
        """ ${paint("body*fade", "c*k*fade")}}`,
  // The same band, written into the screen's bend field: a lens across its width.
""",
        """ ${paint("body*fade", "c*k*fade")}
 // vfx-r9: the Sovereign band's body deep blue at the back, azure toward its edge (ref-18).
 if(ink>.5&&mode>1.5)gl_FragColor.rgb=mix(vec3(.02,.1,.42),vec3(.08,.5,.95),smoothstep(.2,.95,vUv.y));}`,
  // The same band, written into the screen's bend field: a lens across its width.
""",
    ),
    (
        DF,
        "ahead = 1.0, wave = false) { // vfx-r9",
        """  function arcFacing(radius: number, angle: number, sweep = 2.1, life = 0.26, gain = 1, h = 1.15, ahead = 1.0) {
""",
        """  function arcFacing(radius: number, angle: number, sweep = 2.1, life = 0.26, gain = 1, h = 1.15, ahead = 1.0, wave = false) { // vfx-r9
""",
    ),
    (
        DF,
        "life, 0, gain, camDir, wave);",
        """    shapes.glassArc(arcMid, arcDir, radius, sweep, life, 0, gain, camDir);
""",
        """    shapes.glassArc(arcMid, arcDir, radius, sweep, life, 0, gain, camDir, wave);
""",
    ),
    (
        DF,
        "// vfx-r9: a wide deep-blue band",
        """      if (m.stage <= 3) arcAt(2.6, b.y > 0 ? 0.42 : -0.42, 2.3, 0.26, 1.05);
""",
        """      // vfx-r9: a wide deep-blue band with a bright edge across the frame (ref-18), tilted per stage.
      if (m.stage <= 3)
        arcFacing(5, Math.PI / 2 + (b.y > 0 ? 0.22 : -0.22), 1.35, 0.32, 1.1, 0.3 + s.alt * 0.5, 1.6, true);
""",
    ),
    (
        DF,
        "arcFacing(5.6, Math.PI / 2 - 0.12, 1.3, 0.36",
        """        vfx.cut(a, fwd, 7, 0.7, 0.28, theme.core, 0.4);
""",
        """        vfx.cut(a, fwd, 7, 0.7, 0.28, theme.core, 0.4);
        arcFacing(5.6, Math.PI / 2 - 0.12, 1.3, 0.36, 1.15, 0.25 + s.alt * 0.5, 1.8, true); // vfx-r9
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r9")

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
