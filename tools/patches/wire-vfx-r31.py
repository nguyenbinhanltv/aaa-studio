"""VFX loop round 31 (backlog 28-30; the user, 2026-12-15: "Yes, continue" after round 30): Rin's ultimate,
the three gaps round 30 left against the reference, in the game's own shapes. Needs wire-vfx-r30.py.

    python tools/patches/wire-vfx-r31.py            put the changes in
    python tools/patches/wire-vfx-r31.py --remove   take them out again

1. A night storm sky of her own (src/sky.ts `rinStorm`, uniform `tempest`, 0 = off): indigo cloud with cold-lit rims and a lightning
   flicker, the mist below darkened with it. It follows round 30's storm grade. Until now Rin's finale raised
   `billows`, Qingxiao's jade cloudscape (the teal sky in the old strips) and fought team.ts for it; she leaves it alone now.
2. A fan of five curved blade waves (both sides of the beam, 0.6 rad apart; five keeps peak draw calls
   within +6) (formvfx2 glassArc, blade-wave mode) opening round the sky tear, facing the
   camera. The glass arc pool grows from 3 to 9 so the fan does not steal the arcs other moves use.
3. Colour return: a cyan light flare over the field, 90 more cyan sparks, a large four-point star; the blue dome
   is 5.5 m (was 9), so it no longer fills the frame.

Backup before the first run: work/kit/backup-vfx-r31/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

SK, FV, DF = "src/sky.ts", "src/formvfx2.ts", "src/dualform.ts"
SWAPS = [
    # ---------------------------------------------------------------- sky.ts
    (
        SK,
        "export const rinStorm = { value: 0 }; // vfx-r31",
        """export const billows={value:0}
""",
        """export const billows={value:0}
/** vfx-r31: Rin's Skyrend storm, 0..1 (night indigo cloud, cold-lit rims, lightning). */
export const rinStorm = { value: 0 }; // vfx-r31
""",
    ),
    (
        SK,
        "ph2: phase2,billows,tempest: rinStorm },",
        """      uniforms: { time, ecl: eclipse, ph2: phase2,billows },
""",
        """      uniforms: { time, ecl: eclipse, ph2: phase2,billows,tempest: rinStorm },
""",
    ),
    (
        SK,
        "`uniform float time,ecl,ph2,billows,tempest;varying vec3 ray;",
        """        `uniform float time,ecl,ph2,billows;varying vec3 ray;
""",
        """        `uniform float time,ecl,ph2,billows,tempest;varying vec3 ray;
""",
    ),
    (
        SK,
        " // vfx-r31: Rin's Skyrend storm",
        """ gl_FragColor=vec4(mix(mix(sky,night,ecl),inkSky,billows),1.);
""",
        """ vec3 col=mix(mix(sky,night,ecl),inkSky,billows);
 // vfx-r31: Rin's Skyrend storm: night indigo cloud, cold-lit rims, a lightning flicker.
 if(tempest>.001){
 vec2 tq=q*.6+vec2(time*.05,-time*.02);
 float t1=fb(tq+fb(tq*1.7-time*.04)*1.1),t2=fb(tq*2.6+t1*1.3);
 vec3 tSky=mix(vec3(.012,.03,.09),vec3(.002,.006,.025),smoothstep(-.05,.6,h));
 vec3 tCloud=mix(vec3(.006,.012,.04),vec3(.05,.12,.32),smoothstep(.35,.75,t1));
 tCloud+=vec3(.35,.75,1.2)*(1.-smoothstep(.015,.09,abs(t1-.58)))*smoothstep(.02,.3,h)*.55;
 float bolt=step(.9,fract(sin(floor(time*7.)*12.9898)*43758.545));
 tCloud+=vec3(.4,.7,1.3)*bolt*smoothstep(.55,.8,t2)*.6;
 tSky=mix(tSky,tCloud,smoothstep(.25,.7,t1)*smoothstep(-.02,.25,h));
 tSky=mix(tSky,vec3(.02,.04,.1),1.-smoothstep(-.3,.01,h));
 col=mix(col,tSky,tempest);}
 gl_FragColor=vec4(col,1.);
