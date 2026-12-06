/* =====================================================================
   EDGE RENDERING  (functions/_middleware.js)
   =====================================================================
   The pages are static files that fill themselves in with JavaScript.
   Readers never notice, but anything that reads the HTML as it arrives
   did: every article URL served the same demo essay ("The Price of Being
   Black in Suburbia") under a different <title>, and the homepage's
   links all pointed at demo posts. Google saw nineteen copies of one fake
   article and declined to index them; Discord, WhatsApp and the like
   previewed every shared link with the site-wide blurb.

   So before the HTML leaves Cloudflare, this fills it in:
     - /article?post=<slug>  the real title, deck, byline, cover or video,
                             body (cleaned by _lib/sanitize.js, the same
                             allow-list as assets/ttt-sanitize.js), author
                             box, "More from TTT" cards, and the share/
                             search tags in <head>.
     - /                     the four card sections, drawn by the same
                             functions the browser uses (assets/ttt-posts.js,
                             P.home), so the two can't drift apart.
     - /category?cat=        the archive: heading, real story count, the
                             first page of real cards (P.archiveCard), and a
                             canonical at the extensionless address.
   The browser scripts still run afterwards and produce the same result;
   if the edge couldn't reach the database they are what fills the page,
   exactly as before.

   An unknown slug gets HTTP 404 and noindex, and nothing else: signed-in
   staff open drafts through this same URL (the admin desk's view button),
   and only the browser, with their session, can see a draft. The page's
   own script then shows the draft, or "story not found".

   SAFETY, because this sits in front of every request on the site:
     - anything that is not the homepage or an article URL with ?post=
       returns immediately, untouched;
     - every step after that is wrapped so any failure -- database down,
       a slow reply, odd data -- falls back to the original page. The
       worst case is the page as it was before this file existed.
   ===================================================================== */

import P from "../assets/ttt-posts.js";
import { sanitizeHtml } from "./_lib/sanitize.js";

const SITE = "https://tadeleteentalk.pages.dev";
const ARTICLE_PATHS = ["/article", "/article.html"];
const HOME_PATHS = ["/", "/index.html"];
const CATEGORY_PATHS = ["/category", "/category.html"];
const ARCHIVE_PAGE = 24;          // the same page size as category.html's LOAD MORE

/* Mirrors CATS in category.html (heading text per archive). */
const CATEGORY_PAGES = {
  trending:  { type: null,       kicker: "★ TRENDING NOW",     title: "TRENDING NOW",      lede: "What the whole platform is reading, watching and arguing about this week." },
  articles:  { type: "article",  kicker: "★ THE ARCHIVE",      title: "ARTICLES",          lede: "Every story, essay and review — straight from the desks of teen writers who actually live it." },
  videos:    { type: "video",    kicker: "▶ WATCH & READ",     title: "VIDEOS & BLOGS",    lede: "Short films, vlogs and long-reads from the TTT newsroom." },
  artwork:   { type: "artwork",  kicker: "◆ THE GALLERY WALL", title: "ART & PHOTOGRAPHY", lede: "Photography, illustration and mixed-media from the TTT visual desk." },
  magazines: { type: "magazine", kicker: "◎ THE STANDS",       title: "MAGAZINES",         lede: "Read every print issue of Tadele Teen Talks, cover to cover." }
};
const LOOKUP_TIMEOUT_MS = 1500;   // a slow database is not worth a slow page

const ARTICLE_COLUMNS =
  "title,excerpt,body,cover_image_url,video_url,post_type,published_at,created_at," +
  "author_name,category:categories(name),author:profiles(full_name)";

