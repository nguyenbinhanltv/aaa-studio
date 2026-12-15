"""VFX loop round 29 (work/vfx-loop/BACKLOG.md item 14, approved by the user 2026-12-15): the greatsword's
blade core glows cyan like frozen water while she holds the Sovereign form, not only once it is charged.

    python tools/patches/wire-vfx-r29.py            put the changes in
    python tools/patches/wire-vfx-r29.py --remove   take them out again

Why: the video's heavy-form greatsword has a cyan core down the blade at all times (work/rin-ref/PLAN.md
2.2). Ours lights only behind the charge front (setCharge, after her first Sovereign blow); at rest the
blade reads as plain pale steel.

What (src/rinweapons.ts, Rin's own weapon material; src/weaponkit.ts and Qingxiao's jian are untouched):
  - a `rest` dial per dressed weapon, uniform rwRest; dressRinWeapons() sets it to GREAT_REST on the
    greatsword only (katana and scabbard stay 0);
  - in the blade's emission: a thin cyan vein down the middle of the blade and a softer blue band round
    it, with slow light moving through it like water under ice; tapered at the guard and the tip,
    dimmed by 60% as the charge comes in so the charged core is not doubled;
  - ?formQA: __weapons.rest(0..1) sets it for captures.
Same program for every weapon (no new compile, no draw call); the hand-off cut still applies.

Backup before the first run: work/kit/backup-vfx-r29/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RW = "src/rinweapons.ts"
SWAPS = [
    (
        RW,
        "uniform float rwCharge, rwTime, rwShow, rwRest;",
        """uniform float rwCharge, rwTime, rwShow;
""",
        """uniform float rwCharge, rwTime, rwShow, rwRest;
""",
    ),
    (
        RW,
        "// vfx-r29: frozen water",
        """ totalEmissiveRadiance += rwLight * 5. * step(rwShow, .995) * smoothstep(.035, 0., rwCut);
""",
        """ totalEmissiveRadiance += rwLight * 5. * step(rwShow, .995) * smoothstep(.035, 0., rwCut);
 if (rwRest > 0.) {
   // vfx-r29: frozen water. A cyan vein down the blade at rest, a softer band round it, and slow
   // light moving through it like water under ice; tapered at the guard and the tip.
   float rwA = rwCore.x, rwX = rwCore.y * 2. - 1.;
   float rwVein = exp(-rwX * rwX / .025);
   float rwBand = exp(-rwX * rwX / .22);
   float rwIce = .7 + .3 * sin(rwA * 19. + 1.4 * sin(rwA * 53. + rwTime * .7) - rwTime * 1.3);
   float rwEnds = smoothstep(0., .08, rwA) * smoothstep(1.02, .86, rwA);
   vec3 rwFrozen = (rwBody * rwBand * .45 + rwEdge * rwVein * 1.15) * rwIce * rwEnds;
   totalEmissiveRadiance += rwFrozen * rwCore.z * rwRest * (1. - .6 * min(1., rwCharge * 2.));
 }
""",
    ),
    (
        RW,
        "type Dressed = { charge: Dial; show: Dial; rest: Dial };",
        """type Dressed = { charge: Dial; show: Dial };
""",
        """type Dressed = { charge: Dial; show: Dial; rest: Dial };
/** How bright the greatsword's resting core is (vfx-r29); the katana has none. */
export const GREAT_REST = 1;
""",
    ),
    (
        RW,
        "rest: { value: 0 } };",
        """  const dial: Dressed = { charge: { value: 0 }, show: { value: 1 } };
""",
        """  const dial: Dressed = { charge: { value: 0 }, show: { value: 1 }, rest: { value: 0 } };
""",
    ),
    (
        RW,
        "        rwRest: dial.rest,",
        """        rwShow: dial.show,
""",
        """        rwShow: dial.show,
        rwRest: dial.rest,
""",
    ),
    (
        RW,
        "dials.get(great)!.rest.value = GREAT_REST;",
        """  if (great) {
    great.add(sheath.mesh);
""",
        """  if (great) {
    dials.get(great)!.rest.value = GREAT_REST;
    great.add(sheath.mesh);
""",
    ),
    (
        RW,
        "rest: (value: number) =>",
        """        tint: tintCharge,
""",
        """        tint: tintCharge,
        // rest(0..1): the greatsword's resting core (vfx-r29).
        rest: (value: number) => great && (dials.get(great)!.rest.value = value),
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r29")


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
