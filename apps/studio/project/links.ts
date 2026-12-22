// One builder for every address of the open project (Studio U1.6): the error screen, a refused item's message, a
// copied link, the address bar (apps/studio/state.ts link) all go through it, so a link always names its project and
// never carries a one-time flag to another page. Old links keep working: the package page (/projects/<id>/) and
// /?project=<id> both stay as they are; the builder only adds what is missing.
import { activeProject } from "./storage";

/** Flags that act once, on the page that was opened with them: opening the project panel, showing a saved model. */
export const ONE_TIME = ["manage", "model"] as const;

/** The address of `params` on this page's path, for the open project: its own parameters first, then `project`. A
 *  one-time flag stays only when `params` names it. */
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
