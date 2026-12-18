// @ts-nocheck
// Ported unchanged from work/rin-kit04/vfxw/m4/ghosts.js (milestone 4 hybrid: V2 for S, C, J, OUT; E, P, IN hand-made).
// Milestone 4 hybrid (approved 17/12, "Ghép V2 với bản cũ"): V2 lifted into the world for S, C, J, OUT (and the JA hop);
// E, P and IN keep the hand-made shaders of vfx4 (they matched the video 1:1 and V2 has no shape there). Plus the approved
// character tricks that are part of the moves: Bán Ảnh's dark posed afterimages and Viền Lửa's black mirrored shadow,
// copied from vfx4/moves.js (same timing, colours and alpha).
import { MOVES as OLD } from "./moves-m4old";
// E, P and IN have no V2 data: work/rin-kit04/game/vfxdata.py leaves them out.
export const MOVES = {
  E: OLD.E,
  P: OLD.P,
  IN: OLD.IN,
  S(f, m, F) {
    const t = f - m.start;
    for (const [lag, a] of [[4, 0.22], [8, 0.15], [12, 0.09]]) {
      const w = F.sm(m.start + 1, m.start + 4, f) * (1 - F.sm(m.start + 10, m.start + 16, f));
      if (w > 0.01 && t - lag >= 0) F.ghost(f - lag, { color: [0.05, 0.02, 0.08], alpha: a * w });
    }
  },
  C(f, m, F) {
    const [, h2] = m.hits;
    const sh = F.sm(m.start + 2, m.start + 6, f) * (1 - F.sm(h2 + 6, h2 + 16, f));
    if (sh > 0.01) F.ghost(f, { mirror: true, offset: F.V(0, 0, 0).sub(F.sample("Socket_Ground_Center", f)).add(F.sample("Socket_Ground_Center", m.start)).setY(0), color: [0.02, 0.0, 0.03], alpha: 0.7 * sh });
  },
};
