// How each of the 98 reference effects is framed (STUDIO_PLAN_V2.md loop V3), from the skill library's collection.mjs
// (`shots`) and gallery.mjs (`views` and its defaults), which leave HEAD in this loop.
// A shot: label, focal height (m), viewing distance (m), preview time (s), yaw and elevation (rad).
export type Shot = [label: string, height: number, distance: number, time: number, yaw?: number, pitch?: number];

const SHOTS: Record<string, Shot> = {
  "thousand-slashes": ["Thiên trảm", 2.1, 20, 1.27],
  "energy-blade-flying-slash": ["Phi kiếm", 2, 22, 1.1, 1.1],
  "five-thunder-lances": ["Ngũ lôi", 8, 48, 5.18],
  "watercolor-rose": ["Hồng hoa", 2, 12, 4],
  "stellar-explosion": ["Tinh bạo", 2.1, 18, 7.67],
  "dark-gravity-sphere": ["Hắc tinh", 4, 33, 2.4],
  "fire-god-sword": ["Hỏa thần kiếm", 15, 85, 6.54],
  "dark-lightning": ["Hắc lôi", 2, 13, 1.72],
  "dark-pillar-burst": ["Trụ hắc ám", 5, 36, 7],
  "lightning-fire-tornado": ["Lốc hỏa lôi", 3, 17, 4],
  "dark-annihilation-beam": ["Tia hủy diệt", 6, 46, 3.7, 0.67],
  "meteor-strike": ["Thiên thạch", 7, 67, 1.63],
  "hyperdimensional-meteor-arrow": ["Mưa sao", 5, 30, 4],
  "doomsday-meteor": ["Ngày tận thế", 64, 398, 10.6],
  "flame-magic-bolt": ["Hỏa tiễn", 1, 9, 1.2, 1.22],
  "colorful-big-explosion": ["Vỡ sắc", 1.5, 13, 0.6],
  "fireworks-bloom": ["Pháo hoa", 9, 43, 2.3],
};
// gallery.mjs `views`: [height, distance, time, yaw?] for effects that need another camera than the default.
const VIEWS: Record<string, [number, number, number, number?]> = {
  "comic-ink-arcs": [0, 4, 0.22],
  "impact-frame": [1.4, 7, 0.1],
  "impact-frame-2": [1.4, 7, 0.15],
  thunderstorm: [6, 38, 3],
  "rainbow-black-hole": [3, 26, 4],
  "arcane-arrow-rain": [4, 32, 3],
  "celestial-arrow-rain": [3, 26, 2],
  "starblade-cataclysm": [6, 46, 9],
  "energy-sword-wave": [1, 17, 0.5, 1.1],
  "interactive-ground-fog": [0, 27, 1.2],
  "sacred-relic-descent": [3, 19, 1.4],
  "anime-flame-shield": [2, 17, 1.3],
  "hellfire-pillar": [3, 26, 2],
};

/** The shot of one catalogue entry, as gallery.mjs fills it in. */
export function shotOf(e: { id: string; name: string; seconds: number; category: string }): Shot {
  const own = SHOTS[e.id];
  if (own) return own;
  const time = e.seconds >= 3 ? 1 : Math.min(0.5, e.seconds * 0.22);
  const view = VIEWS[e.id] ?? (e.id.startsWith("spell-indicator") ? [0, 16, 1.2, 0, 1.1] : [1, e.category === "beam" ? 13 : 11, time]);
  return [e.name, ...view] as Shot;
}
/** gallery.mjs `groups`: the categories in Vietnamese. */
export const GROUPS: Record<string, string> = {
  projectile: "Đạn",
  beam: "Tia",
  area: "Vùng",
  burst: "Bùng nổ",
  vortex: "Xoáy",
  smoke: "Khói",
  shield: "Khiên",
  portal: "Cổng",
  environment: "Môi trường",
  screen: "Màn hình",
};
