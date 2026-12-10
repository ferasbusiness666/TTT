# Next Steps

## The working list — do these one at a time, top to bottom
Compiled 2026-08-24 from a full read of the docs, all seven pages and the live
database. This is the ordered queue; the sections further down hold the detail
and the history. **M** = Claude can build it now, **F** = only Fero can do it,
**?** = needs a decision before anything can be built.

| # | Who | Item |
|---|-----|------|
| 1  | ✅ | **Library/gallery shows every post's cover** — done. Draws the newest posts of any type that have a cover, each linking to its own post. |
| 2  | ✅ | **Credit line for Fero** — done. A single quiet line under the founder cards, not a fifth card. |
| 3  | ✅ | **Founders section** — done. Now only Liya Tadele: Ije Ezedani was removed at Fero's request (2026-11-26) and the single card is centred. **No bios**: three invented people and four invented bios were removed and nothing was written to replace them. Send real bios and they go straight in. |
| 4  | ✅ | **Newsletter subscribe box** — done on all three pages that carry it (`index`, `category`, `404`). Two separate fakes that claimed "YOU'RE IN" without storing anything are gone. |
| 5  | ✅ | **"MORE FROM TTT"** — done. Newest posts minus the one being read, so an article no longer links to itself. |
| 6  | ⏸ | **ABOUT page — parked at Fero's request** until he supplies the copy. The footer link stays `href="#"` until then; it is the only dead link left on the site. |
| 7  | ✅ | **"Forgot password?"** — done, and no reset page needed: Fero's call was to point it at the administrator, so it is now a mailto. The Supabase redirect-URL step is no longer required. |
| 8  | ✅ | **"Remember me"** — done. Unticked keeps the session in sessionStorage so it dies with the browser. **One visual difference to confirm:** the box now renders ticked by default, which preserves today's behaviour; say if it should start unticked. |
| 9  | ✅ | **"Request a contributor account"** — done, pointed at the same contact address rather than left dead. Removing it outright is still an option. |
| 10 | ✅ | **"LOAD MORE STORIES"** — done. Real pagination, 24 a page; the button hides when the archive runs out. Also removed a 60-row cap that would have silently hidden posts past sixty. |
| 11 | ⚠️ | **Discord** — wired to `https://discord.gg/G8fC4aJtM`. **The invite expires 2026-09-18**, so the button breaks in a month unless it is reissued with no expiry. Also fixed: the homepage's own footer copy still had Instagram/TikTok/YouTube dead, which the earlier social fix missed. |
| 12 | ⏸ | **Invented numbers** — `VOL. 03 · NOV 2025` (masthead, footer), `40+ teen contributors` (login), `VOL. 03 — The Suburbia Issue` (category). **Parked at Fero's request** until the real contributor count is known. |
| 13 | F | **Publish real posts** — enough to fill the homepage sections (trending 7, rail 5, articles 6, gallery 8). |
| 14 | ✅ | **Demo cards retired (2026-12-03)** — the homepage is now filled with real posts before it leaves Cloudflare (`functions/_middleware.js`), and sections with too few posts hide. The demo markup stays in `index.html` only as the fallback if the database can't be reached. The VIDEOS & BLOGS rail is hidden until there are 2+ video posts. |
| 15 | M | **Look pass on real posts** — check they actually read well once published (raised alongside the trending-order fix). |
| 16 | F | **Staff accounts** — two exist: Feras Hania and **Liya Tadele (added 2026-10-09)**. Still to create: any contributors who should be able to post, in Supabase → Authentication → Users. The Add user dialog has no name field, so set `full_name` on the `profiles` row afterwards or the email address shows as the byline. |
| 17 | F | **Check the site on a real phone.** The mobile fixes were only ever verified in a simulated 390px browser. |
| 18 | F | **Decide the newsletter-sending approach** — Resend, or send manually. "Deferred" is a valid answer; it doesn't block launch. |
| 19 | ✅ | **Access rules re-confirmed** 2026-08-24 with the subscribe box wired. Anonymous callers can read published `posts`, `categories` and `post_media` and nothing else; **every table refuses a direct write**, including `subscribers`. The only public write path is the rate-limited `subscribe` RPC. |

Nothing security-related is open. Everything above is features, content or polish.

## Done — editor fixes (2026-10-09)
Quotes (red “ instead of the bar, Enter leaves the quote) plus all eight audit findings: clean pasting, UNPUBLISH/UPDATE on live posts, the phone + button and save status, clean bullet lists, the divider gap, no empty publishes, the leave-page warning, and TOPIC wording. Details are in `06-changelog.md`.

