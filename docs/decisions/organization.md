# Project organization rules

**In force** · 2026-12-21

## Folder tree

- The root holds only two documents: README and AGENTS. There is no `src/` any more.
- Applications live in `apps`: the interface in `apps/studio`, the API in `apps/api`, the stdio adapter in `apps/mcp`, the worker in `apps/worker`. The backend shares one store and one writing process.
- Shared modules live in `packages` (core, renderer, animation, audio, vfx, runtime) and are imported by internal paths.
- The content of a project belongs to its package in `projects`, and a package may live in a repository of its own, as Studio Demo will ([plan](../planning/demo-online.md)). Only files with a known source are registered in the catalog. Never create a project by scanning folders. Outside game data goes through a profile in `projects` and that game's importer.
- Shared production tools live in `pipelines`. Package-specific production tools live under the owning project in `pipelines` and share the modules they need with the project. The test gate, audits and development plugins live in `tools`; tests live in `tests`.
- Third-party code and assets stay unchanged in `vendor` and `LICENSES`. Shipped files live in `public`. What other people install into their agents' programs lives in `plugins`; its two catalogues are `.claude-plugin` and `.agents/plugins`, where the programs look.
- Builds, logs and local databases stay out of Git: build into `work/<name>`, the Studio store is in AAA_HOME. Models of 5 MB or more are not committed; they are rebuilt from their pipeline.

## Documentation

- The [docs index](../README.md) lists every document in `docs`. Each topic has one current page; update that page before creating a new topic.
- All project documentation is written in English (user, 2026-12-21): `docs`, the READMEs of pipelines, projects and integrations, LICENSES, skills (`.agents/skills`) and AGENTS. Chat with the user and the Studio's interface stay Vietnamese, so a doc quotes a UI label exactly as it appears on screen (in Vietnamese), with a short English gloss on first use when it helps. The UI glossary `.agents/skills/studio-ui/references/terms.md` stays Vietnamese because `check-ui.mjs` reads it.
- Documents state only what is true now. A finished plan becomes a guide or the current result, and the plan part is removed; history is in Git. Titles carry no round labels.
- Paths are written relative to the repo root. Paths outside the repo name the repo or drive. Planned work is described in words, never linked to files that do not exist yet.

## Naming and history

- Each feature has one default version. Never add version numbers or suffixes such as old, new, final, latest, copy or backup to a file name to keep history. Look up old content in Git.
- When a plan is finished, move the decisions, usage and acceptance criteria that are still needed into the canonical docs. When removing or merging a document, move its live links and open decisions first. Do not keep a plan archive in the repo.
- Keep identifiers with a technical meaning unchanged: protocol versions, migration order, revision numbers, move IDs, licensed model codes, library versions and pinned assets. The naming rules do not apply to them.

## Checks

Run `node tools/test/docs.mjs` and `node tools/test/layout.mjs` after every path change, or `npm run check:layout` (adds deadcode and catalog). `layout.mjs` rejects stray documents at the root, superseded root folders, names with version suffixes, duplicate documents, documents missing from the index, broken links and relative imports of missing files or old paths. Whoever changes the structure also fixes the callers and the tests.
