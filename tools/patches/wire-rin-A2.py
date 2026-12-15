# The katana gives way to the greatsword along the blade as Rin changes form
# (handOff in src/rinweapons.ts): one call per frame in src/rinforms.ts, next to
# the weapon glow, and its import. Needs tools/patches/wire-rin-A1.py to have run.
# Without the call the weapons swap whole at the half-way point, as before.
# A2 clip half: when the katana chain's last cut (Combo_4) or the Sovereign
# chain's (Sov_Combo_5) runs out with nothing buffered, src/main.ts asks the kit
# (form.after in src/dualform.ts) for the put-away flourish and plays it instead
# of dropping to the idle; skills may leave a flourish from its first frame.
# Showcase and ?kit=classic are untouched (the kit is off there).
# Run from the project root:
#   python tools/patches/wire-rin-A2.py
# Each anchor must be found exactly once; a file that already has the call is
# left alone. To undo: delete the two inserted lines and take handOff out of the import;
# in src/main.ts delete the lines marked "rin A2" (copy before: work/kit/backup-rin-A2/src/main.ts).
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
patch("src/rinforms.ts", "handOff(mix)", [
("""import { dressRinWeapons } from "./rinweapons";
""", """import { dressRinWeapons, handOff } from "./rinweapons";
"""),
("""    weaponGlow.value =
      mix >= 0.5 ? 1.15 + 0.25 * Math.sin(clock * 2.4) : 1 + 0.08 * Math.sin(clock * 1.3);
""", """    weaponGlow.value =
      mix >= 0.5 ? 1.15 + 0.25 * Math.sin(clock * 2.4) : 1 + 0.08 * Math.sin(clock * 1.3);
    // rinweapons: the katana gives way to the greatsword along the blade.
    handOff(mix);
"""),
])
patch("src/main.ts", "and the put-away flourishes from their first frame", [
("""        // She stays sheathed under the victory card.
        if (state === "Victory_Sheathe") elapsed = duration;
        else {
          duration = 0;
          state = "Idle_Graceful";
          phasing = false;
        }
""", """        // She stays sheathed under the victory card.
        // rin A2: after a chain's last cut, the put-away flourish if nothing waits.
        const putAway =
          state === "Victory_Sheathe" ? null : form.after(state, !!buffered);
        if (state === "Victory_Sheathe") elapsed = duration;
        else if (putAway) {
          state = putAway;
          duration = clipInfo[putAway].duration;
          elapsed = cursor = 0;
          moveScale = 1;
          phasing = false;
          from.copy(pos);
          serial++;
        } else {
          duration = 0;
          state = "Idle_Graceful";
          phasing = false;
        }
"""),
("""  function committed() {
    if (!duration) return false;
""", """  function committed() {
    if (!duration) return false;
    // rin A2: the put-away flourishes give way to anything from their first frame.
    if (state === "Katana_Flourish" || state === "Sov_Flourish") return false;
"""),
("""    if (
      duration &&
      moving &&
      flourish.has(state) &&
      elapsed / duration >= TAIL
    ) {
""", """    if (
      duration &&
      moving &&
      ((flourish.has(state) && elapsed / duration >= TAIL) ||
        // rin A2: and the put-away flourishes from their first frame.
        state === "Katana_Flourish" ||
        state === "Sov_Flourish")
    ) {
"""),
])
