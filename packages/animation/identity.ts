import type { Body } from "./body";
import { HUMANS, SIDES } from "./human";

/** Local invalidation only. File permissions, provenance and integrity checks do not depend on this value. */
export function revisionOf(data: string | Uint8Array) {
  const text = typeof data === "string";
  let a = 0x811c9dc5, b = 0x6d2b79f5;
  for (let i = 0; i < data.length; i++) {
    const x = text ? data.charCodeAt(i) : data[i];
    a = Math.imul(a ^ x, 0x01000193);
    b = Math.imul(b ^ (x + i), 0x85ebca6b);
  }
  return [a, b].map((h) => (h >>> 0).toString(16).padStart(8, "0")).join("");
}

/** Include bind axes, lengths, floor contacts and arm clearance. Ignore a change of scene or camera. */
export function rigOfEdit(body: Body) {
  const rounded = (x: number) => Math.round(x * 1e5);
  return revisionOf(JSON.stringify([
    rounded(body.room), rounded(body.k),
    ...HUMANS.filter((b) => body.at.has(b)).map((b) => [
      b, body.up.get(b), ...body.at.get(b)!.toArray().map(rounded), ...body.rest.get(b)!.toArray().map(rounded),
      ...(body.tpose.get(b)?.toArray() ?? []).map(rounded),
    ]),
    ...SIDES.map((s) => body.soles[s].map(({ at }) => at.toArray().map(rounded))),
  ]));
}
