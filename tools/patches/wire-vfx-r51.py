"""VFX loop round 51: after r50's review against the clip (C:/Users/PC/Videos/1215/1215-1.mp4).

    python tools/patches/wire-vfx-r51.py            put the changes in
    python tools/patches/wire-vfx-r51.py --remove   take them out again

The clip keeps her skin and hair their own colours under the blue; the storm grade now keeps half the scene's hue in
the mids (was a fifth). The shaft is a soft glow, its stripes gone. The void's single bright band (r50) is mottled
water all over the dome instead, with a faint haze left at her height.
Backup before the first run: work/kit/backup-vfx-r51/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RD = "src/render.ts"
SWAPS = [
    (RD,
     "vfx-r51: half the scene's own hue",
     "if(storm>.001){vec3 g=mix(vec3(.002,.005,.03),vec3(.02,.1,.55),smoothstep(.02,.36,y));g=mix(g,vec3(.25,.7,1.2),smoothstep(.34,.72,y));g=mix(g,vec3(1.3,1.4,1.5),smoothstep(.72,1.15,y));g=mix(g,c*vec3(.85,.95,1.1)*1.05,.2*smoothstep(.15,.5,y)*(1.-smoothstep(.7,1.,y)));g*=1.-.5*smoothstep(.18,.62,length(p*vec2(aspect/1.78,1.))); // vfx-r49: darker mids, the edges fall to ink (r48: a saturated ramp, a little of the scene's hue kept)",
     "if(storm>.001){vec3 g=mix(vec3(.002,.005,.03),vec3(.02,.1,.55),smoothstep(.02,.36,y));g=mix(g,vec3(.25,.7,1.2),smoothstep(.34,.72,y));g=mix(g,vec3(1.3,1.4,1.5),smoothstep(.72,1.15,y));g=mix(g,c*vec3(.8,.95,1.12)*1.1,.5*smoothstep(.12,.45,y)*(1.-smoothstep(.85,1.25,y)));g*=1.-.5*smoothstep(.18,.62,length(p*vec2(aspect/1.78,1.))); // vfx-r51: half the scene's own hue kept in the mids (skin, hair), as the clip; vfx-r49: darker mids, the edges fall to ink (r48: a saturated ramp, a little of the scene's hue kept)"),
    (DF,
     '// vfx-r51: soft, no stripes',
     'k=pow(fc,2.2)*(.85+.15*sin(vUv.x*188.5+time*.8)*sin(vUv.x*439.8-time*1.3))*smoothstep(0.,.12,yy)*smoothstep(1.,.75,yy)*mix(.55,1.5,yy)*(gl_FrontFacing?.45:1.);',
     'k=pow(fc,1.3)*(.9+.1*sin(yy*23.-time*3.+vUv.x*12.))*smoothstep(0.,.12,yy)*smoothstep(1.,.75,yy)*mix(.5,1.4,yy)*(gl_FrontFacing?.4:1.); // vfx-r51: soft, no stripes'),
    (DF,
     '// vfx-r51: mottled water',
     '   col+=vec3(.1,.45,1.)*.5*smoothstep(.6,0.,abs(e-.08))*pow(sin(vUv.x*31.4+sin(vUv.y*20.+time*.4)*2.5+time*.25)*.5+.5,3.);}',
     '   float m1=sin(vUv.x*90.+sin(vUv.y*55.+time*.5)*2.)*sin(vUv.y*60.+sin(vUv.x*70.-time*.4)*2.); // vfx-r51: mottled water all over (r50 one band)\n   col+=vec3(.06,.3,.85)*.45*pow(abs(m1),3.)*smoothstep(-.5,.4,e)+vec3(.1,.45,1.)*.12*smoothstep(.6,0.,abs(e-.08));}'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r51")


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
