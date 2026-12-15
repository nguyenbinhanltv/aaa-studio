# Studio step 1 (work/studio/PLAN.md): the game at / is for playing; the dev
# panel and the dev keys move to the studio at /studio.
#   src/main.ts     knows the studio (/studio or ?studio). The dev panel and the
#                   dev keys (T, I, B, Shift+2, 3, 4, C, X mid-fight) only work
#                   there, or under the test hooks ?qa / ?formQA / ?teamQA, which
#                   the test scripts and tools drive.
#   src/style.css   hides the panel and the help card's dev lines in the game.
#   index.html      the help card: Alt is free-look now; dev lines marked.
#   vite.config.ts  serves /studio (dev and preview) and writes studio/index.html
#                   into the build.
#   tests/smoke.mjs, tests/cutscenes.mjs  open the studio (they use dev keys and
#                   the cutscene buttons). team.mjs and maps.mjs use ?teamQA.
# Run from the project root:
#   python tools/patches/wire-studio.py
#   python tools/patches/wire-studio.py --remove
# Each anchor must be found exactly once; a file that already has the change is
# left alone. Backups of the files before the first run: work/kit/backup-studio-1/.
import io, os, shutil, sys

MARK = "studio-1"

PATCHES = {
"src/main.ts": [
("""    startVib = clamp(Number(query.get("vib")) || 100, 1, 100);
""", """    startVib = clamp(Number(query.get("vib")) || 100, 1, 100);
  // studio-1: /studio (or ?studio) is the character studio, where the dev panel
  // and the dev keys live. The test hooks (?qa, ?formQA, ?teamQA) keep them too.
  const studio = /^\\/studio(\\/|$)/.test(location.pathname) || query.has("studio"),
    devTools = studio || ["qa", "formQA", "teamQA"].some((k) => query.has(k));
  document.documentElement.classList.toggle("studio", studio);
  document.documentElement.classList.toggle("dev-tools", devTools);
"""),
("""    if (e.code === "KeyT") toggleTest();
    if (e.code === "KeyI") inspect();
    if (e.code === "KeyX") restart();
    if (e.code === "KeyB") cutscene("intro");
    if(e.code==='Digit1')swap(0)
    if(e.code==='Digit2')e.shiftKey?cutscene("phase2"):swap(1)""", """    // studio-1: practice attacks, inspector, reset and cutscenes are dev keys.
    if (devTools && e.code === "KeyT") toggleTest();
    if (devTools && e.code === "KeyI") inspect();
    if (devTools && e.code === "KeyX") restart();
    if (devTools && e.code === "KeyB") cutscene("intro");
    if(e.code==='Digit1')swap(0)
    if (e.code === "Digit2") {
      if (!e.shiftKey) swap(1);
      else if (devTools) cutscene("phase2");
    }"""),
("""    if (e.code === "Digit3") cutscene("clash");
    if (e.code === "Digit4") cutscene("victory");
    if (e.code === "KeyC") $("theme").click();""", """    if (devTools && e.code === "Digit3") cutscene("clash"); // studio-1
    if (devTools && e.code === "Digit4") cutscene("victory");
    if (devTools && e.code === "KeyC") $("theme").click();"""),
],
"src/style.css": [
(None, """
/* studio-1: the dev panel and the help card's dev lines belong to the studio
   (/studio) and the test hooks; the game itself shows neither. */
html:not(.dev-tools) #panel,
html:not(.dev-tools) .dev-only {
  display: none !important;
}
"""),
],
"index.html": [
("""V ・ Walk<br />Alt
          + mouse to orbit ・ Tab or middle-click to lock<br />""", """V ・ Walk<br />Alt ・ Free look
          (mouse turns the camera) ・ Tab or middle-click to lock<br /><!-- studio-1 -->"""),
("""Rin ・ Forte activates Azure Manifest. Shift+2 previews Phase 2.</p>
        <p>
          T ・ Enable practice attacks""", """Rin ・ Forte activates Azure Manifest.<span class="dev-only"> Shift+2 previews Phase 2.</span></p>
        <p class="dev-only">
          T ・ Enable practice attacks"""),
],
"vite.config.ts": [
("""function combatAudioDiscovery(): Plugin {""", """// studio-1: /studio is the character studio, the same page in studio mode
// (src/main.ts reads the path). Served in dev and preview; the build gets a copy
// at studio/index.html for static hosting.
function studioRoute(): Plugin {
  let outDir = ''
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    const m = req.url?.match(/^\\/studio\\/?(\\?.*)?$/)
    if (m) req.url = '/index.html' + (m[1] ?? '')
    next()
  }
  return {
    name: 'studio-route',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
    closeBundle() {
      const page = resolve(outDir, 'index.html')
      if (!existsSync(page)) return
      mkdirSync(resolve(outDir, 'studio'), { recursive: true })
      copyFileSync(page, resolve(outDir, 'studio', 'index.html'))
    },
  }
}

function combatAudioDiscovery(): Plugin {"""),
("""  plugins: [
    combatAudioDiscovery(),""", """  plugins: [
    studioRoute(), // studio-1
    combatAudioDiscovery(),"""),
("""import { cpSync, existsSync, readdirSync } from 'node:fs'""",
 """import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs' // studio-1"""),
],
"tests/smoke.mjs": [
("""  await page.goto(server.resolvedUrls.local[0] + "?story=0&kit=classic");""",
 """  // studio-1: the smoke run uses dev keys (C, B, T, X), which live in the studio.
  await page.goto(server.resolvedUrls.local[0] + "?story=0&kit=classic&studio");"""),
],
"tests/cutscenes.mjs": [
("""  await page.goto(server.resolvedUrls.local[0] + query);""",
 """  // studio-1: the cutscene keys and buttons live in the studio.
  await page.goto(server.resolvedUrls.local[0] + (query ? query + "&studio" : "?studio"));"""),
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
                if a is not None and s.count(a) != 1:
                    sys.exit("%s: anchor found %d times: %r" % (p, s.count(a), a[:80]))
    if not remove:
        bak = "work/kit/backup-studio-1"
        if not os.path.isdir(bak):
            for p in PATCHES:
                os.makedirs(os.path.join(bak, os.path.dirname(p)), exist_ok=True)
                shutil.copyfile(p, os.path.join(bak, p))
            io.open(os.path.join(bak, "MANIFEST.md"), "w", encoding="utf-8").write(
                "# backup-studio-1\n\nThe files tools/patches/wire-studio.py changes, before its first run:\n"
                + "".join("- %s\n" % p for p in PATCHES)
                + "\nUndo with `python tools/patches/wire-studio.py --remove` (keeps other later edits);\n"
                "copy these back only if nobody has edited the files since.\n")
    for p, swaps in PATCHES.items():
        s, nl = texts[p]
        if remove:
            if MARK not in s:
                print("not wired:", p)
                continue
            for a, b in swaps:
                s = s.replace(b, "" if a is None else a)
            write(p, s, nl)
            print("removed:", p)
        else:
            if MARK in s:
                print("already wired:", p)
                continue
            for a, b in swaps:
                s = s + b if a is None else s.replace(a, b)
            write(p, s, nl)
            print("wired:", p)


main()
