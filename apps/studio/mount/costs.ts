// The buttons of Hiệu năng that measure the item's moves; taken out of apps/studio/studio.ts (U4.2).
import { t, tn } from "../lang";
import type { studioPerf } from "../perf";
import { toast } from "../toast";
import { offWhy } from "../ui/button";
import { history } from "../ui/history";
import { icon } from "../ui/icons";
import { lockWhileBusy } from "../ui/progress";
import { effect, type Read } from "../ui/store";
import { startTask } from "../ui/tasks";
import type { Moves } from "./moves";

export function moveCosts(o: {
  perf: ReturnType<typeof studioPerf>;
  moves: Pick<Moves, "of" | "once" | "run">;
  /** The id of the item on stage. */
  onStage: Read<string>;
}) {
  const { perf, moves } = o;
  /** Every entry of the item in turn, each measured to its end; a task (n of N, "Dừng" stops after the move playing). */
  async function measureAll() {
    const list = moves.of();
    moves.once();
    const job = startTask(t("Measure all"), list.length);
    try {
      for (const f of list) {
        if (job.signal.aborted) break;
        await moves.run(f);
        job.step();
        if (!job.signal.aborted) await new Promise((r) => setTimeout(r, 250));
      }
    } finally {
      job.end();
    }
    return perf.costs.slice(0, job.done.peek()).reverse();
  }
  // UX7: no move, nothing to measure; Nhân vật plays none and shows the item's own cost instead (below).
  const noMoves = () => (moves.of().length ? undefined : t("This item has no fight moves to measure in turn"));
  let measuring = false;
  const measureButton = perf.button("perf.measureAll", t("Measure all"), t("Play every move of this item in turn and measure each"), () => {
    if (measuring) return;
    measuring = true;
    void measureAll().finally(() => (measuring = false));
  }, noMoves);
  measureButton.prepend(icon("play"));
  lockWhileBusy(measureButton);
  effect(() => {
    o.onStage();
    offWhy(measureButton, noMoves());
  });
  /** The buttons over the records, once So sánh is in: every button of the moves, hidden while the item's cost shows. */
  function records() {
    // At once, with Undo in the message, as every delete that can be taken back; the table belongs to no item.
    const clearCosts = perf.button("perf.clear", t("Clear"), t("Clear the measurements"), () => {
      const was = perf.costs;
      if (!was.length) return;
      perf.clear();
      const e = history.push({ label: t("Clear the measurements"), by: "workspace", undo: () => perf.restore(was), redo: () => perf.clear(was) });
      toast(tn("Cleared {n} measurement", "Cleared {n} measurements", was.length), { action: { label: t("Undo"), run: () => history.take(e) } });
    });
    const saveCosts = perf.button("perf.save", t("Download JSON"), t("Save the measurements as a JSON file"), () => perf.save());
    perf.onRecords(clearCosts, saveCosts);
    return [measureButton, clearCosts, saveCosts];
  }
  return { all: measureAll, records };
}
