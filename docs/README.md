# AAA Studio docs

**Start** · [Getting started](../README.md) · [Current state](overview/current-state.md) · [Roadmap](roadmap.md) · [Agent rules](../AGENTS.md)

Find pages by task. The [status](overview/current-state.md) records what is true now, the [roadmap](roadmap.md) records what comes next. Plans keep only open work; research is reference material. Each topic has one current page, written in English.

## Overview

- [AAA Studio status](overview/current-state.md)
- [Roadmap](roadmap.md)
- [Studio upgrade loop: rounds and modules](studio-loop-state.md)

## Architecture

- [AAA Studio architecture: folders, dependencies, startup, project data](architecture/overview.md)
- [Local architecture: SQLite, API, MCP and worker](architecture/local.md)
- [The HTTP API](reference/http-api.md): how to call, which call does what, and a page for each group of calls with examples that run; written by a script from the route table
- [MCP tools](reference/mcp-tools.md): what an agent can look at and change, tool by tool; written by a script from the server's lists

## Using the Studio

- [Studio user guide](studio/guide.md)
- [Asking an agent to work in the Studio](studio/ask-an-agent.md): connect once with one command, what to say, this computer or the server; the package for friends is in `plugins/`
- [Using the Studio as an agent](studio/agents.md): the start for an agent, which names one short page for each kind of work

## Content production

- [Models, motion and sound: files and tools](production/assets.md)
- [Effects](production/vfx.md)

## Guides that live with the code

Use these READMEs directly when you run a script. Edit them at the source of each pipeline. A package keeps its own beside its code.

- [AivisSpeech: voice takes](../pipelines/voice/aivis/README.md)

## Development

- Studio UX Loop for Claude Code · [15 prompts](../tools/studio/ux-loop/PROMPTS.md) · [Playbook](../tools/studio/ux-loop/PLAYBOOK.md) · [90 UX checks](../tools/studio/ux-loop/LENSES.md)
- [Coordinating work on the Studio](development/studio-agents.md): worktrees, one branch per task, the gate before merging, PRs into main
- [Studio testing](development/testing.md): the full gate, the browser test queue, a table of every test
- [The docs site](development/docs-site.md): how the public pages at `/docs` are written, built and checked
- [Studio interface hooks: `data-*` and `window.__studio`](development/studio-hooks.md)

## Decisions

- [Project organization and naming rules](decisions/organization.md): folder tree, documentation language, naming and history

## Operations

- [Data and ownership](operations/data.md): Git, AAA_HOME, production sources, file cleanup
- [The Studio on the server](operations/hosted.md): a new version, the nightly copy, going back
- [The data services of the hosted Studio](operations/hosted-data.md): PostgreSQL, SeaweedFS, the alarms, bringing data back
- [The local store](operations/local.md): API, admin page, MCP, worker, backups, on Windows and macOS
- [Verification and handoff](operations/verification.md): commands to run, reports, latest evidence

## Topic plans

- [Studio and package: who owns what, and what is open](planning/studio-demo.md)
- [Studio Demo leaves the source and stays online: plan](planning/demo-online.md)
- [Landing page: concept and plan](planning/landing.md)
- [Character workshop: turning Charakuru into a Studio feature](planning/charakuru.md)
- [Reviewing a character with the Wizard](planning/character-wizard.md)
- [Character sources: Tripo, Meshy and the agent-built route](planning/character-sources.md)
- [Testing speed: why the gate is slow and the plan](planning/testing.md)
- [Studio deep dive and upgrade plan](planning/studio-upgrade.md)
- [Studio interface redesign: light and dark](planning/studio-redesign.md)
- [Interface languages: English and Vietnamese](planning/languages.md)
- [Four features next: film, motion check, compare, timeline](planning/studio-next.md)
- [Motion library: poses, base motions, movesets](planning/motion-library.md)
- [Logo and icons, sketched with Codex](planning/logo.md)
- [Model library: pictures, versions, rights](planning/model-library.md)
- [Agent access: documents, API and MCP](planning/agent-access.md)
- [A project goes online, through agents](planning/project-online.md)
- [VFX library: new sources](planning/vfx-library.md)
- [Landing page: one stroke, drawn live](planning/landing.md)
- [What the Studio takes from humanoit: plan](planning/humanoit.md)
- [Deploying to the k3s cluster: plan](planning/deploy.md)
- [Being found: search engines and AI answers](planning/seo.md)
- [The public docs site at `/docs`: plan, in Vietnamese](DOCS_PLAN.md)
- [The hosted Studio for friends: accounts, plans, API and MCP](planning/hosted-accounts.md)
- [Cloud · On hold](planning/cloud.md)

## Research

- [Spine 4.1 · reference notes](research/spine.md)
- [humanoit, taken apart](research/humanoit.md)
- [Startup and workspace review](research/studio-audit.md)
- [Feasibility of moving to WebGPU](research/webgpu.md)
- [Studio feature deep dive: findings per feature](research/studio-features.md)
- [VFX sources: Eteru and 00GameDevs, taken apart](research/vfx-sources.md)
- [Eteru, pack by pack](research/eteru-packs.md)
