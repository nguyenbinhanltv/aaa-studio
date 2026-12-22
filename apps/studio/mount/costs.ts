// The buttons of Hiệu năng that measure the item's moves; taken out of apps/studio/studio.ts (U4.2).
import type { studioPerf } from "../perf";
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
    const t = startTask("Đo tất cả", list.length);
    try {
      for (const f of list) {
        if (t.signal.aborted) break;
        await moves.run(f);
        t.step();
        if (!t.signal.aborted) await new Promise((r) => setTimeout(r, 250));
      }
    } finally {
      t.end();
    }
    return perf.costs.slice(0, t.done.peek()).reverse();
  }
  let measuring = false;
  const measureButton = perf.button("perf.measureAll", "Đo tất cả", "Phát lần lượt mọi chiêu của mục này và đo từng chiêu", () => {
    if (measuring) return;
    measuring = true;
    void measureAll().finally(() => (measuring = false));
  }, true);
  measureButton.prepend(icon("play"));
  lockWhileBusy(measureButton);
  // UX7: no move, nothing to measure; Nhân vật plays none and shows the item's own cost instead (below).
  effect(() => {
    o.onStage();
    measureButton.disabled = !moves.of().length;
  });
  /** The buttons over the records, once So sánh is in: every button of the moves, hidden while the item's cost shows. */
  function records() {
    const clearCosts = perf.button("perf.clear", "Xóa", "Xóa bảng số đo", () => perf.clear());
    const saveCosts = perf.button("perf.save", "Tải JSON", "Lưu bảng số đo thành file JSON", () => perf.save());
    perf.onRecords(clearCosts, saveCosts);
    return [measureButton, clearCosts, saveCosts];
  }
  return { all: measureAll, records };
}
