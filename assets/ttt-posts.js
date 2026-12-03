/* =====================================================================
   TADELE TEEN TALKS — POST RENDERERS  (ttt-posts.js)
   =====================================================================
   Builds the site's post cards from real database rows. There are FOUR
   distinct card styles and they are NOT interchangeable — each one is
   reproduced here exactly as it was authored in the original design:

     bentoCard()  trending grid  — solid pastel card, glyph + tag, title,
                                   byline. The "featured" slot also gets a
                                   polaroid cover and a subtitle.
     vcard()      video rail     — 16:9 thumb with play triangle, tag
                                   below the image, title, byline.
     acard()      latest list    — photo, pill, title, description,
                                   author + date. The lead uses .lead.
     gitem()      gallery        — full-bleed image, caption printed over
                                   it. Real images keep their natural
                                   aspect ratio (.gitem .media is auto).

   FALLBACK RULE — deliberate, agreed with Fero:
   a section is only re-rendered once there are enough published posts to
   FILL it (see fillSection). Until then the hand-authored demo cards in
   the HTML are left untouched, so the live site never looks half-empty
   while TTT is still writing its first stories. As real posts land, each
   section flips over on its own.
   ===================================================================== */
(function () {
  "use strict";

  var GLYPH      = { article: "✦", video: "▶", artwork: "◆", magazine: "★" };
  var TYPE_LABEL = { article: "ARTICLE", video: "VIDEO", artwork: "ARTWORK", magazine: "MAGAZINE" };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function link(p) { return "article.html?post=" + encodeURIComponent(p.slug || ""); }

  /* Cloudinary delivery. The database stores the plain uploaded URL — one
   * source of truth — and the right transformation is applied here, at
   * render time, so the same photo can be served small in a card and large
   * on the article page without re-uploading.
   *   f_auto  → WebP/AVIF where the browser supports it
   *   q_auto  → sensible compression instead of a 6MB original
   *   w_<n>   → never ship more pixels than the slot can show
   * Non-Cloudinary URLs are returned untouched. */
  function cdn(url, width) {
    if (!url || url.indexOf("/image/upload/") === -1) return url;
    if (/\/image\/upload\/[a-z]_[^/]*\//.test(url)) return url;   // already transformed
    var t = "f_auto,q_auto" + (width ? ",w_" + width + ",c_limit" : "");
    return url.replace("/image/upload/", "/image/upload/" + t + "/");
  }
  // A name typed in the editor's "By …" box wins over the posting account.
  function author(p) {
    return (p.author_name && p.author_name.trim()) || (p.author && p.author.full_name) || "TTT Staff";
  }
  function label(p) {
    return String((p.category && p.category.name) || TYPE_LABEL[p.post_type] || "STORY").toUpperCase();
  }
  function glyph(p) { return GLYPH[p.post_type] || GLYPH.article; }
  function date(p) {
    var d = new Date(p.published_at || p.created_at);
    return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  function monthYear(p) {
    var d = new Date(p.published_at || p.created_at);
    return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }
  /* A real cover when the post has one, otherwise the same placeholder box
   * the mockup uses — so a post without a photo still fills its slot.
   *
   * Real photos are NOT forced into the slot's shape. Posts carry portrait,
   * square, landscape and 4:5 images, and cropping them all to one ratio
   * (object-fit: cover) slices the picture. `.is-natural` drops the fixed
   * aspect-ratio so the image keeps its own proportions and the card grows
   * to match. Placeholders keep a ratio — they have no intrinsic size. */
  /* A video post with no cover still has a picture -- YouTube renders one for
   * every video. Free thumbnail, and one less thing to remember at publish
   * time. Built only from an id this strict pattern accepts, so a malformed
   * video_url yields nothing rather than a broken URL. i.ytimg.com is in
   * img-src for exactly this. cdn() leaves it alone: it only rewrites URLs
   * containing /image/upload/, which a YouTube thumbnail never does. */
  function youtubeThumb(url) {
    if (!url) return null;
    var m = String(url).match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/
    );
    return m ? "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg" : null;
  }

  /* The picture a card should show: the cover if there is one, else a video's
   * own thumbnail. null when there genuinely isn't one, and the caller falls
   * back to the placeholder box. */
  function cardImage(p) {
    return p.cover_image_url || youtubeThumb(p.video_url);
  }

  function media(p, ratioCls, phLabel, extra) {
    var img = cardImage(p);
    if (img) {
      return '<div class="media is-natural"><img src="' + esc(cdn(img, 900)) + '" alt="' + esc(p.title) + '" loading="lazy">' + (extra || "") + "</div>";
    }
    return '<div class="media ' + (ratioCls || "") + ' ph"><code>' + esc(phLabel) + "</code>" + (extra || "") + "</div>";
  }

  /* ---- 1. trending grid (bento) ----------------------------------- *
   * slot = { cls, featured } — the slot's classes drive the grid layout,
   * so they stay fixed; only the content comes from the post.          */
  function bentoCard(p, slot) {
    var tag = slot.featured
      ? '<span class="star">★</span> FEATURED STORY · ' + esc(label(p))
      : esc(glyph(p) + " " + label(p));
    var html = '<a class="card ' + slot.cls + '" href="' + link(p) + '">' +
      '<span class="glyph">' + (slot.featured ? "★" : glyph(p)) + "</span>" +
      '<span class="tag">' + tag + "</span>";
    if (slot.featured) {
      html += '<div class="polaroid" aria-hidden="true">' +
                media(p, "r-4-3", "cover photo") +
                '<div class="cap">' + esc(label(p).toLowerCase()) + "</div>" +
              "</div>";
    }
    html += '<h2 class="title">' + esc(p.title) + "</h2>";
    if (slot.featured && p.excerpt) html += '<p class="sub">' + esc(p.excerpt) + "</p>";
    html += '<p class="byline">' + esc(author(p)) + (slot.featured ? " · " + esc(monthYear(p)) : "") + "</p>";
    return html + "</a>";
  }

  /* ---- 2. video rail ---------------------------------------------- */
  function vcard(p, colorCls) {
    return '<a class="vcard ' + colorCls + '" href="' + link(p) + '">' +
      media(p, "r-16-9", "16:9 thumbnail", '<span class="tri"></span>') +
      '<div class="body">' +
        '<span class="tag">' + esc(label(p)) + "</span>" +
        '<h3 class="title">' + esc(p.title) + "</h3>" +
        '<p class="byline">' + esc(author(p)) + "</p>" +
      "</div></a>";
  }

  /* ---- 3. latest articles list ------------------------------------ */
  function acard(p, isLead) {
    return '<a class="acard' + (isLead ? " lead" : "") + '" href="' + link(p) + '">' +
      media(p, "r-4-3", isLead ? "4:3 lead photo" : "4:3 photo") +
      '<div class="body">' +
        '<span class="pill">' + esc(label(p)) + "</span>" +
        '<h3 class="title">' + esc(p.title) + "</h3>" +
        (p.excerpt ? '<p class="desc">' + esc(p.excerpt) + "</p>" : "") +
        '<div class="meta"><span>' + esc(author(p)) + '</span><span class="dot">·</span><span>' + esc(date(p)) + "</span></div>" +
      "</div></a>";
  }

  /* ---- 4. art & photography gallery ------------------------------- *
   * With a real image we let the picture set its own height (.gitem
   * .media is aspect-ratio:auto), which is what "ratio matches the
   * artwork" means. Without one we fall back to the slot's shape.      */
  function gitem(p, slot) {
    var img = cardImage(p);
    var box = img
      ? '<div class="media"><img src="' + esc(cdn(img, 900)) + '" alt="' + esc(p.title) + '" loading="lazy"></div>'
      : '<div class="media ph" style="aspect-ratio:' + slot.ar + '; background-color: ' + slot.color + ';"><code>' + esc(slot.label) + "</code></div>";
    return '<a class="gitem" href="' + link(p) + '">' + box +
      '<div class="cap"><div class="t">' + esc(p.title) + '</div><div class="a">by ' + esc(author(p)) + "</div></div></a>";
  }

  /* ---- 5. archive card (category.html) ---------------------------- *
   * Same .acard class as the homepage list, but that page authored its
   * cards with <span>s and gives each post type its own photo ratio, so
   * it gets its own renderer rather than being forced to share one.    */
  var ARCHIVE_RATIO = { article: "r-4-3", video: "r-16-9", artwork: "r-1-1", magazine: "r-3-2" };
  var ARCHIVE_PH    = { article: "4:3 photo", video: "16:9 video", artwork: "square art", magazine: "cover" };
  var TYPE_TO_CAT   = { article: "articles", video: "videos", artwork: "artwork", magazine: "magazines" };

  function archiveCard(p) {
    var type  = p.post_type || "article";
    var ratio = ARCHIVE_RATIO[type] || "r-4-3";
    var img = cardImage(p);
    var box = img
      ? '<span class="media is-natural"><img src="' + esc(cdn(img, 900)) + '" alt="' + esc(p.title) + '" loading="lazy"></span>'
      : '<span class="media ' + ratio + ' ph"><code>' + esc(ARCHIVE_PH[type] || "photo") + "</code></span>";
    return '<a class="acard" data-cat="' + (TYPE_TO_CAT[type] || "articles") + '" href="' + link(p) + '">' + box +
      '<span class="body">' +
        '<span class="pill">' + esc(label(p)) + "</span>" +
        '<span class="title">' + esc(p.title) + "</span>" +
        (p.excerpt ? '<span class="desc">' + esc(p.excerpt) + "</span>" : "") +
        '<span class="meta"><span>' + esc(author(p)) + '</span><span class="dot">·</span><span>' + esc(date(p)) + "</span></span>" +
      "</span></a>";
  }

  /* ---- fetch ------------------------------------------------------- *
   * Public pages only ever show PUBLISHED posts. This is filtered here
   * as well as by RLS, because a signed-in staff member's session can
   * legitimately read drafts — they just shouldn't surface on the site. */
  // The columns every card needs. Shared with the edge (functions/
  // _middleware.js), which asks the database for exactly the same thing.
  var CARD_COLUMNS = "id, title, slug, excerpt, cover_image_url, video_url, post_type, published_at, created_at, author_name, category:categories(name), author:profiles(full_name)";

  function fetchPosts(client, opts) {
    opts = opts || {};
    var q = client.from("posts")
      .select(CARD_COLUMNS)
      .eq("status", "published");
    if (opts.type) q = q.eq("post_type", opts.type);
    /* The gallery wall is a wall of pictures — a post with no cover would
     * render as a coloured placeholder box, which reads as a broken image
     * rather than art. Ask the database to skip those instead. */
    if (opts.withCover) q = q.not("cover_image_url", "is", null);
    return q.order("published_at", { ascending: false, nullsFirst: false })
            .limit(opts.limit || 12)
            .then(function (r) { return (r && r.data) || []; });
  }

  /* Put real posts into a section.
   *
   * Default (opts.partial falsy) is the pre-launch rule: only take over the
   * section when there are enough posts to fill every slot, otherwise leave
   * the authored demo markup alone so the site never looks half-built.
   *
   * With opts.partial, the section renders however many posts exist -- the
   * behaviour needed once the demo cards are gone. opts.min is the point
   * below which the section isn't worth showing at all (a "rail" of one
   * isn't a rail); below it the section and its heading hide entirely.
   * Whether the section is "short" is the caller's business, not this
   * function's -- the trending grid hands over a trimmed slot list, so by
   * the time it arrives here the arrays are the same length either way. */
  /* What a section should become, as data: null = leave it as it is,
   * { hide: true } = hide it, { html } = its new cards. Split out of
   * fillSection so the edge can make exactly the same decision and send
   * the finished cards in the page itself (see functions/_middleware.js). */
  function planSection(posts, slots, renderFn, opts) {
    opts = opts || {};
    if (!posts) return null;

    if (!opts.partial) {
      // Pre-launch rule: all or nothing, otherwise leave the demo markup.
      if (posts.length < slots.length) return null;
    } else if (posts.length < (opts.min || 1)) {
      return { hide: true };
    }

    var use = slots.slice(0, posts.length);
    return { html: use.map(function (slot, i) { return renderFn(posts[i], slot); }).join("") };
  }

  function applySection(container, plan) {
    if (!container || !plan) return false;
    if (plan.hide) { hideSection(container); return false; }
    container.innerHTML = plan.html;
    if (plan.packed !== undefined) container.classList.toggle("is-partial", plan.packed);
    return true;
  }

  function fillSection(container, posts, slots, renderFn, opts) {
    if (!container) return false;
    return applySection(container, planSection(posts, slots, renderFn, opts));
  }

  /* ---- homepage --------------------------------------------------- *
   * The four card sections, defined once for both the browser
   * (index.html) and the edge (functions/_middleware.js), so the cards in
   * the page Google downloads are the cards a reader ends up seeing.
   *
   * PARTIAL is the switch from docs/11-auto-publishing.md: true means each
   * section shows however many real posts exist and hides itself below
   * its minimum, rather than keeping the demo cards until it is full.
   * Turned on 2026-12-03 -- 19 real posts, and the demo cards were the
   * only links to stories in the HTML search engines read first. */
  var BENTO_SLOTS = [
    { cls: "c-peach k-opinionvideo" },
    { cls: "c-pink k-featured", featured: true },
    { cls: "c-mint k-artwork" },
    { cls: "c-blue k-review" },
    { cls: "c-yellow k-photography" },
    { cls: "c-peach k-newsvideo" },
    { cls: "c-lavender k-opinionart" }
  ];
  var RAIL_COLORS = ["c-peach", "c-blue", "c-mint", "c-yellow", "c-lavender"];
  var GALLERY_SLOTS = [
    { ar: "3/4", color: "var(--card-pink)",     label: "portrait" },
    { ar: "1/1", color: "var(--card-blue)",     label: "square" },
    { ar: "4/5", color: "var(--card-yellow)",   label: "4:5" },
    { ar: "4/3", color: "var(--card-mint)",     label: "landscape" },
    { ar: "1/1", color: "var(--card-lavender)", label: "square" },
    { ar: "3/4", color: "var(--card-peach)",    label: "portrait" },
    { ar: "4/3", color: "var(--card-blue)",     label: "landscape" },
    { ar: "1/1", color: "var(--card-pink)",     label: "square" }
  ];

  /* The slot array above is in DOM order, which is NOT importance order:
   * .k-featured is the big card (2 columns x 2 rows) but it sits at index
   * 1. This maps post rank -> slot index: newest to the featured slot,
   * then the rest across the small cards in date order. */
  var BENTO_BY_IMPORTANCE = [1, 0, 2, 3, 4, 5, 6];

  /* Which post goes in which slot, at any number of posts. A full grid
   * keeps the authored DOM order; a short one picks slots in importance
   * order so the newest post always gets the biggest card. With partial
   * rendering off, a short grid hands back the FULL slot list so the
   * all-or-nothing guard can see it is short and leave the demo cards. */
  function bentoPlan(posts, allowPartial) {
    var n = Math.min(posts.length, BENTO_SLOTS.length);

    if (n === BENTO_SLOTS.length) {
      var ordered = [];
      BENTO_BY_IMPORTANCE.forEach(function (slotIndex, rank) { ordered[slotIndex] = posts[rank]; });
      return { posts: ordered, slots: BENTO_SLOTS, partial: false };
    }
    if (!allowPartial) return { posts: posts, slots: BENTO_SLOTS, partial: false };

    var slots = [], rows = [];
    for (var rank = 0; rank < n; rank++) {
      slots.push(BENTO_SLOTS[BENTO_BY_IMPORTANCE[rank]]);   // featured first
      rows.push(posts[rank]);
    }
    return { posts: rows, slots: slots, partial: true };
  }

  var HOME = { PARTIAL: true };

  // What each section asks the database for (fetchPosts options).
  HOME.queries = {
    bento:    { limit: BENTO_SLOTS.length },            // newest of any type
    rail:     { type: "video", limit: RAIL_COLORS.length },
    articles: { type: "article", limit: 6 },
    gallery:  { withCover: true, limit: GALLERY_SLOTS.length }
  };

  // Where each section lives in index.html.
  HOME.selectors = {
    bento: "main.bento", rail: ".rail", articles: "section.articles", gallery: "section.gallery"
  };

  // posts -> section plan (see planSection).
  HOME.build = {
    bento: function (posts) {
      var plan = bentoPlan(posts, HOME.PARTIAL);
      var out = planSection(plan.posts, plan.slots, bentoCard, { partial: HOME.PARTIAL, min: 1 });
      // Only pack the grid when it is genuinely short; a full grid keeps
      // the authored positions and renders exactly as designed.
      if (out && !out.hide && HOME.PARTIAL) out.packed = plan.partial;
      return out;
    },
    rail: function (posts) {
      return planSection(posts, RAIL_COLORS, function (p, color) { return vcard(p, color); },
                         { partial: HOME.PARTIAL, min: 2 });     // a rail of one isn't a rail
    },
    articles: function (posts) {
      return planSection(posts, [0, 1, 2, 3, 4, 5], function (p, i) { return acard(p, i === 0); },
                         { partial: HOME.PARTIAL, min: 1 });     // the wide lead card stands alone fine
    },
    gallery: function (posts) {
      return planSection(posts, GALLERY_SLOTS, gitem, { partial: HOME.PARTIAL, min: 3 });   // a wall needs a wall
    }
  };

  /* Hide a section and the section-label that introduces it -- a heading over
   * an empty band reads as something broken rather than something absent. */
  function hideSection(container) {
    container.style.display = "none";
    var prev = container.previousElementSibling;
    if (prev && prev.classList.contains("section-label")) prev.style.display = "none";
  }

  /* Has TTT published anything at all? The single switch for the archive
   * page: while the site has nothing, the demo cards stay; once anything
   * is published the archive goes fully data-driven (real results, real
   * count, real empty states). Asks for one row rather than an exact
   * count — it only needs a yes/no, and it avoids depending on the
   * Content-Range header that HEAD/count requests rely on. */
  function hasPublished(client) {
    return client.from("posts").select("id").eq("status", "published").limit(1)
      .then(function (r) { return !!(r && r.data && r.data.length); })
      .catch(function () { return false; });
  }

  /* ---- newsletter ---------------------------------------------------- *
   * The one place a reader writes to the database. RLS lets anon INSERT
   * into `subscribers` and nothing else, and the email-format CHECK from
   * migration `validate_subscriber_emails` rejects junk server-side, so
   * the client's job is only to send it and report back honestly. The
   * status line is created here rather than in the markup because it has
   * nothing to say until someone submits. */
  function wireNewsletter(client, form) {
    if (!form || form.getAttribute("data-wired")) return;
    form.setAttribute("data-wired", "1");
    form.removeAttribute("onsubmit");   // the mockup blocked submit outright

    var input = form.querySelector('input[type="email"]');
    var btn   = form.querySelector('button[type="submit"]');
    var label = btn ? btn.textContent : "SUBSCRIBE";
    var note  = document.createElement("p");
    note.className = "nl-note";
    note.setAttribute("role", "status");
    note.style.display = "none";
    form.parentNode.insertBefore(note, form.nextSibling);

    function say(msg) {
      note.textContent = msg;
      note.style.display = "";
    }
    function reset() {
      if (btn) { btn.disabled = false; btn.textContent = label; }
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      note.style.display = "none";

      var email = (input && input.value || "").trim();
      if (!email) return;

      if (btn) { btn.disabled = true; btn.textContent = "…"; }

      /* Goes through the `subscribe` RPC, not a direct insert. The insert
       * grant was revoked precisely because it had no volume limit -- the
       * function is now the only way in, and it caps signups per visitor
       * per hour (and site-wide) before it writes anything. It answers with
       * a plain word rather than throwing, so each case gets a real reply. */
      client.rpc("subscribe", { p_email: email }).then(function (r) {
        reset();
        var result = r && r.data;
        if (r && r.error)                    say("Something went wrong. Please try again.");
        else if (result === "ok")            { form.reset(); say("You're on the list. Watch your inbox."); }
        else if (result === "duplicate")     say("You're already on the list.");
        else if (result === "invalid")       say("That doesn't look like an email address.");
        else if (result === "rate_limited")  say("Too many signups from here just now. Try again in a bit.");
        else                                 say("Something went wrong. Please try again.");
      }).catch(function () {
        reset();
        say("Something went wrong. Please try again.");
      });
    });
  }

  var api = {
    esc: esc, link: link, cdn: cdn, author: author, label: label, date: date, media: media,
    bentoCard: bentoCard, vcard: vcard, acard: acard, gitem: gitem, archiveCard: archiveCard,
    cardImage: cardImage, youtubeThumb: youtubeThumb, fetchPosts: fetchPosts,
    planSection: planSection, applySection: applySection, fillSection: fillSection, hideSection: hideSection,
    hasPublished: hasPublished, wireNewsletter: wireNewsletter,
    CARD_COLUMNS: CARD_COLUMNS, home: HOME
  };

  /* In the browser this is a global. The edge middleware also imports this
   * file (Cloudflare bundles it), so the server draws the very same cards;
   * there it is a module export, and nothing here touches window or
   * document until a browser-only function is actually called. */
  if (typeof module === "object" && module && module.exports) module.exports = api;
  else window.tttPosts = api;
})();
