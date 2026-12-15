# Hands the renderer's bend-field scene to Rin's dual-form kit, so the glass
# shapes of src/formvfx2.ts can refract what is behind them: one line in the
# dualForm({...}) call of src/main.ts. Without it the game runs the same and
# the glass only loses its refraction. Run from the project root:
#   python tools/patches/wire-rin-D1.py
# The anchor must be found exactly once; a file that already has the line is
# left alone. Kept because other agents write src/main.ts whole and have
# removed inserts before. To undo: delete the inserted line.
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
patch("src/main.ts", "// formvfx2: glass refraction", [
("""    kit,
    fx,
    enabled: !showcase && query.get("kit") !== "classic",
""", """    kit,
    fx,
    // formvfx2: glass refraction
    distortion,
    enabled: !showcase && query.get("kit") !== "classic",
"""),
])
