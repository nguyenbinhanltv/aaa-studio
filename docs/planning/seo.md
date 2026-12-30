# Being found: search engines (SEO) and AI answers (AEO)

The user asked for this plan on 2026-12-23 and approved it the same day. **Status: S1 is built (2026-12-23); S2 to S5 are open.**

It covers the public front page, `https://studio3d.alandev.io.vn/`. The Studio behind the login stays private and out of every index.

## What "found" means here

The Studio on that site is private, so a visitor cannot use it there. A visit is worth something when the person understands what AAA Studio is, then opens the GitHub repository, runs a copy, or gets in touch with its author. The plan is measured by that, not by the number of visits.

**The name does not help.** An "AAA studio" is what people call a large game company. A search for the name with "3D character editor browser" returned 20 other pages and not this one (checked 2026-12-23, results for the United States). People who do not know the project will find it by what it does, so the page has to say that in plain words.

## What was there before

Checked on the live site on 2026-12-23, before S1.

| # | Finding | Effect |
|---|---|---|
| 1 | Any address with a query goes to the sign-in page: `/?utm_source=chatgpt.com` and `/?fbclid=…` answer 302 to `/studio` (`landing()` in `apps/host/server.ts`) | Facebook and other services add such words to the links people click. Those visitors meet a login, not the front page |
| 2 | English and Vietnamese are on one address, and a script picks one | Both languages are in one HTML file under an English title; nothing tells a search engine that there is a Vietnamese page |
| 3 | The title is "AAA Studio" alone | It says nothing to someone who does not know the name |
| 4 | No canonical address, no language links, no sitemap (`/sitemap.xml` answers 403, the login), no picture or text for shared links | A shared link shows no picture |
| 5 | The headings are slogans ("Your move."). No sentence says what AAA Studio is, who it is for, what it opens or how to get it | Nothing to quote for a person's question, by a search engine or an assistant |
| 6 | 30 lines of the page have a picture with an empty `alt` | Right for screen readers where the name stands beside the picture, but image search learns little |
| 7 | Cloudflare puts its own rules before ours in `robots.txt`: it asks ChatGPT-User, Claude-User and Perplexity-User to stay away, next to the training crawlers | Assistants that respect it cannot open the page when a person asks about it. The search crawlers (Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot, PerplexityBot) are let in |
| 8 | A second page about the project, `alandev.io.vn/lab/aaa-studio/`, has a better title and is what the GitHub repository links to | Two pages compete, and neither sends people to the other as the main one |
| 9 | The repository was public without a licence of its own. Since 2026-12-24 it has one: AGPL-3.0 at first, Apache 2.0 since 2026-12-30 | The page may call the project open source |

Not measured yet: loading speed on a phone (Core Web Vitals), and how often anyone searches for these words.

## What the engines say

