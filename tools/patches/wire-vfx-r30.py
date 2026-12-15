"""VFX loop round 30 (the user, 2026-12-15: "Coi chiêu ultimate từ video reference và làm vfx y chang"):
Rin's ultimate (Skyrend) moves closer to the reference's beats and colour, in the game's own shapes.

    python tools/patches/wire-vfx-r30.py            put the changes in
    python tools/patches/wire-vfx-r30.py --remove   take them out again

Not a copy of the video (work/vfx-loop/BRIEF.md, copyright rule): same rhythm, colour language and
layering, our own shapes. Measured gaps (work/vfx-loop/ult/before-sheet.jpg against ref-12..16):
  1. The video's whole ultimate sits under a dark storm-blue grade; ours stays bright daylight.
  2. The sky tear (accent wedge between blue shards) is the video's one full-colour shot before the ink
     frames; ours went to the black-and-white frames on the frame after the hit, so the opened beam was
     never seen in colour, and it was narrow.
  3. Colour comes back in the video as a cyan burst on dark blue; ours was a white dome and a pale screen.

What:
  - src/render.ts: a `storm` accent in the final pass (0 = off): the scene graded to storm indigo in the
    shadows and blue in the mid-tones, bright light (y > ~0.8) kept, so the effects still glow, and the
    magenta/violet of the accent kept (bright red over green with some blue: the glowing accent, not the
    arena's lit red trees).
  - src/dualform.ts:
    - the storm rises from 0.05 s into the clip, holds through the cut, eases to 0.8 after colour returns
      and is gone ~0.9 s later; an interrupted ultimate clears it;
    - the opened tear is held in colour for TEAR = 0.2 s before the ink frames; the beam starts at
      14 m wide (was 7) and widens to 24, its dark band 22 (was 11), the beam and flares at about half their old brightness so the
      accent keeps its colour; more and larger shards beside it;
    - colour returns as a blue sphere and cyan sparks (were the near-white light tone).
Frame count, draw calls and the clip length are unchanged.

Backup before the first run: work/kit/backup-vfx-r30/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RE, DF = "src/render.ts", "src/dualform.ts"
SWAPS = [
    # ---------------------------------------------------------------- render.ts: the storm accent
    (
        RE,
        "      storm: { value: 0 }, // vfx-r30",
        """      white: { value: 0 },
    },
""",
        """      white: { value: 0 },
      storm: { value: 0 }, // vfx-r30: the ultimate's storm grade
    },
""",
    ),
    (
        RE,
        "fringe,sketch,white,storm;",
        """uniform float pulse,ult,flash,kind,aspect,fringe,sketch,white;""",
        """uniform float pulse,ult,flash,kind,aspect,fringe,sketch,white,storm;""",
    ),
    (
        RE,
        " if(storm>.001){",
        """ c=mix(c,mix(vec3(y),c,.6)*(vec3(.44,.2,.3)+tint*vec3(.8,.5,.4)),ult);
""",
        """ c=mix(c,mix(vec3(y),c,.6)*(vec3(.44,.2,.3)+tint*vec3(.8,.5,.4)),ult);
 if(storm>.001){vec3 g=mix(vec3(.006,.014,.05),vec3(.16,.42,.95)*(.55+y),smoothstep(.03,.7,y));
  float keep=max(smoothstep(.75,1.4,y),smoothstep(.12,.22,c.b/max(c.r,1e-3))*smoothstep(2.,4.,c.r/max(c.g,1e-3))*smoothstep(.55,1.,c.r));
  g=mix(g,c*vec3(.75,.95,1.15),keep);c=mix(c,g,storm);}
""",
    ),
    (
        RE,
        "      storm: post.uniforms.storm as { value: number },",
        """      white: post.uniforms.white as { value: number },
    },
""",
        """      white: post.uniforms.white as { value: number },
      storm: post.uniforms.storm as { value: number },
    },
