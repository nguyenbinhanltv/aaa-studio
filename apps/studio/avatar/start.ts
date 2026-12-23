// Xưởng nhân vật with no character yet (UX8, docs/planning/studio-redesign.md): the two ways to begin, as cards on the
// viewport, and the whole road in the Bước pane, so a first character can be made without the guide. The viewport is
// the one place that says there is no character; the browser shows only its count.
import { t } from "../lang";
import { BESIDE_LIST } from "../ui/bits";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { icon, type IconName } from "../ui/icons";
import { STEPS } from "./steps";

/** Who does what on each step, one line each (STEPS says the same at more length once a character is open). */
const ROAD: Record<string, string> = {
  source: t("You give one picture. The agent draws 8 images from it."),
  images: t("You approve the images. The agent builds the head and body meshes."),
  candidates: t("You turn the meshes round. The agent paints the textures and joins them."),
  proportion: t("You set the size of the head and body. The agent adds the bones."),
  rig: t("You try the joints and springs. The agent makes the expressions."),
  expressions: t("You look at each expression."),
  review: t("You let the character walk, then press Finish."),
};

const card = (cmd: string, name: IconName, title: string, text: string, key: string) =>
  button(
    {
      variant: "bare",
      cmd,
      attrs: {
        class:
          "group flex min-w-0 cursor-pointer flex-col items-start gap-3 rounded-2xl border border-line bg-panel p-6 text-left font-sans text-sm whitespace-normal text-dim shadow-float transition-colors duration-150 hover:border-accent hover:bg-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        title: `${title} (${key})`,
      },
    },
    h("span", { class: "grid size-12 place-items-center rounded-pill bg-tint text-accent group-hover:bg-panel [&_svg]:size-5", "aria-hidden": "true" }, icon(name)),
    h("strong", { class: "text-lg font-semibold text-fg" }, title),
    h("span", null, text),
  );

/** The viewport's start: what is missing, and a card for each way to begin. */
export const startCards = () =>
  h(
    "section",
    { class: "av-start pointer-events-none absolute inset-0 @container grid place-items-center overflow-auto p-6 " + BESIDE_LIST, "aria-label": t("Start"), hidden: true, data: { ui: "avatar-start" } },
    h(
      "div",
      { class: "pointer-events-auto flex w-full max-w-[640px] flex-col gap-4 rounded-2xl bg-ground p-6 font-sans shadow-float" },
      h("h2", { class: "m-0 text-xl font-semibold text-fg" }, t("No characters yet")),
      h(
        "div",
        { class: "grid grid-cols-1 gap-4 @min-[520px]:grid-cols-2" },
        card("avatar.create", "image", t("Make a new character"), t("Start from one drawing. The agent does the heavy work, you approve each step."), "Shift+N"),
        card("avatar.import", "folder", t("Import a .charakit file"), t("Go on with a character that was exported to a file."), "Shift+I"),
      ),
    ),
  );

/** The Bước pane's road: the seven steps, and what "agent" means here. */
export const road = () =>
  h(
    "section",
    { data: { hook: "avatar-road" }, class: "av-road flex flex-col gap-4 font-sans", "aria-label": t("The seven steps to make a character"), hidden: true },
    h("h3", { class: "m-0 text-md font-semibold text-fg" }, t("The seven steps to make a character")),
    h(
      "ol",
      { class: "m-0 flex list-none flex-col gap-3 p-0" },
      STEPS.filter((s) => s.n).map((s) =>
        h(
          "li",
          { class: "flex gap-3" },
          h("span", { class: "grid size-6 flex-none place-items-center rounded-pill bg-inset text-xs font-semibold text-fg", "aria-hidden": "true" }, String(s.n)),
          h("span", { class: "flex min-w-0 flex-col text-xs text-dim" }, h("strong", { class: "text-sm font-medium text-fg" }, s.label), ROAD[s.id]),
        ),
      ),
    ),
    h("p", { class: "m-0 rounded-lg bg-inset p-3 text-xs text-dim" }, t("The agent is your own Claude Code or Codex session. The Studio writes the request; you copy it and paste it there.")),
  );
