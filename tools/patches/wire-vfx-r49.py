"""VFX loop round 49: after r48's review against the clip (C:/Users/PC/Videos/1215/1215-1.mp4).

    python tools/patches/wire-vfx-r49.py            put the changes in
    python tools/patches/wire-vfx-r49.py --remove   take them out again

r48's grade read as one flat royal blue: the mids are darker now and the frame's edges fall to ink while the storm
grade is on, so light sits in the middle as in the clip. The clip's white stars are rays and a lens streak, not rings:
a starburst card (rinult `burst`, glow mode 8) replaces the spheres at the transformation's star and at Skyrend's star,
the closing water ring is gone, and the landing gets a burst and a beam straight up. Shot 1 level with her face (r48
looked down on her hair); shot 6 frames her face under the raised arm; the void's exposure 0.7.
Backup before the first run: work/kit/backup-vfx-r49/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RC = "src/rincinematics.ts"
RU = "src/rinult.ts"
RD = "src/render.ts"
SWAPS = [
    (RD,
     'vfx-r49: darker mids',
     "if(storm>.001){vec3 g=mix(vec3(.003,.008,.045),vec3(.03,.16,.78),smoothstep(0.,.28,y));g=mix(g,vec3(.3,.78,1.25),smoothstep(.25,.62,y));g=mix(g,vec3(1.3,1.4,1.5),smoothstep(.62,1.05,y));g=mix(g,c*vec3(.85,.95,1.1)*1.05,.2*smoothstep(.15,.5,y)*(1.-smoothstep(.7,1.,y))); // vfx-r48: a saturated ramp, a little of the scene's hue kept",
     "if(storm>.001){vec3 g=mix(vec3(.002,.005,.03),vec3(.02,.1,.55),smoothstep(.02,.36,y));g=mix(g,vec3(.25,.7,1.2),smoothstep(.34,.72,y));g=mix(g,vec3(1.3,1.4,1.5),smoothstep(.72,1.15,y));g=mix(g,c*vec3(.85,.95,1.1)*1.05,.2*smoothstep(.15,.5,y)*(1.-smoothstep(.7,1.,y)));g*=1.-.5*smoothstep(.18,.62,length(p*vec2(aspect/1.78,1.))); // vfx-r49: darker mids, the edges fall to ink (r48: a saturated ramp, a little of the scene's hue kept)"),
    (RC,
     '// vfx-r49: level with her face',
     '        [0.0, 1.86, 1.1], // vfx-r48: close on her face and crossed wrists, as the clip opens (r47 2.15 m out)\n        [0.0, 1.8, 0.92],\n      ],\n      look: [[0, 1.42, 0]],\n      lift: 1,\n      fov: [36, 33],',
     '        [0.0, 1.6, 1.05], // vfx-r49: level with her face and crossed wrists (r48 looked down on her hair)\n        [0.0, 1.56, 0.9],\n      ],\n      look: [[0, 1.45, 0]],\n      lift: 1,\n      fov: [36, 33],'),
    (RC,
     '// vfx-r49: her face under the raised arm',
     '        [-0.95, 1.3, 1.3], // vfx-r48: close from the front-left, low, on the raised arm; round to her side\n        [-1.05, 1.4, 0.6],\n        [-0.85, 1.5, -0.25],\n      ],\n      look: [[0, 2.0, 0]],',
     '        [-0.85, 1.45, 1.45], // vfx-r49: her face under the raised arm, from the front-left; round to her side\n        [-0.95, 1.5, 0.8],\n        [-0.8, 1.55, 0.0],\n      ],\n      look: [[0, 1.8, 0]],'),
    (RC,
     '[0.72, 0.7], // vfx-r49',
     '    [0.72, 0.8], // vfx-r48: the void brighter (0.5)\n    [1.6, 0.8],\n    [1.78, 1.5],\n    [1.95, 0.85],\n    [2.6, 0.85],\n',
     '    [0.72, 0.7], // vfx-r49: (r48 0.8, r47 0.5)\n    [1.6, 0.7],\n    [1.78, 1.5],\n    [1.95, 0.75],\n    [2.6, 0.75],\n'),
    (DF,
     '// vfx-r49: no closing ring',
     '      vfx.sphere(u2.copy(chestAt), 1.6, 0.4, 0.22, theme.core);\n',
     '      // vfx-r49: no closing ring (the clip has none)\n'),
    (DF,
     'cine.burst(u2.copy(chestAt), 3.4, 0.55); // vfx-r49',
     '      vfx.sphere(u2.copy(chestAt), 0.3, 2.6, 0.35, theme.light);\n',
     '      cine.burst(u2.copy(chestAt), 3.4, 0.55); // vfx-r49: rays and a lens streak (was a ring)\n'),
    (DF,
     '// vfx-r49: a burst and a beam',
     '      vfx.emit(SPARK, 20, u1, { dir: UP, cone: 1.2, speed: [4, 10], color: theme.light });\n',
     '      vfx.emit(SPARK, 20, u1, { dir: UP, cone: 1.2, speed: [4, 10], color: theme.light });\n      // vfx-r49: a burst and a beam straight up as she lands, as the clip\n      cine.burst(u2.copy(pos).setY(1.0), 2.8, 0.4);\n      shapes.streak(u2.copy(pos).setY(0), u3.copy(pos).setY(14), 0.3, 0.35, 1.6);\n'),
    (DF,
     'cine.burst(u3.copy(chestAt), 2.4, 0.45); // vfx-r49',
     '        vfx.sphere(u3.copy(chestAt), 0.2, 1.5, 0.2, theme.light); // vfx-r44: a ring opens round the star\n',
     '        cine.burst(u3.copy(chestAt), 2.4, 0.45); // vfx-r49: rays (r44 a ring)\n'),
    (DF,
     '// vfx-r49: a starburst',
     '  k=body*1.7+halo+trail;c=mix(a,vec3(1.45),body);}\n',
     '  k=body*1.7+halo+trail;c=mix(a,vec3(1.45),body);}\n else if(mode<8.5){vec2 p=vUv*2.-1.;float r=length(p)+1e-4,an=atan(p.y,p.x); // vfx-r49: a starburst, rays and a lens streak\n  float ray=pow(abs(sin(an*7.+sin(an*3.)*.6)),24.)+pow(abs(sin(an*13.+1.7)),40.)*.7+pow(abs(cos(an*2.)),70.)*1.3;\n  k=(ray*smoothstep(1.,.04,r)*(.7+.3*sin(r*9.-time*14.))+exp(-r*7.)*2.4+exp(-r*2.5)*.3+exp(-abs(p.y)*45.)*smoothstep(1.,0.,abs(p.x))*1.1)*smoothstep(1.,.86,r);\n  c=mix(a,vec3(1.4),exp(-r*4.));}\n'),
    (RU,
     '// vfx-r49: starbursts',
     '  const blade = { left: 0, len: 1, hilt: new T.Vector3(), tip: new T.Vector3() };\n',
     "  const blade = { left: 0, len: 1, hilt: new T.Vector3(), tip: new T.Vector3() };\n\n  // vfx-r49: starbursts of rays facing the lens (the clip's white stars), two at once.\n  const card = new T.PlaneGeometry(1, 1);\n  const bursts = Array.from({ length: 2 }, () => {\n    const m = glow(8);\n    return { mesh: add(new T.Mesh(card, m)), m, at: new T.Vector3(), size: 1, left: 0, len: 1 };\n  });\n"),
    (RU,
     'burst(at: T.Vector3, size: number, seconds: number)',
     '    /** The greatsword forming between',
     "    /** A starburst at `at`, `size` metres from its centre to its rays' ends, for `seconds`. */\n    burst(at: T.Vector3, size: number, seconds: number) {\n      const b = bursts.find((q) => q.left <= 0) ?? bursts[0];\n      b.at.copy(at);\n      b.size = size;\n      b.left = b.len = seconds;\n    },\n    /** The greatsword forming between"),
    (RU,
     '// vfx-r49: bursts open fast',
     '      // The lens eases in and out.\n',
     '      // vfx-r49: bursts open fast, face the lens and fade over their last 60%.\n      for (const b of bursts) {\n        if (b.left <= 0) {\n          b.mesh.visible = false;\n          continue;\n        }\n        b.left -= real;\n        const age = b.len - b.left;\n        b.mesh.visible = true;\n        b.mesh.position.copy(b.at);\n        b.mesh.quaternion.copy(camera.quaternion);\n        b.mesh.scale.setScalar(b.size * 2 * (0.55 + 0.45 * Math.min(1, age / 0.12)));\n        b.m.uniforms.fade.value = Math.min(1, age / 0.04) * Math.max(0, Math.min(1, b.left / (b.len * 0.6)));\n      }\n      // The lens eases in and out.\n'),
    (RU,
     'for (const b of bursts) { // vfx-r49',
     '      for (const s of swords) s.mesh.visible = false;\n',
     '      for (const s of swords) s.mesh.visible = false;\n      for (const b of bursts) { // vfx-r49\n        b.left = 0;\n        b.mesh.visible = false;\n      }\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r49")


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
