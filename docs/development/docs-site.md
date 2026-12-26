# The docs site

`apps/docs` makes the public documentation at `/docs`: a site of plain files, built with Astro Starlight, in its own package with its own lock. Nothing of it is in the Studio's bundle. Why it is made this way: [the plan](../DOCS_PLAN.md).

## Commands

From the root of the repository:

```bash
npm --prefix apps/docs ci --ignore-scripts
npm run docs:dev
npm run docs:build
npm --prefix apps/docs run check
node tests/docs-site.mjs
```

`docs:dev` opens at `http://localhost:4321/docs` and follows your edits; search works only in a build. `docs:build` writes `work/docs-site`. `DOCS_OUT` names another folder, `AAA_SITE` the public address.

## Where a page comes from

| Pages | Source | Languages |
|---|---|---|
| Start, Modules, Asset pipeline, JSON contracts | Written by hand: `apps/docs/src/content/docs/<slug>.mdx`, Vietnamese in the same place under `vi/` | English and Vietnamese |
| Reference | Copied out of `docs/` by `apps/docs/sync.mjs` before every build. Never edit the copies: Git ignores them | English |
| Every control | `docs/studio/guide.md`, cut at its `## ` headings | English |
| Field tables | `<Fields of="project" />` reads `apps/docs/src/schemas/project.schema.json`; the Vietnamese words are in `apps/docs/src/schemas-vi.json` | English and Vietnamese |
| Project API | `apps/docs/project-api.mjs` makes it from the types and comments of `packages/project-api`. `API` in `apps/docs/nav.mjs` says which file goes on which page | English |
| Pictures of screens | `<Shot of="animation" alt="…" />` takes it from `apps/docs/media`, in the page's language and theme: `apps/docs/src/shots.ts`. They show Studio Demo, and the text beside one that shows its content says so | English and Vietnamese |
| The picture of a shared link | `node apps/docs/share.mjs` writes `apps/docs/public/share-<en\|vi>.jpg` | English and Vietnamese |
| `/docs/llms.txt`, `/docs/llms-small.txt`, `/docs/llms-full.txt`, and each page with `.md` behind its address | Made from the same pages, `apps/docs/src/markdown.ts` | as the page |

`apps/docs/nav.mjs` is the side bar and the list of documents that are on the site. A document that is not named there stays off it, and a link to it goes to GitHub. The build stops when a heading of the guide has no page, a page has no description, or a schema and its Vietnamese words do not match.

## Writing a page

- **Front matter:** `title`, and `description` of 20 to 200 characters: one sentence that says what the reader gets. It stands under the title, in search results and in `llms.txt`.
- **Both languages in one change.** The Vietnamese page says the same as the English one, in its own words and with the same sections. A page without one is shown in English under `/docs/vi`.
- **Links** are addresses, not files: `/docs/pipeline/overview`, `/docs/vi/pipeline/overview#từ-nguồn-tới-bản-build`. A Vietnamese page links to Vietnamese pages; reference pages exist in English only and say "(tiếng Anh)" where it helps.
- **Components:** `Steps`, `CardGrid` and `LinkCard` from `@astrojs/starlight/components`, `Fields` and `Shot` from `apps/docs/src/components`, and the boxes `:::note`, `:::tip`, `:::caution`. The Markdown for agents knows these and no others: the build stops at any other.
- **Words of the Studio** are written as the screen has them, in bold: **Training room**, **Phòng tập**. The Vietnamese ones are in `apps/studio/lang/vi.json`. In `<Steps>` the bold is kept for these names: `node tools/test/docs.mjs` refuses one that the Studio does not show in the language of the page.
- **Facts come from the code.** Try a command before you write it down. Numbers that change (clips, files) belong to a script or stay out.
- **No model files and no private characters.** Pictures show HIYUKI only. When a screen has changed, its picture is taken again by a script of Studio Demo, `capture.mjs`: it needs that project and its private model. The version that writes to `apps/docs/media` was made here before the project left, and has to be brought to its repository first: `git show 59038545:projects/studio-demo/pipelines/docs-screens/capture.mjs`. Then make the shared ones:

  ```bash
  node apps/docs/share.mjs
  ```

- **No page needs Studio Demo.** The steps work in a project the reader makes, and a package in an example is `harbour`, the one [the Studio's tests run on](testing.md), with the character `keeper` and its clip `walk`. The pages that build a package up from nothing begin with less of it: one model, *crane.glb*. Where a workspace needs a package with code, the page says so and names Studio Demo on the site as one.

- Colours are greys. Emphasis is weight and space. The typeface is Geist and Geist Mono (SIL OFL 1.1, `LICENSES/geist.txt`), served from the site.

## How it is served

`tools/host-image.mjs` builds the site into the folder of the front page, so the public program (`apps/host/server.ts landing`) answers `/docs` and `k8s/ingress.yaml` sends it there, without the login. A page has one address, without a slash behind it. Text files are never kept by a cache, because Cloudflare would keep them too long. A deploy of the Studio is a deploy of the docs ([the hosted Studio](../operations/hosted.md)), and `node tools/host-check.mjs https://studio.example` looks at both.

## What the test looks at

`node tests/docs-site.mjs` builds the site and serves it with the program of the server (`apps/host/server.ts`). `links` alone takes seconds: every link and anchor in both languages, the pairs of pages, the texts for agents. `page` uses Chrome: widths from 320 to 1920, light and dark, search in both languages, the keyboard, axe.

`node tests/docs-site.mjs outside` asks the pages of other sites that ours link to. The network decides its answer, so no gate runs it: GitHub does on Mondays (`.github/workflows/docs-links.yml`), and a red run names the page that is gone.

`node tests/docs-contracts.mjs` holds the JSON Schemas against the code that reads the same files.

To see what a change does to the look, compare your build with the live site or with an older build. It lists the pages that differ and marks the parts in red, in `work/docs-look`:

```bash
npm run docs:build
node tools/test/docs-look.mjs https://studio.example
```
