"""VFX loop round 33 (the user, 2026-12-15: "Làm lần lượt cả 5 mục", item 1 of 5): Rin's ultimate, the sky
tear. Needs wire-vfx-r32.py.

    python tools/patches/wire-vfx-r33.py            put the changes in
    python tools/patches/wire-vfx-r33.py --remove   take them out again

The opened tear was a straight band with one side magenta. It is now a fan opening from the blow: a narrow magenta
wedge between violet and blue feathered wedges, thin light rays, a white flare at its root, over a dark fan of ink.
Drawn by the same two beam meshes in a new glow mode (5), so no draw call is added; the hair line before the cut
keeps mode 4. The shards that slid apart along the band now fly up the fan's axis.

Backup before the first run: work/kit/backup-vfx-r33/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
SWAPS = [
    (
        DF,
        " else if(mode<4.5){float x=abs(vUv.x-.5)*2.,core",
        """ else{float x=abs(vUv.x-.5)*2.,core=smoothstep(.14,0.,x);
""",
        """ else if(mode<4.5){float x=abs(vUv.x-.5)*2.,core=smoothstep(.14,0.,x);
""",
    ),
    (
        DF,
        "// vfx-r33: mode 5, the opened sky tear as a fan",
        """  c=mix(mix(a,b,step(.5,vUv.x)),vec3(1.6),core);}
""",
        """  c=mix(mix(a,b,step(.5,vUv.x)),vec3(1.6),core);}
 // vfx-r33: mode 5, the opened sky tear as a fan from its root at the bottom middle: a narrow accent wedge
 // between violet and blue feathers, thin rays, a white flare at the root.
 else{vec2 p=vec2(vUv.x-.5,vUv.y);float r=length(p)+1e-4,an=atan(p.x,p.y),aa=abs(an);
  float red=smoothstep(.085,.05,abs(an-.03))*smoothstep(0.,.03,r);
  float fea=smoothstep(.55,.8,sin(an*9.+sin(an*3.1+r*4.)*1.9)*.5+.5)*smoothstep(1.35,.1,aa)*(1.-red)*(.55+.45*sin(r*9.-an*3.));
  float ray=pow(abs(sin(an*11.+1.3)),140.)*smoothstep(1.,0.,aa)*.7;
  float env=smoothstep(.5,.28,r),root=exp(-r*30.)*2.2+exp(-r*7.)*.12;
  k=(fea*.55+red*2.1+ray)*env+root;
  c=mix(mix(a,b,.6),a,smoothstep(.12,.6,aa));c=mix(c,b*1.15,red);c=mix(c,vec3(1.6),clamp(root*.6,0.,1.));
  if(ink>.5)k=smoothstep(1.45,.25,aa)*smoothstep(.5,.15,r)*.9;}
""",
    ),
    (
        DF,
        "  // vfx-r33: the opened tear, a fan from the blow",
        """  // The stretches of each kit clip in which the blade is cutting, as phases.
""",
        """  // vfx-r33: the opened tear, a fan from the blow (glow mode 5), `size` metres high, root at the target.
  const fanUp = new T.Vector3();
  let fanSize = 46;
  function fanAt(size: number) {
    for (const mesh of [beam, beamInk]) {
      (mesh.material as T.ShaderMaterial).uniforms.mode.value = 5;
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(-0.3 * (fin?.side ?? 1));
      fanUp.set(0, 1, 0).applyQuaternion(mesh.quaternion);
      mesh.position.copy(target).setY(1).addScaledVector(fanUp, size * 0.5);
      mesh.scale.set(size, size, 1);
    }
  }
  // The stretches of each kit clip in which the blade is cutting, as phases.
""",
    ),
    (
        DF,
        "uniforms.mode.value = 4; // vfx-r33",
        """      mesh.position.copy(target).setY(5);
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(-0.62 * (fin?.side ?? 1));
      mesh.scale.set(w, 90, 1);
""",
        """      (mesh.material as T.ShaderMaterial).uniforms.mode.value = 4; // vfx-r33: the hair line (the fan is 5)
      mesh.position.copy(target).setY(5);
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(-0.62 * (fin?.side ?? 1));
      mesh.scale.set(w, 90, 1);
""",
    ),
    (
        DF,
        "    fanAt((fanSize = 46)); // vfx-r33",
        """    // The beam: a storm-dark band under magenta and azure, from sky to floor.
    for (const [mesh, width] of [
      [beam, 14],
      [beamInk, 22], // vfx-r30: a wide tear (were 7 and 11)
    ] as const) {
      mesh.position.copy(target).setY(5);
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(-0.62 * fin.side);
      mesh.scale.set(width, 90, 1);
    }
""",
        """    // vfx-r33: the tear opens as a fan from the blow (was a straight band, 14 and 22 wide).
    fanAt((fanSize = 46)); // vfx-r33
""",
    ),
    (
        DF,
        "shapes.shards(u1.copy(at(1.2)).addScaledVector(c, k), 22, 10, 0.7, 0.62); // vfx-r33",
        """    for (const k of [-4.4, -1.5, 1.5, 4.4])
      shapes.shards(u1.copy(beam.position).addScaledVector(c, k), 22, 10, 0.7, 0.62); // vfx-r30
""",
        """    for (const k of [3, 7, 12, 18]) // vfx-r33: up the fan's axis (was either side of the band's middle)
      shapes.shards(u1.copy(at(1.2)).addScaledVector(c, k), 22, 10, 0.7, 0.62); // vfx-r33
""",
    ),
    (
        DF,
        "      fanSize = 46 + (1 - u) * 14; // vfx-r33",
        """      beamGlow.uniforms.fade.value = u * u * 0.6;
      beamInkFade.value = u * 0.95;
      flareGlow.uniforms.fade.value = u ** 3 * 0.8;
      beam.scale.x = 14 + (1 - u) * 10; // vfx-r30
""",
        """      beamGlow.uniforms.fade.value = u ** 1.5 * 0.85; // vfx-r33 (was u * u * 0.6)
      beamInkFade.value = u * 0.95;
      flareGlow.uniforms.fade.value = u ** 3 * 0.8;
      fanSize = 46 + (1 - u) * 14; // vfx-r33: the fan keeps opening (was the band widening)
""",
    ),
    (
        DF,
        "    if (beamLeft > 0) fanAt(fanSize); // vfx-r33",
        """    if (fin) finale(real);
""",
        """    if (fin) finale(real);
    if (beamLeft > 0) fanAt(fanSize); // vfx-r33: after finale has placed the camera the fan faces
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r33")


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
