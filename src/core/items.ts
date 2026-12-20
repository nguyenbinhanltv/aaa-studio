// Studio v2 G9b: the item sets a page loads, chosen once at start-up from its address. Xiao, the Tacet Construct, the
// Torii arena and the effect pools are always there; Rin (her model, motion data and effects) and Suhsin (her two GLBs)
// load only when the item the page opens on needs them. `?item=rin`, a cutscene (`s:*`) and Rin's weapon `w:eclipse`
// need Rin; Qingxiao, her weapons, the construct, HIYUKI, Tuyết Ly and a model opened from this machine need neither
// (HIYUKI's GLB and Tuyết Ly's VRM load the first time each is chosen, src/studio/avatar.ts and xueli.ts); Suhsin and
// her colossal form need her. No `?item` (so also `?qa` and `?teamQA` without one), or an item this table does not
// know (`skill:*`), loads both, as every page did before G9b. `?boss=fox` adds Suhsin. Nothing here reads
// localStorage: a test hook gets the same set every time. Choosing an item outside the set never reloads the page:
// src/studio/studio.ts refuses it with a link that opens the page on it (G9c will load it in the page instead).
export type ItemSet = { rin: boolean; fox: boolean };

const FULL: ItemSet = { rin: true, fox: true };
/** Items that need Rin: her own, the four boss cutscenes (her choreography) and her weapon on the stand. */
const RIN = (id: string) => id === "rin" || id === "w:eclipse" || id.startsWith("s:");
/** Items that need Suhsin. */
const FOX = ["suhsin", "colossus"];
/** Items that need neither: Qingxiao and her two weapons (plan D1), the construct, the two VRM characters
 *  (src/studio/avatar.ts AVATAR.id, src/studio/xueli.ts XUELI.id) and models opened from this machine. */
const ALONE = ["qing", "w:jian", "w:heaven", "tacet", "hiyuki", "xueli"];

/** What the item needs; an item the table does not know needs everything. */
export function needs(item: string): ItemSet {
  if (RIN(item)) return { rin: true, fox: false };
  if (FOX.includes(item)) return { rin: false, fox: true };
  if (ALONE.includes(item) || item.startsWith("local:")) return { rin: false, fox: false };
  return { ...FULL };
}

/** The set a page loads, from its address: the item it opens on and `?boss=fox`. */
export function startSet(query: URLSearchParams): { item: string | null; set: ItemSet } {
  const item = query.get("item") || null;
  const set = item ? needs(item) : { ...FULL };
  if (query.get("boss") === "fox") set.fox = true;
  return { item, set };
}

/** Whether a page that loaded `set` can show `item`. */
export const covers = (set: ItemSet, item: string) => {
  const n = needs(item);
  return (!n.rin || set.rin) && (!n.fox || set.fox);
};
