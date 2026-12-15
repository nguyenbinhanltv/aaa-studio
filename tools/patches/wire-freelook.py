# Free-look camera: Alt toggles Pointer Lock and the camera turns with the mouse.
# The mode itself lives in src/freelook.ts; this wires it into src/main.ts:
#   - makes it beside the canvas input, with the cases that need a free cursor
#     (pause card, boss cutscene, victory card) and a `look` that turns the same
#     yaw/pitch the drag-orbit turns, under the same holds (lock-on, cutscene
#     control hold, pause);
#   - the canvas pointerdown lets it take the lock back first (that click is not
#     an attack), and skips setPointerCapture while locked (the browser refuses it
#     then, which would have stopped the attack);
#   - the drag-orbit stands aside while locked (no double turning);
#   - lets it release the lock every browser frame when the cursor is needed.
# Run from the project root:
#   python tools/patches/wire-freelook.py
#   python tools/patches/wire-freelook.py --remove
# Each anchor must be found exactly once; a file that already has the change is
# left alone. Backup of main.ts before the first run: work/kit/backup-freelook/.
import io, os, shutil, sys

P = "src/main.ts"
MARK = "free-look"
SWAPS = [
("""import { cutinLayer, type CutIn } from "./cutin"; // rin E
""", """import { cutinLayer, type CutIn } from "./cutin"; // rin E
import { freeLook } from "./freelook"; // free-look
"""),
("""  canvas.onpointerdown = (e) => {
    if (paused) return;""", """  // free-look: Alt locks the pointer; the mouse then turns the camera.
  const look = freeLook({
    canvas,
    blocked: () => paused || busy() || boss.won,
    look(dx, dy) {
      if (locked || paused || cut.locked) return;
      yaw -= dx * 0.005;
      pitch = clamp(pitch + dy * 0.004, -0.04, 0.96);
    },
    notice,
  });
  canvas.onpointerdown = (e) => {
    if (paused) return;
    if (look.claim(e)) return; // free-look"""),
("""    dragging = true;
    canvas.setPointerCapture(e.pointerId);""", """    dragging = true;
    if (!look.active) canvas.setPointerCapture(e.pointerId); // free-look"""),
("""  canvas.onpointermove = (e) => {
    if ((!dragging && !e.altKey) || locked || paused || cut.locked) return;""", """  canvas.onpointermove = (e) => {
    if (look.active) return; // free-look
    if ((!dragging && !e.altKey) || locked || paused || cut.locked) return;"""),
("""    cutin?.frame(paused, rate * slowmo); // rin E
    if (paused) return;""", """    cutin?.frame(paused, rate * slowmo); // rin E
    look.frame(); // free-look
    if (paused) return;"""),
]


def read(p):
    return io.open(p, newline="", encoding="utf-8").read()


def write(p, s, nl):
    io.open(p, "w", newline="", encoding="utf-8").write(s.replace("\n", nl))


def main():
    s = read(P)
    nl = "\r\n" if "\r\n" in s else "\n"
    s = s.replace("\r\n", "\n")
    remove = "--remove" in sys.argv
    if remove:
        if MARK not in s:
            print("not wired:", P)
            return
        for a, b in SWAPS:
            if s.count(b) != 1:
                sys.exit("%s: wired text found %d times: %r" % (P, s.count(b), b[:80]))
            s = s.replace(b, a)
        write(P, s, nl)
        print("removed:", P)
        return
    if MARK in s:
        print("already wired:", P)
        return
    for a, _ in SWAPS:
        if s.count(a) != 1:
            sys.exit("%s: anchor found %d times: %r" % (P, s.count(a), a[:80]))
    bak = "work/kit/backup-freelook"
    if not os.path.exists(os.path.join(bak, "main.ts")):
        os.makedirs(bak, exist_ok=True)
        shutil.copyfile(P, os.path.join(bak, "main.ts"))
        io.open(os.path.join(bak, "MANIFEST.md"), "w", encoding="utf-8").write(
            "# backup-freelook\n\nmain.ts: src/main.ts before tools/patches/wire-freelook.py first ran.\n"
            "Undo with `python tools/patches/wire-freelook.py --remove` (keeps other sessions' later edits);\n"
            "copy this file back only if nobody has edited main.ts since. src/freelook.ts is new: delete it.\n")
    for a, b in SWAPS:
        s = s.replace(a, b)
    write(P, s, nl)
    print("wired:", P)


main()