""",
    ),
    (
        SK,
        "uniforms: { time, ecl: eclipse, billows, tempest: rinStorm },",
        """      uniforms: { time, ecl: eclipse, billows },
""",
        """      uniforms: { time, ecl: eclipse, billows, tempest: rinStorm },
""",
    ),
    (
        SK,
        "`uniform float time,billows,tempest;varying vec3 p;",
        """        `uniform float time,billows;varying vec3 p;void main(){""",
        """        `uniform float time,billows,tempest;varying vec3 p;void main(){""",
    ),
    (
        SK,
        "col=mix(col,vec3(.015,.035,.09),tempest);",
        """ gl_FragColor=vec4(col,a*.87);}`,""",
        """ col=mix(col,vec3(.015,.035,.09),tempest);
 gl_FragColor=vec4(col,a*.87);}`,""",
    ),
    # ---------------------------------------------------------------- formvfx2.ts
    (
        FV,
        "const glass = Array.from({ length: 9 }, () => { // vfx-r31",
        """  const glass = Array.from({ length: 3 }, () => {
""",
        """  const glass = Array.from({ length: 9 }, () => { // vfx-r31: 9 (was 3), room for the ultimate's fan
""",
    ),
    # ---------------------------------------------------------------- dualform.ts
    (
        DF,
        'import { rinStorm } from "./sky"; // vfx-r31',
        """import { billows } from "./sky";
""",
        """import { rinStorm } from "./sky"; // vfx-r31: her own storm sky (was billows, Qingxiao's)
""",
    ),
    (
        DF,
        "    // vfx-r31: the sky follows the storm grade (accents).",
        """    billows.value = Math.max(
      billows.value,
      smooth(f.t, 0, 0.5) * (f.hit < 0 ? 1 : 1 - smooth(f.hit, 0.15, 0.9)),
    );
""",
        """    // vfx-r31: the sky follows the storm grade (accents).
""",
    ),
    (
        DF,
        "    rinStorm.value = storm.level < 0.004 ? 0 : storm.level; // vfx-r31",
        """    if (out.storm) out.storm.value = storm.level < 0.004 ? 0 : storm.level;
""",
        """    if (out.storm) out.storm.value = storm.level < 0.004 ? 0 : storm.level;
    rinStorm.value = storm.level < 0.004 ? 0 : storm.level; // vfx-r31
""",
    ),
    (
        DF,
        "    // vfx-r31: a fan of curved blade waves",
        """      shapes.shards(u1.copy(beam.position).addScaledVector(c, k), 22, 10, 0.7, 0.62); // vfx-r30
  }
""",
        """      shapes.shards(u1.copy(beam.position).addScaledVector(c, k), 22, 10, 0.7, 0.62); // vfx-r30
    // vfx-r31: a fan of curved blade waves opening round the tear, facing the camera.
    u2.copy(camera.position).sub(target).normalize();
    for (let i = 0; i < 5; i++) {
      u3.copy(c).applyAxisAngle(u2, (i - 2) * 0.6);
      u1.copy(target).setY(1.2).addScaledVector(u3, 1.2 + (i % 2) * 0.6);
      shapes.glassArc(u1, u3, 3.4 + (i % 3) * 1.1, 1.7, 0.8, 0, 1.3, u2, true);
    }
  }
""",
    ),
    (
        DF,
        "    vfx.sphere(at(1.2), 0.8, 5.5, 0.7, theme.core); // vfx-r31",
        """    vfx.sphere(at(1.2), 0.8, 9, 0.7, theme.core); // vfx-r30: a blue burst, not a white dome
""",
        """    vfx.sphere(at(1.2), 0.8, 5.5, 0.7, theme.core); // vfx-r31: 5.5 m (was 9); vfx-r30: blue, not a white dome
    // vfx-r31: a cyan burst: light over the field, a spray of sparks, a large star.
    vfx.flare(at(1.3, u1), theme.edge, 260);
    vfx.emit(SPARK, 90, at(1.3), { cone: 3.1, speed: [8, 24], color: theme.edge });
    shapes.star(at(1.4, u3), 3.2);
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r31")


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
