# Agents: a Studio on a server

A hosted Studio has people in it, each with an account. There the same tools stand at `https://<the site>/mcp`. The site studio3d.alandev.io.vn is such a Studio since 2026-12-24. [Start](../agents.md)

- **Which is which:** with both connected, `aaa-studio` is this computer and `aaa-studio-online` the server. The same project can be in both and differ. Say in your answer which one you changed. A whole project goes from the one to the other with two tools, [there](online.md) and [back](back.md).
- **Connecting** is the person's, once: they give you the address, their browser opens, they sign in, and they choose the projects you see and whether you may edit. Their page **Programs and keys** has the commands for Claude Code and Codex.
- **Not there:** pictures, the open window, the inbox, the Character workshop, and the commands on these pages. `add_model` is another one there: it [sends a file from the computer you work on](models.md#into-a-project-online). Give the link that `describe_item` and `list_notes` have.
- **A motion there** comes from the library or is [a text](poses.md). A file the user opens themselves, on the page **Motion library**. You cannot look at what you wrote there: write it on this computer when you can, else say in your answer that nobody has seen it yet.
- **To change something** three things have to be so: the person let you edit, their account has Premium, and the project is open to agents, as on this computer. Else you are not offered those tools, or they refuse. `studio_start` and each refusal say which is missing and where the person switches it on. Tell them that, and what should change.
- **The calls of a day are counted,** 300 or 5,000 by the person's plan. A refusal says when it goes on; do not try again before.
- **A script of the user's own** takes a key from the same page, for [the calls marked **hosted**](../../reference/http-api.md#which-call-does-what) at `/api/v1`. Never ask for a key in the conversation, and never write one into a file of the project.
