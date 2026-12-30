// One builder for every address of the open project (Studio U1.6): the error screen, a refused item's message, a
// copied link, the address bar (apps/studio/state.ts link) all go through it, so a link always names its project and
// never carries a one-time flag to another page. Old links keep working: the package page (/projects/<id>/) and
// /?project=<id> both stay as they are; the builder only adds what is missing.
import { activeProject } from "./storage";

/** The parameters, besides a link's own (apps/studio/state.ts), that describe the page and stay in its address and in
 *  every link made from it (U1.6): the project; the bare fight's test pages (`qa`, `teamQA`, `rate`); the workshop's
 *  in-browser mock (`avatars=mock`); the Iai audition's mode (`iai`); the fitting copy of the katana (`equip`); the stage drawn also
 *  while a page covers it (`cover=0`, packages/renderer/covered.ts), and the local authoring switches. Any
 *  other parameter is read as the page opens and then dropped: the one-time flags `manage` (open Dự án), `model` (show
 *  a saved model, `version` an older version of it) and `practice` (enter the Phòng tập) act once, on the page that was opened with them. */
export const KEPT = ["project", "qa", "teamQA", "rate", "avatars", "iai", "equip", "cover", "motionEdit", "motionSprings", "actorLook", "partStudy", "correctives", "materialCompare", "motionStats"] as const;

/** The address of `params` on this page's path, for the open project: its own parameters first, then `project`.
 *  Only what `params` names goes in (a one-time flag too, when it is named). */
export function projectLink(params: Record<string, string | number | undefined> | URLSearchParams = {}): string {
  const q = new URLSearchParams();
  const given = params instanceof URLSearchParams ? [...params] : Object.entries(params);
  for (const [k, v] of given) if (v !== undefined && k !== "project") q.set(k, String(v));
  // After what the link is about, where the old links had it.
  const project = activeProject();
  if (project) q.set("project", project);
  const text = q.toString().replace(/%2C/g, ",").replace(/%3A/g, ":");
  return location.origin + location.pathname + (text ? "?" + text : "");
}
