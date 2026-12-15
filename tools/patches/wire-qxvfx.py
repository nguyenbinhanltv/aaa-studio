"""Qingxiao VFX clean-up, step B of work/xiao-ref/PLAN-video.md, in files other sessions also edit
(src/team.ts, src/qingvfx.ts, src/stringblade.ts). Safe to run again: a change whose marker is already in the file is skipped.

    python tools/patches/wire-qxvfx.py            put the changes in
    python tools/patches/wire-qxvfx.py --remove   take them out again

Step B, second pass (Liberation): the close-up drew the strings and their 3.6 m sound-wave ring 0.6-0.9 m in
front of the camera, and the move's start and guqin events moved them to her chest; up to 44% of the picture
was blown white. The close-up now keeps the nine strings without the ring, the start and events no longer draw
them, and the hits re-pluck narrower strings with a ring at 45% (new `ring` argument of strings().play, default 1).
The finale (37-40% blown white for 0.7 s): the colossal beam is half as thick and its core 1.15x instead of 1.85x
bright, and the last hit's slam, dome, rings and pressure pulse are about two thirds of their size.
Step C (sword light like the reference): a hit draws one long thin cut along the swing through the target
(Havoc cut, 4.6 m, 7 m for a slam) instead of the wide white crescent of kit.sweep, and the 2-frame crescent
smear at the hilt is gone; the blade's own trail (src/flysword.ts) draws the swing. A hit's star burst keeps a faint ring
(30%), and Heavy's swirl is drawn at 0.4 gain instead of 0.9.

Why (work/kit/qxvfx.mjs + work/kit/qxglare.py, 14/12/2026): the guqin strings and their sound-wave ring were
drawn facing the camera over Qingxiao herself up to three times per attack (move start, the clip's guqin event,
each hit), and a 5-13 m glowing floor formation came with seven moves. In the pictures they merge into a white
burst over the character and a cyan-lit floor; the reference footage keeps the scene readable and puts thin,
sharp sword light on the target.
  - The strings are drawn for skills and the Liberation only, over the target when it is in reach. Every move
    keeps its pluck and slash sounds.
  - The floor formation is kept for Severing Note: Judgement, Heaven's Reckoning and the Liberation, at 60% of
    its radius and about half its brightness (new `gain` argument of spawnRune, default 1).
  - The pressure pulse at a move's start and at its guqin event has half its strength.
Damage, reach, timings, audio and Rin are untouched.

Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

TEAM = "src/team.ts"
VFX = "src/qingvfx.ts"

SKILL_CLIPS = """const blank = (): Bars => ({ Shift: 0, E: 0, Q: 0, F: 0, R: 0 })
"""
SKILL_CLIPS_NEW = """const blank = (): Bars => ({ Shift: 0, E: 0, Q: 0, F: 0, R: 0 })
/** qxvfx: the clips whose guqin event draws the strings; every other move only plays the pluck. */
const QX_STRING_CLIPS = new Set<QClipName>([
  'Severing_Note_Judgement',
  'Heavy_Stringblade',
  'Heavens_Reckoning',
  'Intro_Tonality_Shift',
  'Victory_Sheathe',
])
/** qxvfx: the clips that keep the floor formation, and its scale. */
const QX_RUNE_CLIPS = new Set<QClipName>(['Severing_Note_Judgement', 'Heavens_Reckoning', 'Billows_Beneath_Heaven'])
const QX_RUNE_SCALE = 0.6
"""

START_OLD = """      guqin.play(
        center.copy(pos).setY(1.16 + s.alt),
        camera,
        kind === 'liberation' ? 8.8 : isSkill ? 5.6 : 4.4,
        drawn ? -0.24 : 0.22,
        kind === 'liberation' ? 0.045 : stanceShift ? 0.018 : 0,
      )
      if (stanceShift || isSkill) {
        kit.wavePulse(center.copy(pos).setY(1.12 + s.alt), isSkill ? 4.6 : 3.1, 0.34, isSkill ? 0.018 : 0.011)
      }
"""
START_NEW = """      // qxvfx: no strings at a move's start; a skill's guqin event draws them, the Liberation close-up its own.
      if (stanceShift || isSkill) {
        kit.wavePulse(center.copy(pos).setY(1.12 + s.alt), isSkill ? 4.6 : 3.1, 0.34, isSkill ? 0.009 : 0.0055)
      }
