"""VFX loop round 21 (work/vfx-loop/BACKLOG.md item 17): the rings of Rin's entry chain (round 5) read as
glass vortices with a body and an empty eye, not thin bright hoops.

    python tools/patches/wire-vfx-r21.py            put the changes in
    python tools/patches/wire-vfx-r21.py --remove   take them out again

Why: in the reference entry (ref-21) the rings are large swirling glass discs with a dark centre; ours
(sprite mode 1, used only by ringChain) are a 0.07-wide bright line at r 0.86 with faint three-arm
streaks inside, so the chain reads as thin white hoops.

What (src/formvfx2.ts, sprite fragment, mode 1 only): a wide band from r 0.3 to the rim, filled with a
four-arm log spiral turning as it lives, tinted cyan (red cut), under a softer rim (x1.1, was x1.6 at a
line); inside r 0.3 nothing, so the eye shows the scene behind (sprites are additive: dark = empty).
Stars, mist and the floor tile modes, sizes and timing unchanged.

Backup before the first run: work/kit/backup-vfx-r21/ (MANIFEST).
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
        "// vfx-r21: a glass vortex",
        """ else if(vMode<1.5){float an=atan(vP2.y,vP2.x);
  float ring=smoothstep(.07,0.,abs(r-.86)),arms=pow(sin(an*3.+r*9.-vU*14.+vSeed)*.5+.5,4.)*smoothstep(.86,.3,r)*smoothstep(.1,.3,r);
  k=(ring*1.6+arms*.7)*(1.-vU*vU);c=mix(b,hot,ring);}
""",
        """ else if(vMode<1.5){float an=atan(vP2.y,vP2.x);
  // vfx-r21: a glass vortex: a wide band of spiral arms under a soft rim, the eye left empty (ref-21).
  float band=smoothstep(.3,.6,r)*smoothstep(1.,.88,r),rim=smoothstep(.06,0.,abs(r-.88));
  float sw=pow(sin(an*4.+log(max(r,.05))*7.-vU*16.+vSeed)*.5+.5,3.);
  k=(band*(.2+.6*sw)+rim*1.1)*(1.-vU*vU);c=mix(mix(b,a,sw)*vec3(.45,.88,1.1),hot,rim*.5);}
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r21")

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
