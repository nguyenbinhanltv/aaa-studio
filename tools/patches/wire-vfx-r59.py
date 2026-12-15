"""VFX loop round 59: the galaxy suit, after the clip (C:/Users/PC/Videos/1215/1215-1.mp4, 0.7-1.7 s), at the user's
request ("Làm bộ đồ thiên hà").

    python tools/patches/wire-vfx-r59.py            put the changes in
    python tools/patches/wire-vfx-r59.py --remove   take them out again

In the clip, while she floats in the shaft of light, her whole figure is a window on deep space: indigo and violet
nebula with a cyan glow in it, fine stars twinkling, a pale rim of light round the silhouette. Rin's two bodies
(src/rinforms.ts toon shader) gain that look under one shared uniform, exported as `galaxy` (amount 0..1, time):
nebula from three octaves of value noise on the rest-pose position, so it clings to her like cloth; two sizes of
stars; the rim. src/dualform.ts turns it on at the transformation's "transform-depth" beat (0.72 s) and off through the
"swirl" (1.65 s), 0.15 s in and 0.25 s out, and clears it with the rest of the sequence.
Backup before the first run: work/kit/backup-vfx-r59/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RF = "src/rinforms.ts"
DF = "src/dualform.ts"
SWAPS = [
    (RF,
     'galaxyOn: galaxy.amount, // vfx-r59',
     '      rimFlash: tone.rim,\n    });\n',
     '      rimFlash: tone.rim,\n      galaxyOn: galaxy.amount, // vfx-r59\n      galaxyTime: galaxy.time,\n    });\n'),
    (RF,
     'uniform float galaxyOn,galaxyTime; // vfx-r59',
     '      "varying vec3 bindPoint;uniform float reveal,lumen,flash;uniform vec3 rimTint,veilEdge,rimFlash;\\n" +\n',
     '      "varying vec3 bindPoint;uniform float reveal,lumen,flash;uniform vec3 rimTint,veilEdge,rimFlash;\\n" +\n      "uniform float galaxyOn,galaxyTime; // vfx-r59: the galaxy suit\\n float gHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\\n float gNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);\\n  return mix(mix(mix(gHash(i),gHash(i+vec3(1,0,0)),f.x),mix(gHash(i+vec3(0,1,0)),gHash(i+vec3(1,1,0)),f.x),f.y),\\n   mix(mix(gHash(i+vec3(0,0,1)),gHash(i+vec3(1,0,1)),f.x),mix(gHash(i+vec3(0,1,1)),gHash(i+vec3(1,1,1)),f.x),f.y),f.z);}\\n float gStars(vec3 p,float s,float keep,float t){vec3 c=floor(p*s),f=fract(p*s)-.5;float h=gHash(c);\\n  return step(keep,h)*smoothstep(.3,0.,length(f))*(.55+.45*sin(t*5.+h*60.));}\\n" +\n'),
    (RF,
     '// vfx-r59: the galaxy suit, a window',
     'veilEdge*seam*3.;\n #include <opaque_fragment>`,',
     'veilEdge*seam*3.;\n if(galaxyOn>.001){ // vfx-r59: the galaxy suit, a window on deep space clinging to her\n  vec3 gp=bindPoint;float gt=galaxyTime;\n  float n=gNoise(gp*3.1+vec3(0.,gt*.07,0.))*.55+gNoise(gp*7.3-vec3(gt*.05))*.3+gNoise(gp*16.)*.15;\n  vec3 gal=mix(vec3(.006,.01,.05),vec3(.16,.05,.38),smoothstep(.38,.72,n));\n  gal=mix(gal,vec3(.1,.42,.95),smoothstep(.6,.86,n)*.75);\n  gal+=vec3(.85,.9,1.)*(gStars(gp,95.,.9,gt)*2.6+gStars(gp,31.,.965,gt*.7)*4.);\n  gal+=vec3(.45,.75,1.3)*(pow(edge,2.6)*1.5+smoothstep(.82,.9,edge)*.8);\n  outgoingLight=mix(outgoingLight,gal,galaxyOn);\n }\n #include <opaque_fragment>`,'),
    (RF,
     'export const galaxy = {',
     'export type Tone = { flash: { value: number }; rim: { value: T.Color } };\n',
     'export type Tone = { flash: { value: number }; rim: { value: T.Color } };\n/** vfx-r59: the galaxy suit on both bodies: amount 0..1 (set by src/dualform.ts), time for the twinkle. */\nexport const galaxy = { amount: { value: 0 }, time: { value: 0 } };\n'),
    (RF,
     'galaxy.time.value = clock; // vfx-r59',
     '    clock += dt;\n',
     '    clock += dt;\n    galaxy.time.value = clock; // vfx-r59\n'),
    (DF,
     'import { galaxy } from "./rinforms"; // vfx-r59',
     'import { rinCine } from "./rinult"; // vfx-r45\n',
     'import { rinCine } from "./rinult"; // vfx-r45\nimport { galaxy } from "./rinforms"; // vfx-r59\n'),
    (DF,
     'let galaxyAge = -1; // vfx-r59',
     '  let dressLater = 0;',
     '  let galaxyAge = -1; // vfx-r59: seconds into the galaxy suit, -1 off\n  let dressLater = 0;'),
    (DF,
     'galaxyAge = 0; // vfx-r59',
     '      cine.shaft(pos, 1.0); // vfx-r45: a volumetric shaft (was two pillars)\n',
     '      cine.shaft(pos, 1.0); // vfx-r45: a volumetric shaft (was two pillars)\n      galaxyAge = 0; // vfx-r59: her body turns to deep space until the swirl\n'),
    (DF,
     'galaxy.amount.value = galaxyAge < 0',
     '    if (dressLater > 0) dressLater -= real; // vfx-r47\n',
     '    if (dressLater > 0) dressLater -= real; // vfx-r47\n    if (galaxyAge >= 0) galaxyAge = asc() && galaxyAge < 1.18 ? galaxyAge + real : -1; // vfx-r59: 0.72-1.9 s\n    galaxy.amount.value = galaxyAge < 0 ? 0 : Math.min(1, galaxyAge / 0.15, (1.18 - galaxyAge) / 0.25);\n'),
    (DF,
     'galaxyAge = -1; // vfx-r59: clear',
     '    dressLater = 0; // vfx-r47: clear\n',
     '    dressLater = 0; // vfx-r47: clear\n    galaxyAge = -1; // vfx-r59: clear\n    galaxy.amount.value = 0;\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r59")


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
