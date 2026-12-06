# Changelog

## Planning phase
- Chose hosting: GitHub Pages over Netlify. Repo will be public, with no open-source license (all rights reserved by default).
- Chose stack: Supabase (DB/Auth), Cloudinary (photos), YouTube (video).
- Confirmed content model: flat permissions (any staff account can do anything), no approval workflow, type + category labels, Draft/Published only.
- Confirmed no comments for v1 — schema supports adding later without disrupting existing data.
- Built and then corrected the database schema (Magazine changed from a special type to just a label).

## UI fixes (mockup → matches the real plan)
- Removed the "Review" **status** from the admin posts table and status options — only Draft/Published exist now. (Kept "Review" as a **category** option — that's a topic label like "this post reviews something," unrelated to approval status.)
- Removed "Comments" from the admin sidebar navigation.
- Confirmed "Magazines" is just a post-type label, not a special structure — schema updated to match (see `04-database-schema.md`).

## Hosting reconsidered
- Switched hosting from GitHub Pages to Cloudflare Pages — no bandwidth cap, cleaner default web address. Still deploys from the same GitHub repo.
- Because Cloudflare Pages deploys from private repos for free (GitHub Pages didn't, on the free plan), switched the repo back to **private**. The public-repo decision and the license reasoning from the planning phase no longer apply — see `02-tech-stack-and-decisions.md` for the current state.
- Considered moving the database to Cloudflare D1 (since hosting is now on Cloudflare) — decided against it. D1 has no built-in authentication; Supabase stays.

## Hosting corrected again — Pages → Workers with Static Assets
- Classic Cloudflare Pages (the dashboard/Git-integration flow) defaulted to single-page-app routing behavior, which broke every page except the homepage (only index.html ever loaded).
- Switched to Cloudflare Workers with Static Assets — same free hosting, but Cloudflare's current recommended path, deployed via Wrangler (`wrangler deploy`) instead of the Pages dashboard. Configuration lives in `wrangler.jsonc`, with `not_found_handling: "404-page"` specifically fixing the routing bug.
- Repo visibility stopped mattering to the hosting decision entirely — Wrangler deploys from local files, not from GitHub directly.

## Hosting, final answer — back to Pages, and the real bug found
- The Workers migration never actually happened (checked the account directly — zero Workers existed).
- The real navigation bug turned out to be simpler than the SPA-fallback theory: the homepage story cards were never wrapped in real `<a>` links at all. Fixed directly, tested link-by-link, confirmed a clean 52-line diff (just adding the missing links).
- Since Pages is confirmed working with auto-deploy already connected, staying on it rather than migrating again.
- Confirmed Claude Code has been running in the cloud this whole time, not locally as originally planned — `02-tech-stack-and-decisions.md` updated to match, including what that means for reviewing changes.
- UI fixes: Founders link removed from site navigation; Art & Photography section fixed (details not fully known on my end — worth double-checking the Founders section itself still shows just Liya Tadele and Ije Ezedani, since that was a separate, still-open task).

## Database schema deployed
- Ran the full schema from `04-database-schema.md` against the real Supabase "TTT" project — all 5 tables created (`profiles`, `categories`, `posts`, `post_media`, `subscribers`), RLS enabled on every one.
- Ran Supabase's security advisor afterward, per the pre-launch check we set up. It found one real issue: a `SECURITY DEFINER` function (`rls_auto_enable`, not something in our schema — appears to be a platform-provided safety net that auto-enables RLS on new tables) was publicly callable via the API. Revoked public execute access on it; advisor now reports zero security findings.
- Performance advisor found only minor, expected notes (unused indexes on brand-new empty tables, a couple of redundant policy checks) — nothing urgent, noted for later.

## Backend wiring — real login
- **Replaced the prototype login with real Supabase Auth (email/password).** The old login accepted anything and jumped straight to the dashboard; it now authenticates against Supabase. New shared helper `assets/ttt-auth.js` builds the Supabase client from the public **publishable** key and exposes `signIn` / `signOut` / `getSession` / `guard`.
- `login.html` signs in for real and shows an inline error on failure (hidden otherwise — the page looks identical until something goes wrong). `admin.html` and `editor.html` are now guarded: they stay hidden until a session is confirmed, then reveal — otherwise they redirect to the login screen. The admin "Log out" link ends the Supabase session for real. No visual/layout changes; the only new visible element is the login-error text, and only on a failed attempt.
- **Found a blocker while testing (logged in `05-known-issues.md`):** the Data API can't read/write any table yet — the table-level `GRANT`s to `anon`/`authenticated` were never applied, so PostgREST returns `42501 permission denied` even though the RLS policies exist. This is separate from the security-advisor pass above (advisors don't flag missing grants). It doesn't affect login (Auth uses a different endpoint, confirmed working), but it blocks the post/subscribe/data steps — fix it first when wiring those.
- **Note:** actually signing in needs a staff account, and there are none yet — create one in Supabase → Authentication → Users to test end-to-end (creating the real accounts is its own step below).

## Auth follow-ups (login testing)
- **Login confirmed working** by Fero — signing in with a real Supabase account reaches the dashboard; a wrong/absent account does not.
- **Fixed: new auth users had no `profiles` row.** The schema described profiles as "mirroring" `auth.users`, but the trigger that makes that real was never created, so adding a user in the Supabase dashboard left `profiles` empty. Added `public.handle_new_user()` + the `on_auth_user_created` trigger (migration `create_profile_on_signup`) and backfilled the one existing account. The function is `SECURITY DEFINER` with execute revoked from the API roles and a pinned `search_path`, so the security advisor stays clean. Documented the trigger in `04-database-schema.md`. If a user is created without a `full_name` in their Auth metadata, the profile falls back to their email (that's why the current test account shows the email as its name).
- **Still open (unchanged):** the admin sidebar / editor byline show a hardcoded placeholder name rather than the signed-in user's real `full_name` — now that profile rows exist, this just needs the Data API GRANT fix so the client can read `profiles`. Tracked in `05-known-issues.md` / `07-next-steps.md`.
- **Advisor note:** Supabase's "leaked password protection" (HaveIBeenPwned check) is currently disabled — a one-click toggle in Auth settings, added to the pre-launch security check.

## Database security audit (Fero requested a full pass)
- **RLS confirmed ON for all 5 tables** (`profiles`, `categories`, `posts`, `post_media`, `subscribers`), each with policies matching the plan (public read where intended, staff write, subscribers insert-by-anyone / read-by-staff).
- **Tightened table grants to least privilege.** The API roles (`anon`/`authenticated`) also carried `TRUNCATE`, `TRIGGER`, and `REFERENCES` (Supabase defaults the Data API never uses; `TRUNCATE` even bypasses RLS). Revoked them (migration `harden_table_grants_least_privilege`). Final grants: anon = SELECT on content + INSERT on subscribers only; authenticated = CRUD on content, SELECT-only on profiles, INSERT/SELECT on subscribers. No `PUBLIC`-role grants exist.
- **SECURITY DEFINER functions checked** — both `handle_new_user` and the platform's `rls_auto_enable` are executable only by `postgres` (revoked from API roles) and have pinned search paths. No functions exposed to the API.
- **No extensions in the `public` schema** (all in `extensions`/`vault`), so no extension-in-public advisor risk.
- **No secret keys in the repo** — only the public publishable key is in client code; grep for `service_role` / Cloudinary secret finds only doc references.
- **Two auth settings still need changing in the dashboard (can't be done via API):**
  - **Public sign-up is currently ENABLED** — a signup test reached email validation instead of being rejected, meaning the "allow signups" gate is open. For a staff-only site this MUST be turned OFF (Authentication → Providers/Sign In → disable new sign-ups, or Auth → Settings "Allow new users to sign up"). Tracked in `05`/`07`.
  - **Leaked-password protection is OFF** — enable the HaveIBeenPwned check (Auth → Settings). Only remaining security-advisor warning.
- Remaining advisor notes are performance-only and expected on empty tables: 3 unused-index INFOs (indexes get used once there's data) and 3 multiple-permissive-policy WARNs (the public-read + staff-read policies overlap for `authenticated` — intentional, negligible at this scale). Left as-is.
- **Follow-up (same day):** Fero disabled public sign-up in the dashboard — verified the signup API now returns "Signups not allowed for this instance". Leaked-password protection turned out to be a Pro-plan feature, unavailable on this free-plan project; accepted as a deliberate deferral given admin-only accounts + strong passwords (see `05-known-issues.md`). Net result: no open security items; the one remaining advisor warning is the expected Pro-only one.

## Real post creation / editing (write path)
- **Editor now saves to the `posts` table.** Save Draft and Publish insert (new) or update (existing) a real row: `title`, `excerpt` (from the deck field), `body` (the editor HTML), `post_type`, `status` (draft/published), `author_id` (the signed-in user), and `published_at` on first publish. Slug is auto-generated from the title with a short unique suffix. Publish redirects back to the dashboard; Save Draft keeps you in the editor.
- **Editor can edit existing posts.** Opening `editor.html?id=<postId>` loads that post's fields back in and switches Save/Publish to update mode (preserving the original author and publish date).
- **Admin dashboard reads real posts.** Replaced the hardcoded `POSTS[]` array with a live query (`posts` + embedded author `full_name`). The stat counts, publish/unpublish toggle, and delete all act on the database now; View links to `article.html?post=<slug>` and Edit to `editor.html?id=<id>`. Visuals unchanged — `post_type` maps to the same labels/card colours the mockup used.
- **Verified** the read path end-to-end: inserted a published test post, confirmed the admin's exact select string (with the `author:profiles(full_name)` embed) returns it correctly via the API, then deleted it. The table is empty again.
- **Known limitations (tracked in `05`/`07`), deferred by design:**
  - `cover_image_url` and `video_url` aren't saved yet — they belong to the Cloudinary/YouTube step. A cover added in the editor previews but doesn't persist.
  - The editor's single category dropdown maps to `post_type` only (opinion/review → article); a real topical-category picker needs a second control, which is a design change to raise separately. `category_id` stays null for now.
  - Body images added in the editor are still inline data-URLs (stored in `body`); the Cloudinary step will move those to hosted URLs.

## Publish one-click fix + minimal category picker
- **Publish now saves-and-publishes in a single click.** Fero reported needing to press Publish twice (it looked like the first press only saved a draft). Root cause was the editor's leftover "unsaved changes" timer overwriting the status line to "Draft · saved" right after a publish, plus no guard against a second click while the save was in flight. Fixed: `savePost` now cancels that timer, disables both buttons during the request (single-flight — one click does exactly one thing), shows "Publishing…", and only publishing sets `published_at`. Save Draft still saves a draft without publishing.
- **Added a minimal topical category picker.** Seeded the `categories` table (Opinion, News, Culture, Review, Photo Essay, Tech, Special Issue — migration `seed_categories`). The editor's single dropdown was splitting duty between *type* and *category*; it's now a clean **Type** picker (Articles/Videos/Artwork/Magazines), and a second small dropdown of the same style holds the **Category**, loaded from the DB. Publish/Save store `category_id`, and editing an existing post restores its category. Verified via a round-trip test that a post saves with a category and that `category:categories(name)` + `author:profiles(full_name)` both embed correctly. Kept deliberately minimal per Fero's ask — one extra dropdown, no layout redesign.

## Cloudinary cleanup confirmed live + cover crop fixed
- **Automatic image deletion is working**, confirmed by Fero deleting a post with a photo and the Cloudinary folder verifying empty afterwards.
- Getting there surfaced two things: the Cloudinary key had been created with the *Media Library User* role, which authenticated but lacked the `delete` action (`Request forbidden due to missing permissions`) — switched to Master Admin, no Cloudflare changes needed since the key itself was edited rather than replaced. And the failure had been **invisible**, because cleanup is best-effort and only logged to the console; the admin now surfaces the actual Cloudinary reason, which is what made the diagnosis take one round instead of several.
- **Cover photos no longer get cropped.** Fero noticed body images kept their shape but covers didn't: the cover sat in a fixed 16:9 box in both the editor preview and the article hero, slicing tall photos. Covers now keep their own proportions, matching body images and the cards.

## Automatic Cloudinary cleanup (Cloudflare Pages Function)
- Fero asked for deletion to be automatic rather than a manual chore, so the site now has its **first piece of server-side code**: `functions/api/delete-image.js`, a Cloudflare Pages Function (free on the current plan, no separate hosting).
- **Why a server was unavoidable:** deleting a Cloudinary asset is signed with the API secret. A static page has nowhere safe to keep one, and shipping it to the browser would let anyone wipe the whole media library. The function reads it from a Cloudflare environment variable, so the secret never enters the repo.
- **Who's allowed to call it:** the caller must send a signed-in staff member's Supabase access token, which the function hands to Supabase to verify. An anonymous request gets `401`, so the public endpoint is useless to visitors.
- **What now cleans itself up automatically:**
  - deleting a post removes its cover photo **and** every Cloudinary image inside its body — the post's images are read *before* the row is deleted, since afterwards there's no record of which files it owned;
  - replacing a cover deletes the one it replaced, both after a save and when a cover is re-picked before saving.
- Cleanup is **best-effort by design**: if it fails, the post is still deleted and the site is fine — a leftover image is untidiness, not breakage. Failures are logged to the console rather than shown to the writer.
- Verified: the public-id parser handles plain, transformed (`f_auto,q_auto,w_900`), un-versioned and query-string URLs, and returns nothing for non-Cloudinary links so a stray value can't be sent to the API. The signature follows Cloudinary's spec (alphabetically-sorted params + secret, SHA-1).
- **Not live until configured** — the five environment variables in `05-known-issues.md` must be added in Cloudflare and the site redeployed. Until then the endpoint returns a clear "Server not configured" error instead of failing silently.

## Editor: proper link dialog + YouTube links
- **Replaced the browser `prompt()` for links.** Fero's point was fair: you had to paste a full URL into a grey system popup, and there was no way to set what the link actually *said*. There's now a small panel in the site's own styling with **TEXT** and **LINK URL** fields — select some words, hit the link button, and both are editable (the text comes pre-filled from the selection). Clicking an existing link reopens the same panel filled in, with a REMOVE option. Enter applies, Escape cancels, clicking away closes.
- **It accepts what people actually type.** `tadeleteentalks.com/manifesto` becomes `https://tadeleteentalks.com/manifesto` automatically; links open in a new tab with `rel="noopener noreferrer"`.
- **Security:** `javascript:`, `data:` and `vbscript:` URLs are rejected. Post bodies are rendered on the public article page, so accepting one would have been a stored-XSS hole. Verified — the attempt shows an error and leaves the existing link untouched.
- **YouTube links are wired.** New ADD VIDEO LINK button in the editor reveals a URL field, saved to the schema's `video_url` column and restored when editing. On the article page a post with a video leads with a responsive 16:9 embed in place of the cover photo — that *is* the story for a video post. Uses `youtube-nocookie.com`, lazy-loads, and carries the post title for screen readers.
- The ID parser handles `watch?v=`, `youtu.be/`, `/embed/`, `/shorts/` and `/live/`, and returns nothing for non-YouTube URLs so a stray link can't inject an arbitrary iframe.
- Verified by driving the real editor in a browser: bubble → dialog → link created with the right href/text/target/rel; a bare domain normalised; a `javascript:` URL blocked; the video field saved; and a video post rendering the correct embed. Zero JS errors, all fixtures deleted afterwards.

## Cloudinary photo uploads wired
- **Cover photos and in-body images now upload to Cloudinary** from the editor (`assets/ttt-upload.js`), and the post stores the hosted URL. Setup details and the reasoning behind an unsigned preset are recorded in `02-tech-stack-and-decisions.md`.
- **Fixed a real bug in passing:** the cover photo used to preview and then silently vanish on save, because nothing was ever written to `cover_image_url`. The editor now tracks the hosted URL separately from the on-screen preview, so what you see is what gets saved. Removing a cover clears it properly, and editing a post restores its existing cover.
- **Body images are no longer base64.** They were being embedded as data URLs inside the post HTML, which would have bloated every row in the database and slowed the article page down. They're uploaded and referenced by URL now.
- **Guards that make it safe to use:** the 10MB cap is enforced before upload (the preset can't do it), wrong file types are rejected with a plain-English message, uploads show a live percentage on the button, a failed upload rolls the preview back rather than leaving a photo that isn't hosted anywhere, and Save/Publish refuses to run while an upload is still in flight so a post can't be saved half-finished.
- **Delivery is optimised, not just stored:** `tttPosts.cdn()` injects `f_auto,q_auto,w_*` at render time — cards ask for 900px, the article hero 1600px — with the raw URL kept in the database as the single source of truth. Images also carry `loading="lazy"` and the post title as alt text.
- **Verified end to end against the real account:** an unsigned upload lands in the `ttt-posts` folder with an unguessable ID; a `.txt` and a `.txt` renamed `.png` are both rejected (Cloudinary checks contents, not the extension); and a 4.3MB photo is delivered at 370KB through the transformation — **11.6× smaller**. Every test asset was deleted afterwards; the folder is empty.
- Production re-check after the change: all public pages load with **zero JS errors**, and the Supabase security advisor still reports only the known Pro-plan-only leaked-password item.

## Site logo, favicon and share card
- Fero pointed out the real logo was already in the repo at `images/preview.png` (the circular TTT collage mark) and asked for it to apply site-wide.
- Generated a proper icon set from it: `favicon.ico` at the repo root (multi-size 16/32/48/64, so browsers requesting `/favicon.ico` get it), plus `images/favicon-32.png`, `images/apple-touch-icon.png` (180px, iOS home screen) and `images/icon-512.png`. The source is 477×474, so it's centre-cropped square first — resizing it directly would have squashed the circular mark.
- Linked from **all six pages** (index, category, article, login, admin, editor), so the tab icon is consistent everywhere rather than just the homepage.
- Added `images/og-cover.png` — a 1200×630 share card with the logo centred on the brand cream (`#F5EDD8`) — plus `og:`/`twitter:` tags and meta descriptions on the three public pages, so links pasted into Discord/Instagram/etc. show the logo instead of a blank box. **The `og:image` URL is absolute** (`https://tadeleteentalk.pages.dev/...`) because social scrapers can't resolve relative paths — this needs updating if TTT ever moves to a custom domain.
- Not changed: the circular badge in the header still renders as the text mark from the original design. Swapping that for the image would alter the masthead on every page, so it's left alone unless Fero asks.

## Cards adapt to the photo's shape
- **Real photos are no longer cropped into a fixed slot ratio.** Posts carry portrait, square, landscape and 4:5 images; every card style was forcing them into one shape via `object-fit: cover`, slicing the picture. Cards now use a `.is-natural` media box that drops the fixed aspect-ratio, so the image keeps its own proportions and the card grows to match. Placeholders still use the mockup's ratios — they have no intrinsic size to fall back on.
- **Cards no longer stretch to the tallest in their row.** `.archive .acard { height: 100% }` plus default grid stretching left a slab of empty paper under any card with a short photo (visible in Fero's screenshot: a 16:9 video card padded out to match a square artwork beside it). Grids now use `align-items: start` and the card height is `auto`.
- Verified with four real images of deliberately different shapes (600×900, 600×600, 1200×500, 600×750): rendered ratios came back 0.67 / 1.00 / 2.38 / 0.80 — matching the originals, no cropping — and card heights 694 / 514 / 304 / 604, each following its own photo instead of one padded row height.

## Mobile header, round two
- Fero reported the first pass wasn't enough: the search icon touched the category tabs when scrolled, and tapping it opened the field **on top of** the tabs. Both reproduced with measurements (icon bottom 54 vs nav top 54 — touching; open field 14–60 across tabs at 38–78 — 22px overlap).
- **Scrolled header:** tabs are now pulled up level with the search icon on one slim row (the same negative-margin trick the desktop rule uses), so the icon can't touch them from above. The compact header went **95px → 49px**. The reserved gap uses `margin`, not `padding` — padding on a horizontally-scrolling container only adds trailing space *inside* the scroll area, so tabs still slid behind the icon; margin narrows the container itself.
- **Open search field:** a new `is-searching` state fades out the brand, tabs and login while the field is open, so it owns the header instead of being drawn over the tabs, and the header grows to fit it rather than spilling onto the story below. The compact icon-size rule needed an explicit override or the open field stayed stuck as a 38px circle.
- **Small phones:** the wordmark's `clamp()` floor was 30px, wider than a 320px screen's brand column, so it still clipped there. Floor lowered to 24px — 320px now measures zero overflow.
- Verified across 320 / 360 / 390 / 412px on both the homepage and a shared-stylesheet page: no clipping, search present, compact header 49px with the icon inside the header and tabs clear of it, no JS errors. **Desktop re-confirmed unchanged** (masthead 140px, 270px search pill, badge visible, wordmark 58px).
- **Follow-up:** Fero spotted the search icon sitting slightly low against the tabs in the slim row. The tabs had padding only underneath them, so they centred 5px above the icon, which centres in the full row. Padding evened out — both now centre on the same line (measured: icon centre 29, tab centre 29, off by 0), header height unchanged at 49px.

## Category archive reads real posts
- **`category.html` now lists real published posts.** New `archiveCard()` renderer in `ttt-posts.js` reproduces that page's own card markup (it uses `<span>`s, not the homepage's `<h3>`/`<p>`) and keeps each post type's photo ratio — articles 4:3, videos 16:9, artwork 1:1, magazines 3:2.
- **Search actually searches now.** `?q=` previously just showed every demo card; it runs a real `ilike` match across title and excerpt. Counts and the "no stories here yet" empty state are driven by the real result set.
- **Switch rule:** while the site has *no* published posts the demo archive stays exactly as-is; the moment anything is published the page goes fully data-driven. An archive is a list rather than a fixed grid, so unlike the homepage it doesn't need enough posts to "fill" a layout — one is enough to be a truthful archive.
- Verified in headless Chromium across five cases: each category lists the right posts with the right photo ratio, search returns the single matching post, a no-match search shows 0 + the empty state (with correct STORY/STORIES grammar), and an empty database leaves all 12 demo cards untouched. Fixtures deleted afterwards.
- Implementation note: the "is anything published?" check asks for one row rather than an exact count — a yes/no is all it needs, and it avoids depending on the `Content-Range` header that HEAD/count requests rely on.

## Mobile UI fixed
- Fero reported the phone layout was broken (screenshots): clipped wordmark, missing search, dead space above the category tabs, header misbehaving on scroll. All four fixed — this was an authorised visual change, and the only one made.
- **Two separate causes.** (1) The homepage carries its own copy of the masthead CSS and never got the mobile treatment the rest of the site already had in `ttt.css`. (2) A real site-wide bug: the header tools (search + login + badge ≈ 245px of a 358px row) squeezed the brand column to ~101px while the wordmark needed 128px, so it was sliced off on the right — this hit every page, not just the homepage.
- **Fixes.** Ported the `≤720px` header rules into `index.html` — search as a round icon that expands to a full-width field on tap (plus the search JS the page was missing, so Enter now runs a real search), wordmark at 8.5vw so all three stacked lines fit, and tabs on a single horizontally-scrolling row instead of wrapping to two. In **both** `index.html` and `assets/ttt.css`, hid the redundant circular badge and slightly tightened LOGIN at ≤480px to hand the wordmark back its width.
- **Measured at 390px:** brand column 101px → 177px, no overflow; expanded header 219px → 176px; scrolled header 132px → 93px; tab row 92px → 53px. The scrolled header's empty band is gone — that space now holds the search icon instead of nothing. Confirmed with screenshots on the homepage and a shared-stylesheet page.
- **Desktop verified unchanged** (1440px: search still a 270px pill, badge visible, masthead 140px) — every new rule lives inside a mobile media query.
- One judgement call flagged in `05-known-issues.md`: the circular TTT badge is hidden on phones only. It repeats the wordmark sitting right next to it, and reclaiming its space is what made the masthead readable. Easy to revert if Fero prefers it kept.

## Homepage cards render real posts (all 4 styles)
- **New `assets/ttt-posts.js`** holds a renderer for each of the four card styles — trending bento card (incl. the featured slot's polaroid + subtitle), video-rail card (16:9 thumb + play triangle), latest-articles card (incl. the wide `.lead` variant), and gallery item (caption printed over the image). Each reproduces the original hand-authored markup exactly: same elements, classes, and nesting, so the CSS applies identically.
- **`index.html` now fills all four sections from the `posts` table** — trending = newest posts of any type, rail = `video`, latest = `article`, gallery = `artwork`. Only *published* posts are shown (filtered explicitly as well as by RLS, since a signed-in staff session can legitimately read drafts). The change to `index.html` is **purely additive** — 64 inserted lines, zero deletions; no design markup was touched.
- **Fallback rule (Fero's call):** a section only switches to real posts once there are enough to fill every slot (bento 7, rail 5, articles 6, gallery 8). Until then its demo cards stay exactly as authored, so the live site never looks half-empty while TTT is writing its first stories. The slot classes (`c-pink k-featured` etc.) drive the grid layout and colours, so they stay fixed; only the content comes from the database.
- Cards without a cover photo fall back to the mockup's placeholder box, so a post still fills its slot. Gallery items with a real image use the picture's natural aspect ratio (`.gitem .media` is `aspect-ratio:auto`), which is what "ratio matches the artwork" means in `03-features-and-content-model.md`.
- **Verified in a real browser** (headless Chromium, Supabase responses proxied in): with an empty database all four sections keep their demo cards; with 19 seeded posts all four render real content — 7/5/6/8 cards, bento slot classes in the original order, featured polaroid present, play triangle present, `.lead` applied to the first article, pills/bylines/dates/captions populated, links pointing at real slugs, and zero JS errors. All fixtures were deleted afterwards; the table is empty again.
- The two gibberish test posts from earlier editor testing were deleted at Fero's request.

## Article page reads real posts
- **`article.html` is now a real template.** It reads `?post=<slug>` and fills title, deck, category label, byline (author name + initials, role, date, computed read time), cover image, and body from the `posts` table.
- **Deliberate fallback:** if the slug isn't in the database (or there's no `?post=`), the page is left exactly as authored — the static sample. The homepage's demo cards link to slugs like `?post=suburbia` that don't exist as rows, so without this they'd all break; with it, today's behaviour is unchanged and real posts render real content. Verified both paths against the live API.
- Fields with no schema source are hidden rather than showing another story's copy: the tag row, the author bio, and the cover caption. The cover block hides entirely when a post has no cover image (a "cover photo — 16:9" placeholder on a real story reads as a bug).
- The "MORE FROM TTT" cards at the bottom are still the static three — they're part of the card-templates step, not this one.

## Editor dropdown affordance
- The Type/Category pills (`.editor-select`) had the native arrow stripped, so they read as plain buttons. Added a small down-chevron (inline SVG background, in the pill's ink colour) plus right padding. Purely a clarity tweak per Fero — same pill shape, colours, and layout.

## Data API unblocked + real user name
- **Fixed the Data API `42501 permission denied` errors.** The table-level `GRANT`s to `anon`/`authenticated` were missing (only the RLS policies existed), so every read/write through PostgREST failed — visible in the dashboard's Table Editor too. Added migration `grant_data_api_access` granting the privileges that match each table's RLS intent (public read on posts/categories/profiles/post_media, staff write, anyone-can-subscribe insert, staff-only subscriber read). Verified anon reads of `categories`, `posts`, and `profiles` now return data instead of an error. RLS still governs which rows each role sees.
- **Wired the real signed-in user's name into the UI.** New `tttAuth.currentProfile()` helper reads the logged-in user's `profiles.full_name` (+ role). The admin sidebar name and avatar initials, and the editor byline, now show that instead of the hardcoded `Liya G. Tadele` placeholder. The name *value* falls back to the account's email until a `full_name` is set in Auth metadata (or directly on the profile row) — the Supabase quick-create dialog doesn't offer a metadata field, noted as an open question in `05-known-issues.md`.

## Security hardening pass (from the stress test in `09-security-stress-test.md`)
Worked through the whole list in the agreed order. No visual change anywhere — every fix is invisible to a reader.
- **`_headers`** (closes #6–#9): HSTS, `X-Frame-Options: DENY`, a strict CSP (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, Cloudinary-only images, Supabase-only `connect-src`, YouTube-only frames), and CORS pinned to the site origin. `script-src` keeps `'unsafe-inline'` because every page carries inline `<script>`/`onclick` — noted in the file itself so it isn't mistaken for an oversight.
- **`assets/ttt-sanitize.js`** (#2): allow-list sanitizer, parsed inside an inert `<template>` so nothing executes while it's being cleaned. Strips every `on*` attribute, refuses `javascript:`/`data:`/`vbscript:` URLs after removing control characters, and limits `<img src>` to `res.cloudinary.com` or relative paths. `article.html` runs post bodies through it before `innerHTML`. Tested against 11 payloads.
- **Admin output escaping** (#3): `esc()` now escapes quotes, and `p.status` — which was interpolated straight into a `class` attribute — is escaped.
- **Subscriber email validation** (#1): format + length CHECK constraint plus a normalising trigger. Public INSERT stays, because the newsletter needs it.
- **`profiles` locked down** (#4): see the dedicated entry below.
- **Role check in `tttAuth.guard()`** (#14): any authenticated account used to pass the admin/editor guard; it now verifies staff/editor/admin and signs the account out otherwise.
- **Real `404.html`, `robots.txt`, `sitemap.xml`** (#10): unknown paths used to return the homepage with HTTP 200. `robots.txt` disallows `/admin`, `/editor`, `/login` and `/api/`.
- **`/api/sign-upload`** (#5): signs Cloudinary uploads for authenticated staff; the editor prefers it, with the unsigned preset as a fallback so uploads couldn't break mid-migration. **Closed 2026-08-19** — Fero switched the `ttt-posts` preset to Signed and confirmed uploads still work, so nobody can push files into the Cloudinary account without a staff session. The fallback branch is now dead code, deliberately: if the Function fails, the upload fails rather than quietly going unsigned.
- **Real admin stats** (#13): the hardcoded `VIEWS · 30D 12.4k` card is a real PHOTOS count.
- **Honest not-found** (#12): an unknown slug shows a not-found state instead of the demo essay under someone else's headline — but only once at least one post is published, so the pre-launch demo cards still work.
- **Tidy-ups** (#15–#19): footer socials point at the documented @tadeleteentalks accounts, the admin search box filters the list, the article share buttons copy the link or open the native share sheet, login inputs carry `autocomplete`.

## Anonymous profile enumeration closed properly
- Fero asked whether the "extract every user out of `profiles`" finding was actually fixed. It was only half fixed, so: **column grants had stopped anon reading `role`/`created_at`, but the row policy was still `using (true)`** — anyone with the public key could `GET /rest/v1/profiles?select=id,full_name` and get back every staff member's name and auth UUID, including people who had never published a word.
- Migration `stop_anon_enumerating_profiles` replaces it: anon may read a profile only when that person has a **published** post — exactly the bylines already printed on the site. Signed-in staff keep full access, so the admin desk still lists every author.
- **Revoking `id` from anon as well doesn't work** — PostgREST resolves `author:profiles(full_name)` with a join on `profiles.id`, so revoking it returns `42501` for the whole embed and every byline on the site vanishes. Tested, confirmed, reverted; the row policy is what limits exposure instead.
- Verified against the live API with the public key: `select=*` → `42501`, `select=id,full_name` → `[]` with nothing published, and the byline embed still resolves for a published post (checked with a temporary post, since deleted — `posts` and `subscribers` are both back at 0).

## Feature pass, 2026-08-19 — eight items off the working list
Fero asked for everything that didn't need a decision from him. All verified in a real browser against the live database; every fixture deleted afterwards (`posts` and `subscribers` both back at 0).

- **Discord and the homepage socials.** The invite (`discord.gg/G8fC4aJtM`, server "Tadele Teen Talks") is wired. **It expires 2026-09-18** — the button breaks in a month unless the link is reissued with no expiry. Wiring it also exposed that the earlier social-links fix only ever landed on the shared footer in `assets/ttt.js`: `index.html` carries its own hardcoded copy, where Instagram, TikTok and YouTube were all still `href="#"`. Same duplication that caused the mobile-header bug — worth remembering that the homepage does not use the shared chrome.
- **Login dead links.** "Forgot password?" is now "Contact the administrator" as a `mailto:`, per Fero — which closes the item outright rather than needing a reset page and a Supabase redirect URL. "Request a contributor account" got the same treatment; it was advertising a flow that doesn't exist.
- **Site credit under the founders.** One quiet line below the grid, deliberately not a fifth founder card, naming Feras Hania as the person who designed and built the site with a contact address for support and bugs.
- **Gallery wall shows every post with a cover**, not just posts typed `artwork`. Photos on essays and videos are part of what TTT makes; excluding them left the wall on demo cards while real work sat on the site. Covers only, so one post appears once. `fetchPosts` gained a `withCover` filter, since a post with no cover would render as a coloured placeholder box — on a wall of pictures that reads as a broken image.
- **Newsletter box actually subscribes.** It was decorative on all three pages that carry it, and worse, *both* copies of the code faked success — `index.html` and `assets/ttt.js` each swapped the button to "YOU'RE IN ★" and cleared the field without storing anything. Anyone who subscribed was told it worked and was never on any list. Both fakes are gone; `tttPosts.wireNewsletter` inserts into `subscribers` and reports what actually happened, mapping `23505` to "already on the list" and `23514` (the format CHECK) to "that doesn't look like an email address". `404.html` gained the Supabase scripts so its strip is real too.
- **"Remember me" means something.** supabase-js keeps sessions in localStorage regardless, so the checkbox was decorative. The client now writes through a storage shim that picks sessionStorage or localStorage from a flag the login page sets before signing in; reads check both, removal clears both. **One visual difference:** the box now renders ticked by default, which preserves today's behaviour — leaving it unticked would have silently started logging people out when they close the browser.
- **"MORE FROM TTT" is real.** Three hardcoded posts appeared under every article, including under the article they linked back to. Now the newest posts minus the current one.
- **Archive pagination.** `LOAD MORE STORIES` did nothing and the query behind it capped at 60 rows, so past sixty posts stories would have quietly stopped existing. Now 24 a page, button hides when the archive runs out, and the story count reads the true archive size from the exact count in `Content-Range` (with a graceful fallback if that header is ever unreadable).

## Real founders, real logo (2026-08-19)
- **The founders section showed four people; three of them were invented.** Penelope Acosta, Meziah Woodard and Allie Schrock were mockup placeholders, and all four bios were written copy about people who either don't exist or never said any of it. The section is now the two real co-CEOs from `01-project-overview.md` — **Ije Ezedani and Liya Tadele** — with no bios at all, because inventing a description of a real teenager is worse than leaving the space empty. Fero can send real bios and they drop straight in.
- The grid went from four columns to two with a 720px cap, so each card stays roughly the width it always was (311px at 1440, down from ~320) rather than stretching across half the page. Checked at 1440 and 390px, no overflow.
- **The circular badge shows the real logo.** It had been the words TADELE TEEN TALKS set in 8px serif — a stand-in, not the mark. `images/logo-badge.png` is generated from `icon-512.png`, cropped just inside the logo's own drawn ring (so it isn't doubled against the badge border) and masked to a circle with transparent corners. The button is untouched: same 44px circle, same border, same hover tilt. Verified on both header implementations — the homepage's own copy and the shared builder in `assets/ttt.js`.

## Security re-test triaged (2026-08-19)
Fero re-ran the stress test and pulled Cloudflare's Security Insights scan. Both are saved in `10-security-retest-2026-08-19.md` with a triage header. Result: **19 original findings, 14 fully fixed, no HIGH or MEDIUM still exploitable.**
- **Finding #15 was stale in four of six particulars** — the report ran mid-way through the day's pushes. Verified against the live site afterwards: the login mailto links are deployed and the admin sidebar items are gone. Only the homepage ABOUT link genuinely remains (plus the article share buttons, which are `href="#"` in markup but work via JS handlers).
- **Acted on:** `frame-src` trimmed to `youtube-nocookie` only, after confirming that's the sole iframe host the code ever builds; added `/.well-known/security.txt`; deleted the re-test's two leftover `subscribers` rows. Cloudinary's listed leftovers were already gone — the account holds zero assets.
- **Left Fero's own `feroomon10400@gmail.com` signup in `subscribers`** — that's a real subscription from testing the form, not test data.
- **Bot Fight Mode isn't findable because it isn't available.** It's a per-zone setting, and `pages.dev` / `workers.dev` are Cloudflare's domains, not zones Fero owns. It unlocks with a custom domain. Not a misconfiguration.
- **The one item genuinely needing Fero: enable 2FA on the Cloudflare account.** It holds `CLOUDINARY_API_SECRET` and controls deploys.

## Staff account for Liya (2026-10-09)
Liya Tadele's account was created in the Supabase dashboard. Checked rather than assumed: the email sign-in identity exists, a password is set, the account isn't banned or deleted, and `role = staff`, which passes the editor guard. One fix was needed — the profile's `full_name` had fallen back to the email address, which would have printed publicly as the byline on Liya's posts. Set to **Liya Tadele**, matching the founders section and `01-project-overview.md`.

Nothing was created through code: auth users can only be made with the `service_role` key (never in this repo) or the dashboard, and inserting into `auth.users` by SQL is unsupported and fragile.

**Repo housekeeping, same day.** The working checkout turned out to be an old snapshot on a branch (`claude/affectionate-bell-1fg8ge`) that shared no history with `main`. That branch was rebuilt on top of `main`; its one extra commit (the impeccable skill install) was dropped at Fero's request. The old tip is recoverable only locally, if at all.

## Editor fixes (2026-10-09)
Fero said the article builder was "very annoying" — quotes especially. Asked for a plain red quotation mark instead of the red bar and a way out of a quote, then an audit; he picked all eight findings to fix. Every change was tested in a real browser, including Ctrl+Z after each one.

- **Quotes.** A quote is now marked by a large red “ in the site's red, not a bar, in the editor and on the article page. Enter ends the quote and carries on as a normal paragraph; Shift+Enter is a line break inside it; Enter on an empty quote or Backspace at its start turns it back into a normal line. "+ → Quote" turns the empty line itself into the quote instead of inserting the words "Type a quote…" and leaving a blank gap above.
- **#1 Pasting.** A paste from Google Docs or Word used to bring its fonts, colours, sizes and highlights along as hidden styles, and its photos pointed at Google's servers. The article page only loads photos from our Cloudinary, so those photos vanished on publish. Pasted content is now rebuilt with only what the editor makes itself: paragraphs, H2/H3, quotes, bullet lists, bold, italic, links and photos.
  - Pasted photo files, and photos embedded as image data, are uploaded like "+ → Image".
  - Photos that only link to another site are left out, with a message saying to add them with +.
  - Pasting into a heading, quote or caption pastes just the words. Formatted text there made Chrome add its own font and size styles.
  - Pasting several lines into a bullet adds more bullets.
- **#2 Save Draft on a live post.** It quietly took the post off the website. On a published post the buttons now read **UNPUBLISH** and **UPDATE →**.
  - UNPUBLISH asks first.
  - UPDATE keeps the post live and stays in the editor.
- **#3 Phone layout.**
  - The + button sat off the left edge of the screen. On narrow screens it now sits at the right end of the empty line, and its choices open to the left.
  - The save status was hidden below 620px. It now gets its own small row under the buttons.
  - On a 320px phone the top bar was already 10px too wide, so Publish was cut off at the edge. It now wraps to a second line instead.
  - The desktop layout is unchanged.
- **#4 Bullet lists.** Chrome builds a list *inside* the paragraph it came from (`<p><ul>…</ul></p>`), which isn't valid HTML and left stray gaps on the published page. The • button now builds one clean top-level list. Turning bullets off gives real paragraphs, and the list splits around them; before, it left loose text outside any paragraph.
- **#5 Divider.** It left the empty line you clicked + on behind as a blank gap above the divider. It now replaces that line.
- **#6 Empty posts.** An article with no body could be published. Publish now needs some text, a photo or a video link.
- **#7 Leaving with unsaved changes.** Closing the tab or going back now warns first. A backup timer that could fire after a save, overwrite the status line and write a stale backup, was fixed at the same time.
- **#8 Confusing dropdowns.** The second dropdown was labelled CATEGORY, but the site calls its sections (Articles, Videos…) categories, and the line under the title said "will publish to the selected category". The dropdown now reads **TOPIC…**, and that line says where the post will appear, e.g. "By Liya Tadele · appears in the Videos section · topic: Opinion". Two dead entries (`opinion`, `review`) were removed from the type map.
- **One Ctrl+Z per action.** Some edits need several browser commands in a row: turning bullets off, inserting a quote, Enter inside a quote. Each command used to be its own undo step, so one Ctrl+Z left them half undone. They're now grouped, so Ctrl+Z (and Ctrl+Shift+Z / Ctrl+Y to redo) handles the whole action. Normal typing undo is untouched.

## Photo captions no longer publish "Add a caption (optional)" (2026-10-09)
A new photo's caption used to be the actual words "Add a caption (optional)". If the writer didn't replace them, they were published under the photo. Now:
- The caption starts empty. The editor still *shows* the same grey hint while it's empty, so it looks exactly as before, but the hint is never saved.
- Saving runs the body through `cleanCaptions`, which also empties the old hint text in drafts made before this fix. Opening an old draft or post does the same.
- The article page hides a caption with nothing in it (`.prose figcaption:empty`).
- Checked the database first: the one published post ("Humans, We Feel - Julie") had no hint text in it, so nothing live needed cleaning.
- Small tidy-up found while testing: the photo "uploading" fade left an empty `style=""` on saved photos. It's now set and removed as a plain attribute, which leaves nothing behind.

## Author name per post (2026-11-11)
Liya needed to publish other people's articles from her own account, but the site always printed the name of the account that posted. Now the "By …" line under the title in the editor is a box (Fero chose this placement over a separate field):
- **Empty** means the account's own name, shown in the box as a placeholder. Nothing to do for normal posts.
- **Type a name** to credit someone else. That name is what readers see everywhere a byline appears: article byline and initials, the author box, Google's article data (JSON-LD), homepage and archive cards, the gallery, "More from TTT", and the admin desk list.
- Clearing the box goes back to the account's name.
- When editing someone else's post, the default shown is the *posting* account's name, not the editor's.
- The name is kept in the device backup and restored with the draft.

**Database:** migration `add_post_author_name` adds `posts.author_name` (text, at most 80 characters, nullable). The table-level grants already cover the new column: readers can see it, staff can write it, and RLS is unchanged. It was applied before the code went live, so no query ever asked for a column that didn't exist. All four page queries were checked against the live API afterwards.

**Not a privacy feature:** the posting account is still recorded in `author_id`, and its name can still be read through the API, as before. Only the printed byline changes.

Also removes the hardcoded "Liya G. Tadele" mockup text that briefly showed in the editor's byline before the real name loaded.

## Fix: new pages showing with old styles after an update (2026-11-11)
Right after the author box went live, Fero's editor showed it unstyled: a plain bordered box, and the pencil icon blown up to fill the screen. The page was new but the browser used its saved old stylesheet. The caching rule from the performance pass (`stale-while-revalidate`) hands back the saved copy first and fetches the new one in the background, so the first visit after any update mixes new pages with old styles or scripts.
- CSS and JS (`/assets/*`) now use `Cache-Control: no-cache`. The browser still keeps its copy but always checks it's current first, which costs a tiny "not changed" reply.
- Images keep the faster rule, since an old photo can't break a layout.
- The pencil icon also has its size written into the page, so it can't blow up even without styles.

## Sitemap generated from the database; Search Console explained (2026-11-26)
Fero asked why indexing was "gone" in Search Console.
- **It never existed.** No verification tag had ever been added for this site.
- **The property type he picked couldn't work.** He chose a "Domain" property, which needs a DNS record, and `pages.dev` is Cloudflare's domain, so only Cloudflare can add one. A **URL-prefix** property verified with an HTML tag is the way. Steps are in `07-next-steps.md`.
- **The site itself was always open to Google:** no `noindex`, and `robots.txt` allows it.

With 19 posts now live, the agreed blocker before submitting to Google was done too:
- **`/sitemap.xml` is now a Pages Function.** It lists the fixed public pages plus every published post at its canonical `/article?post=` address, with `lastmod`.
- **It fails safe:** if the database is down or slow, it serves the fixed pages and caches that for five minutes.
- **The old hand-written file is gone.** It had only the 7 fixed pages, and four of its links were `.html` addresses that redirect.
- **Tested** locally against sample data, odd characters, a 500, a thrown error, a timeout and a HEAD request, then against the live database: 26 URLs, valid XML.
- Fero sent the URL-prefix HTML tag; it's now in the `<head>` of `index.html` with a note not to remove it (removing it un-verifies the property).

## Ije Ezedani removed from the founders (2026-11-26)
At Fero's request, Ije Ezedani is no longer listed as a co-founder.
- **Homepage:** the card is gone. Liya Tadele's card is now centred at the same width the cards always had (~311px), instead of sitting in the left half of a two-column grid. Phones still show it full width.
- **Also updated:** `llms.txt` (the site summary for AI crawlers) and the overview and SEO docs.
- **Unchanged and worth a decision:** Liya's card still says **Co-CEO** and the heading still says **MEET THE FOUNDERS** (plural).

## Search result name and icon (2026-11-27)
Google listed the site as "Cloudflare" with a generic globe icon. On a shared `pages.dev` address Google falls back to the domain owner's name unless the site states its own, and it only shows icons that are a multiple of 48px square (ours were 32px and the `.ico`). Added a `WebSite` JSON-LD block (`name: Tadele Teen Talks`), `og:site_name`, and a 192×192 icon (`images/icon-192.png`, scaled from `icon-512.png`). Google updates these on its own schedule, usually within days to a few weeks after recrawling the homepage.

## Real posts in the HTML itself, so Google can index them (2026-12-03)
**Why Google wasn't indexing:** Fero's other `pages.dev` site got indexed in days; TTT didn't.
- Every article URL served the same HTML, the demo essay "The Price of Being Black in Suburbia", under a different `<title>`. The real story only appeared once JavaScript ran.
- The homepage's links in the HTML all pointed at demo posts (`?post=art`, `?post=ai`…).
- So Google saw nineteen copies of one fake article and nothing to follow to the real ones.

**The fix: `functions/_middleware.js` fills the pages in at the edge, before the HTML is sent.**
- **Articles get the real content:**
  - title, deck, byline, date and read time, cover photo or YouTube embed, body, author box and "More from TTT";
  - the share and search tags it already wrote.
- **The body is cleaned on the server** by `functions/_lib/sanitize.js`. It uses the same allow-list as `assets/ttt-sanitize.js`. Because Cloudflare's parser doesn't decode `&#…;`, links and images use strict allow-lists. It was tested against script tags, `on…` handlers, `javascript:` links (plain, entity-encoded and with leading spaces), outside images, iframes, SVG/MathML, forms and style blocks.
- **The homepage's four sections are drawn by the same functions the browser uses.** `assets/ttt-posts.js` now also works as a module the edge imports, and the section rules live there as `P.home`. Browser and server can't disagree.
- **Unknown slugs:** HTTP 404 plus `noindex`, nothing else. This includes the old demo slugs and drafts, because staff open drafts through the same URL and only their browser session can see a draft.
- **The partial-sections switch is on.** Sections show however many real posts exist; the video rail is hidden with no videos.
- **If the database fails or takes more than 1.5s,** the page goes out exactly as before.

**Tested on a local Cloudflare server against a fake database:**
- the homepage, normal and dangerous articles;
- unknown, demo and draft slugs;
- database errors and timeouts;
- every other page;
- a real browser with and without JavaScript.

**Backup first:** all 19 posts were exported (JSON + CSV) and sent to Fero before deploying. This change only reads from the database.

## Category pages rendered at the edge too (2026-12-06)
The sitemap was still "Couldn't fetch" three days after the fix. Rechecking what Google downloads turned up one more source of fake content: the four archive pages (`/category?cat=articles|videos|artwork|magazines`, all in the sitemap) still served the twelve demo cards in their HTML, linking to demo posts that now 404.
- **`functions/_middleware.js` now fills `/category` before it is sent:** the heading, the real story count, the first page of real cards (24, the same as LOAD MORE, drawn by `P.archiveCard`), and the "no stories here yet" state for an empty category. The LOAD MORE button is dropped when there is nothing more.
- **Search results (`?q=`) are left to the browser.** They're never linked, and their canonical points at the plain archive.
- **Fixed a canonical that sent Google in a circle.** `category.html` declared its canonical as `category.html?cat=…`, which Pages 308-redirects to `/category?cat=…` (the address in the sitemap). The edge now writes the extensionless canonical, and the page's script reuses that tag instead of adding a second one.
- **Tested on a local Cloudflare server against a fake database:** every category, an unknown one, an empty one, more than one page of posts, and search left alone. Also in a browser with and without JavaScript (one canonical, no errors), plus a regression check of the homepage, articles and 404s.

## A plain-file sitemap to test against (2026-12-06)
Search Console still showed `/sitemap.xml` as "Couldn't fetch", with no "Last read", three days after resubmitting. Meanwhile every test fetch returned 200 XML: Googlebot desktop and smartphone, HTTP/1.1 and 2, no Accept header, conditional and gzip requests, and HEAD. Only a deliberately bare Python client was refused, by Cloudflare's always-on Browser Integrity Check on `pages.dev`. Many recent Cloudflare Community threads describe exactly this on `pages.dev` sites: live inspection succeeds, and the report says "Couldn't fetch". Fero's other `pages.dev` site was read quickly, and its sitemap is a static file, while ours is generated by a Pages Function.
- **Added `sitemap-static.xml`:** a plain-file snapshot of the generated sitemap (26 URLs) for Fero to submit alongside it, which isolates static-versus-function.
- **It does not update itself.** If it gets read and `/sitemap.xml` doesn't, the fix is to serve the sitemap as a static file and regenerate it when posts are published. If neither is read, it is a `pages.dev`-level issue and a custom domain is the remaining lever.
- **Either way, discovery no longer depends on the sitemap.** The homepage links to the Articles archive, which now lists every post in its HTML.
