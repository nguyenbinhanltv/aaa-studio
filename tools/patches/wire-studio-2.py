# Studio step 2 (work/studio/PLAN.md): mount the studio shell (src/studio/) at
# /studio. Needs wire-studio.py (step 1) first.
#   src/main.ts   /studio opens without the story intro (unless ?story is given),
#                 lets the studio take the camera and hide the boss, and loads
#                 src/studio/studio.ts on demand (the game never loads it).
#   work/studio/step1.mjs   the /studio checks read the shell, not the old panel.
# Run from the project root:
#   python tools/patches/wire-studio-2.py
#   python tools/patches/wire-studio-2.py --remove
# Backups before the first run: work/kit/backup-studio-2/.
import io, os, shutil, sys

MARK = "studio-2"

PATCHES = {
"src/main.ts": [
("""    story = query.get("story") !== "0",""",
 """    // studio-2: the studio page opens on a quiet stage, not the boss intro.
    story =
      query.get("story") !== "0" &&
      !(/^\\/studio(\\/|$)/.test(location.pathname) && !query.has("story")),"""),
("""  document.documentElement.classList.toggle("dev-tools", devTools);
""", """  document.documentElement.classList.toggle("dev-tools", devTools);
  // studio-2: the studio shell (src/studio/) may drive the camera and hide the boss.
  let studioView:
      | ((dt: number, eye: T.Vector3, look: T.Vector3, view: { fov: number }) => void)
      | null = null,
    studioSolo = false;
"""),
("""      gameView.fov = 40;
    }
    if (cut.active) director.update(heroDt, dt, gameView);""",
 """      gameView.fov = 40;
    }
    if (studioView && !cut.active) studioView(dt, eye, focus, gameView); // studio-2
    if (cut.active) director.update(heroDt, dt, gameView);"""),
("""    enemy.visible = life > 0 || (boss.current() === "victory" && !boss.won);
""", """    enemy.visible = life > 0 || (boss.current() === "victory" && !boss.won);
    if (studioSolo) enemy.visible = false; // studio-2
"""),
("""  requestAnimationFrame(loop);
  canvas.dataset.ready = "true";
""", """  requestAnimationFrame(loop);
  canvas.dataset.ready = "true";
  // studio-2: the studio shell, loaded only on /studio.
  if (/^\\/studio(\\/|$)/.test(location.pathname))
    void import("./studio/studio")
      .then((m) =>
        m.mount({
          scene,
          canvas,
          pos,
          hero,
          head: () => (squad.active ? jadeRig.head : headBone),
          arena: toriiStage,
          active: () => squad.active,
          form: () => form.s.form,
          pick(index: number, sovereign: boolean) {
            if (squad.active !== index) {
              squad.swap = 0;
              swap(index);
            }
            locked = false;
            if (index === 0) {
              // Hold the form for as long as the studio shows it.
              form.s.form = sovereign ? 1 : 0;
              form.s.left = sovereign ? 1e6 : 0;
            }
          },
          preview,
          view(frame) {
            studioView = frame;
          },
          solo(on: boolean) {
            studioSolo = on;
          },
          notice,
        }),
      )
      .catch((e) => console.error("Studio failed to load", e));
"""),
],
"work/studio/step1.mjs": [
("""  ok("studio: dev panel shown", s.panel !== "none", s.panel);""",
 """  // studio-2: the old panel's sections live in the studio's drawers.
  ok("studio: shell mounted", await page.evaluate(() => !!window.__studio && document.querySelector(".st-drawers #theme") !== null));"""),
("""  await page.keyboard.press("c");
  await page.waitForFunction""", """  await page.evaluate(() => window.__studio.backdrop("arena")); // studio-2
  await page.keyboard.press("c");
  await page.waitForFunction"""),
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
        bak = "work/kit/backup-studio-2"
        if not os.path.isdir(bak):
            for p in PATCHES:
                os.makedirs(os.path.join(bak, os.path.dirname(p)), exist_ok=True)
                shutil.copyfile(p, os.path.join(bak, p))
            io.open(os.path.join(bak, "MANIFEST.md"), "w", encoding="utf-8").write(
                "# backup-studio-2\n\nThe files tools/patches/wire-studio-2.py changes, before its first run:\n"
                + "".join("- %s\n" % p for p in PATCHES)
                + "\nUndo with `python tools/patches/wire-studio-2.py --remove`.\n")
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