"""

EVENT_OLD = """      case 'guqin':
        guqin.play(
          center.copy(pos).setY(1.18 + s.alt),
          camera,
          a.kind === 'liberation' ? 7.8 : 4.9,
          a.drawn ? -0.22 : 0.20,
          a.kind === 'liberation' ? 0.032 : 0.012,
        )
        kit.wavePulse(center.copy(pos).setY(1.16 + s.alt), a.kind === 'liberation' ? 5.8 : 3.4, 0.36, 0.015)
"""
EVENT_NEW = """      case 'guqin':
        // qxvfx: strings for skills only, over the target when it is in reach (the Liberation close-up draws its own).
        if (QX_STRING_CLIPS.has(a.clip)) {
          const onTarget = a.clip !== 'Victory_Sheathe' && pos.distanceTo(target) < 9
          center.copy(onTarget ? target : pos).setY(onTarget ? 1.24 : 1.18 + s.alt)
          guqin.play(center, camera, 4.4, a.drawn ? -0.22 : 0.20, 0.012)
          kit.wavePulse(center, 3.4, 0.36, 0.0075)
        }
"""

RUNE_OLD = """      case 'rune': {
        const at = a.kind === 'judgement' || a.kind === 'reckoning' || a.kind === 'liberation' || a.kind === 'plunge' ? target : pos
        xianxia.spawnRune(at, Number(p.radius ?? 5.2), Number(p.life ?? 1.6), 1.15)
        break
      }
"""
RUNE_NEW = """      case 'rune': {
        // qxvfx: the floor formation only for Judgement, Reckoning and the Liberation, smaller and dimmer.
        if (!QX_RUNE_CLIPS.has(a.clip)) break
        const lib = a.clip === 'Billows_Beneath_Heaven'
        xianxia.spawnRune(target, Number(p.radius ?? 5.2) * QX_RUNE_SCALE, Number(p.life ?? 1.6), 1.15, lib ? 0.6 : 0.45)
        break
      }
"""

STRIKE_OLD = """    if (!r || final || i % 2 === 0) guqin.play(center, camera, r ? 10.5 : 5, (i + a.stage) * 1.91)
"""
STRIKE_NEW = """    // qxvfx: hits re-pluck the strings in the Liberation only, narrower and with a small sound-wave ring.
    if (r && (final || i % 2 === 0)) guqin.play(center, camera, 7.5, (i + a.stage) * 1.91, 0, 0.45)
"""

LENS_OLD = """        guqin.play(temp, camera, 3.2, 0.16 - t * 0.26, 0.024)
"""
LENS_NEW = """        guqin.play(temp, camera, 3.2, 0.16 - t * 0.26, 0.024, 0) // qxvfx: strings only, no ring over the lens
"""

SB = "src/stringblade.ts"

FINAL_OLD = """      kit.slam(target, finish ? 6.2 : final ? 9.2 : 3.6)
      kit.dome(target, finish ? 6.4 : final ? 13.4 : 5.4, finish ? 0.66 : 0.72)
      kit.shock(target, finish ? 7.2 : final ? 11.4 : 3.8, 0.62)
      if (finish || final) {
        kit.shock(target, final ? 16.5 : 10.6, final ? 0.86 : 0.72, '#ffd478', 0.07)
        kit.wavePulse(target, final ? 16.0 : 9.8, 0.56, final ? 0.030 : 0.024)
      }
"""
FINAL_NEW = """      // qxvfx: the Liberation's last hit at about two thirds of its old size (Reckoning unchanged).
      kit.slam(target, finish ? 6.2 : final ? 6.4 : 3.6)
      kit.dome(target, finish ? 6.4 : final ? 8.4 : 5.4, finish ? 0.66 : 0.72)
      kit.shock(target, finish ? 7.2 : final ? 8.0 : 3.8, 0.62)
      if (finish || final) {
        kit.shock(target, final ? 11.0 : 10.6, final ? 0.86 : 0.72, '#ffd478', 0.07)
        kit.wavePulse(target, final ? 11.0 : 9.8, 0.56, final ? 0.018 : 0.024)
      }
"""

# ---- Step C: thin straight cuts instead of crescents (PLAN-video.md 3, step C).
CUT_HELPER_OLD = """const QX_RUNE_SCALE = 0.6
"""
CUT_HELPER_NEW = """const QX_RUNE_SCALE = 0.6
const QX_DIR = new T.Vector3()
const QX_FWD = new T.Vector3()
/** qxvfx step C: one long thin cut through a hit, along the swing halfway through the arc (n, first, sweep of the
 *  clip's hitbox), or at `angle` on screen when the hit has no arc. Laid in the screen plane so it never collapses. */
