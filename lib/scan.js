// Reads a store's public pages: platform, catalog sample, search app, contact email,
// and runs real searches on the storefront. Every search result keeps its URL and
// time so a person can check it before it is used in an email.

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const SEARCH_APPS = [
  ["LET's Search", /lets-search|let-agents/i],
  ["FiboSearch", /dgwt-wcas|fibosearch/i],
  ["Searchanise", /searchanise/i],
  ["Doofinder", /doofinder/i],
  ["Algolia", /algolia/i],
  ["Klevu", /klevu/i],
  ["Boost", /boost-pfs|boost-sd|boostcommerce/i],
  ["Fast Simon", /fastsimon|instantsearchplus/i],
  ["Searchspring", /searchspring/i],
  ["Luigi's Box", /luigisbox/i],
  ["SearchWP", /searchwp/i],
  ["Relevanssi", /relevanssi/i],
  ["YITH Ajax Search", /yith-wcas/i],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, json = false) {
  return fetch(url, {
    headers: {
      "user-agent": UA,
      accept: json ? "application/json" : "text/html,*/*",
      "accept-language": "he,en;q=0.8",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
  });
}

export function normalizeUrl(input) {
  let s = String(input || "").trim();
  if (!s) throw new Error("חסרה כתובת אתר");
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  const u = new URL(s);
  return { origin: u.origin, domain: u.hostname.replace(/^www\./, "") };
}

function decode(s) {
  return String(s)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function findEmails(html, domain) {
  const found = new Set();
  for (const m of decode(html).matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)) {
    const e = m[0].toLowerCase();
    if (/\.(png|jpe?g|webp|gif|svg|css|js)$/.test(e)) continue;
    if (/sentry|wixpress|example\.|schema\.org|domain\.com|email\.com/.test(e)) continue;
    found.add(e);
  }
  const list = [...found];
  list.sort((a, b) => Number(b.endsWith("@" + domain)) - Number(a.endsWith("@" + domain)));
  return list;
}

function contactLink(html, origin) {
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    let href;
    try {
      href = decodeURIComponent(m[1]);
    } catch {
      href = m[1];
    }
    const text = m[2].replace(/<[^>]+>/g, " ");
    if (/contact|צור|צרו|יצירת/i.test(href + " " + text)) {
      try {
        const u = new URL(m[1], origin);
        if (u.origin === origin) return u.href;
      } catch {
        /* skip a malformed link */
      }
    }
  }
  return null;
}

async function shopifyProducts(origin) {
  const titles = [];
  let more = false;
  for (let page = 1; page <= 4; page++) {
    const res = await get(`${origin}/products.json?limit=250&page=${page}`, true);
    if (!res.ok) break;
    const data = await res.json().catch(() => null);
    const items = data?.products || [];
    for (const p of items) titles.push({ title: p.title, category: p.product_type || "" });
    if (items.length < 250) break;
    more = page === 4;
    await sleep(400);
  }
  return titles.length ? { products: titles, count: titles.length, countIsMinimum: more } : null;
}

async function wooProducts(origin) {
  const res = await get(`${origin}/wp-json/wc/store/v1/products?per_page=100`, true);
  if (!res.ok) return null;
  const items = await res.json().catch(() => null);
  if (!Array.isArray(items) || !items.length) return null;
  const total = Number(res.headers.get("x-wp-total")) || items.length;
  return {
    products: items.map((p) => ({
      title: decode(p.name || ""),
      category: decode((p.categories || []).map((c) => c.name).join(", ")),
    })),
    count: total,
    countIsMinimum: false,
  };
}

function sample(list, max) {
  if (list.length <= max) return list;
  const step = list.length / max;
  return Array.from({ length: max }, (_, i) => list[Math.floor(i * step)]);
}

// quick: the home page only (name, platform, search app), no product pages and no contact page.
export async function scanSite(input, { quick = false } = {}) {
  const { origin, domain } = normalizeUrl(input);
  const res = await get(origin);
  if (!res.ok) throw new Error(`האתר החזיר שגיאה ${res.status}`);
  const html = await res.text();

  let platform = "unknown";
  if (/cdn\.shopify\.com|Shopify\.theme|myshopify\.com/i.test(html)) platform = "shopify";
  else if (/woocommerce|wc-ajax|wp-content\/plugins\/woocommerce/i.test(html)) platform = "woocommerce";

  let catalog = null;
  if (!quick) try {
    if (platform === "shopify") catalog = await shopifyProducts(origin);
    else if (platform === "woocommerce") catalog = await wooProducts(origin);
    else {
      catalog = await shopifyProducts(origin);
      if (catalog) platform = "shopify";
      else {
        catalog = await wooProducts(origin);
        if (catalog) platform = "woocommerce";
      }
    }
  } catch {
    catalog = null;
  }

  const searchApp = SEARCH_APPS.find(([, re]) => re.test(html))?.[0] || "";
  const name =
    decode(
      html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i)?.[1] ||
        html.match(/<title[^>]*>([^<]+)/i)?.[1] ||
        domain,
    )
      .split(/[|–—-]/)[0]
      .trim() || domain;

  let emails = findEmails(html, domain);
  let emailSource = emails.length ? origin : "";
  if (!emails.length && !quick) {
    const link = contactLink(html, origin);
    if (link) {
      try {
        const page = await get(link);
        if (page.ok) {
          emails = findEmails(await page.text(), domain);
          if (emails.length) emailSource = link;
        }
      } catch {
        /* the contact page is optional */
      }
    }
  }

  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, " ");
  return {
    origin,
    domain,
    name,
    platform,
    searchApp,
    hebrew: /[\u0590-\u05FF]/.test(text),
    productCount: catalog?.count ?? null,
    productCountIsMinimum: catalog?.countIsMinimum ?? false,
    products: sample(catalog?.products || [], 150),
    homepageText: catalog ? "" : decode(text).replace(/\s+/g, " ").slice(0, 4000),
    email: emails[0] || "",
    emailSource,
    scannedAt: new Date().toISOString(),
  };
}