| Belief | What the source says |
|---|---|
| "AI answers need `llms.txt`, special markup or text cut into pieces" | Google: not needed, and Search does not use such files. Its AI features use the ordinary index, so ordinary SEO is the work ([guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)) |
| "FAQ markup gives a bigger result" | Google stopped showing it on 2026-05-07 ([updates](https://developers.google.com/search/updates)). Questions and answers are still worth writing, as text for people |
| "Software markup gives stars" | Only with a real rating or review ([rules](https://developers.google.com/search/docs/appearance/structured-data/software-app)). There is none, and none will be invented |
| "Blocking AI training hides the site from AI answers" | These are separate. Google-Extended does not affect Search or AI Overviews ([controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls)); ChatGPT's search uses OAI-SearchBot, training uses GPTBot ([crawlers](https://developers.openai.com/api/docs/bots)). Training can stay refused |
| "One address can serve two languages" | Google's examples give each language its own address. Each lists itself and the others, both ways, or the links are ignored ([language versions](https://developers.google.com/search/docs/specialty/international/localized-versions)) |

## Words to be found by

Chosen from what the Studio does and from who answers these searches today. Their volume is unknown until Search Console has data, so S5 checks this list.

| Page | Main words | Why |
|---|---|---|
| English | combat animation editor in the browser; three.js character and VFX editor; VRM animation editor | A search for the whole combination found tools that each do one part (Motion Clerk, CharacterStudio, vrm-dance), none that does all |
| Vietnamese | dựng chiêu thức game 3D; chỉnh hoạt ảnh nhân vật trên trình duyệt; công cụ three.js làm nhân vật | "Làm nhân vật 3D" alone belongs to CapCut, Canva and Meshy |

| | Title | Description |
|---|---|---|
| English | AAA Studio: 3D character and combat animation editor | Build 3D characters, check combat moves frame by frame and tune effects in the browser. Made with three.js. Run your own copy from GitHub. |
| Vietnamese | AAA Studio: làm nhân vật 3D và dựng chiêu trên trình duyệt | Làm nhân vật 3D, xem chiêu từng frame và chỉnh hiệu ứng ngay trên trình duyệt. Dựng bằng three.js. Tải từ GitHub về chạy trên máy bạn. |

The large headline ("Make characters. Build moves. Fight.") stays: it is the page's voice, and the title and the line under it carry the words.

## Rounds

| Round | Work | Done when |
|---|---|---|
| **S1 · Every visitor arrives** · done | Only the Studio's own links (`project`, `ws`, `item`, the two QA hooks and the one-time flags `practice`, `model`, `manage`) lead to `/studio`; anything else opens the front page. `/` is English, `/vi` Vietnamese, both made from the one `apps/landing/page.html`, each with only its own language in the file. The language button becomes a link and still sets the Studio's language; nobody is redirected by their browser's language, and only someone who chose Vietnamese here before gets it at `/`. Title, description, canonical address, language links with `x-default`, `/sitemap.xml`, `robots.txt` that names it | The three addresses of finding 1 behave; each language's HTML holds no text of the other; `host-check` still finds every private address closed; `landing`, `hosted` and the gate pass |
| **S2 · The page answers** | A short part "What is AAA Studio?" with two or three plain sentences, then five or six questions people ask: can I use it here, how do I run it, which files does it open, can it start from a drawing, what is it made with, may I use it in my game. Every answer checked against the [guide](../studio/guide.md). The page as [it is drawn now](landing.md) already says what the Studio is, what it opens and needs, its licence and the commands. It has no picture file, so whatever should be found must stand in words | Each answer stands alone when quoted; no number, claim or review that is not in the repository; both languages; the first screen unchanged; the page's accessibility checks pass |
| **S3 · A link that looks good** | The 1200 × 630 share picture, drawn by the front page's own scene ([logo, B5](logo.md#rounds)), its tags in both languages, `WebSite` and `SoftwareApplication` data without a rating | Previews show the picture and the right language; the markup has no errors in Google's rich results test |
| **S4 · The rest of the web agrees** | The README's first lines, the repository's description and its link say the same as the page; `alandev.io.vn/lab/aaa-studio/` links to the page as the project's home, and back | One description everywhere. The lab page is in another repository: a separate change |
| **S5 · Measure, then write** | A baseline on the day S1 to S3 are live, and again four weeks later: pages indexed, words shown, clicks, clicks to GitHub, phone speed. Then up to three guide pages, only for words that already bring people: a drawing to a moving character, a combat move frame by frame, running a copy | The two readings stand in this file; each new page answers one question with the Studio's own pictures |

S1 to S3 are one build and one deployment each, in this order. S4 can run beside them.

**Where S1 is:** `tools/front-page.ts` cuts `apps/landing/page.html` into the two pages and writes `robots.txt` and the sitemap; `opensStudio` in `tools/project-route.ts` tells a Studio link from any other; `apps/host/server.ts` serves them. The ingress decides what is public, so `/vi` and `/sitemap.xml` are `Exact` there, never `Prefix`. The page for agents, `/agents` and `/vi/agents`, follows the same rules since 2026-12-24: one language an address, each naming the other, both in the sitemap and allowed in `robots.txt`.

## Only the user can do

1. **Cloudflare** · done 2026-12-25, `robots.txt` lets the three assistants in: Security → Settings, filter Bot traffic, "AI Crawler and Agent access policies": set **Agent** to "Allow (do not block)", leave **Training** as it is ([where](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/)). It counts for the whole domain, so for `alandev.io.vn` and its other sites too.
2. **Google Search Console and Bing Webmaster Tools:** sign in, confirm the domain, send the sitemaps, `/sitemap.xml` and `/docs/sitemap-index.xml`. The one of the docs went to Google on 2026-12-25.
3. **A licence for the code** · done 2026-12-24 with AGPL-3.0; Apache 2.0 since 2026-12-30.
4. **Posting about it** where makers of browser games meet (the three.js forum has several such posts). Drafts can be written here; the user posts them.

## `llms.txt`

Google does not use it, and it is no work for search. The [docs site](../development/docs-site.md) has one for the agents that read the documentation: `/llms.txt` and `/docs/llms.txt` are the same file (the user asked for it, 2026-12-25).

## Not planned

- Paid links, invented reviews, pages written in bulk for search words, or comparisons with other tools that nobody has tested.
- Opening any part of the Studio to crawlers.
- Characters, effects or screenshots of a project on the page. It holds no picture file: all it shows is drawn by its own code ([decisions](../overview/current-state.md)).

No ranking or date is promised: the engines decide both.
