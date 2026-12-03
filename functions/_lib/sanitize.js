/* =====================================================================
   EDGE HTML SANITISER  (functions/_lib/sanitize.js)
   =====================================================================
   The server-side twin of assets/ttt-sanitize.js. Article bodies are now
   written into the page at the edge (so search engines read the real
   story), which means they are in the HTML before any browser code runs.
   This cleans them first, with the same allow-list the browser uses.
   Change one, change the other.

   It runs on Cloudflare's HTML parser (HTMLRewriter), which hands back
   attribute values exactly as written -- character references NOT
   decoded. So link and image checks are positive allow-lists that refuse
   anything with "&" (or odd characters) before the scheme, rather than
   block-lists a "jav&#97;script:" could slip past.

   This file has no onRequest export, so it is never a route of its own.
   ===================================================================== */

// tag -> attributes it may keep. Everything else is dropped.
const ALLOWED = {
  p: [], br: [], hr: [],
  strong: [], b: [], em: [], i: [], u: [], s: [], sup: [], sub: [],
  h2: [], h3: [], h4: [],
  blockquote: ["class"],
  ul: [], ol: [], li: [],
  figure: [], figcaption: [],
  img: ["src", "alt", "loading"],
  a: ["href", "target", "rel"],
  code: [], pre: [], span: [], div: []
};

// Removed along with everything inside them.
const STRIP_WITH_CONTENT = new Set([
  "script", "style", "iframe", "object", "embed", "link", "meta",
  "svg", "math", "template", "noscript", "base", "form",
  "input", "button", "select", "textarea", "audio", "video", "source",
  "frame", "frameset", "applet", "title", "head", "xmp", "plaintext", "noembed"
]);

/* The part of a URL before its first / ? or # -- where a scheme would be. */
function schemePart(v) {
  const cut = v.search(/[/?#]/);
  return cut === -1 ? v : v.slice(0, cut);
}

/* Links: web, mail, or plain relative. Anything with a character
 * reference, whitespace or a control character where the scheme would be
 * is refused outright. */
function safeHref(value) {
  const v = String(value || "").trim();
  if (!v) return false;
  const head = schemePart(v);
  if (/[&\s\u0000-\u001f\\]/.test(head)) return false;
  if (head.indexOf(":") === -1) return true;              // relative
  return /^(https?|mailto):/i.test(head);
}

/* Images: our Cloudinary host only, or a plain relative path. */
function safeImgSrc(value) {
  const v = String(value || "").trim();
  if (!v) return false;
  if (/^https:\/\/res\.cloudinary\.com\//i.test(v)) return true;
  const head = schemePart(v);
  return head.indexOf(":") === -1 && !/[&\s\u0000-\u001f\\]/.test(head);
}

/* Returns the cleaned HTML as a string. Never throws: anything going
 * wrong returns "" -- an empty story is better than an unsafe one. */
export async function sanitizeHtml(html) {
  if (!html) return "";
  try {
    const rewriter = new HTMLRewriter()
      .on("*", {
        element(el) {
          const tag = el.tagName.toLowerCase();
          if (STRIP_WITH_CONTENT.has(tag)) { el.remove(); return; }
          const keep = ALLOWED[tag];
          if (!keep) { el.removeAndKeepContent(); return; }

          // copy first: we remove while iterating
          const attrs = [];
          for (const [name, value] of el.attributes) attrs.push([name.toLowerCase(), value]);
          for (const [name, value] of attrs) {
            if (name.indexOf("on") === 0 || keep.indexOf(name) === -1) { el.removeAttribute(name); continue; }
            if (name === "href" && !safeHref(value)) { el.removeAttribute(name); continue; }
            if (name === "src" && !safeImgSrc(value)) { el.removeAttribute(name); continue; }
          }

          if (tag === "a" && el.getAttribute("href")) {
            el.setAttribute("rel", "noopener noreferrer");
            if (!el.getAttribute("target")) el.setAttribute("target", "_blank");
          }
          if (tag === "img" && !el.getAttribute("src")) el.remove();
        }
      })
      .onDocument({ comments(c) { c.remove(); } });

    return await rewriter.transform(new Response(String(html), {
      headers: { "content-type": "text/html; charset=utf-8" }
    })).text();
  } catch (e) {
    return "";
  }
}
