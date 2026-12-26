import { t } from "../../lang";
import { button } from "../../ui/button";
import { dialog } from "../../ui/dialog";
import { h } from "../../ui/dom";
import { checkbox } from "../../ui/toggle";
import { parts, type Wizard } from "./types";
import { names, status } from "./words";

// These checks require an artist. They are local to this one confirmation and start empty each time.
export function confirmChecks(id: "fitting" | "result") {
  return new Promise<boolean>(resolve => {
    const labels = id === "fitting"
      ? [t("Proportions match the three guides."), t("The head, hair and clothing meet cleanly."), t("Materials look right from every side."), t("No unwanted gaps or intersections are visible.")]
      : [t("The rig bends correctly in motion."), t("Expressions and gaze work on the body."), t("Hair and clothing move as intended."), t("The author and usage rights are correct.")];
    let agreed = false;
    const accept = button({ disabled: true, attrs: { data: { act: "wizard-confirm" } }, onClick: () => {
      if (!complete()) return;
      agreed = true;
      d.close();
    } }, t("Approve"));
    const boxes = labels.map(label => checkbox({ label, onChange: () => { accept.disabled = !complete(); } }));
    const complete = () => boxes.every(b => b.checked() === "true");
    const heading = t("Approve {name}?", { name: names[id] });
    const d = dialog({ title: heading, name: "wizard-checks",
      description: id === "fitting" ? t("Check the assembly before rigging.") : t("Approving the test leaves the character in Test run. Finish saves the reviewed version."),
      body: boxes.map((box, i) => h("label", { class: "flex items-center gap-3 text-sm" }, box.root, labels[i])),
      footer: [button({ variant: "outline", onClick: () => d.close() }, t("Cancel")), accept],
      onClose: () => resolve(agreed) });
    d.open();
  });
}

/** The same four links take the user directly back to the part that needs work. */
export function fittingLinks(w: Wizard, result: boolean) {
  const ids = result ? [...parts, "fitting" as const] : parts;
  return h("div", { class: "flex flex-col gap-1", data: { hook: "wizard-fitting" } },
    h("strong", { class: "text-sm font-medium" }, t("{n}/4 parts approved", { n: w.count })),
    ids.map(id => button({ variant: "outline", cmd: "wizard.node", args: id, size: "sm", attrs: { class: "justify-between", data: { wizardReturn: id } } },
      names[id], h("span", { class: "text-xs text-dim" }, status[w.nodes[id].status]))));
}

export function finishTools(w: Wizard, off: boolean) {
  const row = h("div", { class: "wz-actions" });
  const root = h("div", { class: "wz-detail", data: { hook: "wizard-finish" } });
  const note = (text: string) => root.append(h("p", { class: "text-sm text-dim" }, text));
  if (w.finished && w.nodes.result.approved) return root;
  if (w.step === "proportion") note(t("Request the rig on the fitted model. Check its joints before requesting expressions."));
  else if (w.step === "rig") note(t("Test the rig and request expressions on this model."));
  else if (w.step === "expressions") note(w.integrated
    ? t("Test the expressions, then continue to Test run.")
    : t("Integrate the expressions with the rig before Test run."));
  else if (!w.hasAuthor) note(t("Add the author in VRM details before capturing the final result."));
  else if (!w.nodes.result.ready) note(t("A current integrated model is required. Go back to Expressions to update the test model."));
  else if (w.nodes.result.approved) note(t("The review is complete. Finish to keep this VRM in the project."));
  if (w.step === "review") row.append(button({ cmd: "ui.show", args: "tab:vrm", size: "sm", variant: "outline" }, t("VRM details")));
  if (w.nodes.result.approved && !w.finished) row.append(button({ cmd: "avatar.finish", disabled: off, size: "sm" }, t("Finish")));
  root.append(row);
  return root;
}
