// The chunk of the reference library (library.ts), for the grid and the test room of its cards (player.ts, rooms.ts) and for
// the search (apps/studio/mount/offers.ts). One part for them all: a stylesheet that did not come for one is missing for each.
import { part } from "../ui/chunks";

export const libraryChunk = part(() => import("./library"));
