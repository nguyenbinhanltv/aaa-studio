"""VFX loop round 45 (the user, 2026-12-15: "Chả giống và đẹp như video tí nào" -> "Làm cả A B C D"): the look of
Rin's transformation and Skyrend after the clip C:/Users/PC/Videos/1215/1215-1.mp4. Needs wire-vfx-r44.py and
src/rinult.ts (new). B (her poses) is round 46, in Blender.

    python tools/patches/wire-vfx-r45.py            put the changes in
    python tools/patches/wire-vfx-r45.py --remove   take them out again

A. The void: a deep-blue dome with caustics and rising motes, and a disc over the floor, round her from the water
   closing (0.42 s) to the white flash; bloom boosted and the frame's edge softened while each sequence plays.
C. A volumetric shaft of light from above (replaces the two pillars); light swords flying across the storm in
   Skyrend's sky beat (on the streaks); the greatsword of water-glass growing from hilt to point; the tear's
   ribbons striated, their lit edges brighter.
D. Closer framing: Skyrend's sky beat (2.5 m, was 3.7), the transformation's void and greatsword shots.

Every new mesh draws with the kit's one glow program (new modes 6, 7, 9, 10): nothing new to compile mid-fight.
The post pass gains `soft` (radial edge blur); the bloom's strength and threshold follow `accent.bloom`.
Backup before the first run: work/kit/backup-vfx-r45/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RC = "src/rincinematics.ts"
RN = "src/render.ts"
SWAPS = [
    (RN, 'soft: { value: 0 }, // vfx-r45',
     "      glare: { value: 0 }, // vfx-r36: the ultimate's cyan colour return\n",
     "      glare: { value: 0 }, // vfx-r36: the ultimate's cyan colour return\n      soft: { value: 0 }, // vfx-r45: the soft edge while Rin's sequences play\n"),
    (RN, 'fringe,sketch,white,storm,glare,soft;',
     'uniform float pulse,ult,flash,kind,aspect,fringe,sketch,white,storm,glare;',
     'uniform float pulse,ult,flash,kind,aspect,fringe,sketch,white,storm,glare,soft;'),
    (RN, 'if(soft>.001){vec2 q=uv-.5',
     'if(fringe>.001){vec2 o=vec2(fringe*.004,0.);c.r=texture2D(tDiffuse,uv+o).r;c.b=texture2D(tDiffuse,uv-o).b;}',
     'if(fringe>.001){vec2 o=vec2(fringe*.004,0.);c.r=texture2D(tDiffuse,uv+o).r;c.b=texture2D(tDiffuse,uv-o).b;}\n if(soft>.001){vec2 q=uv-.5;float rr=smoothstep(.1,.62,length(q*vec2(aspect/1.78,1.)));vec3 bl=vec3(0.);for(int k=1;k<7;k++)bl+=texture2D(tDiffuse,uv-q*float(k)*.014*soft*rr).rgb;c=mix(c,bl/6.,rr*soft)*(1.-.3*soft*rr);} // vfx-r45: the soft edge'),
    (RN, 'const bloomBoost = { value: 0 }; // vfx-r45',
     '  composer.addPass(bloom);\n',
     "  composer.addPass(bloom);\n  const bloomBoost = { value: 0 }; // vfx-r45: Rin's sequences turn the bloom up (accent.bloom)\n"),
    (RN, 'bloom.strength = 0.255 + bloomBoost.value',
     '    r.toneMappingExposure = exposure;\n',
     '    r.toneMappingExposure = exposure;\n    bloom.strength = 0.255 + bloomBoost.value * 0.55; // vfx-r45\n    bloom.threshold = 1.77 - bloomBoost.value * 0.95;\n'),
    (RN, 'soft: post.uniforms.soft as { value: number }, // vfx-r45',
     '      glare: post.uniforms.glare as { value: number }, // vfx-r36\n',
     '      glare: post.uniforms.glare as { value: number }, // vfx-r36\n      soft: post.uniforms.soft as { value: number }, // vfx-r45\n      bloom: bloomBoost,\n'),
    (DF, 'soft?: { value: number }; // vfx-r45',
     '    glare?: { value: number }; // vfx-r36: the cyan colour return\n',
     '    glare?: { value: number }; // vfx-r36: the cyan colour return\n    soft?: { value: number }; // vfx-r45: the soft edge\n    bloom?: { value: number }; // vfx-r45: bloom boost\n'),
    (DF, 'import { rinCine } from "./rinult";',
     'import { RIN_TRANSFORM } from "./rincinematics";',
     'import { RIN_TRANSFORM } from "./rincinematics";\nimport { rinCine } from "./rinult"; // vfx-r45'),
    (DF, 'else if(mode<5.5){vec2 p=vec2(vUv.x-.5,vUv.y);',
     'else{vec2 p=vec2(vUv.x-.5,vUv.y);',
     'else if(mode<5.5){vec2 p=vec2(vUv.x-.5,vUv.y);'),
    (DF, '// vfx-r45 (src/rinult.ts): 6 a shaft',
     'smoothstep(.5,.12,r);}\n if(ink>.5)gl_FragColor',
     "smoothstep(.5,.12,r);}\n // vfx-r45 (src/rinult.ts): 6 a shaft of light (open tube, dim on its near side), 7 a light sword on a quad\n // (point at u = 1, the hilt end a trail), 9 the void's dome, 10 the void's floor.\n else if(mode<6.5){float fc=1.-f,yy=vUv.y;\n  k=pow(fc,1.6)*(.6+.4*sin(vUv.x*188.5+time*.8)*sin(vUv.x*439.8-time*1.3))*smoothstep(0.,.18,yy)*smoothstep(1.,.55,yy)*(gl_FrontFacing?.3:1.);\n  k*=.8+.2*sin(yy*40.-time*6.);c=mix(a,vec3(1.3),pow(fc,4.));}\n else if(mode<7.5){float x=vUv.x,yy=abs(vUv.y-.5)*2.;\n  float w=mix(.1,.17,smoothstep(.25,.42,x))*smoothstep(1.,.8,x)+.015;\n  float body=max(max(step(.24,x)*smoothstep(w,w*.55,yy),smoothstep(.022,0.,abs(x-.24))*step(yy,.6)),step(.13,x)*step(x,.24)*step(yy,.06));\n  float halo=exp(-yy*yy*22.)*smoothstep(.1,.35,x)*smoothstep(1.05,.85,x)*.55,trail=smoothstep(0.,.24,x)*step(x,.24)*exp(-yy*yy*300.)*.9;\n  k=body*1.7+halo+trail;c=mix(a,vec3(1.45),body);}\n else{vec3 upv=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float e=dot(normalize(vN),upv);\n  vec3 deep=vec3(.004,.012,.05),top=vec3(.05,.22,.62),col;\n  if(mode<9.5){col=mix(deep,top,smoothstep(-.4,.95,e));\n   float cs=sin(vUv.x*150.+time*.9+sin(vUv.y*40.)*2.)*sin(vUv.y*90.-time*1.2);\n   col+=top*.4*smoothstep(.2,1.,e)*pow(max(cs*.5+.5,0.),5.)+vec3(.5,.85,1.)*pow(max(e,0.),10.)*1.4;\n   vec2 g=vec2(vUv.x*160.,vUv.y*80.-time*1.5),gi=floor(g);float h=fract(sin(dot(gi,vec2(12.9898,78.233)))*43758.5453);\n   col+=vec3(.6,.9,1.)*step(.985,h)*smoothstep(.25,.05,length(fract(g)-.5))*.9;}\n  else{float q=length(vUv-.5);col=deep*1.4+top*.22*smoothstep(.5,0.,q)*(.6+.4*sin(q*60.-time*2.));}\n  gl_FragColor=vec4(col,fade);return;}\n if(ink>.5)gl_FragColor"),
    (DF, '*(.84+.16*sin(an*95.+t*16.-time*3.))',
     'c=c*(1.-.5*t)+vec3(.9,.95,1.1)*(R.y+V1.y+V2.y+C1.y+B1.y+C2.y)*.5+',
     'c=c*(1.-.5*t)*(.84+.16*sin(an*95.+t*16.-time*3.))+vec3(.9,.95,1.1)*(R.y+V1.y+V2.y+C1.y+B1.y+C2.y)*.95+'),
    (DF, 'const cine = rinCine(glow, add); // vfx-r45',
     '    parent.add(o);\n    return o;\n  };',
     '    parent.add(o);\n    return o;\n  };\n  const cine = rinCine(glow, add); // vfx-r45: void, shaft, light swords, glass blade, lens\n  const cineHilt = new V(),\n    cineTip = new V();'),
    (DF, 'if (out.soft) out.soft.value = cine.soft; // vfx-r45',
     '    rinStorm.value = storm.level < 0.004 ? 0 : storm.level; // vfx-r31\n',
     '    rinStorm.value = storm.level < 0.004 ? 0 : storm.level; // vfx-r31\n    if (out.soft) out.soft.value = cine.soft; // vfx-r45\n    if (out.bloom) out.bloom.value = cine.bloom;\n'),
    (DF, 'cine.update(real, camera); // vfx-r45',
     '    accents(real);\n    held.left',
     '    accents(real);\n    bladeSpan(cineHilt, cineTip);\n    cine.track(cineHilt, cineTip);\n    cine.update(real, camera); // vfx-r45\n    held.left'),
    (DF, 'cine.clear(); // vfx-r45',
     '    shapes.clear();\n    trailing',
     '    shapes.clear();\n    cine.clear(); // vfx-r45\n    trailing'),
    (DF, 'cine.room(pos, 2.3);',
     '      storm.level = Math.max(storm.level, 0.8);\n',
     '      storm.level = Math.max(storm.level, 0.8);\n      cine.room(pos, 2.3); // vfx-r45: the void, until the white flash\n      cine.lens(0.7, 0.75, 2.3);\n'),
    (DF, 'cine.shaft(pos, 1.0);',
     '      u1.copy(pos).addScaledVector(fwd, -1.3).setY(0); // behind her, so she stands dark against it\n      vfx.pillar(u1, 0.9, 14, 0.95, theme.core, 0, 0.15);\n      vfx.pillar(u1, 0.22, 14, 0.95, theme.light, 0, 0.1);\n',
     '      cine.shaft(pos, 1.0); // vfx-r45: a volumetric shaft (was two pillars)\n'),
    (DF, 'cine.blade(u1, u2, 0.68);',
     '      bladeSpan(u1, u2);\n      shapes.streak(u1, u2, 0.12, 0.5, 1.4);',
     '      bladeSpan(u1, u2);\n      cine.blade(u1, u2, 0.68); // vfx-r45: water-glass grows from hilt to point\n      shapes.streak(u1, u2, 0.12, 0.5, 1.4);'),
    (DF, 'cine.hold(f.hit < 0 ? 0.55 : 0.35',
     '    if (storm.after <= 0) storm.want = (playing && tc >= 0) || f.hit >= 0 ? 1 : 0; // vfx-r37 (was tc >= 0.05)\n',
     '    if (storm.after <= 0) storm.want = (playing && tc >= 0) || f.hit >= 0 ? 1 : 0; // vfx-r37 (was tc >= 0.05)\n    cine.hold(f.hit < 0 ? 0.55 : 0.35, f.hit < 0 && tc < 1.3 ? 0.7 : 0); // vfx-r45: bloom up, soft edge on the close shots\n'),
    (DF, 'cine.sword(u1, u2, 0.5, 1 - i * 0.15);',
     '            shapes.streak(u1, u2, 0.4, 0.42, 1.4);\n            shapes.glint(u2, 0.9, 0.3); // vfx-r44: a bright head on each light blade\n',
     '            shapes.streak(u1, u2, 0.12, 0.42, 1.1);\n            cine.sword(u1, u2, 0.5, 1 - i * 0.15); // vfx-r45: a light sword flies along each streak\n'),
    (DF, 'addScaledVector(fwd, 2.5 - u * 0.3) // vfx-r45',
     '        .addScaledVector(fwd, 3.7 - u * 0.4)\n        .addScaledVector(side, f.side * (2.9 + u * 0.9));\n      eye.y = chestAt.y - 0.75 + u * 0.35;\n      look.copy(chestAt).setY(chestAt.y + 0.62 + u * 0.3);\n      fov = 34 + 6 * u;',
     '        .addScaledVector(fwd, 2.5 - u * 0.3) // vfx-r45: closer (was 3.7, 2.9 to the side)\n        .addScaledVector(side, f.side * (1.7 + u * 0.5));\n      eye.y = chestAt.y - 0.95 + u * 0.3;\n      look.copy(chestAt).setY(chestAt.y + 0.7 + u * 0.3);\n      fov = 38 + 4 * u;'),
    (RC, '[0, 1.0, 2.7], // vfx-r45',
     '        [0, 1.05, 3.5],\n        [0, 1.16, 2.95],',
     '        [0, 1.0, 2.7], // vfx-r45: closer (was 3.5 -> 2.95)\n        [0, 1.12, 2.25],'),
    (RC, '[-1.0, 0.55, 1.0], // vfx-r45',
     '        [-1.25, 0.48, 1.25],\n        [-1.6, 0.58, 0.1],\n        [-0.85, 0.75, -1.2],',
     '        [-1.0, 0.55, 1.0], // vfx-r45: closer\n        [-1.3, 0.62, 0.08],\n        [-0.7, 0.78, -1.0],'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r45")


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
