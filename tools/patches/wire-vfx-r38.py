"""VFX loop round 38 (the user, 2026-12-15: "Nhát xé trời là điểm nhấn phải làm kỹ"): Rin's ultimate, the sky
tear, done with care. Needs wire-vfx-r37.py.

    python tools/patches/wire-vfx-r38.py            put the changes in
    python tools/patches/wire-vfx-r38.py --remove   take them out again

Against the video's layering and colour (not its shot):
1. The fan (glow mode 5) is built of hard-edged ribbons that sweep and curve as they leave the root, each with a lit
   outer edge and a ragged tip, over a dark ink fan so the gaps between them read dark: a thick accent wedge, hot
   pink at the root turning crimson outward; violet and lavender ribbons beside it; a dim indigo one on its other
   side; deep blue ribbons further out; ribbons of different lengths. The colours come from the palette pair (core, accent), so the crimson
   palette still works. It opens from a narrow sheaf to its full spread in 0.07 s and holds at full strength through
   the tear's hold, then is gone before the line drawing (was fading from the first frame).
2. The storm grade keeps bright colours with almost no green and some blue (violet, magenta, crimson-pink, deep blue); before it kept
   only bright magenta, so the violet ribbons turned pale blue. Red without blue (the arena's torii) is still graded.
3. At the root, a thin white cross of light, horizontal and vertical, facing the lens (were two broad bands in the
   accent and core colours at a slant). Fan and cross face the camera after finale() has placed it.
4. Less clutter over it: one large blade wave arcing round the tear (were five crescents); two small sprays of
   shards up its axis (were four of 22).
5. The lens tilts up into the torn sky for the hold (look 4.5 m higher, a little lower and wider), so the sky fills
   the frame and she is small at its foot; it is back before the line drawing, behind the ink frames.

Backup before the first run: work/kit/backup-vfx-r38/ (MANIFEST).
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
        "// vfx-r38: keep violet",
        """  float keep=max(smoothstep(.75,1.4,y),smoothstep(.12,.22,c.b/max(c.r,1e-3))*smoothstep(2.,4.,c.r/max(c.g,1e-3))*smoothstep(.55,1.,c.r));
""",
        """  float keep=max(smoothstep(.75,1.4,y),smoothstep(.12,.22,c.b/max(c.r,1e-3))*smoothstep(2.,4.,c.r/max(c.g,1e-3))*smoothstep(.55,1.,c.r));
  // vfx-r38: keep violet, magenta and crimson-pink (almost no green, some blue): the sky tear's ribbons.
  keep=max(keep,smoothstep(.24,.1,c.g/max(max(c.r,c.b),1e-3))*smoothstep(.04,.09,c.b/max(c.r,1e-3))*smoothstep(.5,.9,max(c.r,c.b)));
