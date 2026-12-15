"""VFX loop round 44 (the user, 2026-12-15): "Bỏ qua các quy tắc dự án, vfx hiện tại. Làm cho tôi bộ 2 dạng vfx
ultimate của Rin theo prompt và video reference ở trên" -> both R sequences of the clip
C:/Users/PC/Videos/1215/1215-1.mp4: the transformation (first R) and Skyrend (second R). Needs wire-vfx-r43.py.

    python tools/patches/wire-vfx-r44.py            put the changes in
    python tools/patches/wire-vfx-r44.py --remove   take them out again

Transformation (src/rincinematics.ts, src/dualform.ts transformBeat): 2.95 s (was 1.6), seven shots on the clip's
beats: close from above on her bowed head and crossed wrists; her chest as deep water closes round her; a white star
from her chest; the void with a shaft of light from above and rising motes, pushing in; a rush through a cyan swirl
(the lens rolls 28 degrees, fov 50 -> 74); low and close as the greatsword forms, orbiting to her back; a white flash
and a high shot behind her as the floor lights in a ring. The old start-of-move effects (floor draw-in, burst at
0.62 s) only play now when there is no director.

Skyrend: the tear holds in colour 0.45 s (was 0.2) and its beam 0.85 s (was 0.6), as in the clip; a white lance
runs up out of the tear at its end, and a white frame comes before the ink frames; the sky streaks get bright heads;
a ring opens round the white star.

Pools only. Backup before the first run: work/kit/backup-vfx-r44/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RC = "src/rincinematics.ts"
SWAPS = [
    (RC, '| "wrap" | "star" | "swirl"',
     'export type TransformCue = "wrists" | "brow" | "transform-depth" | "sword" | "flash";',
     'export type TransformCue = "wrists" | "brow" | "wrap" | "star" | "transform-depth" | "swirl" | "sword" | "flash" | "land"; // vfx-r44'),
    (RC, '// vfx-r44: Sovereign transformation rebuilt',
     '// Sovereign transformation, 1.9 s with the hand-back. Points are [right, up,\n// forward] from where she stands, facing her target. The clip Transform_In is\n// 1.1 s long: the kit holds its last pose under the fourth shot and the flash\n// (src/dualform.ts, dress), while her clock and her effects run on.\nexport const RIN_TRANSFORM: Cutscene = {\n  name: "rin-transform",\n  clock: "real",\n  duration: 1.6,\n  blend: 0.3,\n  shots: [\n    // 1. Straight down on her from above as her wrists cross.\n    {\n      at: 0,\n      cut: true,\n      ease: "out",\n      eye: [\n        [0.05, 5.6, 0.4],\n        [0.05, 5.1, 0.34],\n      ],\n      look: [[0, 0.9, 0]],\n      fov: 40,\n      roll: 0,\n      solo: true,\n    },\n    // 2. Push in on her lifted face; a line of light rises from her brow.\n    {\n      at: 0.35,\n      cut: true,\n      ease: "out",\n      eye: [\n        [0.42, 1.46, 1.55],\n        [0.2, 1.54, 0.88],\n      ],\n      look: [[0, 1.6, 0]],\n      lift: 1,\n      fov: [34, 28],\n      roll: [-4, -2],\n      light: 1,\n      tint: "#7eeaff",\n      solo: true,\n    },\n    // 3. The world falls away into deep blue; a cone of light from above, motes\n    // rising past a rim-lit silhouette with her arms spread.\n    {\n      at: 0.65,\n      cut: true,\n      ease: "inOut",\n      eye: [\n        [2.1, 0.95, 3.1],\n        [1.7, 1.1, 2.7],\n      ],\n      look: [[0, 1.45, 0]],\n      lift: 1,\n      fov: [42, 38],\n      roll: 3,\n      light: 1,\n      tint: "#28bcff",\n      solo: true,\n    },\n    // 4. Low three-quarter view as her arm rises and the greatsword forms.\n    {\n      at: 1.15,\n      cut: true,\n      ease: "out",\n      eye: [\n        [-1.55, 0.32, 1.75],\n        [-1.35, 0.4, 1.5],\n      ],\n      look: [[0, 1.7, 0]],\n      lift: 0.6,\n      fov: [46, 40],\n      roll: [7, 4],\n      light: 1,\n      tint: "#ecffff",\n      solo: true,\n    },\n    // 5. A white flash (the kit draws it), then back to the play camera.\n    {\n      at: 1.55,\n      cut: true,\n      eye: [[0, 2.6, -4.2]],\n      look: [[0, 1.1, 1.4]],\n      fov: 56,\n    },\n  ],\n  beats: [\n    { at: 0.02, cue: "wrists" },\n    { at: 0.36, cue: "brow" },\n    { at: 0.65, cue: "transform-depth" },\n    { at: 1.16, cue: "sword" },\n    { at: 1.55, cue: "flash" },\n  ],\n  bars: [\n    [0, 0],\n    [0.12, 1],\n    [1.5, 1],\n    [1.8, 0],\n  ],\n  // The construct waits, as it does through her other sequences.\n  world: [\n    [0, 1],\n    [0.12, 0.04],\n    [1.5, 0.04],\n    [1.85, 1],\n  ],\n  domain: [\n    [0.6, 0],\n    [0.74, 1],\n    [1.14, 1],\n    [1.5, 0],\n  ],\n  exposure: [\n    [0, 1],\n    [0.62, 1],\n    [0.72, 0.42],\n    [1.12, 0.42],\n    [1.26, 1],\n  ],\n};\n',
     '// vfx-r44: Sovereign transformation rebuilt after the clip the user gave (C:/Users/PC/Videos/1215/1215-1.mp4,\n// 0-2.9 s), 2.95 s with the hand-back. Points are [right, up, forward] from where she stands, facing her target.\n// The clip Transform_In is 1.1 s long: the kit holds its last pose under the later shots (src/dualform.ts, dress),\n// while her clock and her effects run on.\nexport const RIN_TRANSFORM: Cutscene = {\n  name: "rin-transform",\n  clock: "real",\n  duration: 2.95,\n  blend: 0.3,\n  shots: [\n    // 1. Close, from above and in front: head bowed, wrists crossed, palms out; motes in the dark.\n    {\n      at: 0,\n      cut: true,\n      ease: "out",\n      eye: [\n        [0.02, 2.5, 1.5],\n        [0.02, 2.36, 1.32],\n      ],\n      look: [[0, 1.6, 0]],\n      lift: 1,\n      fov: [36, 33],\n      roll: 0,\n      light: 1,\n      tint: "#7eeaff",\n      solo: true,\n    },\n    // 2. Her chest and palms: deep water closes round her, the light at her hands turns violet.\n    {\n      at: 0.42,\n      cut: true,\n      ease: "out",\n      eye: [\n        [0.55, 1.65, 1.5],\n        [0.42, 1.6, 1.3],\n      ],\n      look: [[0, 1.6, 0]],\n      lift: 1,\n      fov: 34,\n      roll: [-3, -1],\n      light: 1,\n      tint: "#9370db",\n      solo: true,\n    },\n    // 3. Straight on, a white star bursting from her chest.\n    {\n      at: 0.52,\n      cut: true,\n      ease: "out",\n      eye: [\n        [0, 1.26, 3.1],\n        [0, 1.26, 2.9],\n      ],\n      look: [[0, 1.45, 0]],\n      lift: 1,\n      fov: 42,\n      roll: 0,\n      light: 1,\n      tint: "#ecffff",\n      solo: true,\n    },\n    // 4. The void: she floats in deep blue under a shaft of light from straight above; a slow push in.\n    {\n      at: 0.72,\n      cut: true,\n      ease: "inOut",\n      eye: [\n        [0, 1.05, 3.5],\n        [0, 1.16, 2.95],\n      ],\n      look: [[0, 1.55, 0]],\n      lift: 1,\n      fov: [44, 40],\n      roll: [0, 2],\n      light: 1,\n      tint: "#28bcff",\n      solo: true,\n    },\n    // 5. A rush through a bright cyan swirl: the lens swings and rolls, the field opens.\n    {\n      at: 1.65,\n      ease: "in",\n      eye: [\n        [0.7, 1.4, 2.3],\n        [-0.6, 1.65, 1.15],\n      ],\n      look: [[0, 1.5, 0]],\n      lift: 1,\n      fov: [50, 74],\n      roll: [2, 28],\n      light: 1,\n      tint: "#7eeaff",\n      solo: true,\n    },\n    // 6. Low and close, three-quarter from the front, round to her back as her arm rises and the greatsword forms.\n    {\n      at: 1.95,\n      cut: true,\n      ease: "inOut",\n      eye: [\n        [-1.25, 0.48, 1.25],\n        [-1.6, 0.58, 0.1],\n        [-0.85, 0.75, -1.2],\n      ],\n      look: [[0, 1.75, 0]],\n      lift: 0.6,\n      fov: [40, 37],\n      roll: [6, 3],\n      light: 1,\n      tint: "#ecffff",\n      solo: true,\n    },\n    // 7. High behind her, back in the arena (the kit draws the white flash first); then the play camera.\n    {\n      at: 2.74,\n      cut: true,\n      ease: "out",\n      eye: [\n        [0, 3.5, -4.9],\n        [0, 3.15, -4.4],\n      ],\n      look: [[0, 0.4, 1.8]],\n      fov: 56,\n    },\n  ],\n  beats: [\n    { at: 0.02, cue: "wrists" },\n    { at: 0.28, cue: "brow" },\n    { at: 0.42, cue: "wrap" },\n    { at: 0.52, cue: "star" },\n    { at: 0.72, cue: "transform-depth" },\n    { at: 1.65, cue: "swirl" },\n    { at: 1.98, cue: "sword" },\n    { at: 2.66, cue: "flash" },\n    { at: 2.75, cue: "land" },\n  ],\n  bars: [\n    [0, 0],\n    [0.12, 1],\n    [2.72, 1],\n    [3.0, 0],\n  ],\n  // The construct waits, as it does through her other sequences.\n  world: [\n    [0, 1],\n    [0.12, 0.04],\n    [2.74, 0.04],\n    [3.05, 1],\n  ],\n  domain: [\n    [0.38, 0],\n    [0.5, 1],\n    [2.62, 1],\n    [2.76, 0],\n  ],\n  exposure: [\n    [0, 1],\n    [0.5, 1],\n    [0.56, 1.6],\n    [0.72, 0.5],\n    [1.6, 0.5],\n    [1.78, 1.5],\n    [1.95, 0.55],\n    [2.6, 0.55],\n    [2.7, 1.6],\n    [2.82, 1],\n  ],\n};\n'),
    (DF, '// vfx-r44: only without the director',
     '    // Anticipation: the floor draws in under her and the wind winds up.\n',
     '    // Anticipation: the floor draws in under her and the wind winds up.\n    // vfx-r44: only without the director; the staged sequence draws its own beats.\n    if (!host.play) {\n'),
    (DF, '    } // vfx-r44: end of the no-director effects',
     '      vfx.emit(SPARK, 24, a, { cone: 3.1, speed: [4, 12], color: theme.light });\n    });\n    notice("Sovereign form");',
     '      vfx.emit(SPARK, 24, a, { cone: 3.1, speed: [4, 12], color: theme.light });\n    });\n    } // vfx-r44: end of the no-director effects\n    notice("Sovereign form");'),
    (DF, 'held.left = 2.7; // vfx-r44',
     '      host.protect(1.9);\n      held.left = 1.62;',
     '      host.protect(3.0); // vfx-r44 (was 1.9)\n      held.left = 2.7; // vfx-r44 (was 1.62)'),
    (DF, "// vfx-r44: rebuilt after the clip's transformation",
     '  function transformBeat(cue: string) {\n    if (!asc()) return;\n    const head = bone("Head");\n    if (cue === "wrists") sigilAt("squares", u1.copy(pos).setY(0.04), 1.5, 0.42);\n    else if (cue === "brow" && head) {\n      // A line of light rising from her brow.\n      head.getWorldPosition(u1);\n      shapes.streak(u1, u2.copy(u1).setY(u1.y + 3.4), 0.07, 0.34, 1.2);\n      shapes.star(u1, 0.5);\n    } else if (cue === "transform-depth") {\n      host.cue?.("transform-depth");\n      // A cone of light from above; bubbles and motes rise past her.\n      vfx.pillar(u1.copy(pos).setY(0), 1.15, 10, 0.55, theme.edge, 0, 0.2);\n      kit.particles.emit(\n        u1.copy(pos).setY(0.6),\n        1.8,\n        0.55,\n        240,\n        true,\n        undefined,\n        theme.light,\n      );\n      vfx.emit(EMBER, 26, u1.copy(pos).setY(0.4), {\n        up: 2.2,\n        radius: 1.3,\n        color: theme.edge,\n        alt: theme.light,\n      });\n    } else if (cue === "sword") {\n      // The greatsword forms: its core fills, a star runs to the point.\n      charge.lit = true;\n      glintAt(true, 1.6, 0.3);\n      shapes.star(u2, 1.1);\n    } else if (cue === "flash") {\n      host.frame(8, 2 * qa.stretch);\n      u1.copy(pos).setY(0.05);\n      vfx.shock(u1, 1.1);\n      fx.ring(u1, 4.2, 0.45, theme.edge);\n      shapes.ripple(u1, 0.5, 5, 0.5);\n    }\n  }\n',
     '  function transformBeat(cue: string) {\n    if (!asc()) return;\n    const head = bone("Head"),\n      l = bone("LeftHand"),\n      r = bone("RightHand");\n    // vfx-r44: rebuilt after the clip\'s transformation (C:/Users/PC/Videos/1215/1215-1.mp4, 0-2.9 s).\n    if (cue === "wrists") {\n      // Head bowed, wrists crossed: motes drift in the dark, a point of light at each palm.\n      sigilAt("squares", u1.copy(pos).setY(0.04), 1.5, 0.42);\n      kit.particles.emit(u1.copy(pos).setY(1.3), 1.4, 0.7, 120, true, undefined, theme.light);\n      if (l && r) {\n        shapes.glint(l.getWorldPosition(u1), 0.35, 0.4);\n        shapes.glint(r.getWorldPosition(u2), 0.35, 0.4);\n      }\n    } else if (cue === "brow" && head) {\n      // A line of light rising from her brow.\n      head.getWorldPosition(u1);\n      shapes.streak(u1, u2.copy(u1).setY(u1.y + 3.4), 0.07, 0.34, 1.2);\n      shapes.star(u1, 0.5);\n    } else if (cue === "wrap") {\n      // Deep water closes round her from below; her palms burn at her chest. The world goes to the deep-blue\n      // storm grade until the white flash.\n      storm.want = 1;\n      storm.level = Math.max(storm.level, 0.8);\n      shapes.whirl(u1.copy(pos).setY(0.1), 0.75, 2.2, 0.4, 1.6, 3, 0.4);\n      vfx.sphere(u2.copy(chestAt), 1.6, 0.4, 0.22, theme.core);\n      if (l) shapes.glint(l.getWorldPosition(u1), 0.6, 0.25);\n    } else if (cue === "star") {\n      // A white star bursts from her chest, a ring opening round it.\n      host.pulse(0.9);\n      vfx.flare(u1.copy(chestAt), theme.light, 200);\n      shapes.glint(u1, 3.2, 0.35);\n      shapes.star(u1, 2.2);\n      vfx.sphere(u2.copy(chestAt), 0.3, 2.6, 0.35, theme.light);\n    } else if (cue === "transform-depth") {\n      host.cue?.("transform-depth");\n      // A shaft of light from straight above; bubbles and motes rise round her.\n      u1.copy(pos).addScaledVector(fwd, -1.3).setY(0); // behind her, so she stands dark against it\n      vfx.pillar(u1, 0.9, 14, 0.95, theme.core, 0, 0.15);\n      vfx.pillar(u1, 0.22, 14, 0.95, theme.light, 0, 0.1);\n      kit.particles.emit(u1.copy(pos).setY(0.6), 2.2, 0.9, 260, true, undefined, theme.light);\n      vfx.emit(EMBER, 30, u1.copy(pos).setY(0.2), {\n        up: 1.8,\n        radius: 1.6,\n        color: theme.edge,\n        alt: theme.light,\n      });\n    } else if (cue === "swirl") {\n      // A rush through a bright cyan swirl.\n      shapes.whirl(u1.copy(pos).setY(0.2), 1.3, 3, 0.35, 2.4, 3, 1.6);\n      kit.vortex(pos, 0.8, 3.2, 0.4, theme.edge);\n      vfx.flare(u2.copy(chestAt), theme.edge, 150);\n    } else if (cue === "sword") {\n      // The greatsword forms above her raised arm: water-glass shards spray off it, then a star runs to the point.\n      charge.lit = true;\n      bladeSpan(u1, u2);\n      shapes.streak(u1, u2, 0.12, 0.5, 1.4);\n      shapes.shards(u3.copy(u1).lerp(u2, 0.5), 14, 2.5, 0.45, 0.18);\n      later(0.25, () => {\n        if (!asc()) return;\n        glintAt(true, 1.6, 0.3);\n        shapes.star(u2, 1.1);\n      });\n    } else if (cue === "flash") {\n      // A white flash on the cut back to the arena.\n      host.frame(8, 2 * qa.stretch);\n      whiten(0.16);\n      storm.want = storm.level = 0;\n    } else if (cue === "land") {\n      // Back in the arena: the floor lights round her in a ring.\n      u1.copy(pos).setY(0.05);\n      host.shake(0.5);\n      vfx.shock(u1, 1.2);\n      fx.ring(u1, 6.5, 0.6, theme.edge);\n      shapes.ripple(u1, 0.5, 6, 0.6);\n      vfx.glowPool(u1, 3.2, 1.2, theme.core);\n      vfx.emit(SPARK, 20, u1, { dir: UP, cone: 1.2, speed: [4, 10], color: theme.light });\n    }\n  }\n'),
    (DF, '[8, 2], // vfx-r44',
     '  [5, 3],\n  [6, 2],',
     '  [8, 2], // vfx-r44: a white frame first, as the clip goes white out of the tear\n  [5, 3],\n  [6, 2],'),
    (DF, 'const TEAR = 0.45;',
     'const TEAR = 0.2;',
     'const TEAR = 0.45; // vfx-r44 (was 0.2)'),
    (DF, 'beamLeft = 0.85; // vfx-r44',
     '    beamLeft = 0.6;\n',
     '    beamLeft = 0.85; // vfx-r44 (was 0.6)\n'),
    (DF, 'clamp(beamLeft / 0.85, 0, 1);',
     'const u = clamp(beamLeft / 0.6, 0, 1);',
     'const u = clamp(beamLeft / 0.85, 0, 1);'),
    (DF, 'smooth(0.85 - beamLeft, 0, 0.07);',
     'fanOpen = 0.25 + 0.75 * smooth(0.6 - beamLeft, 0, 0.07);',
     'fanOpen = 0.25 + 0.75 * smooth(0.85 - beamLeft, 0, 0.07);'),
    (DF, 'clamp(1 - beamLeft / 0.85, 0, 1)',
     'clamp(1 - beamLeft / 0.6, 0, 1)',
     'clamp(1 - beamLeft / 0.85, 0, 1)'),
    (DF, 'shapes.glint(u2, 0.9, 0.3); // vfx-r44',
     '            shapes.streak(u1, u2, 0.3, 0.42, 1.3);\n',
     '            shapes.streak(u1, u2, 0.4, 0.42, 1.4);\n            shapes.glint(u2, 0.9, 0.3); // vfx-r44: a bright head on each light blade\n'),
    (DF, 'vfx.sphere(u3.copy(chestAt), 0.3, 3.2, 0.4, theme.light); // vfx-r44',
     '        shapes.glint(u1.copy(chestAt), 3.6, 0.32);\n',
     '        shapes.glint(u1.copy(chestAt), 3.6, 0.32);\n        vfx.sphere(u3.copy(chestAt), 0.2, 1.5, 0.2, theme.light); // vfx-r44: a ring opens round the star\n'),
    (DF, '// vfx-r44: a white lance',
     '        if (f.hit >= TEAR) f.frames++; // vfx-r30\n',
     '        // vfx-r44: a white lance runs up out of the tear at its end.\n        if (f.hit - real < TEAR - 0.12 && f.hit >= TEAR - 0.12) {\n          c.set(0, 1, 0).applyQuaternion(beam.quaternion);\n          at(1.4, u1);\n          shapes.streak(u1, u2.copy(u1).addScaledVector(c, 30), 0.35, 0.3, 2);\n          shapes.glint(u1, 2.4, 0.25);\n        }\n        if (f.hit >= TEAR) f.frames++; // vfx-r30\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r44")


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
