"""VFX loop round 1 (work/vfx-loop/BACKLOG.md item 1): Rin's glass crescent reads like the reference's.

    python tools/patches/wire-vfx-r1.py            put the changes in
    python tools/patches/wire-vfx-r1.py --remove   take them out again

Why: in the reference the light chain's crescents are wide panes with a bright cyan cutting edge, a
translucent blue body and a dark ink band behind the edge, so they read on a bright floor. The game's glass
arc (src/formvfx2.ts) was additive only, with almost nothing inside its thin rim, and vanished on the pale
arena floor (D1 report: "the glass arc is faint").

What:
  - src/formvfx2.ts, glass arc: each of the 3 pooled arcs gets an ink layer (normal blending, the palette's
    ink colour) sharing the light layer's uniforms, drawn under it. The light layer has a wider leading edge,
    a white-hot core line and a faint tinted body that fills the pane. clear() now also hides the arcs.
  - src/formvfx2.ts, glassArc: optional `normal` argument; the pane is then turned to face it.
  - src/dualform.ts, base chain stages 1-3: the crescents face the camera (new arcFacing) and are about 20%
    larger (2.3/2.5/2.2 m). The old level crescents held the camera's line of sight and showed as a sliver.
Damage, reach, timings, audio and Qingxiao are untouched. Cost: one extra draw per live arc (at most 3).

Backup of the two files before the first run: work/kit/backup-vfx-r1/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

V2 = "src/formvfx2.ts"
DF = "src/dualform.ts"

SWAPS = [
    # The glass fragment: ink band behind a wider edge, a hot core line and a tinted body.
    (
        V2,
        "vfx-r1: glass",
        """  float rim=smoothstep(.88,1.,vUv.y),back2=smoothstep(.07,0.,vUv.y)*.3;
  float streak=pow(noise(vec2(vUv.y*26.+seed,vUv.x*2.2)),6.)*smoothstep(.15,.7,vUv.y);
  k=(rim*1.9+back2+pow(f,2.2)*.5+streak*.5+.035)*ends;
  c=mix(mix(b,a,smoothstep(.3,.95,vUv.y)),hot,smoothstep(.96,1.,vUv.y));
""",
        """  // vfx-r1: glass. A wider leading edge with a white-hot core line, a faint tinted body that
  // fills the pane, and (ink layer) a dark band behind the edge so it reads on a pale floor.
  float rim=smoothstep(.8,1.,vUv.y),core=smoothstep(.955,.99,vUv.y),back2=smoothstep(.07,0.,vUv.y)*.3;
  float streak=pow(noise(vec2(vUv.y*26.+seed,vUv.x*2.2)),6.)*smoothstep(.15,.7,vUv.y);
  float fill=smoothstep(.1,.85,vUv.y)*(.75+.25*noise(vec2(vUv.x*9.+seed,vUv.y*3.)));
  k=(rim*rim*1.25+core*.8+back2+pow(f,2.2)*.4+streak*.6+fill*.13+.03)*ends;
  c=mix(mix(b,a,smoothstep(.3,.95,vUv.y))*vec3(.55,.9,1.1),hot,core*.7);
  body=smoothstep(.25,.9,vUv.y)*(1.-core*.7)*.75*ends;