export async function onRequest(context) {
  const { request, next, env } = context;

  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return next();
  }
  if (request.method !== "GET") return next();

  // Fast path out for everything that isn't a page we fill in.
  const isHome = HOME_PATHS.indexOf(url.pathname) !== -1;
  const isArticle = ARTICLE_PATHS.indexOf(url.pathname) !== -1;
  // Search results (?q=) stay with the browser: they're never linked, and
  // the page's own canonical points search engines at the plain archive.
  const isCategory = CATEGORY_PATHS.indexOf(url.pathname) !== -1 && !url.searchParams.get("q");
  if (!isHome && !isArticle && !isCategory) return next();
  const slug = isArticle ? url.searchParams.get("post") : null;
  if (isArticle && !slug) return next();

  const response = await next();

  try {
    const type = response.headers.get("content-type") || "";
    if (response.status !== 200 || !type.includes("text/html")) return response;
    if (!env || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return response;

    if (isHome) return await renderHome(env, response);
    if (isCategory) return await renderCategory(env, url, response);
    return await renderArticle(env, slug, response);
  } catch (e) {
    // Never let a rendering problem cost someone the page.
    return response;
  }
}

/* ---- homepage ------------------------------------------------------ */

async function renderHome(env, response) {
  const H = P.home;
  const keys = Object.keys(H.build);
  const results = await Promise.all(keys.map(function (k) {
    return query(env, cardParams(H.queries[k]));
  }));

  let rewriter = new HTMLRewriter();
  let changed = false;

  keys.forEach(function (k, i) {
    if (!results[i].ok) return;                 // leave that section as authored
    const plan = H.build[k](results[i].rows);
    if (!plan) return;
    changed = true;

    if (plan.hide) {
      // Too few posts for this section: drop it and its heading.
      rewriter = rewriter
        .on(H.selectors[k], { element(el) { el.remove(); } })
        .on('[data-label-for="' + k + '"]', { element(el) { el.remove(); } });
      return;
    }
    rewriter = rewriter.on(H.selectors[k], {
      element(el) {
        el.setInnerContent(plan.html, { html: true });
        if (plan.packed) el.setAttribute("class", (el.getAttribute("class") || "") + " is-partial");
      }
    });
  });

  return changed ? rewriter.transform(response) : response;
}

/* ---- category archive ---------------------------------------------- */

async function renderCategory(env, url, response) {
  const raw = (url.searchParams.get("cat") || "").toLowerCase();
  const key = CATEGORY_PAGES[raw] ? raw : "trending";
  const page = CATEGORY_PAGES[key];

  const found = await query(env, cardParams({ type: page.type, limit: ARCHIVE_PAGE }), { count: true });
  if (!found.ok) return response;               // couldn't ask: leave the page alone

  const rows = found.rows;
  const total = typeof found.total === "number" ? found.total : rows.length;
  const canonical = SITE + "/category" + (raw && CATEGORY_PAGES[raw] ? "?cat=" + encodeURIComponent(raw) : "");

  return new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent("Tadele Teen Talks — " + page.title); } })
    .on("head", {
      element(el) {
        el.append('<link rel="canonical" href="' + escapeAttr(canonical) + '" />', { html: true });
      }
    })
    .on("#kicker",     { element(el) { el.setInnerContent(page.kicker); } })
    .on("#cat-title",  { element(el) { el.setInnerContent(page.title); } })
    .on("#cat-lede",   { element(el) { el.setInnerContent(page.lede); } })
    .on("#crumb-cat",  { element(el) { el.setInnerContent(page.title); } })
    .on("#count", {
      element(el) {
        el.setInnerContent('<span class="star">★</span> ' + total + (total === 1 ? " STORY" : " STORIES"), { html: true });
      }
    })
    .on("#grid", { element(el) { el.setInnerContent(rows.map(P.archiveCard).join(""), { html: true }); } })
    .on("#empty", {
      element(el) {
        if (rows.length) el.setAttribute("style", "display:none;");
        else el.removeAttribute("style");
      }
    })
    // Nothing more to load: drop the button rather than offer an empty page.
    .on(".archive-more", { element(el) { if (rows.length >= total) el.remove(); } })
    .transform(response);
}

/* ---- article ------------------------------------------------------- */

