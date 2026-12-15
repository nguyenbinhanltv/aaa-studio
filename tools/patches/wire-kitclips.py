"""Re-apply the hooks the dual-form kit's own clips need (Sov_*, Katana_*, Skyrend,
Walk: tools/blender/rin_kit_clips.py) after another edit removes them. Safe to
run again: each change is skipped when its marker is already in the file.

    python tools/patches/wire-kitclips.py
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
done = []


def swap(path, marker, old, new):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if marker in s:
        return
    if s.count(old) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, old, s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker)


# main.ts: while she wears the form, idle and run are shown as hover and glide.
swap("src/main.ts", "form.dress(", "party.sample(state,duration?p:gaitP,serial)",
     "form.dress(party.sample(state,duration?p:gaitP,serial))")
# actors.ts: a clip may set its own cross-fade, and the kit's cuts count as attacks.
swap("src/actors.ts", "  fade?: number;", "  cancel?: number;\n  speed?: number;\n",
     "  cancel?: number;\n  speed?: number;\n"
     "  /** Seconds to cross-fade into this clip, where it sets its own. */\n  fade?: number;\n")
swap("src/actors.ts", "clipInfo[to].fade ??",
     "  const fadeTime = (from: Pose | null, to: Pose) =>\n    dodges.has(to)",
     "  const fadeTime = (from: Pose | null, to: Pose): number =>\n    clipInfo[to].fade ??\n    (dodges.has(to)")
swap("src/actors.ts", ": 0.07);", "                : 0.07;", "                : 0.07);")
swap("src/actors.ts", "attacks.add(name)", '  "Ultimate_Liberation",\n]);\n',
     '  "Ultimate_Liberation",\n]);\n'
     "// The dual-form kit's own cuts (tools/blender/rin_kit_clips.py).\n"
     "for (const name of Object.keys(data.clips) as Pose[])\n"
     "  if (/^(Sov_(Combo|Air|Lunge|Rise|Maelstrom|Tidefall)|Katana_|Skyrend|Shift_In)/.test(name))\n"
     "    attacks.add(name);\n")

# The walk (V toggles it): its own mode in the gait, at the Walk clip's ground speed.
swap("src/locomotion.ts", '| "walk"', 'type Mode = "idle" | "start" | "run" | "stop" | "pivot";',
     'type Mode = "idle" | "start" | "run" | "stop" | "pivot" | "walk";')
swap("src/locomotion.ts", "export const WALK", "export const RUN = 4.6,\n  SPRINT = 7.9;\n",
     "export const RUN = 4.6,\n  SPRINT = 7.9;\n"
     "/** Ground speed of the walk: the Walk clip's own, so its feet do not slide. */\n"
     "export const WALK = clipInfo.Walk.speed ?? 1.15;\n")
swap("src/locomotion.ts", "walkT = 0,", '  let mode: Mode = "idle",\n', '  let walkT = 0,\n    mode: Mode = "idle",\n')
swap("src/locomotion.ts", "walk = false,",
     "    update(dt: number, move: T.Vector3, sprint: boolean, phase: number) {\n",
     "    update(\n      dt: number,\n      move: T.Vector3,\n      sprint: boolean,\n      phase: number,\n      walk = false,\n    ) {\n")
swap("src/locomotion.ts", 'mode = "walk";',
     '      let p = 0;\n      if (mode === "idle" && moving) enter("start", "Run_Start", RUN / 4.011);\n',
     "      let p = 0;\n"
     "      // The walk is entered from rest or from a run, and left for either.\n"
     '      if (walk && moving && mode !== "walk" && mode !== "pivot") {\n'
     '        mode = "walk";\n'
     "        walkT = 0;\n"
     "        speed.reset(Math.min(speed.x, WALK));\n"
     "      }\n"
     '      if (mode === "walk" && !moving) mode = "idle";\n'
     '      else if (mode === "walk" && !walk) mode = "run";\n'
     '      if (mode === "idle" && moving) enter("start", "Run_Start", RUN / 4.011);\n')
swap("src/locomotion.ts", 'case "walk": {', '        case "stop":\n          p = play(dt, dir);\n',
     '        case "walk": {\n'
     "          heading = want;\n"
     "          dir.copy(move);\n"
     "          speed.to(WALK, 9, dt);\n"
     "          step.addScaledVector(dir, speed.x * dt);\n"
     '          clip = "Walk";\n'
     "          // The loop runs on its own clock; this one keeps step with it.\n"
     "          const period = clipInfo.Walk.duration,\n"
     "            before = (walkT / period) % 1;\n"
     "          walkT += dt;\n"
     "          p = (walkT / period) % 1;\n"
     "          if (p < before || (before < 0.5 && p >= 0.5))\n"
     '            events.push({ name: "tread", t: p });\n'
     "          break;\n"
     "        }\n"
     '        case "stop":\n          p = play(dt, dir);\n')
swap("src/main.ts", "walking = false,", "    wasBusy = false,\n    carry = 0;\n",
     "    wasBusy = false,\n    // V toggles an unhurried walk.\n    walking = false,\n    carry = 0;\n")
swap("src/main.ts", "walking &&", "        runPhase(),\n      );\n      state = g.state;\n",
     '        runPhase(),\n        walking && !keys.has("ShiftLeft") && !keys.has("ShiftRight"),\n      );\n      state = g.state;\n')
swap("src/main.ts", '"tread"', '        else fire(e);\n      if (state === "Run_Loop") {\n',
     '        else if (e.name === "tread") sound("step", 0.9, 0.2);\n        else fire(e);\n      if (state === "Run_Loop") {\n')
swap("src/main.ts", '"KeyV"', '    if (e.code === "Tab") locked = !locked;\n',
     '    if (e.code === "Tab") locked = !locked;\n'
     '    if (e.code === "KeyV") {\n      walking = !walking;\n      notice(walking ? "Walk" : "Run");\n    }\n')
swap("index.html", "V ・ Walk", "Hold Shift ・ Sprint after dodge<br />Alt",
     "Hold Shift ・ Sprint after dodge &nbsp; / &nbsp; V ・ Walk<br />Alt")
print("\n".join(done) if done else "already wired")
