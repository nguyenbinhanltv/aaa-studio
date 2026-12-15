"""VFX loop round 34 (the user, 2026-12-15: "Làm lần lượt cả 5 mục", item 2 of 5): Rin's ultimate, the
black-and-white ink frames. Needs wire-vfx-r33.py.

    python tools/patches/wire-vfx-r34.py            put the changes in
    python tools/patches/wire-vfx-r34.py --remove   take them out again

The ink frames were the scene cut to a black-and-white threshold (trees and walls as black blots). They are now
graphic, with no scene in them, converging on where she stands (screen point FOCUS):
  kind 5  white brush strokes on black, radiating from the focus, widening outward, with dry-brush gaps;
  kind 6  one white vertical line (unchanged);
  kind 7  a broad white brush mass sweeping in from the upper left and two thin streaks crossing as an X;
  kind 9  new: the radial strokes inverted, black on white, at another angle.
The sequence is 5, 6, 7, 9 (was 5, 6, 7, 2; kind 2 stays for its other users).

Backup before the first run: work/kit/backup-vfx-r34/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RT, DF = "src/render.ts", "src/dualform.ts"
SWAPS = [
    (
        RT,
        "// vfx-r34: graphic ink frames",
        """   if(kind<5.5){float an=atan(q.y,q.x),r=length(q),cell=floor(an*5.1+r*2.3);
    float shard=step(.5,fract(sin(cell*91.7)*437.6))*smoothstep(.04,.22,r)*step(.55,fract(r*3.1+sin(cell)*.4));c=vec3(abs(sil-shard));}
   else if(kind<6.5)c=vec3(1.-smoothstep(.0015,.005,abs(q.x)));
   else if(kind<7.5){float k=(q.x-q.y)*42.,lane=floor(k);
    float line=step(.86,fract(sin(lane*12.99)*437.58))*step(.35,fract((q.x+q.y)*1.7+fract(sin(lane*7.1)*91.3)));c=vec3((1.-sil)*(1.-line));}
   else c=vec3(1.);}
""",
        """   // vfx-r34: graphic ink frames converging on her (no scene threshold): radial brush strokes (5, and 9
   // inverted), one white line (6), a brush mass with an X of thin streaks (7).
   vec2 d=q-vec2(-.1,-.14);float an=atan(d.y,d.x),r=length(d);
   if(kind<5.5||kind>8.5){float sp=kind>8.5?7.:9.55,o=kind>8.5?.5:0.,lane=floor(an*sp+o),h=fract(sin(lane*91.7)*437.6),h2=fract(sin(lane*17.3)*91.1);
    float r0=.04+.22*fract(h*7.3),r1=r0+.25+.75*h,u=clamp((r-r0)/(r1-r0),0.,1.),mid=abs(fract(an*sp+o)-.5)*2.;
    float w=(.15+.75*h2)*pow(sin(3.1416*u),.55)*(.9+.1*sin(an*240.+h*9.)),br=step(mid,w)*step(.3,h);
    c=vec3(kind>8.5?1.-br:br);}
   else if(kind<6.5)c=vec3(1.-smoothstep(.0015,.005,abs(q.x)));
   else if(kind<7.5){float m=step(abs(an-2.3+.16*sin(r*6.))+.05*sin(an*70.+r*30.)+.04*sin(an*190.),.3*smoothstep(.0,.35,r))*step(r,1.25);
    float x1=abs(dot(d,vec2(-.43,.9))),x2=abs(dot(d,vec2(.39,.92)));
    float xl=max(1.-smoothstep(.002+.012*r,.006+.03*r,x1),1.-smoothstep(.002+.008*r,.005+.02*r,x2));c=vec3(max(m,xl));}
   else c=vec3(1.);}
""",
    ),
    (
        DF,
        "  [9, 3], // vfx-r34",
        """  [7, 2],
  [2, 3],
];
""",
        """  [7, 2],
  [9, 3], // vfx-r34: the radial strokes inverted (was 2, the diagonal split of the scene)
];
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r34")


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
