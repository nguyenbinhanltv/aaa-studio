"""Cleanup loop, round 2 (stage 3 of work/cleanup/PLAN.md, approved by the user 2026-12-15).

    python tools/patches/wire-cleanup-r2.py            put the change in
    python tools/patches/wire-cleanup-r2.py --remove   take it out again

Kaede joins the start-up shader warm-up. Before this, a CPU profile of a three-character fight
(work/cleanup/probe-frame.mjs) linked about 15 shader programs mid-fight, all of them hers: the toon
skin, face and scythe materials, her ink outline, their shadow-depth variants and her blade trail.
Each one compiled on the first swap to her, a hitch in play. Now her body, outline, afterimage and
trail are shown during main.ts's warm-up (compileAsync plus the warm-up renders, which also draw the
shadow map), exactly like Qingxiao's (stringblade.ts warm), and hidden again before play.

  src/kaede.ts       warm(on): shows/hides her holder, afterimage and trail
  src/kaedeghost.ts  warm(on): the afterimage root
  src/main.ts        kaedeRig.warm(true/false) beside party.warm(true/false)
  src/render.ts      warmup() also compiles every hidden object (lights excepted): Qingxiao's flying-sword
                     streaks and trail, the dash speed lines and any later VFX pool were still compiling
                     on first use (probe: 15 programs mid-fight before this round, 2-3 after Kaede alone)

Backup before the first run: work/kit/backup-cleanup-r2/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

SWAPS = [
    ("src/kaedeghost.ts", "// cleanup-r2: warm",
     "    clear() {\n      left = 0;\n      root.visible = false;\n    },\n",
     "    clear() {\n      left = 0;\n      root.visible = false;\n    },\n"
     "    /** start-up warm-up: draw the afterimage once so its shader compiles under the loading screen */\n"
     "    warm(on: boolean) { // cleanup-r2: warm\n      left = 0;\n      root.visible = on;\n    },\n"),
    ("src/kaede.ts", "// cleanup-r2: warm",
     "    cine,\n    enter,\n",
     "    cine,\n    enter,\n"
     "    /** start-up warm-up (main.ts): her body, outline, afterimage and trail are drawn once under the\n"
     "     * loading screen, so their shaders and shadow variants never compile on the first swap to her */\n"
     "    warm(on: boolean) { // cleanup-r2: warm\n"
     "      holder.visible = on || shown;\n"
     "      ghost.warm(on);\n"
     "      trail.mesh.visible = on;\n"
     "      if (on) model.updateMatrixWorld(true);\n"
     "    },\n"),
    ("src/render.ts", "// cleanup-r2: compile hidden",
     "  async function warmup() {\n    await r.compileAsync(scene, camera);\n",
     "  async function warmup() {\n"
     "    // cleanup-r2: compile hidden objects too (VFX pools, trails, speed lines, other characters' effects), so\n"
     "    // nothing compiles on its first use mid-fight. Lights keep their state: the light count is part of\n"
     "    // every lit program, and a light shown here would compile programs the game never uses.\n"
     "    const seen = new Set<T.Object3D>(), flipped: [T.Object3D, boolean][] = [];\n"
     "    scene.traverseVisible((o) => seen.add(o));\n"
     "    scene.traverse((o) => {\n"
     "      if (seen.has(o)) return;\n"
     "      const want = !(o as T.Light).isLight;\n"
     "      if (o.visible !== want) flipped.push([o, o.visible]), (o.visible = want);\n"
     "    });\n"
     "    // Compile into the composer's target, as the game draws: on the canvas three would build the\n"
     "    // tone-mapped sRGB variant of every program, which play never uses.\n"
     "    const target = r.getRenderTarget();\n"
     "    r.setRenderTarget(composer.readBuffer);\n"
     "    await r.compileAsync(scene, camera);\n"
     "    r.setRenderTarget(target);\n"
     "    for (const [o, v] of flipped) o.visible = v;\n"),
    ("src/main.ts", "kaedeRig.warm(true) // cleanup-r2",
     "  party.warm(true)\n",
     "  party.warm(true)\n  kaedeRig.warm(true) // cleanup-r2: Kaede's shaders compile under the loading screen too\n"),
    ("src/main.ts", "kaedeRig.warm(false) // cleanup-r2",
     "  party.warm(false)\n",
     "  party.warm(false)\n  kaedeRig.warm(false) // cleanup-r2\n"),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-cleanup-r2")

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
