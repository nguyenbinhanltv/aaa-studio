# Studio step 4 (work/studio/PLAN.md): the animation timeline. Needs
# wire-studio.py, -2 and -3 first.
#   src/main.ts   the studio lists the active fighter's clips, starts one,
#                 moves it to a time, and can hold the fighter on the spot.
#   src/team.ts   reads Qingxiao's current action (clip, time, length), so the
#                 studio can scrub her clips too. Read-only getter, one line.
# Run from the project root:
#   python tools/patches/wire-studio-4.py
#   python tools/patches/wire-studio-4.py --remove
# Backups before the first run: work/kit/backup-studio-4/.
import io, os, shutil, sys

MARK = "studio-4"

PATCHES = {
"src/main.ts": [
("""    studioSolo = false;
""", """    studioSolo = false;
  // studio-4: hold the fighter where a clip started (no root motion).
  let studioStill = false;
  const studioAnchor = new V();
"""),
("""    if (studioView && !cut.active) studioView(dt, eye, focus, gameView); // studio-2""",
 """    if (studioStill && !cut.active) pos.set(studioAnchor.x, pos.y, studioAnchor.z); // studio-4
    if (studioView && !cut.active) studioView(dt, eye, focus, gameView); // studio-2"""),
("""          clip: () =>
            squad.active
              ? { name: String(party.s.clip) }
              : { name: state, t: duration ? elapsed : undefined, dur: duration || undefined },""",
 """          clip() {
            // studio-4: Qingxiao's own action clock, when she is acting.
            const q = squad.active ? party.action : null;
            return squad.active
              ? q
                ? { name: String(q.clip), t: q.t, dur: q.duration }
                : { name: String(party.s.clip) }
              : { name: state, t: duration ? elapsed : undefined, dur: duration || undefined };
          },
          clips: () =>
            squad.active
              ? Object.entries(party.meta).map(([name, m]) => ({ name, dur: m.duration }))
              : (Object.keys(clipInfo) as Pose[]).map((name) => ({ name, dur: clipInfo[name].duration })),
          playClip(name: string) {
            if (squad.active) party.previewClip(name as Parameters<typeof party.previewClip>[0]);
            else begin(name as Pose);
            studioAnchor.copy(pos);
          },
          seek(t: number) {
            if (!squad.active) elapsed = t;
            else if (party.action) party.action.t = t;
          },
          inPlace(on: boolean) {
            studioStill = on;
            studioAnchor.copy(pos);
          },"""),
],
"src/team.ts": [
("""    previewClip,
""", """    previewClip,
    /** studio-4: the action playing now (the studio scrubs its clock). */
    get action() { return action },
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
        bak = "work/kit/backup-studio-4"
        if not os.path.isdir(bak):
            for p in PATCHES:
                os.makedirs(os.path.join(bak, os.path.dirname(p)), exist_ok=True)
                shutil.copyfile(p, os.path.join(bak, p))
            io.open(os.path.join(bak, "MANIFEST.md"), "w", encoding="utf-8").write(
                "# backup-studio-4\n\nThe files tools/patches/wire-studio-4.py changes, before its first run:\n"
                + "".join("- %s\n" % p for p in PATCHES)
                + "\nUndo with `python tools/patches/wire-studio-4.py --remove`.\n")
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
