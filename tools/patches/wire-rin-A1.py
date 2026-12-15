# Rin's weapons read their per-vertex finish and gain the charge core
# (src/rinweapons.ts): one import and one call in src/rinforms.ts, right after
# forge() has finished the katana, the scabbard and the greatsword.
# Needed by the joined weapon files tools/rin_weapons_up.mjs writes; with the
# files as they were before, the call changes nothing. Run from the project root:
#   python tools/patches/wire-rin-A1.py
# Each anchor must be found exactly once; a file that already has the call is
# left alone. To undo: delete the two inserted lines and the import.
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
patch("src/rinforms.ts", "dressRinWeapons(katana, scabbard, great)", [
("""import { forge } from "./weaponkit";
""", """import { forge } from "./weaponkit";
import { dressRinWeapons } from "./rinweapons";
"""),
("""    forge(w, { glow: weaponGlow, tone });
    w.position.set(0, 0, 0);
    w.quaternion.identity();
  }
""", """    forge(w, { glow: weaponGlow, tone });
    w.position.set(0, 0, 0);
    w.quaternion.identity();
  }
  // rinweapons: per-vertex finish of the joined primitives, and the charge core.
  dressRinWeapons(katana, scabbard, great);
"""),
])