const norm = (s) => decode(String(s)).toLowerCase().replace(/\s+/g, " ").trim();

// Runs one search on the storefront and classifies what came back.
export async function runSearch(store, query, expected = []) {
  const q = encodeURIComponent(query);
  const out = { query, url: "", count: null, status: "unknown", checkedAt: new Date().toISOString() };
  const wanted = expected.map(norm).filter(Boolean);
  try {
    if (store.platform === "shopify") {
      out.url = `${store.origin}/search?q=${q}&type=product`;
      const res = await get(
        `${store.origin}/search/suggest.json?q=${q}&resources[type]=product&resources[limit]=10`,
        true,
      );
      // Shopify's predictive search refuses Hebrew ("Unsupported buyer locale", 417): read the results page instead
      if (!res.ok) return shopifyResultsPage(store, query, wanted, out);
      const data = await res.json();
      const items = data?.resources?.results?.products || [];
      out.count = items.length;
      out.shown = items.map((p) => String(p.handle || "").toLowerCase()).filter(Boolean);
      const titles = items.map((p) => norm(p.title));
      if (!items.length) out.status = "zero";
      else if (wanted.length && !wanted.some((w) => titles.includes(w))) out.status = "missed";
      else out.status = "ok";
      return out;
    }
    out.url = `${store.origin}/?s=${q}&post_type=product`;
    const res = await get(out.url);
    if (!res.ok) return out;
    const html = await res.text();
    const page = norm(html);
    const single = /\/product\//.test(new URL(res.url).pathname);
    const cards = (html.match(/class="[^"]*\btype-product\b/g) || []).length;
    // A "nothing found" block wins over product cards: many themes show featured or
    // related products on the empty-results page, and those are not search results.
    const empty =
      /class="[^"]*(no-products-found|nothing-found)/i.test(html) ||
      /לא נמצאו מוצרים|no products were found/i.test(html);
    if (single) out.count = 1;
    else if (empty) out.count = 0;
    else if (cards) out.count = cards;
    if (out.count === 0) out.status = "zero";
    else if (out.count > 0) {
      out.status = wanted.length && !wanted.some((w) => page.includes(w)) ? "missed" : "ok";
    }
  } catch {
    /* a failed request stays "unknown" */
  }
  return out;
}

const baselines = new Map(); // per store: the product links its results page shows for any search
// The store's own results page (what a shopper sees after Enter). The count is the theme's "N results"
// line; a theme without one is read by its product links, less those the page shows for any search.
async function shopifyResultsPage(store, query, wanted, out) {
  const page = async (q) => {
    const res = await get(`${store.origin}/search?q=${encodeURIComponent(q)}&type=product`);
    return res.ok ? res.text() : null;
  };
  const handles = (html) => new Set([...html.matchAll(/\/products\/([a-z0-9%\-_.]+)/gi)].map((m) => m[1].toLowerCase()));
  const html = await page(query);
  if (!html) return out;
  out.from = "page";
  if (!baselines.has(store.origin)) baselines.set(store.origin, handles((await page("zzqqxxnothing")) || ""));
  const baseline = baselines.get(store.origin);
  // the products the first page of results shows, in its order (their handles), less those it shows for any search
  out.shown = [...handles(html)].filter((h) => !baseline.has(h));
  const stated = decode(html).match(/(\d[\d,]*)\s*(?:תוצאות|תוצאה|results?\b)/i);
  if (stated) out.count = Number(stated[1].replace(/,/g, ""));
  else out.count = out.shown.length;
  const text = norm(html);
  if (out.count === 0) out.status = "zero";
  else out.status = wanted.length && !wanted.some((w) => text.includes(w)) ? "missed" : "ok";
  return out;
}

export async function runSearches(store, queries) {
  const results = [];
  for (const item of queries) {
    const r = await runSearch(store, item.query, item.expected_products);
    results.push({ ...item, ...r });
    await sleep(700);
  }
  return results;
}
