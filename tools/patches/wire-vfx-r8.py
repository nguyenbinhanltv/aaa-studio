"""VFX loop round 8 (work/vfx-loop/BACKLOG.md item 8): Qingxiao's ultimate (Billows Beneath Heaven) ends
in cyan, not in a white-out.

    python tools/patches/wire-vfx-r8.py            put the changes in
    python tools/patches/wire-vfx-r8.py --remove   take them out again

Why: measured on the side build (work/vfx-loop/shots/r8-look, 28 frames over the clip) the last hit drives
the near-white share to 14-17% for about 0.7 s; the reference video stays under 1% and keeps its light cyan.
The white comes from the last cut (30 m long, 1.28 wide, jade.light), the slam, dome and shock rings in
their default near-white colour, and the colossal beam's core, which is mostly white.

What:
  - src/team.ts, the Liberation's last hit only (Heaven's Reckoning and plunges unchanged): the cut 20 m
    long, 0.5 wide, in jade.edge; the slam 4.4 m, dome 5.6 m, shock 6 m, all in jade.edge; the gold shock
    8.5 m; wave pulse 9 m; bolts 8; particles 2048. The sounds and chord are unchanged. This sits before the
    qxvfx block (tools/patches/wire-qxvfx.py), which is not edited: the block now skips the last hit.
  - src/qingvfx.ts, the colossal beam: the core mostly cyan (white 0.12 + 0.3 * helix, was 0.44 + 0.32) and
    at 0.55 of its light; the blade fan white only along its spine and at half its light (1.1, was 2.15).
    The floor ripple (also used by other moves) with less white foam: celadon 0.9 (1.38), foam 0.3 (0.85).
  First pass changed only the cut and rings and measured no gain: the white-out is the beam and the ripple.

Backup before the first run: work/kit/backup-vfx-r8/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

TM = "src/team.ts"
QV = "src/qingvfx.ts"

SWAPS = [
    (
        TM,
        "final ? 20 : 13.5, // vfx-r8",
        """        final ? 30 : 13.5,
        final ? 1.28 : 0.14,
        final ? 1.22 : 0.36,
        final ? jade.light : isGoldCut ? '#ffd478' : jade.edge,
""",
        """        final ? 20 : 13.5, // vfx-r8: the last cut thinner, shorter and cyan
        final ? 0.5 : 0.14,
        final ? 0.8 : 0.36,
        final ? jade.edge : isGoldCut ? '#ffd478' : jade.edge,
""",
    ),
    (
        TM,
        "// vfx-r8: the Liberation's last hit",
        """    if (slam) {
""",
        """    // vfx-r8: the Liberation's last hit smaller and in cyan (video under 1% near-white); the block below
    // keeps Heaven's Reckoning and plunges as they were.
    if (final) {
      kit.slam(target, 4.4, jade.edge)
      kit.dome(target, 5.6, 0.72, jade.edge)
      kit.shock(target, 6.0, 0.62, jade.edge)
      kit.shock(target, 8.5, 0.86, '#ffd478', 0.07)
      kit.wavePulse(target, 9.0, 0.56, 0.018)
      chord()
      playSlot('sfx_qing_liberation_burst', 0.96, 1.0)
      kit.bolts(center, 8, 9)
      kit.particles.emit(center, 8.4, 1.12, 2048)
    }
    if (slam && !final) {
""",
    ),
    (
        QV,
        "0.12 + 0.3 * helix) * (0.78 + 0.38 * turb) * 0.55; // vfx-r8",
        "        vec3 col = mix(cyan, white, 0.44 + 0.32 * helix) * (0.78 + 0.38 * turb);\n",
        "        vec3 col = mix(cyan, white, 0.12 + 0.3 * helix) * (0.78 + 0.38 * turb) * 0.55; // vfx-r8: mostly cyan, dimmer\n",
    ),
    (
        QV,
        "pow(max(0.0, 1.0 - dist), 6.0)); // vfx-r8",
        "        vec3 col = mix(vec3(0.09, 0.86, 0.80), vec3(0.94, 1.0, 1.0), pow(max(0.0, 1.0 - dist), 2.0));\n",
        "        vec3 col = mix(vec3(0.09, 0.86, 0.80), vec3(0.94, 1.0, 1.0), pow(max(0.0, 1.0 - dist), 6.0)); // vfx-r8: white only at the spine\n",
    ),
    (
        QV,
        "col * 1.1 * env, clamp((wing + goldRim * 0.6)",
        "        gl_FragColor = vec4(col * 2.15 * env, clamp((wing + goldRim * 0.6) * len * env, 0.0, 1.0));\n",
        "        gl_FragColor = vec4(col * 1.1 * env, clamp((wing + goldRim * 0.6) * len * env, 0.0, 1.0)); // vfx-r8: was 2.15\n",
    ),
    (
        QV,
        "celadon * crest * 0.9 + alabaster * foam * 0.3",
        "          vec3 lightRgb = celadon * crest * 1.38 + alabaster * foam * 0.85 + gold * (goldRing * 1.55 + foam * 0.35);\n",
        "          vec3 lightRgb = celadon * crest * 0.9 + alabaster * foam * 0.3 + gold * (goldRing * 1.2 + foam * 0.15); // vfx-r8: less white foam\n",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r8")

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