async function renderArticle(env, slug, response) {
  const found = await Promise.all([
    query(env, "select=" + encodeURIComponent(ARTICLE_COLUMNS) +
               "&status=eq.published&limit=1&slug=eq." + encodeURIComponent(slug)),
    query(env, cardParams({ limit: 4 }))
  ]);
  const lookup = found[0], latest = found[1];

  if (!lookup.ok) return response;              // couldn't ask: leave the page alone

  const post = lookup.rows[0];
  if (!post || !post.title) return notFound(response);

  // Pages 308-redirects /article.html to /article, so the extensionless
  // form is the one that actually serves the page.
  const canonical = SITE + "/article?post=" + encodeURIComponent(slug);
  const shareImage = post.cover_image_url || SITE + "/images/og-cover.png";
  const description = post.excerpt || "A story from Tadele Teen Talks.";
  const author = P.author(post);
  const category = (post.category && post.category.name) || null;
  const body = await sanitizeHtml(post.body);
  const ytId = youtubeId(post.video_url);

  // "More from TTT": the newest stories other than this one (needs three).
  let more = null;
  if (latest.ok) {
    const others = latest.rows.filter(function (x) { return x.slug !== slug; }).slice(0, 3);
    more = P.planSection(others, [0, 1, 2], function (x) { return P.acard(x, false); });
  }

  let rewriter = new HTMLRewriter()
    // ---- <head>: what search results and link previews show
    // Quotes are escaped by setAttribute; &, < and > by attr() below.
    // setInnerContent treats its argument as text and escapes it.
    .on("title", { element(el) { el.setInnerContent(post.title + " — Tadele Teen Talks"); } })
    .on('meta[name="description"]',        { element(el) { el.setAttribute("content", attr(description)); } })
    .on('meta[property="og:title"]',       { element(el) { el.setAttribute("content", attr(post.title)); } })
    .on('meta[property="og:description"]', { element(el) { el.setAttribute("content", attr(description)); } })
    .on('meta[property="og:image"]',       { element(el) { el.setAttribute("content", attr(shareImage)); } })
    .on('meta[property="og:type"]',        { element(el) { el.setAttribute("content", "article"); } })
    .on('meta[name="twitter:card"]',       { element(el) { el.setAttribute("content", "summary_large_image"); } })
    .on("head", {
      element(el) {
        // og:url and canonical don't exist in the static HTML, so add them.
        el.append(
          '<meta property="og:url" content="' + escapeAttr(canonical) + '" />' +
          '<link rel="canonical" href="' + escapeAttr(canonical) + '" />',
          { html: true }
        );
      }
    })

    // ---- the story itself (mirrors the script in article.html)
    .on(".article-cat", {
      element(el) {
        el.setInnerContent("★ " + String(category || post.post_type || "article").toUpperCase());
      }
    })
    .on(".article-head h1", { element(el) { el.setInnerContent(post.title); } })
    .on(".article-head .deck", {
      element(el) {
        if (post.excerpt) el.setInnerContent(post.excerpt);
        else el.remove();
      }
    })
    .on(".byline-row .av", { element(el) { el.setInnerContent(initials(author)); } })
    .on(".byline-row .who .n", { element(el) { el.setInnerContent(author); } })
    .on(".byline-row .who .m", {
      element(el) {
        el.setInnerContent(fmtDate(post.published_at || post.created_at) + " · " + readTime(post.body));
      }
    })
    .on(".prose", { element(el) { el.setInnerContent(body, { html: true }); } })
    // No tag or author-bio fields exist yet: drop the sample's versions.
    .on(".article-tags", { element(el) { el.remove(); } })
    .on(".author-box .av", { element(el) { el.setInnerContent(initials(author)); } })
    .on(".author-box .n", { element(el) { el.setInnerContent(author); } })
    .on(".author-box .r", { element(el) { el.remove(); } })
    .on(".author-box .b", { element(el) { el.remove(); } });

  // Cover: the video leads a video post; otherwise the photo; otherwise
  // no cover block at all (a placeholder on a real story reads as a bug).
  if (ytId || post.cover_image_url) {
    rewriter = rewriter
      .on(".article-cover .media", {
        element(el) {
          if (ytId) {
            el.setAttribute("class", "media r-16-9");
            el.setInnerContent(
              '<iframe src="https://www.youtube-nocookie.com/embed/' + ytId + '"' +
              ' title="' + escapeAttr(post.title || "Video") + '"' +
              ' allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"' +
              ' allowfullscreen loading="lazy"></iframe>',
              { html: true }
            );
          } else {
            el.setAttribute("class", "media is-natural");
            el.setInnerContent(
              '<img src="' + escapeAttr(P.cdn(post.cover_image_url, 1600)) + '" alt="' + escapeAttr(post.title || "") + '">',
              { html: true }
            );
          }
        }
      })
      .on(".article-cover .cap", { element(el) { el.remove(); } });   // no caption field yet
  } else {
    rewriter = rewriter.on(".article-cover", { element(el) { el.remove(); } });
  }

  if (more && more.html) {
    rewriter = rewriter.on("section.articles", { element(el) { el.setInnerContent(more.html, { html: true }); } });
  }

  return rewriter.transform(response);
}

