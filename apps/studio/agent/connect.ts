// How an agent gets to the Studio's tools: the one place in the interface with these words (docs/studio/ask-an-agent.md has
// them for the documents). On this computer one command, on a hosted Studio its pages: the commands on
// /agents (apps/host/agents.html, there when the build knows its address), the projects and rights on Programs and keys.
import { t } from "../lang";
import { langNow } from "../lang/setting";
import { inAccount } from "../project/session";
import { toast } from "../toast";
import { button } from "../ui/button";
import { commands, type Command } from "../ui/commands";
import { h } from "../ui/dom";
import { copyText } from "./window";

/** Run in the folder of the repository: it connects Claude Code and Codex, whichever are on this computer. */
const COMMAND = "node tools/studio/connect.mjs";

/** The command, once for the page: the panel Assets stands on the page of the projects too, without a Studio around it. */
export function connectCommand() {
  if (commands.has("agent.connect")) return;
  const command: Command = {
    id: "agent.connect",
    title: t("Copy the command that connects an agent"),
    group: t("Agents"),
    enabled: () => !inAccount(),
    why: () => t("here the page Programs and keys connects an agent"),
    async run() {
      const ok = await copyText(COMMAND);
      toast(ok ? t("The command is copied. Paste it into a terminal, in the folder of this repository.") : t("It could not be copied to the clipboard. The command: {command}", { command: COMMAND }));
      return COMMAND;
    },
  };
  commands.add(command);
}

/** The words, folded under "How to connect an agent". */
export function connectFold() {
  connectCommand();
  const say = (text: string) => h("p", { class: "m-0 text-xs text-dim" }, text);
  const page = (href: string, text: string) =>
    h("a", { class: "w-fit rounded-sm text-xs text-fg underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus", href, target: "_blank", rel: "noopener" }, text);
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
            h("div", { class: "flex flex-wrap gap-x-4 gap-y-2" }, page(langNow() === "vi" ? "/vi/agents" : "/agents", t("How to connect, step by step")), page("/programs", t("Open the page Programs and keys"))),
          ]
        : [
            say(t("Once: run this command in a terminal, in the folder of this repository. It connects Claude Code and Codex, whichever are on this computer.")),
            h(
              "div",
              { class: "flex items-center gap-2" },
              h("code", { class: "min-w-0 flex-1 rounded-lg bg-inset px-2 py-1 font-mono text-xs wrap-anywhere text-fg select-all", translate: "no" }, COMMAND),
              button({ variant: "outline", size: "sm", cmd: "agent.connect", label: t("Copy the command that connects an agent") }, t("Copy", "button")),
            ),
            say(t("Then start a new conversation: one that is already running does not see the Studio.")),
          ]),
    ),
  );
}
