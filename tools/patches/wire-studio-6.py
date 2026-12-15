# Studio step 6 (work/studio/PLAN.md): bosses. Needs wire-studio.py and
# -2 .. -5 first.
#   src/foxboss.ts  the studio can hold one of Suhsin's clips at a time of its
#                   choosing (duel body or the colossal), and pick her next
#                   attack.
#   src/main.ts     a boss mode: the fighter stands well back, the attack clock
#                   waits for the studio, and the studio can start one attack.
# Run from the project root:
#   python tools/patches/wire-studio-6.py
#   python tools/patches/wire-studio-6.py --remove
# Backups before the first run: work/kit/backup-studio-6/.
import io, os, shutil, sys

MARK = "studio-6"

PATCHES = {
"src/foxboss.ts": [
("""  let attack: string | null = null,
    attackParry = false,""", """  // studio-6: a clip the studio holds (time advanced here), its next attack.
  let studioPose: { clip: string; t: number; giant: boolean; run: boolean } | null = null,
    studioNext: string | null = null;
  let attack: string | null = null,
    attackParry = false,"""),
("""        if (climax === 1) {
          attack = "Fox_Spirit_Unleash";""", """        if (studioNext) {
          // studio-6
          attack = studioNext;
          studioNext = null;
        } else if (climax === 1) {
          attack = "Fox_Spirit_Unleash";"""),
("""    springs?.restore();
    anim.update(dt, scrub);""", """    springs?.restore();
    if (studioPose && !studioPose.giant) {
      // studio-6
      if (anim.current !== studioPose.clip) anim.play(studioPose.clip, 0, 0.01);
      if (studioPose.run) studioPose.t += dt;
      scrub = studioPose.t;
    }
    anim.update(dt, scrub);"""),
("""  function setPiece(f: FoxFrame) {
    const dt = f.dt;
    if (stage === "off") return;""", """  function setPiece(f: FoxFrame) {
    const dt = f.dt;
    if (stage === "off") {
      if (studioPose?.giant) updateColossal(f); // studio-6
      return;
    }"""),
("""  function updateColossal(f: FoxFrame) {
    if (!colossal.visible) return;""", """  function updateColossal(f: FoxFrame) {
    if (studioPose?.giant) {
      // studio-6: the colossal stands in the open for the studio.
      colossal.visible = true;
      giantUniforms.fade.value = 1;
      giantUniforms.dissolve.value = 0;
    }
    if (!colossal.visible) return;"""),
("""    giantSprings?.restore();
    giantAnim.update(dt);""", """    giantSprings?.restore();
    if (studioPose?.giant) {
      // studio-6
      if (giantAnim.current !== studioPose.clip) giantAnim.play(studioPose.clip, 0, 0.01);
      if (studioPose.run) studioPose.t += dt;
      giantAnim.update(0, studioPose.t);
    } else giantAnim.update(dt);"""),
("""    /** For the inspector / QA: the clip playing now and its time. */""", """    /** studio-6: hold a clip (null: give her back to the fight). */
    studio: {
      pose(clip: string | null, big = false) {
        studioPose = clip ? { clip, t: 0, giant: big, run: true } : null;
        if (!clip && !colossal.visible) return;
        if (!clip && stage === "off") colossal.visible = false;
      },
      get held() {
        return studioPose;
      },
      seek(t: number) {
        if (studioPose) studioPose.t = t;
      },
      run(on: boolean) {
        if (studioPose) studioPose.run = on;
      },
      next(name: string) {
        studioNext = name;
      },
      clips(big: boolean) {
        const p = big ? giantAnim : anim;
        const src = big ? giant.animations : duel.animations;
        return src.map((c) => ({ name: c.name, dur: p.duration(c.name), loop: !ONE_SHOT.has(c.name) }));
      },
      head(big: boolean) {
        return (big ? giantBone("Head") : bone("Head")) ?? (big ? giant.scene : duel.scene);
      },
    },
    /** For the inspector / QA: the clip playing now and its time. */"""),
],
"src/main.ts": [
("""  let studioDummy = false;
""", """  let studioDummy = false;
  // studio-6: boss mode. The fighter stands back; the attack clock waits.
  let studioBoss = false;
  const studioSpot = new V();
"""),
("""    if (studioDummy && life < 50000) life = 100000; // studio-5""", """    if (studioDummy && life < 50000) life = 100000; // studio-5
    if (studioBoss && !cut.active) {
      // studio-6
      if (attackTime < 1.9) attackTime = 0;
      life = Math.max(life, 50000);
      invincible = Math.max(invincible, 0.5);
      pos.set(studioSpot.x, pos.y, studioSpot.z);
    }"""),
("""          dummy(on: boolean) {""", """          // studio-6: bosses.
          boss(kind: "tacet" | "fox" | null) {
            studioBoss = !!kind;
            studioDummy = false;
            if (kind) {
              if (fox && fox.selected !== kind) fox.select(kind);
              studioSolo = false;
              if (!test) toggleTest();
              attackTime = 0;
              life = 100000;
              broken = 0;
              // Twelve metres in front of it: out of the shot, out of reach.
              const d = tmp.subVectors(pos, target).setY(0);
              if (d.lengthSq() < 0.01) d.set(0, 0, 1);
              studioSpot.copy(target).addScaledVector(d.normalize(), 12);
            } else if (test) toggleTest();
          },
          attack(parryIt: boolean) {
            parry = parryIt;
            attackTime = 2.0;
          },
          get clock() {
            return attackTime;
          },
          set clock(t: number) {
            attackTime = t;
          },
          enemy,
          target,
          dummy(on: boolean) {"""),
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
        bak = "work/kit/backup-studio-6"
        if not os.path.isdir(bak):
            for p in PATCHES:
                os.makedirs(os.path.join(bak, os.path.dirname(p)), exist_ok=True)
                shutil.copyfile(p, os.path.join(bak, p))
            io.open(os.path.join(bak, "MANIFEST.md"), "w", encoding="utf-8").write(
                "# backup-studio-6\n\nThe files tools/patches/wire-studio-6.py changes, before its first run:\n"
                + "".join("- %s\n" % p for p in PATCHES)
                + "\nUndo with `python tools/patches/wire-studio-6.py --remove`.\n")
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
