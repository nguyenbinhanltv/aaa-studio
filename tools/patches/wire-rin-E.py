# E-INT: the video overlay for Rin's transformation and Skyrend. The layer itself
# lives in src/cutin.ts (its file list in src/cutinfiles.ts); this wires it in:
#   src/main.ts      makes the layer once at load (not in the showcase capture nor
#                    in the rig QA, which return before it), ticks it every
#                    browser frame with the pause state and playback rate, hands
#                    the kit's cues to it, and stops it when a boss cutscene starts.
#   src/dualform.ts  the kit's reset stops it (an interrupted sequence clears the
#                    overlay the same frame); the cue hook's comment says who
#                    listens now.
# With no clip prepared the layer is not made at all.
# Run from the project root:
#   python tools/patches/wire-rin-E.py
# Each anchor must be found exactly once; a file that already has the change is
# left alone. To undo: copy the files back from work/kit/backup-rin-E/ (see its
# MANIFEST.md) if no other session has edited them since, else delete the lines
# marked "rin E" by hand.
import io, sys


def patch(p, mark, swaps):
    s = io.open(p, newline="", encoding="utf-8").read()
    if mark in s:
        print("already wired:", p)
        return
    nl = "\r\n" if "\r\n" in s else "\n"
    s = s.replace("\r\n", "\n")
    for a, b in swaps:
        if s.count(a) != 1:
            sys.exit("%s: anchor found %d times: %r" % (p, s.count(a), a[:80]))
        s = s.replace(a, b)
    io.open(p, "w", newline="", encoding="utf-8").write(s.replace("\n", nl))
    print("wired:", p)


patch("src/main.ts", "rin E", [
("""import { live as rinLive } from "./rinblend"; // rin C2
""", """import { live as rinLive } from "./rinblend"; // rin C2
import { cutinLayer, type CutIn } from "./cutin"; // rin E
"""),
("""  const query = new URLSearchParams(location.search),
    story = query.get("story") !== "0",""", """  // rin E: the video overlay for Rin's sequences, made once the fight is set up.
  let cutin: CutIn | null = null;
  const query = new URLSearchParams(location.search),
    story = query.get("story") !== "0","""),
("""        lift: height,
        on,
        end,
      }),
    enabled: !showcase && query.get("kit") !== "classic",""", """        lift: height,
        on,
        end,
      }),
    cue: (name, index) => cutin?.cue(name, index), // rin E
    enabled: !showcase && query.get("kit") !== "classic","""),
("""  function cutscene(name: SceneName) {
    if (!paused) boss.play(name);""", """  function cutscene(name: SceneName) {
    cutin?.stop(); // rin E
    if (!paused) boss.play(name);"""),
("""    const wall = (now - last) * 0.001;
    last = now;
    if (paused) return;""", """    const wall = (now - last) * 0.001;
    last = now;
    cutin?.frame(paused, rate * slowmo); // rin E
    if (paused) return;"""),
("""  requestAnimationFrame(loop);
  canvas.dataset.ready = "true";
  // The fight opens on the boss intro""", """  // rin E: the overlay layer (none in the showcase or the rig QA, both above).
  cutin = cutinLayer(canvas, query);
  if (query.has("formQA"))
    (window as unknown as { __cutin: unknown }).__cutin = cutin;
  requestAnimationFrame(loop);
  canvas.dataset.ready = "true";
  // The fight opens on the boss intro"""),
])

patch("src/dualform.ts", "rin E", [
("""  /** Moments a video layer may hang on later. Nothing listens today. */""",
 """  /** Named beats for the video overlay (src/cutin.ts; rin E), and "stop". */"""),
("""    riftLeft = beamLeft = lineLeft = cubeLeft = held.left = 0;""",
 """    riftLeft = beamLeft = lineLeft = cubeLeft = held.left = 0;
    host.cue?.("stop"); // rin E: an interrupted sequence clears the overlay"""),
])