""",
    ),
    # ---------------------------------------------------------------- dualform.ts
    (
        DF,
        "    storm?: { value: number }; // vfx-r30",
        """    white: { value: number };
  };
  /** Play one of her sequences""",
        """    white: { value: number };
    storm?: { value: number }; // vfx-r30: the ultimate's storm grade
  };
  /** Play one of her sequences""",
    ),
    (
        DF,
        "  // vfx-r30: the ultimate's storm grade:",
        """  const whiten = (seconds = 0.5) => {
    accent.white = accent.whiteLen = seconds;
  };
""",
        """  const whiten = (seconds = 0.5) => {
    accent.white = accent.whiteLen = seconds;
  };
  // vfx-r30: the ultimate's storm grade: `want` while the sequence plays, then
  // `after` seconds of a softer hold once colour comes back.
  const storm = { level: 0, want: 0, after: 0 };
""",
    ),
    (
        DF,
        "    storm.after = Math.max(0, storm.after - real);",
        """    out.white.value = w > 0 ? 0.6 * Math.sin(Math.PI * (1 - w) ** 0.7) : 0;
  }
""",
        """    out.white.value = w > 0 ? 0.6 * Math.sin(Math.PI * (1 - w) ** 0.7) : 0;
    storm.after = Math.max(0, storm.after - real);
    const goal = storm.after > 0 ? 0.8 * Math.min(1, storm.after / 0.5) : storm.want;
    storm.level += (goal - storm.level) * (1 - Math.exp(-real * 7));
    if (out.storm) out.storm.value = storm.level < 0.004 ? 0 : storm.level;
  }
""",
    ),
    (
        DF,
        "      [beam, 14],",
        """      [beam, 7],
      [beamInk, 11],
""",
        """      [beam, 14],
      [beamInk, 22], // vfx-r30: a wide tear (were 7 and 11)
""",
    ),
    (
        DF,
        "shapes.shards(u1.copy(beam.position).addScaledVector(c, k), 22, 10, 0.7, 0.62);",
        """    for (const k of [-3.2, 0, 3.2])
      shapes.shards(u1.copy(beam.position).addScaledVector(c, k), 14, 8, 0.55, 0.42);
""",
        """    for (const k of [-4.4, -1.5, 1.5, 4.4])
      shapes.shards(u1.copy(beam.position).addScaledVector(c, k), 22, 10, 0.7, 0.62); // vfx-r30
""",
    ),
    (
        DF,
        "color: theme.edge, // vfx-r30",
        """    vfx.emit(SPARK, 60, at(1.2), {
      cone: 3.1,
      speed: [5, 18],
      color: theme.light,
    });
""",
        """    vfx.emit(SPARK, 60, at(1.2), {
      cone: 3.1,
      speed: [5, 18],
      color: theme.edge, // vfx-r30: cyan, not the near-white light
    });
""",
    ),
    (
        DF,
        "    vfx.sphere(at(1.2), 0.8, 9, 0.7, theme.core); // vfx-r30",
        """    vfx.sphere(at(1.2), 0.8, 9, 0.7, theme.light);
""",
        """    vfx.sphere(at(1.2), 0.8, 9, 0.7, theme.core); // vfx-r30: a blue burst, not a white dome
    storm.want = 0;
    storm.after = 0.9;
""",
    ),
    (
        DF,
        "      beam.scale.x = 14 + (1 - u) * 10; // vfx-r30",
        """      beamGlow.uniforms.fade.value = u * u * 1.4;
      beamInkFade.value = u * 0.85;
      flareGlow.uniforms.fade.value = u ** 3 * 1.6;
      beam.scale.x = 7 + (1 - u) * 5;
""",
        """      // vfx-r30: dimmer, so the tear keeps its colour instead of burning white.
      beamGlow.uniforms.fade.value = u * u * 0.6;
      beamInkFade.value = u * 0.95;
      flareGlow.uniforms.fade.value = u ** 3 * 0.8;
      beam.scale.x = 14 + (1 - u) * 10; // vfx-r30
""",
    ),
    (
        DF,
        "    // vfx-r30: storm from 0.25 s",
        """    // D2: seconds into the clip; the cut (hit) lands at 1.68 of its 2.84.
    const tc = p * clipInfo.Skyrend.duration;
""",
        """    // D2: seconds into the clip; the cut (hit) lands at 1.68 of its 2.84.
    const tc = p * clipInfo.Skyrend.duration;
    // vfx-r30: storm from 0.05 s until colour comes back (aftermath).
    if (storm.after <= 0) storm.want = (playing && tc >= 0.05) || f.hit >= 0 ? 1 : 0;
""",
    ),
    (
        DF,
        "        if (f.hit >= TEAR) f.frames++; // vfx-r30",
        """        f.hit += real;
        // Beat three: four black-and-white frames, each held a few frames: a
        // field of shards, one white vertical line, diagonal speed lines, the
        // diagonal split. Then the arena as a line drawing, one beam to the enemy.
        f.frames++;
        let k = f.frames,
          i = 0;
        while (i < INK.length && k > INK[i][1] * qa.stretch) k -= INK[i++][1] * qa.stretch;
        if (i < INK.length) {""",
        """        f.hit += real;
        // vfx-r30: the opened tear holds in colour for TEAR seconds first.
        // Beat three: four black-and-white frames, each held a few frames: a
        // field of shards, one white vertical line, diagonal speed lines, the
        // diagonal split. Then the arena as a line drawing, one beam to the enemy.
        if (f.hit >= TEAR) f.frames++; // vfx-r30
        let k = f.frames,
          i = 0;
        while (i < INK.length && k > INK[i][1] * qa.stretch) k -= INK[i++][1] * qa.stretch;
        if (f.frames === 0) {
          // vfx-r30: the tear, in colour.
        } else if (i < INK.length) {""",
    ),
    (
        DF,
        "smooth(f.hit - TEAR, 0.75, 1.3); // vfx-r30",
        """        weight = 1 - smooth(f.hit, 0.75, 1.3);
""",
        """        weight = 1 - smooth(f.hit - TEAR, 0.75, 1.3); // vfx-r30: later by the tear's hold
""",
    ),
    (
        DF,
        "const TEAR = 0.2; // vfx-r30",
        """  function finale(real: number) {
""",
        """  const TEAR = 0.2; // vfx-r30: seconds the opened tear holds in colour before the ink frames
  function finale(real: number) {
""",
    ),
    (
        DF,
        "      storm.want = 0; // vfx-r30: the sequence is over",
        """      if (asc() && f.hit >= 0) aftermath();
      fin = null;
""",
        """      if (asc() && f.hit >= 0) aftermath();
      storm.want = 0; // vfx-r30: the sequence is over
      fin = null;
""",
    ),
    (
        DF,
        "    storm.level = storm.want = storm.after = 0; // vfx-r30",
        """    accent.fringe = accent.sketch = accent.white = 0;
    accents(0);
""",
        """    accent.fringe = accent.sketch = accent.white = 0;
    storm.level = storm.want = storm.after = 0; // vfx-r30
    accents(0);
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r30")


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
