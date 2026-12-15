"""VFX loop round 41 (the user, 2026-12-15: particle/VFX plan approved; step 5 of 5): cleaner sparks and embers.
Needs wire-vfx-r39.py.

    python tools/patches/wire-vfx-r41.py            put the changes in
    python tools/patches/wire-vfx-r41.py --remove   take them out again

src/havoc.ts motes:
- Sparks shrink to 45 percent over their life (were full size to the end) and fade on an eased curve over the last
  40 percent (were a straight cut over the last third); their white-hot core is 1.8 (was 2.5), so fewer of them
  cross the bloom threshold.
- Embers flicker slowly and lightly (0.8 + 0.2 sin, 10 rad over a life; were 0.6 + 0.4 sin, 40 rad: a strobe at
  60-120 fps) and fade on an eased curve.
src/fx.ts hit sparks: colour x2.5 (was x4).

Backup before the first run: work/kit/backup-vfx-r41/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

HV, FX = "src/havoc.ts", "src/fx.ts"
SWAPS = [
    (
        HV,
        "float size=iP.x*(iP.z<.5?.45+.55*iP.y:1.),kind=iP.z; // vfx-r41",
        """ float size=iP.x,kind=iP.z;
""",
        """ float size=iP.x*(iP.z<.5?.45+.55*iP.y:1.),kind=iP.z; // vfx-r41: sparks shrink over their life
""",
    ),
    (
        HV,
        "vec3(1.8)*a*a)*a*smoothstep(0.,.4,life),0.); // vfx-r41",
        """  gl_FragColor=vec4((c*2.+vec3(2.5)*a*a)*a*min(1.,life*3.),0.);
""",
        """  gl_FragColor=vec4((c*2.+vec3(1.8)*a*a)*a*smoothstep(0.,.4,life),0.); // vfx-r41: core 1.8 (was 2.5), eased fade
""",
    ),
    (
        HV,
        "(.8+.2*sin(q.w*90.+life*10.)); // vfx-r41",
        """  float a=exp(-r*r*5.)*(.6+.4*sin(q.w*90.+life*40.));
""",
        """  float a=exp(-r*r*5.)*(.8+.2*sin(q.w*90.+life*10.)); // vfx-r41: a slow, light flicker (was a strobe)
""",
    ),
    (
        HV,
        "gl_FragColor=vec4(c*a*2.4*smoothstep(0.,.45,life),0.); // vfx-r41",
        """  gl_FragColor=vec4(c*a*2.4*min(1.,life*2.5),0.);
""",
        """  gl_FragColor=vec4(c*a*2.4*smoothstep(0.,.45,life),0.); // vfx-r41: eased fade
""",
    ),
    (
        FX,
        "multiplyScalar(2.5); // vfx-r41",
        """      a.c.set(i % 4 ? color : theme.light).multiplyScalar(4);
""",
        """      a.c.set(i % 4 ? color : theme.light).multiplyScalar(2.5); // vfx-r41: x2.5 (was x4)
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r41")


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