**Found while doing it, not fixed (outside what was asked):**
- ~~**Photo captions publish their placeholder.**~~ **Fixed the same day**, see `06-changelog.md`.
- ~~**The byline flashes "Liya G. Tadele" before the real name loads.**~~ Gone since the author-name box replaced that static text (2026-11-11).

## Done — author name per post (2026-11-11)
The "By …" line in the editor is now a box: leave it empty for the account's own name, or type someone else's to credit them (Liya posting a writer's piece). Stored in `posts.author_name`; every byline on the site uses it. Details in `06-changelog.md`.

## Cloudflare 2FA — Google 2FA done, Cloudflare's own declined for now
Fero couldn't enable Cloudflare 2FA: he signs in with **Google SSO**, so the account has no password, and the change-password form asks for an old one that never existed. Cloudflare's SSO docs give the way round — *"If a user does not have a password, they can use the forgot password method on the login page to create one"* — then Profile → Authentication → Two-Factor Authentication → Set up.

**Where it landed (2026-08-24): Fero enabled 2FA on the Google account and has declined Cloudflare's own for now.** That is a reasonable stopping point, not an outstanding task, and it should not be raised again unasked. While sign-in goes through Google, that Google account *is* the key to Cloudflare — so the factor that actually guards the login path he uses is in place. Cloudflare's own 2FA would add a second factor for someone who had already got into the Google account; the steps above are recorded for whenever he wants it.

## Done — Terms and Privacy pages (2026-09-05)
`terms.html` and `privacy.html`, both linked from the footer (in `assets/ttt.js` **and** `index.html`'s own copy) and added to `sitemap.xml`. Built entirely from existing components — shared chrome plus the article reading column — so no new design was invented.

**The privacy page describes what the site actually does, verified rather than assumed.** Loaded three pages as an anonymous reader and checked the browser afterwards: **zero cookies, zero localStorage, zero sessionStorage.** That is why the page can say there is no cookie banner because there is nothing to consent to — it is a real position, not boilerplate. Also disclosed honestly: the salted, two-day IP hash used for newsletter rate limiting, and that Google Fonts and jsDelivr both see a reader's network address (worth removing later by self-hosting the fonts).

**These are not legal advice and Claude is not a lawyer.** They are an honest, specific description of what TTT does with data, which is the hard part and the part most templates get wrong.

**Settled 2026-09-05: there is no entity, office or postal address, and that is fine.** TTT is an online community, not a registered company. Claude had flagged "decide a jurisdiction and legal entity" as a pre-launch task; that was overstated. A small non-commercial publication does not need one, and the pages already say plainly that TTT is not a company. The contact route is the email address, which is what a reader or a data request actually needs. **Nothing here is outstanding — do not re-raise it as a blocker.**

## Auto-publishing — planned, see `11-auto-publishing.md`
Written 2026-09-05. Its own document, covering only that system: what happens between pressing Publish and the story appearing in the right place, where each post type goes, what happens to the cover photo, and how the homepage should look while there are only a few posts.

**Headline finding: most of it already works.** No build or deploy is involved — every public page queries the database on load, so a published post is visible to the next visitor. The one thing standing in the way is `fillSection`'s all-or-nothing rule in `assets/ttt-posts.js`: a homepage section only switches to real posts once there are enough to fill *every* slot, and keeps the demo cards below that.

**The real design work** is what the trending grid does with fewer than seven posts — its cards are placed at explicit grid coordinates, so removing some leaves holes rather than a smaller grid. The document proposes two layout modes (explicit positions at 7+, auto-flow below) and asks Fero seven questions before anything is built.

**Nothing is built yet, deliberately.** Build order is in section 9 of that doc; the point of no return is deleting the demo cards, which needs Fero's explicit go-ahead and should come *after* real posts exist.
## Done — share previews rendered at the edge (2026-08-24)
`article.html` sets its title, description and `og:*` from the post once JavaScript runs. Google renders JavaScript, so search was fine — but **social crawlers do not run JS**, so every shared link previewed with the site-level title, the generic description and the default cover, whichever story it pointed at. That quietly defeated the per-post metadata work for the sharing path.

`functions/_middleware.js` now rewrites those tags at the edge with `HTMLRewriter`, before the HTML leaves Cloudflare, so a shared link shows the actual story. It also adds the `og:url` and `canonical` the static HTML never had.

**It sits in front of every request on the site, so it is built to fail safe:**
- anything that isn't `/article` or `/article.html` **with** a `?post=` returns immediately, untouched — the homepage, archive and staff screens never reach the rest of the file. Unit-tested across nine URL shapes.
- the Supabase lookup has a **1.5s timeout** and every step is wrapped: a slow or failing lookup, missing env vars, a non-HTML response or malformed data all fall through to the original page. Worst case is exactly the behaviour before the file existed.
- it reads with the **public key** and only published posts, so it is edge-side but not privileged.
- `setAttribute` escapes for us, so a title containing quotes or angle brackets can't break out of the attribute.

## Done — staff screens kept out of Google properly (2026-08-24)
`robots.txt` disallowed `/admin`, `/editor` and `/login`, which **prevented the fix from working**: a disallowed page is never fetched, so Google could never see a `noindex` — and a blocked-but-linked URL can still be indexed as a bare link. `/login.html` is linked from the masthead *and* footer of every public page, so it is definitely discovered.

Now: the three pages carry `<meta name="robots" content="noindex, nofollow">`, `_headers` sends `X-Robots-Tag: noindex, nofollow` for the same paths, and the `Disallow` lines are **removed** so the crawler can actually read the instruction. `/api/` stays disallowed — it answers POSTs with JSON and is never linked.

## Done — performance pass (2026-08-24), corrected after review
Measured on a 390px viewport with the CPU throttled 4x, before and after.

**Images — this is where the whole saving came from. 557KB → 110KB across the set.**

| file | before | after | why it was big |
|---|---|---|---|
| `og-cover.png` | 247KB | 50KB | fetched by a social crawler on every share |
| `icon-512.png` | 230KB | 45KB | served as the schema.org Organization logo |
| `apple-touch-icon.png` | 47KB | 9KB | home-screen icon |
| `logo-badge.png` | 33KB | 5.6KB | shown at 44px |

All re-encoded to a 128-colour palette at their original dimensions. Measured against the originals composited over the page background: mean channel delta 1.4–2.6 out of 255.

**Two corrections to what an earlier version of this section claimed:**
- It called the badge *"the single most wasteful asset on the site"*. **Wrong by a factor of seven** — `og-cover.png` (247KB) and `icon-512.png` (230KB) were both far larger, and the superlative would have stopped anyone re-checking the directory. They are fixed now.
- The badge was first re-encoded at **96px**, and that was a mistake. The box is 44 CSS px, which is **132 device pixels on a 3x phone** — so a 96px source was being upscaled and softened on exactly the devices most readers use. The saving came from the palette, not the resize. It is back to 128px, still 83% smaller.

**Font weights: the earlier claim here was wrong and is worth correcting properly.** Dropping Playfair `0,900` was recorded as bytes saved and folded into the headline number. **It saved zero bytes.** A browser only downloads a font file when a rendered glyph matches that `@font-face` — nothing ever resolved to weight 900, so those files were never being fetched. The whole 29KB of the original measurement was the badge.

Measured which combinations are actually applied (computed styles across index, article, category, login, 404):

```
Bebas Neue        400 normal, 700 normal
DM Sans           400 normal, 400 italic, 500, 600, 700
Playfair Display  400 italic, 600 italic, 700 normal, 800 normal
```

So `0,400`, `0,600` and `1,500` also go unmatched. **Deliberately not trimming them:** the saving is zero bytes, the only gain is a few hundred bytes of Google's CSS, and getting it wrong on a page not covered by that sample (admin, editor) means synthesised faux-bold instead of a real weight. Not a payload lever — do not treat it as one.

**Caching — the cheapest real lever, and it had been missed entirely.** Cloudflare Pages defaults everything to `public, max-age=0, must-revalidate`, confirmed against the live site, so every returning reader made a conditional request for the CSS, each JS file and each image on every navigation. `_headers` now gives `/assets/*`, `/images/*` and the favicon `max-age=300, stale-while-revalidate=86400`. Filenames are not content-hashed (no build step), so a long max-age would serve stale code after a deploy; five minutes fresh plus a day of background revalidation removes the per-navigation round trips without that risk. **Corrected 2026-11-11: that risk was real.** Stale-while-revalidate serves the *old* copy on the first visit after a deploy, and pages are never cached, so a fresh page met yesterday's CSS. The editor's new author box rendered unstyled, with its pencil icon filling the screen. `/assets/*` (CSS and JS) is now `no-cache` (always checked; a cheap 304 when unchanged). Images keep the cached rule, since a stale photo can't break a layout. **If the site ever gains hashed filenames, this can go to a year with `immutable`.**

**Already correct, checked rather than assumed:** images carry `loading="lazy"`, real `alt` text and Cloudinary `f_auto,q_auto,w_*` sizing; `display=swap` is set; measured **CLS 0**, because media boxes reserve space with `aspect-ratio`.

**Still not done, deliberately:**
- **supabase-js is 207KB, ~70% of page weight** — the biggest remaining lever. Removing it means rewriting the data layer of every public page for a site whose real users already see LCP 100% "Good" at 124ms.
- **`index.html` inlines a 36KB copy of the design system** instead of linking `assets/ttt.css`, and hand-writes its own masthead, footer and search JS. That is both a payload cost larger than everything fixed above *and* the reason two separate bugs (the mobile header, the footer social links) hit the homepage only. Merging it is a real refactor with real risk of visual drift, so it needs Fero's go-ahead rather than being done quietly.
- **Making the font stylesheet non-render-blocking** — helps a poor connection, costs a visible flash of fallback text on every load. A visual change, so it needs asking.

**Test note:** a first measurement showed a 13-second first paint. Artifact — Google Fonts is unreachable from the sandbox and its stylesheet blocks render, so the run was timing a hung request. Abort font requests in the harness before trusting any timing from it.

## Done — editor draft backup (2026-08-24)
A browser that died mid-post used to take the whole post with it — the worst thing this editor could do to someone writing a long piece. Everything typed is now mirrored into `localStorage` a second after you stop typing, keyed by post id (or `new`), and offered back the next time that post is opened.

**It only offers a draft back when that is genuinely the right thing:** the backup must differ from what is on screen, and for an existing post it must be **newer than the copy in the database**. Otherwise restoring would quietly undo a save made from another device, which is worse than the crash it protects against. The backup is deleted the moment a real save succeeds, and a brand-new post's `new` key is cleared once it has a real id, so it can't reappear in the next blank editor.

**It also stopped the status line lying.** It used to swap to "Draft · saved just now ✓" on a 900ms timer without saving anything anywhere. It now says what actually happened — "backed up on this device", which is not the same as saved — and says "unsaved changes" if storage is full or blocked (a private window), rather than implying the work is safe when it isn't.

Verified end to end in a real browser: typed a post, closed the tab without saving, reopened — the bar appeared and restored title and body exactly. Discard clears the backup and it does not come back. A fresh editor with no backup shows no bar at all.

## Done — indexing readiness (2026-08-24)
Everything that could be prepared for Google *before* there are posts to index:
- **Per-post metadata on `article.html`.** Every article was serving the site-level title and description, so all of them looked identical to search engines and link previews. Title, `description`, `og:*`, `twitter:*` and canonical are now built from the real post.
- **`NewsArticle` structured data** per post (headline, author, publisher, datePublished, image), and **`Organization`** structured data on the homepage — both were asked for in `08-seo and technical checklist.md` and neither existed.
- **Canonical URLs** on home, article and category. The category canonical deliberately **drops any `?q=` search term**, so a linked search can't be indexed as a near-duplicate of the archive.
- **`noindex` on the "Story not found" state.** A missing slug still returns HTTP 200 — it's a static host, the slug is only known once JS runs — so Google would otherwise have indexed "Story not found" as a real page.
- **`llms.txt`** added, per the checklist. Low expectations by design: it's an unofficial convention with no confirmed uptake.

**One honest limit, worth deciding on later:** these tags are set by JavaScript. Google renders JS and picks them up, but most social scrapers (Discord, Facebook, X) do not — so link previews will still show the static site-level tags from the HTML head. The proper fix is rendering them server-side in a Pages Function for `/article`. Worth doing only if link previews turn out to matter; better decided once there are real posts to test against.

## Done — sitemap built from the database (2026-11-26)
`/sitemap.xml` is now generated by a Pages Function (`functions/sitemap.xml.js`). It lists the fixed public pages plus every **published** post at its canonical `/article?post=` address, with `lastmod` from `updated_at`. A new post appears within the hour, and nobody edits a file. If the database is down or slow it still serves the fixed pages, and only caches that for five minutes. The hand-written `sitemap.xml` is gone, and so are its four `category.html?cat=` links, which redirected. At the time: 26 URLs (7 fixed + 19 posts).

## Google Search Console — use a URL-prefix property, not Domain
Fero first added `tadeleteentalk.pages.dev` as a **Domain** property. That asks for a DNS TXT record and **can never verify**: `pages.dev` is Cloudflare's domain, so only Cloudflare can add DNS records to it. Nothing had ever been verified for this site, which is why there was no indexing data. The data he remembered was for his other property, `feras.is-a.dev`. The site itself was always crawlable (no `noindex`, and `robots.txt` allows it).

**Steps:**
1. Remove the Domain property.
2. Add property → **URL prefix** → `https://tadeleteentalk.pages.dev/`.
3. Choose the **HTML tag** method and send Claude the `<meta name="google-site-verification" …>` line. It goes in the `<head>` of `index.html` only, since Google checks the homepage. It's a public token, not a secret.
4. Once it's live, press Verify, then Sitemaps → submit `sitemap.xml`.

**Sitemap status (2026-12-10): answered — nothing is broken.**
Both `/sitemap.xml` and the test copy `/sitemap-static.xml` show "Couldn't fetch" with an empty "Last read", while every fetch test and the URL Inspection live test succeed. Fero asked on the Google Search Central Help Community (https://support.google.com/webmasters/thread/480875762). **barryhunter, a Diamond Product Expert,** explained:
- "Couldn't fetch" is misleading. No fetch has failed; Google simply hasn't looked at the sitemaps yet. A real failure shows a specific error.
- Google never guarantees it will read every sitemap.
- Sitemaps matter less than they seem. He pointed to Google's pinned thread on this (https://support.google.com/webmasters/thread/184533703) and a Search Off the Record podcast episode.

So the earlier "pages.dev is blocking Google" theory was wrong. The Cloudflare Community reports were most likely the same unprocessed state. Discovery doesn't depend on the sitemap anyway: the homepage links to `/category?cat=articles`, which lists every post in its HTML.

**Next:**
- Fero removes `/sitemap-static.xml` from Search Console (a one-off test file that does not update itself), then the file is deleted from the repo.
- `/sitemap.xml` stays submitted and is left alone.
- Requesting indexing for a few posts a day remains the useful lever.

**Status (2026-11-26):** the tag is in `index.html`'s `<head>` (token `bynCXLHVJT1vzwXXwL0KMhEa7-K86kBCw20GVXb7O7U`). **Do not remove it** — Google re-checks periodically and the property un-verifies if it disappears. Next: Fero presses Verify, then submits `sitemap.xml`.

## Done — visitor analytics (Cloudflare Web Analytics, 2026-08-24)
Free, unlimited, cookieless, no consent banner needed. Reports page views, unique visitors, referrers, countries, top pages and Core Web Vitals.

**Automatic injection IS active, and no snippet belongs in the repo.** Cloudflare injects the beacon at the edge on every page of the site — verified in the served HTML, including the staff pages, which contain no beacon in the source. The injected tag carries site token `bde6e2861a064d2980f1caddf6772d22`.

**A wrong turn worth recording, because the reasoning sounded right.** Reading Cloudflare's docs on "sites proxied through Cloudflare", Claude concluded that automatic injection can't work for a `pages.dev` hostname (no zone, same reason Bot Fight Mode is unavailable) and added the manual snippet to the four public pages. That was wrong: **Cloudflare Pages has its own Web Analytics integration that injects for `*.pages.dev` regardless of zones.** The result was two beacons per page with two different tokens — and Cloudflare's own FAQ says only one snippet per page is used. The manual snippet has been removed. **Check what the server actually serves before reasoning from docs about what it must be doing.**

**Likely why the dashboard looked empty before today:** the auto-injected beacon loads from `static.cloudflareinsights.com` and reports to `cloudflareinsights.com`. Neither was in our CSP until 2026-08-24, so the browser would have blocked it. Those entries are in `_headers` now and must stay — **removing them would silently switch analytics off again.**

**Housekeeping for Fero:** the Web Analytics dashboard now has a second, unused site carrying token `7e1be1b0c3704050b90d401991dcef86`, created while setting this up manually. Delete it so there's one site and no confusion about which numbers are real.

**Two things to expect, so neither looks like a bug:**
- **Ad blockers block the beacon** — uBlock, Brave, DuckDuckGo and friends all do. If Fero browses with one, his own visits won't appear. Test in a clean browser before concluding it's broken.
- **Data is unsampled for 7 days**, then aggregated to roughly 10% for long-term storage. Six months of history available.

## Later — Cloudflare Observability shows no traffic (2026-08-24)
Fero noticed the Observability tab reporting zero traffic even though he and the tests have been hitting the site. **This is expected, not a bug:** that tab reports on **Workers/Functions invocations**, and TTT is static files plus two `/api/*` Functions. Requests for `index.html`, the CSS, the images — the actual traffic — never invoke a Worker, so they are correctly absent. Only `/api/sign-upload` and `/api/delete-image` calls would ever appear there.

For real visitor numbers the tool is **Cloudflare Web Analytics** (free, privacy-preserving, no cookies). One catch to handle when we do it: it injects a beacon from `static.cloudflareinsights.com`, so `_headers` needs that host added to `script-src` and `connect-src`. Small, but it must be done in the same change or the CSP silently blocks the beacon and the tab stays empty — which would look exactly like the current symptom.

## Done — newsletter rate limiting (2026-08-24)
Built in the database rather than as a Pages Function; see `04-database-schema.md`. 30/IP/hour, 100/IP/day, 1000 and 3000 site-wide; anon INSERT revoked so the `subscribe` RPC is the only way in. (The first numbers were far too low — they treated one IP as one person, which breaks on school wifi and mobile CGNAT. Raised the same day.) **Turnstile is still the upgrade** if a determined attacker with a proxy pool ever becomes a real problem — per-IP limiting doesn't stop that, the site-wide cap only bounds it.

## Later — error + attack reporting to Telegram (decided 2026-08-24, not started)
Parked at Fero's request; the decision is made, the build is not. Rationale for building rather than buying is in `02-tech-stack-and-decisions.md`.

**What to build (small):**
- `assets/` gets a `window.onerror` + `unhandledrejection` handler that POSTs to a new `/api/report` Pages Function.
- The CSP in `_headers` gains a `report-to` so **CSP violations land in the same place** — that is the piece that catches real XSS attempts, and it costs almost nothing because the policy already exists.
- The Function forwards to a Telegram bot. **`TELEGRAM_BOT_TOKEN` goes in a Cloudflare environment variable, never in the repo** — same rule as `CLOUDINARY_API_SECRET`. Fero creates the bot with @BotFather and pastes the token into Cloudflare himself.
- The endpoint needs a hard rate cap. Without one, the first bot that finds it turns Fero's phone into a slot machine.

**Free and worth turning on regardless, no code:** Cloudflare's free plan includes 5 custom WAF rules, 1 rate-limiting rule, and Bot Fight Mode. Managed OWASP rulesets are paid ($20/mo) and not needed.

**What this will NOT do, so nobody expects it to:** it cannot see attacks against Supabase. Anyone with the public key can hit `ruzsbwgwbneqyvbdmwdb.supabase.co` directly — the site never loads and none of our code runs. No static site can watch that; the defence there is RLS, which is already audited. Likewise SQL injection is not a live risk (PostgREST parameterises everything; nothing concatenates SQL), and XSS is already handled by the sanitiser plus the CSP. A homemade detector catches noisy scanners and genuine client-side breakage — not a competent attacker.

## Newly found 2026-08-24 (were not tracked anywhere)
- **There is no About page.** The footer's ABOUT link is `href="#"`. The site has exactly seven pages: `index`, `article`, `category`, `login`, `admin`, `editor`, `404`. Either an About page gets written or the link goes.
- **"Request a contributor account →"** on `login.html` is a dead link, and no contributor-application flow exists or is planned. It reads like a promise the site can't keep.
- **Invented numbers are live.** `VOL. 03 · NOV 2025` (masthead + footer), `40+ teen contributors` (login screen), `VOL. 03 — The Suburbia Issue` (category page). These came from the original mockup and have never been checked against reality — worth fixing before anyone outside the team sees the site.

## Before building
- [x] Decide hosting → Cloudflare Pages, private repo (see `02-tech-stack-and-decisions.md`)
- [x] Decide stack → Supabase + Cloudinary + YouTube, confirmed over Cloudflare D1 (see `02-tech-stack-and-decisions.md`)
- [x] Set up the actual GitHub repo (private) → `ferasbusiness666/TTT`
- [x] Commit the original Claude Design HTML files as the very first commit, untouched
- [x] Auto-deploy confirmed working on Cloudflare Pages
- [x] Real navigation bug found and fixed (missing `<a>` links on homepage cards, not a hosting config issue) — every page confirmed working
- [x] Confirmed Claude Code is running in the cloud, not locally — docs updated to match

## Building
- [x] Deploy the schema in `04-database-schema.md` into the Supabase "TTT" project — done, all 5 tables live with RLS enabled. Security advisor run immediately after (see `06-changelog.md`) — found and fixed one real issue, now clean. Data API GRANTs added (migration `grant_data_api_access`) so reads/writes actually work — verified.
- [x] Turn the hardcoded example posts into real, reusable templates — **there are 4 distinct card styles, not 1** (see `03-features-and-content-model.md`). Done for the **homepage** (all 4 styles, via `assets/ttt-posts.js`) and the **article page** (`article.html?post=<slug>`). Look verified identical in a real browser. The demo cards are deliberately **kept as a fallback** — each section switches to real posts only once there are enough to fill it — so the site never looks half-empty pre-launch. They can be deleted outright once TTT has real content.
- [x] Apply the same treatment to `category.html` — now lists real published posts per category, with real search (`?q=` matches title + excerpt), real counts, and a real empty state. Keeps its demo cards while the site has no published posts at all.
- [x] **Fix the mobile UI** — all four reported symptoms fixed (clipped wordmark, missing search, dead space above the tabs, header on scroll) in both `index.html` and `assets/ttt.css`; measured and screenshotted at 390px, desktop verified unchanged. See `05-known-issues.md` → Resolved for the root cause and numbers. **Still needs a check on Fero's actual phone.**
- [ ] Wire the "MORE FROM TTT" strip at the bottom of `article.html` to real related posts (still the static three).
- [x] **Orphaned Cloudinary images** — built automatic cleanup via a Cloudflare Pages Function (`functions/api/delete-image.js`). Deleting a post removes its cover and body images; replacing a cover removes the old one. **Needs its environment variables set in Cloudflare before it works — see `05-known-issues.md`.**
- [x] Wire up real login (Supabase Auth, email/password) — `assets/ttt-auth.js`; login.html signs in, admin/editor guard-redirect when signed out, log-out ends the session. **Needs a staff account to actually sign in (see below).**
- [x] Wire up real post creation/editing (saves to the `posts` table) — editor Save Draft / Publish insert/update `posts` (author = signed-in user, slug auto-generated, status draft/published); the editor loads an existing post via `editor.html?id=`; the admin dashboard lists real posts (with author name, type→colour, date) and its publish-toggle and delete act on the DB. Publish is single-click (saves + publishes); a minimal **category** picker is wired (seeded `categories` + a second dropdown; posts store `category_id`). **Not yet:** cover image (`cover_image_url`) + `video_url` wait on the Cloudinary/YouTube step.
- [x] Wire up cover photo / image upload to Cloudinary — unsigned preset `ttt-posts` on cloud `dxow1ant2`; the editor's ADD COVER PHOTO and in-body image button upload straight from the browser and the post stores the hosted URL. Delivery is optimised per slot (`f_auto,q_auto,w_*`) — measured 4.3MB → 370KB on a test photo. The YouTube `video_url` field was added afterwards and is wired (`#video-url` in the editor, saved and reloaded with the post), so this item is fully done.
- [~] Create the real staff accounts in Supabase — **two exist so far:** Feras Hania (2026-08-14) and **Liya Tadele (2026-10-09)**, both confirmed with `role = staff`. Still to add when wanted: any contributors who should post. Liya's profile name had fallen back to their email address and was set by hand.
- [ ] Wire up the subscribe box to the `subscribers` table
- [x] Show the **real** signed-in user's name (admin sidebar + avatar initials, editor byline) instead of the hardcoded `Liya G. Tadele` placeholder — reads `full_name` from `profiles` via `tttAuth.currentProfile()`. (Value falls back to email until a display name is set — see `05-known-issues.md`.)
- [x] Confirm the Founders **section content** shows exactly the real founders — done 2026-08-24 (Liya Tadele and Ije Ezedani); Ije removed at Fero's request 2026-11-26. It had been showing four people, three of whom don't exist.
- [x] Add the real favicon — generated from `images/preview.png` (the circular TTT logo) into `favicon.ico` + 32px/180px/512px PNGs, linked from **all six pages**. Also produced `images/og-cover.png` (1200×630, logo on the brand cream) and wired `og:`/`twitter:` share tags + meta descriptions on the three public pages.

## Security hardening (from the stress test — see `09-security-stress-test.md`)
Ordered by value-for-effort, not by the report's numbering.

- [x] **Security headers via a `_headers` file** — HSTS, `X-Frame-Options: DENY`, a strict CSP, and pin `Access-Control-Allow-Origin` to the site origin. One small file closes findings #6, #7, #8 and #9, and is the single biggest win available.
- [x] **Escape output in the admin table** (#3) — `p.status` is interpolated straight into a `class` attribute, and admin's `esc()` doesn't escape quotes. Small, unambiguous fix.
- [x] **Sanitize post bodies before rendering** (#2) — `assets/ttt-sanitize.js`, allow-list based; tested against 11 payloads — `article.html` does `prose.innerHTML = p.body`. Add sanitization (DOMPurify or an allow-list) so a pasted `<img onerror=…>` can't run for readers. Pair with the CSP above.
- [x] **Email validation on `subscribers`** (#1) — add a format CHECK constraint + length cap. Keep the public INSERT (the newsletter needs it); reject junk like `##not-valid##`.
- [x] **Narrow the public view of `profiles`** (#4) — two parts, both done. Column-level grants stop anon reading `role`/`created_at`; migration `stop_anon_enumerating_profiles` then replaced the `using (true)` row policy so anon can only read the profile of someone who has a **published** post. Before that, the whole staff list (names + auth UUIDs) was dumpable with the public key. Verified against the live API.
- [x] **Check `role` in `tttAuth.guard()`** (#14) — today any authenticated account passes the admin/editor guard. Only one account exists, so no exposure yet, but it should verify staff.
- [x] **Real 404 + `robots.txt` + `sitemap.xml`** (#10) — every unknown path currently returns the homepage with HTTP 200. `08-seo and technical checklist.md` already has the content ready to use.
- [x] **Sign Cloudinary uploads for signed-in staff** (#5) — **closed 2026-08-24.** `/api/sign-upload` signs uploads for authenticated staff and the editor prefers it; Fero then switched the `ttt-posts` preset to **Signed** in the Cloudinary dashboard and confirmed a photo still uploads. Anonymous uploads to the account are now rejected. Note the unsigned fallback in `assets/ttt-upload.js` is dead code from here on — if the Pages Function ever fails, uploads fail rather than silently going unsigned, which is the behaviour we want.
- [x] **Remove the fake admin stats** (#13) — the views card is now a real PHOTOS count — `VIEWS · 30D 12.4k` and "↑ 4 this month" are hardcoded and never updated.
- [x] **Per-slug "story not found" state** (#12) — instead of silently showing the demo essay under someone else's headline.
- [~] Low-priority tidy-ups (#15–#19) — dead `href="#"` links, login `autocomplete`, the decorative "Remember me", the no-op admin search and LOAD MORE button. **Done:** footer Instagram/TikTok/YouTube now point at the documented @tadeleteentalks accounts, the admin search box filters the list, the article share buttons copy the link (or open the native share sheet), and the login inputs carry `autocomplete`. **Still open:** the Discord button has no invite URL on record, "Forgot password?" needs a password-reset page to land on before it can be wired, and "Remember me" is still decorative.

## Fero's list (raised 2026-08-24)
Recorded verbatim in intent; several need a decision from Fero before they can be built (marked **ASK**).

- [x] **Admin desk cleanup** — **Media**, **Comments** and **Settings** all removed from the sidebar. All three were `href="#"` placeholders inherited from the mockup with nothing behind them: comments aren't in v1, media lives in Cloudinary, and there's nothing settings could configure that isn't in Supabase or Cloudinary. Removing Settings also retired its malformed gear SVG, so the broken-icon fix is moot.
- [ ] **Retire the demo posts and go live on the templates** — delete the hand-authored mockup cards from `index.html` (trending, rail, articles, gallery) so every section reads from the database, and publish real posts to fill them. This is the design change `05-known-issues.md` says to ask about first; Fero has now asked for it. Sequence matters: publish enough real posts *first*, then remove the demo markup, or the homepage goes blank in between.
- [ ] **Library/gallery shows every post's image** — today the gallery section only pulls posts of type `artwork`, and only fills when there are 8 of them. It should show the images from **all** posts, each linking to the post it belongs to. **Decided:** cover images only — one image per post, no duplicates, each image maps to exactly one article.
- [ ] **Founders section: credit line for Fero** — not as a founder; a separate line below them naming him as the person who designed and built the site, with an email for support, bug reports and contact. **Decided:** `feroomon10400@gmail.com`.
- [ ] **Social buttons** — Instagram, TikTok and YouTube already point at the documented `@tadeleteentalks` accounts. Discord still has no URL. **ASK:** what Fero meant here — supply the Discord invite, or correct the other three?
- [~] **Trending order** — **fixed.** `.k-featured` is the big card (2 columns × 2 rows) but sat at index 1 of `BENTO_SLOTS`, so slots filled in sequence put the *newest* post in a small top-left card and the second-newest in the hero. `BENTO_BY_IMPORTANCE` now maps post rank → slot index, so the newest post gets the featured slot and the rest follow in date order. DOM order is untouched, so the grid is identical on desktop and mobile. Measured before/after with 7 seeded posts at 1440px: featured card 488×384 held rank 2, now holds rank 1; the six small cards are 237×185 and run 2,3,4,5,6,7. **Still open:** a look at how real posts actually read once TTT publishes some.

## Before telling anyone it's ready — full security check
- [x] Row Level Security is ON for every table — audited 2026-08-13, all 5 tables
- [x] Every policy matches the plan: public read-only, staff write — audited; grants also tightened to least privilege (migration `harden_table_grants_least_privilege`)
- [x] Nothing can be called without logging in — **re-confirmed 2026-08-24** now that posts and subscribe are wired. Probed every table as an anonymous caller with the public key: reads succeed only on published `posts`, `categories` and `post_media`; `profiles` (via `select=*`), `subscribers` and `subscribe_attempts` all return `42501`. **Every table refuses a direct INSERT**, `subscribers` included — the sole public write path is `rpc/subscribe`, which validates and rate-limits before writing.
- [x] **Public sign-up is switched OFF** in Supabase's Auth settings — disabled by Fero 2026-08-13 and verified (the signup API now returns "Signups not allowed for this instance").
- [~] Leaked-password protection (HaveIBeenPwned) — **Pro-plan only, unavailable on the free plan.** Deferred by decision: accounts are admin-created for a small staff and use strong passwords. Revisit only if the project ever moves to Pro. See `05-known-issues.md`.
- [x] No `service_role` or Cloudinary secret key anywhere in the committed code — verified (only the public publishable key is in client code)
- [ ] Site checked on an actual phone
- [ ] Newsletter-sending approach decided (or explicitly deferred)
