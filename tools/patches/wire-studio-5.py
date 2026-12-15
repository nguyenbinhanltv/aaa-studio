# Studio step 5 (work/studio/PLAN.md): character VFX. Needs wire-studio.py
# and -2, -3, -4 first.
#   src/main.ts   the studio presses the game's own inputs (cooldown and
#                 charge refilled first) and can stand the construct in front
#                 of the fighter as a target that does not fall.
# Run from the project root:
#   python tools/patches/wire-studio-5.py
#   python tools/patches/wire-studio-5.py --remove
# Backups before the first run: work/kit/backup-studio-5/.
import io, os, shutil, sys

MARK = "studio-5"

PATCHES = {
"src/main.ts": [
("""  let studioStill = false;
""", """  let studioStill = false;
  // studio-5: the construct stands in as a target that never falls.
  let studioDummy = false;
"""),
("""    if (studioStill && !cut.active) pos.set(studioAnchor.x, pos.y, studioAnchor.z); // studio-4""",
 """    if (studioStill && !cut.active) pos.set(studioAnchor.x, pos.y, studioAnchor.z); // studio-4
    if (studioDummy && life < 50000) life = 100000; // studio-5"""),
("""          inPlace(on: boolean) {
            studioStill = on;
            studioAnchor.copy(pos);
          },""", """          inPlace(on: boolean) {
            studioStill = on;
            studioAnchor.copy(pos);
          },
          // studio-5: the player's own inputs, ready to use.
          press(a: string) {
            if (a in cd) cd[a as Key] = 0;
            if (a === "F" && !squad.active) charge = 100;
            press(a as Action);
          },
          dummy(on: boolean) {
            studioDummy = on;
            studioSolo = !on;
            if (on) {
              const r = hero.rotation.y;
              target.set(pos.x + Math.sin(r) * 2.6, 0, pos.z + Math.cos(r) * 2.6);
              life = 100000;
            }
          },"""),
],
}

def read(p):
    return io.open(p, newline="", encoding="utf-8").read()


def write(p, s, nl):
    io.open(p, "w", newline="", encoding="utf-8").write(s.replace("\n", nl))


def main():
    remove = "--remove" in sys.argv
    texts = {}
    for p, swaps in PATCHES.items():
        s = read(p)
        nl = "\r\n" if "\r\n" in s else "\n"
        s = s.replace("\r\n", "\n")
        texts[p] = (s, nl)
        if remove:
            if MARK not in s:
                continue
            for a, b in swaps:
                if s.count(b) != 1:
                    sys.exit("%s: wired text found %d times: %r" % (p, s.count(b), b[:80]))
        elif MARK not in s:
            for a, _ in swaps:
                if s.count(a) != 1:
                    sys.exit("%s: anchor found %d times: %r" % (p, s.count(a), a[:80]))
    if not remove:
        bak = "work/kit/backup-studio-5"
        if not os.path.isdir(bak):
            for p in PATCHES:
                os.makedirs(os.path.join(bak, os.path.dirname(p)), exist_ok=True)
                shutil.copyfile(p, os.path.join(bak, p))
            io.open(os.path.join(bak, "MANIFEST.md"), "w", encoding="utf-8").write(
                "# backup-studio-5\n\nThe files tools/patches/wire-studio-5.py changes, before its first run:\n"
                + "".join("- %s\n" % p for p in PATCHES)
                + "\nUndo with `python tools/patches/wire-studio-5.py --remove`.\n")
    for p, swaps in PATCHES.items():
        s, nl = texts[p]
        if remove:
            if MARK not in s:
                print("not wired:", p)
                continue
            for a, b in swaps:
                s = s.replace(b, a)
            write(p, s, nl)
            print("removed:", p)
        else:
            if MARK in s:
                print("already wired:", p)
                continue
            for a, b in swaps:
                s = s.replace(a, b)
            write(p, s, nl)
            print("wired:", p)


main()
