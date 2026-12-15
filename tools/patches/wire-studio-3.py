# Studio step 3 (work/studio/PLAN.md): notes. Needs wire-studio.py and
# wire-studio-2.py first.
#   src/main.ts     the studio may set the playback rate (a note stops time)
#                   and read the clip being played.
#   vite.config.ts  the notes plugin (tools/vite-studio-notes.ts): dev and
#                   preview servers keep notes in work/studio/notes/.
# Run from the project root:
#   python tools/patches/wire-studio-3.py
#   python tools/patches/wire-studio-3.py --remove
# Backups before the first run: work/kit/backup-studio-3/.
import io, os, shutil, sys

MARK = "studio-3"

PATCHES = {
"src/main.ts": [
("""          view(frame) {
            studioView = frame;
          },""", """          view(frame) {
            studioView = frame;
          },
          // studio-3: notes stop time and record the clip.
          rate(r?: number) {
            if (r !== undefined) slowmo = r;
            return slowmo;
          },
          clip: () =>
            squad.active
              ? { name: String(party.s.clip) }
              : { name: state, t: duration ? elapsed : undefined, dur: duration || undefined },"""),
],
"vite.config.ts": [
("""    studioRoute(), // studio-1
""", """    studioRoute(), // studio-1
    studioNotes(), // studio-3
"""),
("""import { defineConfig, type Plugin } from 'vite'
""", """import { defineConfig, type Plugin } from 'vite'
import { studioNotes } from './tools/vite-studio-notes' // studio-3
"""),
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
        bak = "work/kit/backup-studio-3"
        if not os.path.isdir(bak):
            for p in PATCHES:
                os.makedirs(os.path.join(bak, os.path.dirname(p)), exist_ok=True)
                shutil.copyfile(p, os.path.join(bak, p))
            io.open(os.path.join(bak, "MANIFEST.md"), "w", encoding="utf-8").write(
                "# backup-studio-3\n\nThe files tools/patches/wire-studio-3.py changes, before its first run:\n"
                + "".join("- %s\n" % p for p in PATCHES)
                + "\nUndo with `python tools/patches/wire-studio-3.py --remove`.\n")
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
