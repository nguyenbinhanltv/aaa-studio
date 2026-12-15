# B1: the dual-form kit gives Rin's base form its own light chain,
# Katana_Combo_1..4 (tools/blender/rin_kit_clips.py), while the showcase and
# ?kit=classic keep the classic Combo_1..4. src/main.ts asks the kit which clip a
# chain stage plays (form.chainClip in src/dualform.ts, the classic name when the
# kit is off) and scores and dresses a kit stage exactly as the classic stage of
# the same number: damage, hit-stop, sounds, arcs and the movement break.
# Needs tools/patches/wire-rin-A2.py to have run.
# Run from the project root:
#   python tools/patches/wire-rin-B1.py
# Each anchor must be found exactly once; a file that already has the change is
# left alone. To undo: in src/main.ts delete the lines marked "rin B1" and put
# back the four originals shown in the swaps below (copy before:
# work/kit/backup-rin-B1/src/main.ts).
import io, sys
def patch(p, mark, swaps):
    s = io.open(p, newline="", encoding="utf-8").read()
    if mark in s:
        print("already wired:", p); return
    nl = "\r\n" if "\r\n" in s else "\n"
    s = s.replace("\r\n", "\n")
    for a, b in swaps:
        if s.count(a) != 1:
            sys.exit("%s: anchor found %d times: %r" % (p, s.count(a), a[:80]))
        s = s.replace(a, b)
    io.open(p, "w", newline="", encoding="utf-8").write(s.replace("\n", nl))
    print("wired:", p)
patch("src/main.ts", "rin B1: the kit's own chain", [
("""const flourish = new Set<Pose>(["Combo_1", "Combo_2", "Combo_3", "Combo_4"]),
  TAIL = 0.65;
""", """const flourish = new Set<Pose>(["Combo_1", "Combo_2", "Combo_3", "Combo_4"]),
  TAIL = 0.65;
// rin B1: the kit's own chain (Katana_Combo_n) scores and sounds as Combo_n.
for (let i = 1; i <= 4; i++) flourish.add(("Katana_Combo_" + i) as Pose);
const classic = (s: Pose) =>
  s.startsWith("Katana_Combo_") ? (s.slice(7) as Pose) : s;
"""),
("""      const name = ("Combo_" + kind.slice(-1)) as Pose;
""", """      const name = form.chainClip(Number(kind.slice(-1))); // rin B1
"""),
("""    if (!chain) combo = 0;
    const name = ("Combo_" + (combo + 1)) as Pose;
""", """    if (!chain) combo = 0;
    const name = form.chainClip(combo + 1); // rin B1
"""),
("""  function strike(ev?: ClipEvent) {
    const s = state,
""", """  function strike(ev?: ClipEvent) {
    const s = classic(state), // rin B1
"""),
("""  function fire(ev: ClipEvent) {
    const s = state,
""", """  function fire(ev: ClipEvent) {
    const s = classic(state), // rin B1
"""),
])
