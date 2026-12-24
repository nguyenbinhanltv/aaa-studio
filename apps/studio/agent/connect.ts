// How an agent gets to the Studio's tools: the one place in the interface with these words (docs/studio/ask-an-agent.md has
// them for the documents). On this computer one command for each program, on a hosted Studio its page Programs and keys.
import { t } from "../lang";
import { inAccount } from "../project/session";
import { toast } from "../toast";
import { button } from "../ui/button";
import { commands, type Command } from "../ui/commands";
import { h } from "../ui/dom";
import { offer } from "../ui/palette";
import { copyText } from "./window";

/** Run in the folder of the repository; `$PWD` is that folder. */
const PROGRAMS = {
  claude: ["Claude Code", 'claude mcp add --scope user aaa-studio -- node "$PWD/apps/mcp/index.mjs"'],
  codex: ["Codex", 'codex mcp add aaa-studio -- node "$PWD/apps/mcp/index.mjs"'],
} as const;
type Program = keyof typeof PROGRAMS;
const ALL = Object.entries(PROGRAMS) as [Program, (typeof PROGRAMS)[Program]][];

/** The command, once for the page: the panel Assets stands on the page of the projects too, without a Studio around it. */
export function connectCommand() {
  if (commands.has("agent.connect")) return;
  offer("agent.connect", () => ALL.map(([args, [name]]) => ({ args, label: name })));
  const command: Command = {
    id: "agent.connect",
    title: t("Copy the command that connects an agent"),
    group: t("Agents"),
    enabled: () => !inAccount(),
    why: () => t("here the page Programs and keys connects an agent"),
    async run(program) {
      const line = PROGRAMS[program as Program]?.[1];
      if (!line) return;
      const ok = await copyText(line);
      toast(ok ? t("The command is copied. Paste it into a terminal, in the folder of this repository.") : t("It could not be copied to the clipboard. The command: {command}", { command: line }));
      return line;
    },
  };
  commands.add(command);
}

/** The words, folded under "How to connect an agent". */
export function connectFold() {
  connectCommand();
  const say = (text: string) => h("p", { class: "m-0 text-xs text-dim" }, text);
  return h(
    "details",
    { class: "text-sm", data: { fold: "connect" } },
    h("summary", { class: "-mx-1 min-h-6 w-fit cursor-pointer rounded-sm px-1 text-fg hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus" }, t("How to connect an agent")),
    h(
      "div",
      { class: "mt-2 grid gap-2" },
      ...(inAccount()
        ? [
            say(t("Claude Code, Codex and your own scripts are connected on the page Programs and keys. There you choose the projects and whether they may edit.")),
            h("a", { class: "w-fit rounded-sm text-xs text-fg underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus", href: "/programs", target: "_blank", rel: "noopener" }, t("Open the page Programs and keys")),
          ]
        : [
            say(t("Once for each program: run its command in a terminal, in the folder of this repository.")),
            ...ALL.map(([id, [name, command]]) =>
              h(
                "div",
                { class: "grid gap-1", data: { connect: id } },
                h(
                  "div",
                  { class: "flex items-center justify-between gap-2" },
                  h("span", { class: "text-xs font-medium text-fg" }, name),
                  button({ variant: "outline", size: "sm", cmd: "agent.connect", args: id, label: t("Copy the command for {program}", { program: name }) }, t("Copy", "button")),
                ),
                h("code", { class: "rounded-lg bg-inset px-2 py-1 font-mono text-xs wrap-anywhere text-fg select-all", translate: "no" }, command),
              ),
            ),
            say(t("Then start a new conversation: one that is already running does not see the Studio.")),
          ]),
    ),
  );
}
