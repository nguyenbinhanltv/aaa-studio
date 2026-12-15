# Wires Rin's dual-form kit (src/dualform.ts) into the game: small inserts in
# src/main.ts, the debug section in index.html and one selector in
# src/style.css. Run from the project root:
#   python tools/patches/wire-dualform.py
# Every insert must find its anchor exactly once; a file that already has the
# wiring is left alone. Kept because other agents write these files whole and
# have removed inserts before; delete it once the tree is quiet.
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
after = lambda a, extra: (a, a + extra)
before = lambda a, extra: (a, extra + a)
patch("src/main.ts", "dualForm", [
after("""import {stringblade} from './stringblade'
""", """import { dualForm } from "./dualform";
"""),
after("""  const showRoster=roster(party,[jadeRig.portrait(device,0),jadeRig.portrait(device,1)],swap)
""", """  // Rin's dual-form kit (src/dualform.ts). ?kit=classic and the showcase keep
  // the moveset it replaces.
  const form = dualForm({
    scene,
    camera,
    hero,
    hilt,
    tip,
    chest,
    target,
    canvas,
    vfx,
    kit,
    fx,
    enabled: !showcase && query.get("kit") !== "classic",
    qa: query.has("formQA"),
    active: () => !squad.active,
    busy: () => paused || busy() || boss.won,
    state: () => state,
    p: () => (duration ? elapsed / duration : 0),
    free: (skill) =>
      skill
        ? !committed()
        : !duration || elapsed / duration >= (clipInfo[state].cancel ?? 1),
    begin(name, mode = 0) {
      aim();
      if (mode === 1) {
        const d = distance(),
          through = d < 9.5;
        begin(name, through ? (d + 2.2) / 6 : 1.2);
        phasing = through;
      } else begin(name, mode ? 0.02 : close(name, 1.7, 2.6));
      combo = chain = counter = 0;
    },
    idle() {
      duration = 0;
      state = "Idle_Graceful";
    },
    hit: (power, shred, heavy, hold) => hit(power, shred, "", heavy, 0, hold),
    erode,
    hp: (v) => (v === undefined ? hp : (hp = v)),
    cd: () => cd,
    protect: (seconds) => (invincible = Math.max(invincible, seconds)),
    frame(kind, frames) {
      flash = frames;
      flashKind = kind;
    },
    shake: (weight) => jolt(weight, 0, -1),
    freeze: (seconds) => (stop = Math.max(stop, seconds)),
    pulse: (v) => (pulse = Math.max(pulse, v)),
    chain(stage) {
      combo = stage;
      chain = 1.3;
    },
    drain: () => (charge = 0),
    press,
  });
"""),
after("""  function reset() {
    party.reset();cd=party.members[0].cd
""", """    form.reset();
"""),
before("""  const warning = () => test && !broken && life > 0 && attackTime > 2.25;
""", """  // Damage over time (Rin's Gale Scar): no hitstop, no shake, and it never
  // finishes the target or lands during a sequence.
  function erode(n: number) {
    if (life <= 1 || busy() || fox?.immune) return 0;
    n = Math.min(Math.round(n * (broken ? 1.42 : 1)), life - 1);
    life -= n;
    flinch = Math.max(flinch, 0.3);
    impact.copy(target).y = 1.55;
    fx.number(impact, n, "dot");
    if (fox?.selected !== "fox") boss.damaged();
    return n;
  }
"""),
("""    return a === "attack" ? melee(fromBuffer) : ability(a);
  }
  function press(a: Action) {""", """    // The finisher prompt takes F or E before any moveset does.
    const own = boss.prompt > 0 ? null : form.input(a);
    if (own) return own;
    const result = a === "attack" ? melee(fromBuffer) : ability(a);
    if (result === "ok") form.did(a);
    return result;
  }
  function press(a: Action) {"""),
after("""    const s = state,
      scale = ev?.scale ?? 1;
    if (staged.has(s)) return;
""", """    if (form.strike(s, scale)) return;
"""),
after("""    if(e.code==='Space'&&squad.active){e.preventDefault();party.input('Space',false,move)}
""", """    if (e.code === "Space" && !squad.active && form.on) {
      e.preventDefault();
      form.input("Space");
    }
"""),
("""      if (hold >= 0.32 && (squad.active?party.ready():charge>=100)) {""",
 """      if (hold >= 0.32 && (squad.active?party.ready():form.on||charge>=100)) {"""),
("""        : wdt * boss.tempo * (fox?.tempo ?? 1),
    );""", """        : wdt * boss.tempo * (fox?.tempo ?? 1) * form.tempo,
    );"""),
after("""    }else step(dt)
""", """    form.tick(dt, real);
"""),
after("""    party.lens()
""", """    form.view(real);
"""),
after("""  party.warm(true)
""", """  form.warm(true);
"""),
after("""  party.warm(false)
""", """  form.warm(false);
"""),
])
patch("index.html", 'id="rinKit"', [
before("""        <details id="qingKit">
""", """        <details id="rinKit">
          <summary>Rin Dual-Form Kit</summary>
          <button id="kitBlades">Summon All 3 Sigil Blades</button>
          <button id="kitEnergy">Fill Resonance Energy (Transform)</button>
          <button id="kitZeal">Fill 120 Zeal (Finisher)</button>
          <button id="kitPalette">Toggle Palette: Azure Tempest</button>
        </details>
"""),
])
s = io.open("src/style.css", newline="", encoding="utf-8").read()
if "#rinKit" in s: print("already wired: src/style.css")
else:
    n = s.count(":is(#scenes, #inspector, #qingKit)")
    if n < 1: sys.exit("src/style.css: debug section selector not found")
    io.open("src/style.css", "w", newline="", encoding="utf-8").write(s.replace(":is(#scenes, #inspector, #qingKit)", ":is(#scenes, #inspector, #qingKit, #rinKit)"))
    print("wired: src/style.css (%d rules)" % n)
