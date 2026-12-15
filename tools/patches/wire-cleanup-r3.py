"""Cleanup loop, round 3 (stage 4 of work/cleanup/PLAN.md, item 1): the dead Qingxiao volley code.

    python tools/patches/wire-cleanup-r3.py            put the change in
    python tools/patches/wire-cleanup-r3.py --remove   take it out again

src/qingvfx.ts kept an 18-slot pool of spectral swords (54 meshes with their two ribbon trails), the
ribbon trail material, launchVolley / launchConvergingSlash / launchRain and their update loop. Since
src/qingswarm.ts took over the volleys, rain and streaks (team.ts calls swarm.volley / swarm.rain /
swarm.streak), nothing calls the three launch functions: the pool sat hidden in the scene, walked by
updateMatrixWorld every frame and compiled at start-up for nothing. The removed text is stored here
verbatim, so --remove restores the same bytes.

Backup before the first run: work/kit/backup-cleanup-r3/ (MANIFEST). Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
FILE = "src/qingvfx.ts"
MARK = "cleanup-r3: launchVolley"
SWAPS = [
 [
  "type VolleySword = {\n  mesh: T.Mesh\n  trailA: T.Mesh\n  trailB: T.Mesh\n  active: boolean\n  pierced: boolean\n  t: number\n  dur: number\n  p0: T.Vector3\n  ctrl: T.Vector3\n  p1: T.Vector3\n  rain: boolean\n  streak: boolean\n  scaleMul: number\n}\n\n",
  "// cleanup-r3: VolleySword type removed (the old volley pool, see below)\n\n"
 ],
 [
  "  // Tapered cross-ribbon energy + gold-spark trail behind volley/rain flying swords\n  const trailGeo = new T.PlaneGeometry(0.16, 1.95, 1, 8)\n  trailGeo.translate(0, -0.88, 0)\n  const trailMat = new T.ShaderMaterial({\n    ...PREMULTIPLIED,\n    uniforms: { time: timeU },\n    vertexShader: `\n      varying vec2 v;\n      void main() {\n        v = uv;\n        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n      }`,\n    fragmentShader:\n      GLSL_NOISE +\n      `\n      uniform float time;\n      varying vec2 v;\n      void main() {\n        float taper = mix(0.22, 1.0, pow(v.y, 0.55));\n        float x = 1.0 - abs(v.x - 0.5) * 2.0 / max(taper, 0.05);\n        if (x <= 0.0) discard;\n        float tailN = qFbm(vec2(v.x * 4.0, v.y * 8.0 - time * 14.0));\n        float erosion = smoothstep(0.0, 0.42, v.y + (tailN - 0.5) * 0.26) * (1.0 - smoothstep(0.90, 1.0, v.y));\n        float core = pow(x, 2.4);\n        float wing = pow(x, 1.25);\n        float spark = smoothstep(0.76, 0.96, qNoise(vec2(v.x * 16.0, v.y * 28.0 - time * 26.0))) * smoothstep(0.15, 0.75, v.y);\n\n        vec3 ink = vec3(0.015, 0.06, 0.09);\n        vec3 cyan = vec3(0.18, 0.96, 0.92);\n        vec3 white = vec3(0.96, 1.0, 1.0);\n        vec3 gold = vec3(1.0, 0.83, 0.47);\n\n        vec3 rgb = mix(cyan, white, core * 0.78) * wing * 1.55 + gold * spark * 1.65;\n        float inkA = smoothstep(0.05, 0.55, wing) * (1.0 - core * 0.7) * erosion * 0.42;\n        gl_FragColor = vec4(ink * inkA + rgb * erosion, inkA);\n      }`,\n  })\n\n  // Pooled Darting Volley / Sky Rain / Converging Streak Spectral Swords (18 slots)\n  const volleys: VolleySword[] = Array.from({ length: 18 }, () => {\n    const mesh = new T.Mesh(spectralGeo, spectralMat)\n    const trailA = new T.Mesh(trailGeo, trailMat)\n    const trailB = new T.Mesh(trailGeo, trailMat)\n    trailB.rotation.y = Math.PI / 2\n    mesh.add(trailA, trailB)\n    mesh.frustumCulled = false\n    trailA.frustumCulled = false\n    trailB.frustumCulled = false\n    mesh.visible = false\n    mesh.renderOrder = 8\n    root.add(mesh)\n    return {\n      mesh,\n      trailA,\n      trailB,\n      active: false,\n      pierced: false,\n      t: 0,\n      dur: 0.42,\n      p0: new V(),\n      ctrl: new V(),\n      p1: new V(),\n      rain: false,\n      streak: false,\n      scaleMul: 1,\n    }\n  })\n  let volleyCursor = 0\n\n",
  "  // cleanup-r3: the 18-sword volley pool and its ribbon trail are gone. src/qingswarm.ts draws\n  // Qingxiao's volleys, rain and streaks (team.ts swarm.volley/rain/streak); nothing called these.\n\n"
 ],
 [
  "  function launchVolley(from: T.Vector3, to: T.Vector3, count = 3, spread = 1.85) {\n    tmpDir.subVectors(to, from).setY(0).normalize()\n    if (tmpDir.lengthSq() < 0.01) tmpDir.copy(FWD)\n    sideDir.set(-tmpDir.z, 0, tmpDir.x)\n    for (let i = 0; i < count; i++) {\n      const v = volleys[volleyCursor++ % volleys.length]\n      const k = count === 1 ? 0 : (i / (count - 1)) * 2 - 1\n      v.active = true\n      v.pierced = false\n      v.rain = false\n      v.streak = false\n      v.scaleMul = 1.02\n      v.t = -i * 0.038\n      v.dur = 0.32\n      v.p0\n        .copy(from)\n        .addScaledVector(sideDir, k * 1.05)\n        .add(tmpA.set(0, 1.48 + (1 - Math.abs(k)) * 0.42, 0))\n      v.ctrl\n        .lerpVectors(v.p0, to, 0.46)\n        .addScaledVector(sideDir, k * spread * 1.18)\n        .add(tmpA.set(0, 0.85 + Math.abs(k) * 0.52, 0))\n      v.p1.copy(to).addScaledVector(tmpDir, 0.72).add(tmpA.set(0, 1.18 + k * 0.28, 0))\n      v.mesh.visible = true\n    }\n  }\n\n  /** High-speed crisscrossing flying-sword streak slicing straight through the boss (Billows Stage B). */\n  function launchConvergingSlash(target: T.Vector3, index: number) {\n    const v = volleys[volleyCursor++ % volleys.length]\n    const ang = index * 2.18 + 0.45\n    const elev = 1.35 + ((index % 3) - 1) * 0.65\n    const dist = 5.4\n    v.active = true\n    v.pierced = false\n    v.rain = false\n    v.streak = true\n    v.scaleMul = 1.35\n    v.t = 0\n    v.dur = 0.20\n    v.p0.set(target.x + Math.cos(ang) * dist, Math.max(0.8, 1.9 + elev), target.z + Math.sin(ang) * dist)\n    v.ctrl.set(target.x + Math.cos(ang + 0.35) * 1.1, 1.35, target.z + Math.sin(ang + 0.35) * 1.1)\n    v.p1.set(target.x - Math.cos(ang) * dist * 0.82, Math.max(0.45, 1.15 - elev * 0.45), target.z - Math.sin(ang) * dist * 0.82)\n    v.mesh.visible = true\n  }\n\n  /** Cascading barrage of 12 giant translucent cyan flying swords plunging from the sky (Heaven's Reckoning). */\n  function launchRain(target: T.Vector3, count = 12) {\n    const n = Math.min(count, volleys.length)\n    for (let i = 0; i < n; i++) {\n      const v = volleys[volleyCursor++ % volleys.length]\n      const ang = (i / n) * Math.PI * 2 + (i % 2) * 0.22\n      const rad = 1.45 + (i % 3) * 0.95\n      v.active = true\n      v.pierced = false\n      v.rain = true\n      v.streak = false\n      v.scaleMul = i === 0 ? 1.85 : 1.48\n      v.t = -i * 0.022\n      v.dur = 0.38\n      v.p0.set(target.x + Math.cos(ang) * rad * 1.2, 8.2 + (i % 3) * 1.1, target.z + Math.sin(ang) * rad * 1.2)\n      v.ctrl.set(target.x + Math.cos(ang) * rad * 0.5, 4.1, target.z + Math.sin(ang) * rad * 0.5)\n      v.p1.set(target.x + Math.cos(ang) * (i === 0 ? 0.08 : 0.68), 0.08, target.z + Math.sin(ang) * (i === 0 ? 0.08 : 0.68))\n      v.mesh.visible = true\n    }\n  }\n\n",
  "  // cleanup-r3: launchVolley / launchConvergingSlash / launchRain removed (never called)\n\n"
 ],
 [
  "    // 2. Update Darting Volley / Rain / Converging Streak Spectral Swords\n    for (const v of volleys) {\n      if (!v.active) continue\n      v.t += dt\n      if (v.t < 0) {\n        v.mesh.visible = false\n        continue\n      }\n      const u = v.t / v.dur\n      if (u >= 1) {\n        v.active = false\n        v.mesh.visible = false\n        continue\n      }\n      v.mesh.visible = true\n      const inv = 1 - u\n      tmpA.copy(v.p0).multiplyScalar(inv * inv)\n      tmpA.addScaledVector(v.ctrl, 2 * inv * u)\n      tmpA.addScaledVector(v.p1, u * u)\n      v.mesh.position.copy(tmpA)\n\n      tmpB.copy(v.ctrl).sub(v.p0).multiplyScalar(2 * inv)\n      tmpC.copy(v.p1).sub(v.ctrl).multiplyScalar(2 * u)\n      tmpDir.addVectors(tmpB, tmpC).normalize()\n      if (tmpDir.lengthSq() > 0.001) {\n        tmpQ.setFromUnitVectors(UP, tmpDir)\n        v.mesh.quaternion.copy(tmpQ)\n      }\n      const s = v.scaleMul * (1 - 0.14 * u)\n      v.mesh.scale.setScalar(s)\n\n      // Trigger crystalline pierce burst as the sword strikes the target!\n      const impactGate = v.streak ? 0.48 : 0.88\n      if (!v.pierced && u >= impactGate) {\n        v.pierced = true\n        spawnPierce(tmpA, v.rain ? 1.85 : v.streak ? 1.65 : 1.15)\n      }\n    }\n\n",
  "    // 2. cleanup-r3: the old volley update loop was here\n\n"
 ],
 [
  "    for (const v of volleys) {\n      v.active = false\n      v.mesh.visible = false\n    }\n    for (const p of pierces) {\n      p.t = 99\n",
  "    for (const p of pierces) {\n      p.t = 99\n"
 ],
 [
  "    fanSwords[0].visible = on\n    volleys[0].mesh.visible = on\n",
  "    fanSwords[0].visible = on\n"
 ],
 [
  "    fireConvergence,\n    launchVolley,\n    launchConvergingSlash,\n    launchRain,\n",
  "    fireConvergence,\n"
 ]
]

def main():
    full = os.path.join(ROOT, FILE)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    wired = MARK in s
    if REMOVE and not wired:
        return print("nothing to remove")
    if not REMOVE and wired:
        return print("already wired")
    if not REMOVE:
        backup = os.path.join(ROOT, "work", "kit", "backup-cleanup-r3")
        if not os.path.isdir(backup):
            import hashlib, shutil
            os.makedirs(backup)
            shutil.copy2(full, os.path.join(backup, os.path.basename(FILE)))
            open(os.path.join(backup, "MANIFEST"), "w").write("%s  %s\n" % (hashlib.md5(open(full, "rb").read()).hexdigest(), FILE))
    order = reversed(SWAPS) if REMOVE else SWAPS
    for old, new in order:
        if REMOVE:
            old, new = new, old
        if old == "":
            sys.exit("cannot put back a block with no anchor")
        if s.count(old) != 1:
            sys.exit("%s: expected one %r, found %d" % (FILE, old[:80], s.count(old)))
        s = s.replace(old, new)
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace("\n", nl))
    print(FILE + (": volley code restored" if REMOVE else ": dead volley code removed"))

main()
