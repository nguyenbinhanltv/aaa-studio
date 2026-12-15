"""VFX loop round 50: after r49's review against the clip (C:/Users/PC/Videos/1215/1215-1.mp4).

    python tools/patches/wire-vfx-r50.py            put the changes in
    python tools/patches/wire-vfx-r50.py --remove   take them out again

In the void she read as a dark figure on a background of the same value; the clip has her lit white against dark
blue. The dome's own gradient is 40% darker and the void's exposure 1.0 (0.7), so she is the bright thing in it. The
bubbles are smaller and soft-centred (r48's rings read as letters "o"), the cyan wisps stronger. Shot 1's bloom
halved (her white hair flared). Skyrend's sky beat gets lightning: two flickering bolts on cards behind her (rinult
`bolt`, glow mode 11), the clip's storm.
Backup before the first run: work/kit/backup-vfx-r50/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RC = "src/rincinematics.ts"
RU = "src/rinult.ts"
SWAPS = [
    (DF,
     'smoothstep(-.4,.95,e))*.6; // vfx-r50',
     '  if(mode<9.5){col=mix(deep,top,smoothstep(-.4,.95,e));\n',
     '  if(mode<9.5){col=mix(deep,top,smoothstep(-.4,.95,e))*.6; // vfx-r50: darker, so she is the bright thing in it\n'),
    (DF,
     '// vfx-r50: smaller, soft-centred',
     '   col+=vec3(.6,.9,1.)*step(.985,h)*smoothstep(.25,.05,length(fract(g)-.5))*.9;\n   vec2 g2=vec2(vUv.x*70.,vUv.y*34.-time*.7),gj=floor(g2);float h2=fract(sin(dot(gj,vec2(39.3,11.7)))*24634.6); // vfx-r48: bubbles, cyan wisps\n   col+=vec3(.45,.85,1.)*step(.95,h2)*smoothstep(.05,0.,abs(length(fract(g2)-.5)-.2))*.7*smoothstep(-.3,.3,e);\n   col+=vec3(.1,.45,1.)*.32*smoothstep(.45,0.,abs(e-.08))*pow(sin(vUv.x*31.4+sin(vUv.y*20.+time*.4)*2.5+time*.25)*.5+.5,3.);}',
     '   col+=vec3(.6,.9,1.)*step(.985,h)*smoothstep(.25,.05,length(fract(g)-.5))*.9;\n   vec2 g2=vec2(vUv.x*70.,vUv.y*34.-time*.7),gj=floor(g2);float h2=fract(sin(dot(gj,vec2(39.3,11.7)))*24634.6); // vfx-r48: bubbles, cyan wisps\n   col+=vec3(.45,.85,1.)*step(.965,h2)*(smoothstep(.035,0.,abs(length(fract(g2)-.5)-.12))*.4+smoothstep(.12,0.,length(fract(g2)-.5))*.35)*smoothstep(-.3,.3,e); // vfx-r50: smaller, soft-centred\n   col+=vec3(.1,.45,1.)*.5*smoothstep(.6,0.,abs(e-.08))*pow(sin(vUv.x*31.4+sin(vUv.y*20.+time*.4)*2.5+time*.25)*.5+.5,3.);}'),
    (DF,
     'cine.lens(0.3, 0.6, 2.62); // vfx-r50',
     '      cine.lens(0.6, 0.6, 2.62);\n',
     '      cine.lens(0.3, 0.6, 2.62); // vfx-r50: half the bloom (her white hair flared)\n'),
    (RC,
     '[0.72, 1.0], // vfx-r50',
     '    [0.72, 0.7], // vfx-r49: (r48 0.8, r47 0.5)\n    [1.6, 0.7],\n    [1.78, 1.5],\n    [1.95, 0.75],\n    [2.6, 0.75],\n',
     '    [0.72, 1.0], // vfx-r50: the dome is darker, she is lit (r49 0.7, r48 0.8, r47 0.5)\n    [1.6, 1.0],\n    [1.78, 1.5],\n    [1.95, 1.0],\n    [2.6, 1.0],\n'),
    (DF,
     '// vfx-r50: lightning',
     '        shapes.glassArc(u3, b.copy(fwd).negate(), 3.4, 3, 0.6, Math.PI / 2, 1.2);\n',
     '        shapes.glassArc(u3, b.copy(fwd).negate(), 3.4, 3, 0.6, Math.PI / 2, 1.2);\n        // vfx-r50: lightning in the storm behind her, as the clip\n        for (let i = 0; i < 2; i++) {\n          u1.copy(pos)\n            .addScaledVector(fwd, -9 - i * 3)\n            .addScaledVector(side, (i ? -5 : 4) * k)\n            .setY(8 + i * 2);\n          cine.bolt(u1, 3.2 + i, 11 + i * 2, 0.75, i * 0.22);\n        }\n'),
    (DF,
     '// vfx-r50: a lightning bolt',
     ' else{vec3 upv=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float e=dot(normalize(vN),upv);\n',
     ' else if(mode>10.5){float sd=floor(time*9.)+mode*7.,yy=vUv.y; // vfx-r50: a lightning bolt, its path redrawn nine times a second\n  float x0=.5+.16*sin(yy*7.+sd)+.07*sin(yy*23.+sd*2.3)+.035*sin(yy*61.+sd*5.1),d=abs(vUv.x-x0);\n  float x1=x0+(yy-.55)*.6*step(.55,yy)*sin(sd*1.7),d1=abs(vUv.x-x1-.02*sin(yy*47.+sd))+step(yy,.55);\n  k=(smoothstep(.01,0.,d)*2.4+exp(-d*28.)*.55+smoothstep(.007,0.,d1)*1.6+exp(-d1*40.)*.3)*smoothstep(0.,.08,yy)*smoothstep(1.,.9,yy);\n  c=mix(a,vec3(1.5),smoothstep(.012,0.,min(d,d1)));}\n else{vec3 upv=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float e=dot(normalize(vN),upv);\n'),
    (RU,
     '// vfx-r50: lightning cards',
     "  // vfx-r49: starbursts of rays facing the lens (the clip's white stars), two at once.\n",
     "  // vfx-r50: lightning cards, upright and turned to the lens, two at once.\n  const bolts = Array.from({ length: 2 }, (_, i) => {\n    const m = glow(11 + i * 0.2);\n    return { mesh: add(new T.Mesh(new T.PlaneGeometry(1, 1), m)), m, at: new T.Vector3(), w: 1, h: 1, left: 0, delay: 0 };\n  });\n  // vfx-r49: starbursts of rays facing the lens (the clip's white stars), two at once.\n"),
    (RU,
     'bolt(at: T.Vector3, w: number, h: number, seconds: number, delay = 0)',
     '    /** A starburst at `at`,',
     '    /** A lightning bolt `w` by `h` metres, centred at `at`, flickering for `seconds` after `delay`. */\n    bolt(at: T.Vector3, w: number, h: number, seconds: number, delay = 0) {\n      const b = bolts.find((q) => q.left <= 0 && q.delay <= 0) ?? bolts[0];\n      b.at.copy(at);\n      b.w = w;\n      b.h = h;\n      b.left = seconds;\n      b.delay = delay;\n    },\n    /** A starburst at `at`,'),
    (RU,
     '// vfx-r50: bolts flicker',
     '      // vfx-r49: bursts open fast, face the lens and fade over their last 60%.\n',
     '      // vfx-r50: bolts flicker, upright, turned to the lens about their own axis.\n      for (const b of bolts) {\n        if (b.delay > 0) {\n          b.delay -= real;\n          b.mesh.visible = false;\n          continue;\n        }\n        if (b.left <= 0) {\n          b.mesh.visible = false;\n          continue;\n        }\n        b.left -= real;\n        b.mesh.visible = true;\n        b.mesh.position.copy(b.at);\n        b.mesh.rotation.set(0, Math.atan2(camera.position.x - b.at.x, camera.position.z - b.at.z), 0);\n        b.mesh.scale.set(b.w, b.h, 1);\n        b.m.uniforms.fade.value = (Math.random() < 0.7 ? 1 : 0.2) * Math.min(1, b.left / 0.15);\n      }\n      // vfx-r49: bursts open fast, face the lens and fade over their last 60%.\n'),
    (RU,
     'for (const b of bolts) { // vfx-r50',
     '      for (const b of bursts) { // vfx-r49\n',
     '      for (const b of bolts) { // vfx-r50\n        b.left = b.delay = 0;\n        b.mesh.visible = false;\n      }\n      for (const b of bursts) { // vfx-r49\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r50")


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