function qxCut(vfx: Havoc, camera: T.Camera, at: T.Vector3, n: T.Vector3 | null, first: T.Vector3 | null, sweep: number, angle: number, len: number, width: number) {
  if (n && first) QX_DIR.copy(first).applyAxisAngle(n, sweep * 0.5).cross(n)
  else QX_DIR.set(Math.cos(angle), Math.sin(angle), 0.1).applyQuaternion(camera.quaternion)
  camera.getWorldDirection(QX_FWD)
  QX_DIR.addScaledVector(QX_FWD, -QX_DIR.dot(QX_FWD))
  if (QX_DIR.lengthSq() < 0.04) QX_DIR.set(1, 0.25, 0).applyQuaternion(camera.quaternion)
  vfx.cut(at, QX_DIR.normalize(), len, width, 0.3, jade.edge)
}
"""

SMEAR_OLD = """      case 'smear':
        kit.smear()
        break
"""
SMEAR_NEW = """      case 'smear':
        // qxvfx step C: no crescent smear at the hilt; the blade's own trail (src/flysword.ts) draws the swing.
        break
"""

PREVIEW_OLD = """        kit.sweep(center, normal, arcAxis, hb.arc.r * 1.18, a.drawn, 0.28, Math.max(2.2, hb.arc.sweep))
"""
PREVIEW_NEW = """        qxCut(vfx, camera, center, normal, arcAxis, hb.arc.sweep, 0, 4.6, 0.075) // qxvfx step C
"""

HIT_OLD = """    } else if (hb.arc && !r) {
      hero.updateMatrixWorld()
      const arcPos = near ? center : temp.fromArray(hb.arc.c).applyMatrix4(hero.matrixWorld)
      normal.fromArray(hb.arc.n).transformDirection(hero.matrixWorld)
      arcAxis.fromArray(hb.arc.a).transformDirection(hero.matrixWorld)
      kit.sweep(
        arcPos,
        normal,
        arcAxis,
        slam ? 4.8 : Math.max(2.05, hb.arc.r * 1.24),
        a.drawn,
        0.29,
        Math.max(2.8, hb.arc.sweep),
      )
    } else {
      const angle = (i + a.stage) * 2.38
      normal.set(0, Math.cos(angle), Math.sin(angle)).applyQuaternion(hero.quaternion)
      arcAxis.set(1, 0, 0).applyQuaternion(hero.quaternion)
      kit.sweep(center, normal, arcAxis, slam ? 4.8 : r ? 3.2 : 2.05, a.drawn, 0.29, 3.65)
    }
    kit.smear()
"""
HIT_NEW = """    } else if (hb.arc && !r) {
      // qxvfx step C: a long thin cut through the hit along the swing, not a wide crescent.
      hero.updateMatrixWorld()
      const arcPos = near ? center : temp.fromArray(hb.arc.c).applyMatrix4(hero.matrixWorld)
      normal.fromArray(hb.arc.n).transformDirection(hero.matrixWorld)
      arcAxis.fromArray(hb.arc.a).transformDirection(hero.matrixWorld)
      qxCut(vfx, camera, arcPos, normal, arcAxis, hb.arc.sweep, 0, slam ? 7 : 4.6, slam ? 0.11 : 0.075)
    } else if (!r) {
      qxCut(vfx, camera, center, null, null, 0, (i + a.stage) * 2.38, slam ? 7 : 4.6, slam ? 0.11 : 0.075)
    }
