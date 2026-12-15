"""VFX loop round 32 (the user, 2026-12-15: "Làm tiếp ba điểm còn khác với video"): Rin's ultimate. Needs
wire-vfx-r31.py.

    python tools/patches/wire-vfx-r32.py            put the changes in
    python tools/patches/wire-vfx-r32.py --remove   take them out again

1. Colour return: glass water instead of the dome. A new shape, `blobs` (src/formvfx2.ts): wobbling blobs of
   water swelling out of the burst, deep blue under a cold rim with a little caustic light inside; one
   instanced pool of 16, an ink and a light draw. The 5.5 m sphere (round 31) is gone.
2. The fan round the sky tear: five blades of different sizes and sweeps, deep-blue waves and clear glass
   crescents alternating (round 31: one size family, all waves).
3. The white fade at the end stays: the video ends white too, with vertical strings of light
   (work/rin-ref/PLAN.md 2.1), which the kit already draws.

Backup before the first run: work/kit/backup-vfx-r32/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

FV, DF = "src/formvfx2.ts", "src/dualform.ts"
SWAPS = [
    (
        FV,
        "// vfx-r32: water: glass blobs",
        """export type SigilKind = "squares" | "diamond" | "cage";
""",
        """// vfx-r32: water: glass blobs of water, deep blue under a cold rim, wobbling as they swell.
const blobVertex =
  common +
  `attribute vec4 wa,wb,wc;varying vec3 vN,vV;varying float vU,vSeed;
void main(){float age=now-wc.x,life=wc.y,t=age/slow;vU=age/max(life,1e-4);vSeed=wb.w;
 float n=sin(position.x*3.1+wb.w+t*5.)*sin(position.y*2.7-wb.w*1.3+t*4.)*sin(position.z*3.4+t*3.);
 float grow=back(clamp(age/(.18*slow),0.,1.))*(1.+.35*vU);
 vec3 p=position*(1.+.22*n)*wa.w*grow+wa.xyz+wb.xyz*(1.-exp(-t*3.))/3.;
 vec4 mv=viewMatrix*vec4(p,1.);vV=-mv.xyz;vN=normalize(mat3(viewMatrix)*normal);
 gl_Position=(age>=0.&&age<life)?projectionMatrix*mv:vec4(2.,2.,2.,1.);}`,
  blobFragment =
    common +
    `varying vec3 vN,vV;varying float vU,vSeed;
void main(){float f=1.-abs(dot(normalize(vN),normalize(vV))),fade=pow(1.-vU,1.8);
 float rim=pow(f,2.2),cau=noise(vN.xy*6.+vSeed+now*1.5);
 ${paint("(.5-.25*rim)*fade", "(mix(b*.55,a,rim*rim)*(.07+rim*1.15)+hot*pow(f,7.)*.4+b*cau*cau*.16)*fade")}}`;

export type SigilKind = "squares" | "diamond" | "cage";
""",
    ),
    (
        FV,
        "  // vfx-r32: glass water blobs",
        """  /** `count` panes of crystal standing either side of the line, joined by a bar
""",
        """  // vfx-r32: glass water blobs swelling out of `at`, `spread` metres, for `life` seconds.
  const water = instanced(new T.IcosahedronGeometry(1, 2), 16, { wa: 4, wb: 4, wc: 4 }, blobVertex, blobFragment, true);
  function blobs(at: T.Vector3, count = 9, spread = 2.4, size = 0.8, life = 1.1) {
    for (let k = 0; k < count; k++) {
      const birth = now.value + k * 0.025 * slow.value,
        i = water.take(birth + life * slow.value);
      q.set(Math.random() - 0.5, Math.random() * 0.8 - 0.2, Math.random() - 0.5).normalize();
      p.copy(at).addScaledVector(q, spread * (0.35 + 0.35 * Math.random()));
      water.data.wa.setXYZW(i, p.x, p.y, p.z, size * (0.5 + Math.random()));
      water.data.wb.setXYZW(i, q.x * spread, q.y * spread, q.z * spread, Math.random() * 40);
      water.data.wc.setXYZW(i, birth, life * slow.value, 0, 0);
    }
  }
  /** `count` panes of crystal standing either side of the line, joined by a bar
""",
    ),
    (
        FV,
        "spikes, sprites, water]; // vfx-r32",
        """  const pools: Pool[] = [lines, panes, bits, plates, spikes, sprites];
""",
        """  const pools: Pool[] = [lines, panes, bits, plates, spikes, sprites, water]; // vfx-r32
""",
    ),
    (
        FV,
        "      blobs, // vfx-r32",
        """      floorTile, // vfx-r7
""",
        """      floorTile, // vfx-r7
      blobs, // vfx-r32
""",
    ),
    (
        DF,
        "shapes.blobs(at(1.3, u1), 10, 4.5, 0.55, 0.75); // vfx-r32",
        """    vfx.sphere(at(1.2), 0.8, 5.5, 0.7, theme.core); // vfx-r31: 5.5 m (was 9); vfx-r30: blue, not a white dome
""",
        """    shapes.blobs(at(1.3, u1), 10, 4.5, 0.55, 0.75); // vfx-r32: glass water (was a blue sphere, 9 m then 5.5 m)
""",
    ),
    (
        DF,
        "// vfx-r32: sizes and sweeps differ",
        """      shapes.glassArc(u1, u3, 3.4 + (i % 3) * 1.1, 1.7, 0.8, 0, 1.3, u2, true);
""",
        """      // vfx-r32: sizes and sweeps differ; deep-blue waves and clear glass alternate.
      shapes.glassArc(u1, u3, [5.6, 3.2, 4.4, 2.6, 4.9][i], [1.3, 2.2, 1.6, 2.5, 1.1][i], 0.7 + 0.15 * (i % 2), 0,
        [1.4, 1.0, 1.25, 0.9, 1.3][i], u2, i % 2 === 0);
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r32")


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