""",
    ),
    # The pool: an ink mesh per arc, sharing the light layer's uniforms.
    (
        V2,
        "vfx-r1: ink under the glass",
        """  const glass = Array.from({ length: 3 }, () => {
    const light = add(band, material(arcVertex, arcFragment, false, arcUniforms(0)), false);
""",
        """  const glass = Array.from({ length: 3 }, () => {
    const shared = arcUniforms(0);
    // vfx-r1: ink under the glass (same band, same uniforms, normal blending, drawn first).
    const ink = add(band, material(arcVertex, arcFragment, true, shared), true);
    const light = add(band, material(arcVertex, arcFragment, false, shared), false);
""",
    ),
    (
        V2,
        "return { ...arcState(), light, ink, bend, gain: 1 };",
        """    return { ...arcState(), light, bend, gain: 1 };
  });
  const waves""",
        """    return { ...arcState(), light, ink, bend, gain: 1 };
  });
  const waves""",
    ),
    # Firing: aim and show the ink with the light.
    (
        V2,
        "g.ink.quaternion.copy(g.light.quaternion);",
        """    g.light.visible = true;
    if (g.bend) {
      g.bend.quaternion.copy(g.light.quaternion);""",
        """    g.light.visible = true;
    g.ink.quaternion.copy(g.light.quaternion);
    g.ink.visible = true;
    if (g.bend) {
      g.bend.quaternion.copy(g.light.quaternion);""",
    ),
    # Update: hide with the light, follow its place and size.
    (
        V2,
        "        g.on = g.light.visible = g.ink.visible = false;\n        if (g.bend)",
        """        g.on = g.light.visible = false;
        if (g.bend) g.bend.visible = false;
        continue;""",
        """        g.on = g.light.visible = g.ink.visible = false;
        if (g.bend) g.bend.visible = false;
        continue;""",
    ),
    (
        V2,
        "g.ink.position.copy(g.light.position);",
        """      uniformOf(g.light, "fade").value = fade * g.gain;
""",
        """      uniformOf(g.light, "fade").value = fade * g.gain;
      g.ink.position.copy(g.light.position);
      g.ink.scale.copy(g.light.scale);
""",
    ),
    # clear(): the arcs were left drawn; hide them.
    (
        V2,
        "for (const g of glass) g.on = g.light.visible = g.ink.visible = false;",
        """    for (const g of glass) g.on = false;
""",
        """    for (const g of glass) g.on = g.light.visible = g.ink.visible = false;
""",
    ),
    # glassArc: optional `normal` — the pane's plane is set by its bulge `dir` and this normal (roll unused).
    (
        V2,
        "vfx-r1: facing",
        """    roll = 0,
    gain = 1,
  ) {
    const g =
      glass.find""",
        """    roll = 0,
    gain = 1,
    normal?: T.Vector3, // vfx-r1: facing. The pane's normal (e.g. toward the camera); roll is then unused.
  ) {
    const g =
      glass.find""",
    ),
    (
        V2,
        "if (normal) facing(g.light.quaternion, g.dir, normal);",
        """    aim(g.light.quaternion, dir, roll);
    uniformOf(g.light, "sweep").value = sweep;""",
        """    if (normal) facing(g.light.quaternion, g.dir, normal);
    else aim(g.light.quaternion, dir, roll);
    uniformOf(g.light, "sweep").value = sweep;""",
    ),
    (
        V2,
        "function facing(q: T.Quaternion, dir: T.Vector3, normal: T.Vector3)",
        """  /** A crescent of glass centred on `at`, bulging toward `dir`. `roll` turns its""",
        """  /** vfx-r1: +Z along `dir`, +Y (the band's normal) as close to `normal` as it can be. */
  function facing(q: T.Quaternion, dir: T.Vector3, normal: T.Vector3) {
    bz.copy(dir).normalize();
    by.copy(normal).addScaledVector(bz, -normal.dot(bz));
    if (by.lengthSq() < 1e-6) by.set(0, 1, 0);
    by.normalize();
    bx.crossVectors(by, bz);
    q.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
  }
  /** A crescent of glass centred on `at`, bulging toward `dir`. `roll` turns its""",
    ),
    # dualform: the base chain's crescents face the camera, like the reference's side-on panes.
    (
        DF,
        "function arcFacing(",
        """  /** The base chain's own marks, on each hit of Katana_Combo_1-4. */
""",
        """  // vfx-r1: a crescent turned to face the camera. The level arcs above lie in a plane that holds the
  // camera's line of sight (it sits behind her), so on screen they were a sliver. `angle` is the bulge's
  // direction on screen (0 right, PI/2 up), mirrored to her side; the pane is centred between her and
  // the target and passes through her chest.
  const camDir = new T.Vector3(), camSide = new T.Vector3(), camUp = new T.Vector3(), arcDir = new T.Vector3(), arcMid = new T.Vector3();
  function arcFacing(radius: number, angle: number, sweep = 2.1, life = 0.26, gain = 1, h = 1.15, ahead = 1.0) {
    camera.getWorldDirection(camDir);
    camSide.set(-camDir.z, 0, camDir.x).normalize();
    camUp.crossVectors(camSide, camDir).normalize();
    arcDir.copy(camSide).multiplyScalar(Math.cos(angle)).addScaledVector(camUp, Math.sin(angle));
    arcMid.copy(pos).addScaledVector(fwd, ahead).setY(h + s.alt).addScaledVector(arcDir, -radius * 0.62);
    shapes.glassArc(arcMid, arcDir, radius, sweep, life, 0, gain, camDir);
  }
  /** The base chain's own marks, on each hit of Katana_Combo_1-4. */
""",
    ),
    (
        DF,
        "arcFacing(2.3, -0.55, 1.9, 0.26, 1); // vfx-r1",
        """      arcAt(1.9, 0.5, 1.7, 0.22, 0.9);
""",
        """      arcFacing(2.3, -0.55, 1.9, 0.26, 1); // vfx-r1
""",
    ),
    (
        DF,
        "arcFacing(2.5, -1.45, 2.2, 0.26, 1, 0.75); // vfx-r1",
        """      u3.copy(pos).addScaledVector(fwd, 0.3).setY(0.45);
      shapes.glassArc(u3, fwd, 2.1, 2.3, 0.24, -0.12, 0.9);
""",
        """      arcFacing(2.5, -1.45, 2.2, 0.26, 1, 0.75); // vfx-r1
""",
    ),
    (
        DF,
        "arcFacing(2.2, 1.95, 1.9, 0.28, 1.05, 1.3); // vfx-r1",
        """      arcAt(1.8, 1.25, 1.8, 0.26, 1);
""",
        """      arcFacing(2.2, 1.95, 1.9, 0.28, 1.05, 1.3); // vfx-r1
""",
    ),
]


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


for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
