"""VFX loop round 48: closer to the clip (C:/Users/PC/Videos/1215/1215-1.mp4), shot by shot after a side-by-side review.

    python tools/patches/wire-vfx-r48.py            put the changes in
    python tools/patches/wire-vfx-r48.py --remove   take them out again

The storm grade is a saturated ramp (ink-blue darks, royal-blue mids, cyan, then white) instead of one steel blue, and
keeps a little of the scene's own hue (skin). Transformation: shot 1 close on her face and crossed wrists; no streaking
motes, dark embers or confetti in the void, which gets rising bubbles and cyan wisps instead; shot 4 wide, small in
the void under a narrower shaft that is brightest high up; shot 6 close from the front-left, low, on the raised arm;
the void a little brighter. Skyrend: the sky beat close and low on her (was 2.5 m out), and the black-and-white frames
run 0.73 s in the clip's order (were 0.2 s): white, the radial strokes inverted, the brush mass, white strokes on
black, the white line, inverted again. The camera hands back later by the same amount.
Backup before the first run: work/kit/backup-vfx-r48/ (MANIFEST).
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
     'vfx-r48: a saturated ramp',
     'if(storm>.001){vec3 g=mix(vec3(.006,.014,.05),vec3(.16,.42,.95)*(.55+y),smoothstep(.03,.7,y));',
     "if(storm>.001){vec3 g=mix(vec3(.003,.008,.045),vec3(.03,.16,.78),smoothstep(0.,.28,y));g=mix(g,vec3(.3,.78,1.25),smoothstep(.25,.62,y));g=mix(g,vec3(1.3,1.4,1.5),smoothstep(.62,1.05,y));g=mix(g,c*vec3(.85,.95,1.1)*1.05,.2*smoothstep(.15,.5,y)*(1.-smoothstep(.7,1.,y))); // vfx-r48: a saturated ramp, a little of the scene's hue kept"),
    (RC,
     '// vfx-r48: close on her face',
     '        [0.0, 2.05, 2.15], // vfx-r47: in front, a little above (was over her head at 2.5)\n        [0.0, 1.96, 1.9],\n      ],\n      look: [[0, 1.48, 0]],\n      lift: 1,\n      fov: [40, 37],',
     '        [0.0, 1.86, 1.1], // vfx-r48: close on her face and crossed wrists, as the clip opens (r47 2.15 m out)\n        [0.0, 1.8, 0.92],\n      ],\n      look: [[0, 1.42, 0]],\n      lift: 1,\n      fov: [36, 33],'),
    (RC,
     '// vfx-r48: wide, small in the void',
     '        [0, 1.0, 2.7], // vfx-r45: closer (was 3.5 -> 2.95)\n        [0, 1.12, 2.25],\n      ],\n      look: [[0, 1.55, 0]],\n      lift: 1,\n      fov: [44, 40],',
     '        [0, 1.4, 6.0], // vfx-r48: wide, small in the void under the shaft, as the clip (r45 2.7 m)\n        [0, 1.5, 5.2],\n      ],\n      look: [[0, 1.95, 0]],\n      lift: 1,\n      fov: [38, 35],'),
    (RC,
     '// vfx-r48: close from the front-left',
     '        [-1.45, 0.82, 1.35], // vfx-r47: out and up (r45 sat between her legs once she floats)\n        [-1.8, 0.9, 0.1],\n        [-1.05, 1.02, -1.4],\n      ],\n      look: [[0, 1.98, 0]],',
     '        [-0.95, 1.3, 1.3], // vfx-r48: close from the front-left, low, on the raised arm; round to her side\n        [-1.05, 1.4, 0.6],\n        [-0.85, 1.5, -0.25],\n      ],\n      look: [[0, 2.0, 0]],'),
    (RC,
     '[0.72, 0.8], // vfx-r48',
     '    [0.72, 0.5],\n    [1.6, 0.5],\n    [1.78, 1.5],\n    [1.95, 0.55],\n    [2.6, 0.55],\n',
     '    [0.72, 0.8], // vfx-r48: the void brighter (0.5)\n    [1.6, 0.8],\n    [1.78, 1.5],\n    [1.95, 0.85],\n    [2.6, 0.85],\n'),
    (DF,
     '// vfx-r48: no motes here',
     '      kit.particles.emit(u1.copy(pos).setY(1.3), 1.4, 0.7, 120, true, undefined, theme.light);\n',
     '      // vfx-r48: no motes here (they read as confetti over her face); the dome has its own\n'),
    (DF,
     "// vfx-r48: the dome's bubbles",
     '      kit.particles.emit(u1.copy(pos).setY(0.6), 2.2, 0.9, 260, true, undefined, theme.light);\n      vfx.emit(EMBER, 30, u1.copy(pos).setY(0.2), {\n        up: 1.8,\n        radius: 1.6,\n        color: theme.edge,\n        alt: theme.light,\n      });\n',
     "      // vfx-r48: the dome's bubbles rise round her (rinult); no streaking motes or dark embers\n"),
    (DF,
     'const INK_LONGER',
     'const INK: [number, number][] = [\n  [8, 2], // vfx-r44: a white frame first, as the clip goes white out of the tear\n  [5, 3],\n  [6, 2],\n  [7, 2],\n  [9, 3], // vfx-r34: the radial strokes inverted (was 2, the diagonal split of the scene)\n];\n',
     "// vfx-r48: in the clip's order and length (0.73 s, was 0.2 s): white, the strokes inverted, the brush mass, white\n// strokes on black, the white line, inverted again.\nconst INK: [number, number][] = [\n  [8, 3],\n  [9, 6],\n  [7, 7],\n  [5, 14],\n  [6, 9],\n  [9, 5],\n];\nconst INK_LONGER = (44 - 12) / 60; // vfx-r48: seconds longer than r44's frames, for the hand-back\n"),
    (DF,
     'f.hit - TEAR - INK_LONGER',
     'weight = 1 - smooth(f.hit - TEAR, 0.75, 1.3);',
     'weight = 1 - smooth(f.hit - TEAR - INK_LONGER, 0.75, 1.3); // vfx-r48: later by the longer ink frames'),
    (DF,
     '// vfx-r48: close and low on her',
     '        .addScaledVector(fwd, 2.5 - u * 0.3) // vfx-r45: closer (was 3.7, 2.9 to the side)\n        .addScaledVector(side, f.side * (1.7 + u * 0.5));\n      eye.y = chestAt.y - 0.95 + u * 0.3;\n      look.copy(chestAt).setY(chestAt.y + 0.7 + u * 0.3);\n      fov = 38 + 4 * u;',
     '        .addScaledVector(fwd, 1.55 - u * 0.15) // vfx-r48: close and low on her, as the clip (r45 2.5 m)\n        .addScaledVector(side, f.side * (0.95 + u * 0.25));\n      eye.y = chestAt.y - 0.7 + u * 0.2;\n      look.copy(chestAt).setY(chestAt.y + 0.5 + u * 0.25);\n      fov = 42 + 3 * u;'),
    (DF,
     'look.y += 1.1 * smooth(tc, 0.8, 1.08); // vfx-r48',
     '      look.y += 2 * smooth(tc, 0.8, 1.08);\n',
     '      look.y += 1.1 * smooth(tc, 0.8, 1.08); // vfx-r48: less tilt this close (2)\n'),
    (DF,
     'pow(fc,2.2)*(.85+',
     'k=pow(fc,1.6)*(.6+.4*sin(vUv.x*188.5+time*.8)*sin(vUv.x*439.8-time*1.3))*smoothstep(0.,.18,yy)*smoothstep(1.,.55,yy)*(gl_FrontFacing?.3:1.);',
     'k=pow(fc,2.2)*(.85+.15*sin(vUv.x*188.5+time*.8)*sin(vUv.x*439.8-time*1.3))*smoothstep(0.,.12,yy)*smoothstep(1.,.75,yy)*mix(.55,1.5,yy)*(gl_FrontFacing?.45:1.);'),
    (DF,
     'vec2 g2=vec2(vUv.x*70.',
     '   col+=vec3(.6,.9,1.)*step(.985,h)*smoothstep(.25,.05,length(fract(g)-.5))*.9;}',
     '   col+=vec3(.6,.9,1.)*step(.985,h)*smoothstep(.25,.05,length(fract(g)-.5))*.9;\n   vec2 g2=vec2(vUv.x*70.,vUv.y*34.-time*.7),gj=floor(g2);float h2=fract(sin(dot(gj,vec2(39.3,11.7)))*24634.6); // vfx-r48: bubbles, cyan wisps\n   col+=vec3(.45,.85,1.)*step(.95,h2)*smoothstep(.05,0.,abs(length(fract(g2)-.5)-.2))*.7*smoothstep(-.3,.3,e);\n   col+=vec3(.1,.45,1.)*.32*smoothstep(.45,0.,abs(e-.08))*pow(sin(vUv.x*31.4+sin(vUv.y*20.+time*.4)*2.5+time*.25)*.5+.5,3.);}'),
    (RU,
     '// vfx-r48: narrow at her feet',
     '    tube = new T.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0),',
     '    tube = new T.CylinderGeometry(1, 0.32, 1, 28, 1, true).translate(0, 0.5, 0), // vfx-r48: narrow at her feet'),
    (RU,
     'shaft.scale.set(0.95, 15, 0.95); // vfx-r48',
     '        shaft.scale.set(1.05, 15, 1.05);',
     '        shaft.scale.set(0.95, 15, 0.95); // vfx-r48'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r48")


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