/* Unknown (or draft) slug: tell search engines plainly, change nothing
 * else -- the page's own script shows "not found", or the draft to staff. */
function notFound(response) {
  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", "noindex");
  const page = new Response(response.body, { status: 404, statusText: "Not Found", headers: headers });
  return new HTMLRewriter()
    .on("head", { element(el) { el.append('<meta name="robots" content="noindex" />', { html: true }); } })
    .transform(page);
}

/* ---- database ------------------------------------------------------ */

/* The same query fetchPosts() in assets/ttt-posts.js makes. */
function cardParams(opts) {
  opts = opts || {};
  let q = "select=" + encodeURIComponent(P.CARD_COLUMNS.replace(/\s+/g, "")) + "&status=eq.published";
  if (opts.type) q += "&post_type=eq." + encodeURIComponent(opts.type);
  if (opts.withCover) q += "&cover_image_url=not.is.null";
  return q + "&order=published_at.desc.nullslast&limit=" + (opts.limit || 12);
}

/* Published rows only, through the public key and the same RLS the
 * browser has -- this runs at the edge, but it is not privileged.
 * Resolves { ok, rows, total }; never throws. With opts.count the total
 * number of matching rows comes back too (from Content-Range). */
async function query(env, params, opts) {
  const endpoint = env.SUPABASE_URL.replace(/\/+$/, "") + "/rest/v1/posts?" + params;
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, LOOKUP_TIMEOUT_MS);
  const headers = {
    apikey: env.SUPABASE_ANON_KEY,
    Authorization: "Bearer " + env.SUPABASE_ANON_KEY,
    Accept: "application/json"
  };
  if (opts && opts.count) headers.Prefer = "count=exact";
  try {
    const res = await fetch(endpoint, { headers: headers, signal: controller.signal });
    if (!res.ok) return { ok: false, rows: [] };
    const rows = await res.json();
    if (!Array.isArray(rows)) return { ok: false, rows: [] };
    // "0-23/57" or "*/0" -> 57 / 0
    const range = /\/(\d+)\s*$/.exec(res.headers.get("content-range") || "");
    return { ok: true, rows: rows, total: range ? parseInt(range[1], 10) : undefined };
  } catch (e) {
    return { ok: false, rows: [] };
  } finally {
    clearTimeout(timer);
  }
}

/* ---- small helpers (the same as article.html's) -------------------- */

function initials(name) {
  if (!name) return "TTT";
  const base = name.indexOf("@") > -1 ? name.split("@")[0] : name;
  const parts = base.replace(/[^A-Za-z]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return "TTT";
}

function fmtDate(s) {
  if (!s) return "";
  const d = new Date(s);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function readTime(html) {
  const words = String(html || "").replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200)) + " min read";
}

/* Only an 11-character YouTube id from a YouTube URL -- anything else
 * yields null, so a stray link can't put a random iframe on the page. */
function youtubeId(url) {
  if (!url) return null;
  const m = String(url).match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return m ? m[1] : null;
}

/* setAttribute escapes double quotes but passes &, < and > through raw --
 * checked against the live response. Escape those three here and leave
 * the quotes to setAttribute (which would otherwise double-escape them). */
function attr(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
