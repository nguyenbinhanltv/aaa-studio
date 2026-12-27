import { t } from "../../lang";
import type { IconName } from "../../ui/icons";
import { type NodeId, type Review, type Status, type Wizard } from "./types";

export const names: Record<NodeId, string> = {
  ideation: t("Ideation"),
  preview: t("Preview assets"),
  body: t("Body"),
  head: t("Head"),
  hair: t("Hair"),
  clothing: t("Clothing"),
  fitting: t("Final fitting"),
  result: t("Final result"),
};
export const icons: Record<NodeId, IconName> = {
  ideation: "sparkles", preview: "image", body: "inPlace", head: "user",
  hair: "pencil", clothing: "shirt", fitting: "sliders", result: "check",
};
export const status: Record<Status, string> = {
  locked: t("Locked"), ready: t("Ready"), queued: t("Queued"), waiting: t("Waiting"),
  working: t("In progress"), inactive: t("No recent report"), review: t("For review"),
  rejected: t("Sent back"), paused: t("Paused"), error: t("Error"), overdue: t("Overdue"),
  stale: t("Needs review"), approved: t("Approved"), done: t("Finished"),
};
export function need(r: Review) {
  if (r.lost) return t("A file is missing or damaged. Restore it or take the comparison again.");
  if (r.needs.length) return t("Approve {parts} first.", { parts: r.needs.map((id) => names[id]).join(", ") });
  if (r.bind) return t("You can plan this part now. Approve {name} before attaching it.", { name: names[r.bind] });
  return "";
}
export function guide(w: Wizard, r: Review) {
  const why = need(r);
  if (why) return why;
  if (w.paused) return t("The Wizard is paused. A job already handed to the agent can still finish.");
  if (r.status === "done" && w.reviewedVersion) return t("Version {n} matches the approved VRM. Open it in Character or Animation.", { n: w.reviewedVersion });
  if (r.status === "stale" && r.id === "head") return t("The head mesh, texture or reference has changed. Check it again before approving the hair.");
  if (r.status === "stale" && r.id === "body") return t("The body mesh, texture or reference has changed. Check it again before approving clothing.");
  switch (r.id) {
    case "ideation": return t("Choose the source picture and describe what must stay the same.");
    case "preview": return t("Check the head with hair and the clothed body from all four sides. {images}/8 views and {guides}/3 fitting guides.", { images: w.images, guides: w.guides });
    case "body": return t("Check the silhouette, shoulders, hands and feet against the body views.");
    case "head": return t("Check the face, ears, profile and the join at the neck.");
    case "hair": return t("Check the hairline, volume and where the hair meets the approved head.");
    case "clothing": return t("Check the seams, layers and clearance around the arms and legs.");
    case "fitting": return w.guides < 3 ? t("Add the front, right and back guides before approving the fit.") : t("Check proportions, joins, materials and clipping before rigging.");
    case "result": return t("Try the rig, expressions, gaze and motion. Check the author and rights before finishing.");
  }
}
