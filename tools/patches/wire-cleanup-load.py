"""Cleanup stage 2 (approved by the user 2026-12-15): faster first load.

    python tools/patches/wire-cleanup-load.py            put the change in
    python tools/patches/wire-cleanup-load.py --remove   take it out again

What:
  index.html     preloads every model the game loads at start-up. main.ts still builds the
                 scene one step at a time (world() relies on that order to tell its own objects
                 apart), but the downloads now all start at once instead of one after another.
  src/impact.ts  the four VFX flipbooks load as lossless WebP (same pixels, ~half the bytes).
                 Run `node tools/optimize-assets.mjs` first: it writes the .webp files.

Backup before the first run: work/kit/backup-cleanup-load/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

# First-use order of src/main.ts start(): actors, stringblade, rinForms, world, foxBoss, impactKit, director, kaede.
MODELS = [
    "hero.glb", "blade.glb", "dummy.glb",
    "qingxiao/qingxiao.glb", "weapons/qingxiao_jian.glb",
    "rin/base.glb", "rin/sovereign.glb", "weapons/rin_katana.glb", "weapons/rin_greatsword.glb",
    "env/sanctuary.glb",
    "boss_fox/boss_fox.glb", "boss_fox/boss_fox_colossal.glb",
    "vfx/vfx_meshes.glb", "cinematics.glb",
    "kaede/kaede.glb",
]
ICON = '    <link rel="icon" href="data:," />\n'
PRELOAD = ICON + "    <!-- cleanup-load: start every start-up model download at once (main.ts awaits them in order) -->\n" + "".join(
    '    <link rel="preload" href="/assets/%s" as="fetch" crossorigin />\n' % m for m in MODELS
)

SWAPS = [
    ("index.html", "<!-- cleanup-load:", ICON, PRELOAD),
    (
        "src/impact.ts",
        "// cleanup-load: lossless WebP",
        '    ].map((x) => loader.loadAsync(base + x + ".png")),\n',
        '    ].map((x) => loader.loadAsync(base + x + ".webp")), // cleanup-load: lossless WebP of the PNG frames\n',
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-cleanup-load")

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

if not REMOVE:
    missing = [m for m in ("flipbook_havoc_ink", "flipbook_energy_slash", "flipbook_frequency_arcs", "flipbook_impact_burst", "ripple_normal")
               if not os.path.exists(os.path.join(ROOT, "public", "assets", "vfx", "%s.webp" % m))]
    if missing:
        sys.exit("run `node tools/optimize-assets.mjs` first; missing webp: " + ", ".join(missing))
backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