""",
    ),
    (
        DF,
        "// vfx-r38: one ribbon of the sky tear",
        """void main(){float k=0.;vec3 c=a;""",
        """// vfx-r38: one ribbon of the sky tear: x its mask, y its lit outer edge. an: angle from the fan's axis,
// t: 0 at the root to 1 at the rim, cen: its angle, w0/w1: half width at root and rim, bend: sweep at the rim, len: its length.
vec2 rib(float an,float t,float cen,float w0,float w1,float bend,float len){float d=an-cen-bend*t*t,hw=mix(w0,w1,t)*(1.-.2*sin(t*8.+cen*9.));
 float m=smoothstep(hw,hw-.015,abs(d))*smoothstep(len,len-.2,t+.06*sin(an*37.+cen*5.));
 return vec2(m,m*smoothstep(.035,0.,hw-abs(d))*step(0.,d*sign(cen+.001)));}
void main(){float k=0.;vec3 c=a;""",
    ),
    (
        DF,
        " // vfx-r38: mode 5 rebuilt",
        """ // vfx-r33: mode 5, the opened sky tear as a fan from its root at the bottom middle: a narrow accent wedge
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
        """ // vfx-r33: mode 5, the opened sky tear as a fan from its root at the bottom middle.
 // vfx-r38: mode 5 rebuilt: hard-edged ribbons sweeping out of the root, each with a lit outer edge: a thick
 // accent wedge (hot pink to crimson), violet and lavender beside it, dim indigo across, cyan-blue further out.
 else{vec2 p=vec2(vUv.x-.5,vUv.y);float r=length(p)+1e-4,an=atan(p.x,p.y),t=clamp(r/.5,0.,1.);
  vec3 crim=vec3(b.r*.5,0.,b.b*.05),hot=vec3(b.r*.85,b.g*.3,b.b*1.2),vio=vec3(b.r*.28,.01,a.b*.6),lav=vec3(b.r*.32,a.g*.2,a.b*.8),
   blu=vec3(a.r*.3+.05,a.g*.15,a.b*.6+.1);
  vec2 R=rib(an,t,-.08,.04,.25,-.08,1.),V1=rib(an,t,-.36,.03,.13,-.3,.85),V2=rib(an,t,-.62,.025,.11,-.55,.7),C1=rib(an,t,-.95,.035,.21,-.85,1.),
   D1=rib(an,t,.16,.02,.1,.15,.8),B1=rib(an,t,.4,.03,.2,.4,.9),C2=rib(an,t,.8,.035,.22,.7,.65);
  float dk=mix(1.,.5,step(-.08-.08*t*t,an)); // the accent in two tones, darker on one side
  c=mix(hot,crim,smoothstep(.05,.35,t))*dk*R.x*1.4+(1.-R.x)*(vio*V1.x*1.1+lav*V2.x+blu*C1.x+vio*.45*D1.x+blu*1.1*B1.x+mix(blu,a,.4)*.8*C2.x);
  c=c*(1.-.5*t)+vec3(.9,.95,1.1)*(R.y+V1.y+V2.y+C1.y+B1.y+C2.y)*.5+vec3(1.5)*(exp(-r*38.)*2.4+exp(-r*9.)*.15)
   +mix(vio,blu,smoothstep(.1,1.,abs(an+.1)))*.16*smoothstep(1.5,.2,abs(an+.1))*(1.-t)*(1.-R.x);k=1.; // a faint coloured haze behind them
  if(ink>.5)k=(smoothstep(1.5,.3,abs(an+.1))*.75+max(max(R.x,D1.x),V1.x)*.25)*smoothstep(.5,.12,r);}
""",
    ),
    (
        DF,
        "function fanAt(size: number, open = 1) { // vfx-r38",
        """  function fanAt(size: number) {
    for (const mesh of [beam, beamInk]) {
      (mesh.material as T.ShaderMaterial).uniforms.mode.value = 5;
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(-0.3 * (fin?.side ?? 1));
      fanUp.set(0, 1, 0).applyQuaternion(mesh.quaternion);
      mesh.position.copy(target).setY(1).addScaledVector(fanUp, size * 0.5);
      mesh.scale.set(size, size, 1);
    }
  }
""",
        """  function fanAt(size: number, open = 1) { // vfx-r38: `open` 0..1 narrows the spread; the cross at the root
    for (const mesh of [beam, beamInk]) {
      (mesh.material as T.ShaderMaterial).uniforms.mode.value = 5;
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(-0.3 * (fin?.side ?? 1));
      fanUp.set(0, 1, 0).applyQuaternion(mesh.quaternion);
      mesh.position.copy(target).setY(1).addScaledVector(fanUp, size * 0.5);
      mesh.scale.set(size * open, size, 1);
    }
    // vfx-r38: a thin white cross of light at the root, horizontal and vertical, facing the lens.
    flares.forEach((flare, i) => {
      flare.position.copy(target).setY(1);
      flare.quaternion.copy(camera.quaternion);
      flare.rotateZ(i ? 0 : Math.PI / 2);
      flare.scale.set(i ? 0.07 : 0.11, i ? 9 : 34, 1);
    });
  }
  let fanOpen = 1; // vfx-r38
""",
    ),
    (
        DF,
        "    fanAt((fanSize = 26), (fanOpen = 0.25)); // vfx-r38",
        """    fanAt((fanSize = 46)); // vfx-r33
    flares.forEach((flare, i) => {
      flare.position.copy(target).setY(1.4);
      flare.quaternion.copy(camera.quaternion);
      flare.rotateZ(i ? 0.95 : -0.62 * fin!.side + Math.PI / 2);
      flare.scale.set(0.5, i ? 16 : 30, 1);
    });
""",
        """    fanAt((fanSize = 26), (fanOpen = 0.25)); // vfx-r38: 26 m, opening from a narrow sheaf; fanAt sets the cross
""",
    ),
    (
        DF,
        "for (const k of [5, 11]) // vfx-r38",
        """    for (const k of [3, 7, 12, 18]) // vfx-r33: up the fan's axis (was either side of the band's middle)
      shapes.shards(u1.copy(at(1.2)).addScaledVector(c, k), 22, 10, 0.7, 0.62); // vfx-r33
""",
        """    for (const k of [5, 11]) // vfx-r38: two small sprays (were four of 22)
      shapes.shards(u1.copy(at(1.2)).addScaledVector(c, k), 12, 9, 0.6, 0.5);
""",
    ),
    (
        DF,
        "    // vfx-r38: one large blade wave",
        """    // vfx-r31: a fan of curved blade waves opening round the tear, facing the camera.
    u2.copy(camera.position).sub(target).normalize();
    for (let i = 0; i < 5; i++) {
      u3.copy(c).applyAxisAngle(u2, (i - 2) * 0.6);
      u1.copy(target).setY(1.2).addScaledVector(u3, 1.2 + (i % 2) * 0.6);
      // vfx-r32: sizes and sweeps differ; deep-blue waves and clear glass alternate.
      shapes.glassArc(u1, u3, [5.6, 3.2, 4.4, 2.6, 4.9][i], [1.3, 2.2, 1.6, 2.5, 1.1][i], 0.7 + 0.15 * (i % 2), 0,
        [1.4, 1.0, 1.25, 0.9, 1.3][i], u2, i % 2 === 0);
    }
""",
        """    // vfx-r38: one large blade wave arcing round the tear, facing the camera (were five crescents, r31/r32).
    u2.copy(camera.position).sub(target).normalize();
    u3.copy(c).applyAxisAngle(u2, 0.5 * fin.side);
    shapes.glassArc(u1.copy(target).setY(1), u3, 9.5, 2.4, 0.75, 0, 0.75, u2, true);
""",
    ),
    (
        DF,
        "fanSize = 26 + (1 - u) * 8; // vfx-r38",
        """      beamGlow.uniforms.fade.value = u ** 1.5 * 0.85; // vfx-r33 (was u * u * 0.6)
      beamInkFade.value = u * 0.95;
      flareGlow.uniforms.fade.value = u ** 3 * 0.8;
      fanSize = 46 + (1 - u) * 14; // vfx-r33: the fan keeps opening (was the band widening)
""",
        """      // vfx-r38: full through the tear's hold, gone before the line drawing (was fading from the first frame).
      const hold = smooth(beamLeft, 0.2, 0.32);
      beamGlow.uniforms.fade.value = hold * 0.95;
      beamInkFade.value = hold * 0.95;
      flareGlow.uniforms.fade.value = hold * 1.1;
      fanSize = 26 + (1 - u) * 8; // vfx-r38
      fanOpen = 0.25 + 0.75 * smooth(0.6 - beamLeft, 0, 0.07);
""",
    ),
    (
        DF,
        "    if (beamLeft > 0) fanAt(fanSize, fanOpen); // vfx-r38",
        """    if (beamLeft > 0) fanAt(fanSize); // vfx-r33: after finale has placed the camera the fan faces
""",
        """    if (beamLeft > 0) fanAt(fanSize, fanOpen); // vfx-r38; vfx-r33: after finale has placed the camera the fan faces
""",
    ),
    (
        DF,
        "      // vfx-r38: at the cut the lens tilts up",
        """      fov = 60;
      if (f.beat < 4 && f.hit < 0) {
""",
        """      fov = 60;
      // vfx-r38: at the cut the lens tilts up into the torn sky; it is back, behind the ink frames, before the line drawing.
      if (f.hit >= 0) {
        const up = smooth(f.hit, 0, 0.1) * (1 - smooth(f.hit, TEAR + 0.12, TEAR + 0.3));
        look.y += 4.5 * up;
        eye.y -= 0.35 * up;
        fov += 8 * up;
      }
      if (f.beat < 4 && f.hit < 0) {
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r38")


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