"""

SWAPS = [
    (TEAM, "QX_STRING_CLIPS = new Set", SKILL_CLIPS, SKILL_CLIPS_NEW),
    (TEAM, "no strings at a move's start", START_OLD, START_NEW),
    (TEAM, "strings for skills only, over the target", EVENT_OLD, EVENT_NEW),
    (TEAM, "the floor formation only for Judgement", RUNE_OLD, RUNE_NEW),
    (TEAM, "hits re-pluck the strings in the Liberation only", STRIKE_OLD, STRIKE_NEW),
    (TEAM, "no ring over the lens", LENS_OLD, LENS_NEW),
    (TEAM, "the Liberation's last hit at about two thirds", FINAL_OLD, FINAL_NEW),
    (TEAM, "function qxCut(", CUT_HELPER_OLD, CUT_HELPER_NEW),
    (TEAM, "no crescent smear at the hilt", SMEAR_OLD, SMEAR_NEW),
    (TEAM, "hb.arc.sweep, 0, 4.6, 0.075) // qxvfx step C", PREVIEW_OLD, PREVIEW_NEW),
    (TEAM, "a long thin cut through the hit along the swing", HIT_OLD, HIT_NEW),
    (
        TEAM,
        "theme.core, 0.4) // qxvfx",
        "        kit.vortex(pos, Number(p.radius ?? 2.1), 5, 0.85)\n",
        "        kit.vortex(pos, Number(p.radius ?? 2.1), 5, 0.85, theme.core, 0.4) // qxvfx: a fainter swirl (gain 0.9 before)\n",
    ),
    (
        VFX,
        "* 18.0, 2.0)) * 0.3; // qxvfx",
        "          float ring = exp(-pow((r - (0.18 + prog * 0.76)) * 18.0, 2.0));",
        "          float ring = exp(-pow((r - (0.18 + prog * 0.76)) * 18.0, 2.0)) * 0.3; // qxvfx: a faint ring, the star marks the hit",
    ),
    (
        VFX,
        "col * 1.15 * env, lenFade",
        "        gl_FragColor = vec4(col * 1.85 * env, lenFade * env * 0.95);",
        "        gl_FragColor = vec4(col * 1.15 * env, lenFade * env * 0.95); // qxvfx: was 1.85",
    ),
    (
        VFX,
        "width * 0.5, width * 0.5",
        "        beamGroup.scale.set(width, width, 1.0 + 0.28 * sweep)\n",
        "        beamGroup.scale.set(width * 0.5, width * 0.5, 1.0 + 0.28 * sweep) // qxvfx: half as thick\n",
    ),
    (
        SB,
        "cascade = 0, ring = 1) {",
        "  function play(at: T.Vector3, camera: T.Camera, width = 6, angle = 0.11, cascade = 0) {\n    time = 0\n",
        "  function play(at: T.Vector3, camera: T.Camera, width = 6, angle = 0.11, cascade = 0, ring = 1) {\n    time = 0\n    ringOn = ring > 0 // qxvfx: ring scales the sound-wave ring, 0 leaves only the strings\n",
    ),
    (SB, "let ringOn = true", "  let time = 1\n  let maxDur = 0.88\n", "  let time = 1\n  let maxDur = 0.88\n  let ringOn = true\n"),
    (SB, "width * 0.27 * ring)", "    waveRing.scale.setScalar(width * 0.27)\n", "    waveRing.scale.setScalar(width * 0.27 * ring)\n"),
    (SB, "time < 0.78 && ringOn", "    waveRing.visible = time < 0.78\n", "    waveRing.visible = time < 0.78 && ringOn\n"),
    (SB, "ringOn = true // qxvfx warm", "      time = on ? 0.22 : 2\n      maxDur = 0.9\n", "      time = on ? 0.22 : 2\n      maxDur = 0.9\n      ringOn = true // qxvfx warm\n"),
    (VFX, "gain: { value: 1.0 }, // qxvfx", "        goldTint: { value: 1.0 },\n", "        goldTint: { value: 1.0 },\n        gain: { value: 1.0 }, // qxvfx\n"),
    (VFX, "uniform float time, prog, goldTint, gain;", "uniform float time, prog, goldTint;", "uniform float time, prog, goldTint, gain;"),
    (
        VFX,
        "(abyssInk * alpha + glow * env * 0.92) * gain",
        "gl_FragColor = vec4(abyssInk * alpha + glow * env * 0.92, alpha);",
        "gl_FragColor = vec4((abyssInk * alpha + glow * env * 0.92) * gain, alpha * gain);",
    ),
    (
        VFX,
        "goldTint = 1.05, gain = 1)",
        "  function spawnRune(at: T.Vector3, radius = 4.8, dur = 1.65, goldTint = 1.05) {\n",
        "  function spawnRune(at: T.Vector3, radius = 4.8, dur = 1.65, goldTint = 1.05, gain = 1) {\n",
    ),
    (
        VFX,
        "slot.mat.uniforms.gain.value = gain",
        "    slot.mat.uniforms.goldTint.value = goldTint\n",
        "    slot.mat.uniforms.goldTint.value = goldTint\n    slot.mat.uniforms.gain.value = gain\n",
    ),
]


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


for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
