"""VFX loop round 22 (work/vfx-loop/BACKLOG.md item 12, the half that needs no main.ts): speed lines at the
screen edge while Qingxiao dashes (PLAN-video step E).

    python tools/patches/wire-vfx-r22.py            put the changes in
    python tools/patches/wire-vfx-r22.py --remove   take them out again

Why: step E asks for speed lines at the screen edge and a 3-5 deg FOV kick when Xiao dashes (Judgement,
the flight glide). The FOV kick changes main.ts's camera, so it stays the main session's; the lines can
be drawn from team.ts, which already has the scene: one full-screen quad written straight in clip space
(no camera needed), additive, no depth test, hidden (no draw call) while she is not dashing.

What (src/team.ts, VFX only):
  - after the swarm is made: the quad and its shader: 48 thin radial streaks, about two thirds of them lit,
    from half the half-screen out, each streak a short dash running outward, cyan (0.35, 0.9, 1),
    at most 0.85 bright (0.32 in the first pass did not show);
  - after guqin.update: its strength eases toward 1 while Xiao is the active one and plays Judgement,
    Sword_Dodge or the flight glide (start and loop), toward 0 otherwise (about 0.1 s each way).
Moves, damage, sounds and the camera are unchanged.

Backup before the first run: work/kit/backup-vfx-r22/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

TM = "src/team.ts"

SWAPS = [
    (
        TM,
        "// vfx-r22: speed lines",
        """  const swarm = qingSwarm(scene, xianxia, avatar.fly)
""",
        """  const swarm = qingSwarm(scene, xianxia, avatar.fly)
  // vfx-r22: speed lines at the screen edge while Xiao dashes (PLAN-video step E; the FOV kick is main.ts's).
  const dashLinesMat = new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { k: { value: 0 }, t: { value: 0 }, aspect: { value: 1 } },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform float k, t, aspect; varying vec2 v;
      float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      void main() {
        vec2 p = vec2(v.x * aspect, v.y);
        float r = length(p), a = atan(p.y, p.x) / 6.2831853 * 48.0;
        float id = floor(a), s = h(id);
        float line = (1.0 - smoothstep(0.0, 0.16 + 0.1 * s, abs(fract(a) - 0.5))) * step(0.35, s);
        float run = fract(r * 1.4 - t * (2.6 + 1.6 * s) + s * 3.0);
        float dash = smoothstep(0.0, 0.12, run) * (1.0 - smoothstep(0.35, 0.6, run));
        float edge = smoothstep(0.5, 1.15, length(v));
        gl_FragColor = vec4(vec3(0.35, 0.9, 1.0) * line * dash * edge * k * 0.85, 1.0);
      }`,
  })
  const dashLines = new T.Mesh(new T.PlaneGeometry(2, 2), dashLinesMat)
  dashLines.frustumCulled = false
  dashLines.renderOrder = 999
  dashLines.visible = false
  scene.add(dashLines)
""",
    ),
    (
        TM,
        "// vfx-r22: the speed lines follow",
        """    guqin.update(dt)
""",
        """    guqin.update(dt)
    // vfx-r22: the speed lines follow her dashes: Judgement, Sword_Dodge and the flight glide.
    {
      const dashing =
        !!s.active &&
        (qClip === 'Severing_Note_Judgement' || qClip === 'Sword_Dodge' || qClip === 'Sword_Glide_Start' || qClip === 'Sword_Glide_Loop')
      const u = dashLinesMat.uniforms
      u.k.value += ((dashing ? 1 : 0) - u.k.value) * Math.min(1, dt * 10)
      u.t.value += dt
      u.aspect.value = innerWidth / Math.max(1, innerHeight)
      dashLines.visible = u.k.value > 0.01
    }
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r22")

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
        sys.exit("%s: expected one %r, found %d" % (path, old, s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])

backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
