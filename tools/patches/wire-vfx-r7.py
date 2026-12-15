"""VFX loop round 7 (work/vfx-loop/BACKLOG.md item 7): Rin's dodge leaves a lit square tile on the floor.

    python tools/patches/wire-vfx-r7.py            put the changes in
    python tools/patches/wire-vfx-r7.py --remove   take them out again

Why: in the reference (ref-07) the dodge leaves a square tile of cyan light about 1.5 m wide under the foot
she leaves from: a filled glow with a bright frame, nested squares and sparkles, held about half a second.
Ours was three thin spinning line squares 1.24 m wide for 0.3 s, which hardly read on a bright floor.
The afterimage already takes the outline and pose of the body she wears (rin C2, src/actors.ts) and is
not touched here.

What:
  - src/formvfx2.ts: sprite mode 3, a flat square tile (fill, bright frame, inner square, sparkles), and
    a new shape floorTile(at, half, life) that lies it on the floor;
  - src/dualform.ts dodgeTile(): the squares sigil 0.8 m (was 0.62) for 0.5 s (was 0.3), over a 0.85 m
    floor tile held 0.55 s.

Backup before the first run: work/kit/backup-vfx-r7/ (MANIFEST).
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
        ":tb.z<2.5?.4+.6*sqrt(u):.92+.08*u)",
        "(tb.z<1.5?.35+.65*u:.4+.6*sqrt(u))",
        "(tb.z<1.5?.35+.65*u:tb.z<2.5?.4+.6*sqrt(u):.92+.08*u)",
    ),
    (
        V2,
        "vMode>2.5){vec2 q=abs(vP2)",
        "\n else{float n=noise(vP2*3.+vSeed)*.6+noise(vP2*7.-vSeed)*.4;",
        "\n else if(vMode>2.5){vec2 q=abs(vP2);float m=max(q.x,q.y),fade=smoothstep(0.,.06,vU)*pow(1.-vU,1.4);"
        "\n  float frame=smoothstep(.88,.97,m)*smoothstep(1.,.97,m),inner=smoothstep(.035,0.,abs(m-.62))*.55;"
        "\n  float sp=step(.9,noise(vP2*24.+vSeed*3.+vU*5.));"
        "\n  k=(.24*(1.-.45*m)+frame*1.15+inner+sp*.9*(1.-m))*fade*smoothstep(1.,.985,m);"
        "\n  c=mix(mix(b,a,m)*vec3(.5,.88,1.15),hot,sp*.7+frame*.12);}"
        "\n else{float n=noise(vP2*3.+vSeed)*.6+noise(vP2*7.-vSeed)*.4;",
    ),
    (
        V2,
        "function floorTile(",
        """  /** `count` rings from `from` along `dir`, lit 0.06 s apart, each bursting
""",
        """  /** vfx-r7: a lit square tile lying on the floor at `at`, `half` metres from centre to edge. */
  function floorTile(at: T.Vector3, half: number, life: number) {
    sprite(p.copy(at).setY(at.y + 0.03), half, 3, life * slow.value, 0, flatTurn);
  }
  /** `count` rings from `from` along `dir`, lit 0.06 s apart, each bursting
""",
    ),
    (
        V2,
        "      floorTile, // vfx-r7",
        """      ringChain,
    },
""",
        """      ringChain,
      floorTile, // vfx-r7
    },
""",
    ),
    (
        DF,
        "// vfx-r7",
        """    sigilAt("squares", u3.copy(pos).setY(0.04), 0.62, 0.3);
""",
        """    // vfx-r7: larger and held longer, over a lit floor tile (ref-07).
    u3.copy(pos).setY(0.04);
    sigilAt("squares", u3, 0.8, 0.5);
    shapes.floorTile(u3, 0.85, 0.55);
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r7")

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
