// A store's public catalogue, with what the demos need (pictures, prices, types), plus the store facts
// the outreach tool already reads (scanSite). Shopify and WooCommerce, public endpoints only.
//
// Read in two steps, so the first demo shows in seconds and the store is not pulled all at once:
// readStore() reads the home page and one small page of products, with the store's product count;
// fillStore() reads the rest later, a page at a time with a pause between pages.

import { scanSite, normalizeUrl } from "../../lib/scan.js";
import { readLang } from "./language.js";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const FIRST = 60; // products in the first read
const MAX_PAGES = 4; // 1,000 products is plenty for a demo
const PAUSE_MS = 700; // between pages of the full read
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) return { data: null, res };
  return { data: await res.json().catch(() => null), res };
}

const strip = (html) => String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

// the store's own names for a product's colours: the values of its colour option (as LETS reads a store's colours)
const COLOUR_OPTION = /colou?r|צבע|גוון/i;

const shopifyItem = (origin) => (p) => {
  const variants = p.variants || [];
  const prices = variants.map((v) => Number(v.price)).filter((n) => n > 0);
  const compare = variants.map((v) => Number(v.compare_at_price || 0));
  return {
    id: String(p.id),
    title: p.title,
    url: `${origin}/products/${p.handle}`,
    image: p.images?.[0]?.src || null,
    images: (p.images || []).length,
    price: prices.length ? Math.min(...prices) : null,
    onSale: variants.some((v, i) => compare[i] > Number(v.price)),
    inStock: variants.some((v) => v.available),
    type: p.product_type || "",
    vendor: p.vendor || "",
    tags: Array.isArray(p.tags) ? p.tags : String(p.tags || "").split(",").map((t) => t.trim()).filter(Boolean),
    text: strip(p.body_html).slice(0, 400),
    colours: (p.options || []).filter((o) => COLOUR_OPTION.test(o.name || "")).flatMap((o) => o.values || []).slice(0, 12),
  };
};

const wooItem = (p) => {
  const minor = Number(p.prices?.currency_minor_unit ?? 2);
  const price = Number(p.prices?.price) / 10 ** minor;
  return {
    id: String(p.id),
    title: strip(p.name),
    url: p.permalink,
    image: p.images?.[0]?.src || null,
    images: (p.images || []).length,
    price: price > 0 ? price : null,
    onSale: Boolean(p.on_sale),
    inStock: Boolean(p.is_in_stock),
    type: p.categories?.[0]?.name || "",
    vendor: "",
    tags: (p.tags || []).map((t) => t.name),
    text: strip(p.short_description || p.description).slice(0, 400),
    colours: (p.attributes || []).filter((a) => COLOUR_OPTION.test(a.name || "")).flatMap((a) => (a.terms || []).map((t) => strip(t.name))).slice(0, 12),
  };
};

// How many products a Shopify store has, from its product sitemaps (one light request each), so the
// first read can say the number without pulling the products.
async function shopifyCount(origin) {
  try {
    const res = await fetch(`${origin}/sitemap.xml`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(12000) });
    if (!res.ok) return null;
    const maps = [...(await res.text()).matchAll(/<loc>([^<]*sitemap_products[^<]*)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
    let n = 0;
    for (const url of maps.slice(0, 3)) {
      const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(12000) });
      if (r.ok) n += ((await r.text()).match(/<loc>[^<]*\/products\/[^<]*<\/loc>/g) || []).length;
    }
    return n || null;
  } catch {
    return null;
  }
}

async function shopifyFirst(origin) {
  const [{ data }, count] = await Promise.all([fetchJson(`${origin}/products.json?limit=${FIRST}`), shopifyCount(origin)]);
  const products = (data?.products || []).map(shopifyItem(origin));
  const done = products.length < FIRST;
  return { products, count: done ? products.length : count, done };
}

async function wooFirst(origin) {
  const { data, res } = await fetchJson(`${origin}/wp-json/wc/store/v1/products?per_page=${FIRST}`);
  const products = Array.isArray(data) ? data.map(wooItem) : [];
  const total = Number(res.headers.get("x-wp-total")) || null;
  const done = products.length < FIRST;
  return { products, count: done ? products.length : total, done };
}

async function shopifyAll(origin) {
  const out = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    if (page > 1) await sleep(PAUSE_MS);
    const list = (await fetchJson(`${origin}/products.json?limit=250&page=${page}`)).data?.products || [];
    out.push(...list.map(shopifyItem(origin)));
    if (list.length < 250) return { products: out, more: false };
  }
  return { products: out, more: true };
}

async function wooAll(origin) {
  const out = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    if (page > 1) await sleep(PAUSE_MS);
    const list = (await fetchJson(`${origin}/wp-json/wc/store/v1/products?per_page=100&page=${page}`)).data;
    if (!Array.isArray(list)) break;
    out.push(...list.map(wooItem));
    if (list.length < 100) return { products: out, more: false };
  }
  return { products: out, more: true };
}

// What the search engine indexes: the title, plus the type, vendor and tags as quieter words, and what
// Let's saw in the product's photo where it was read (captions: id → { words }), as Let's indexes it.
export function indexItems(products, captions = {}) {
  return products.map((p) => ({
    id: p.id,
    title: p.title,
    // its colours too, the store's own names for them (its colour option), as LETS reads them
    keywords: [p.type, p.vendor, ...(p.colours || []), ...(captions[p.id]?.words || [])].filter(Boolean).join(" "),
    tags: p.tags.map((t) => [t, 0.5]),
    kinds: p.type ? [p.type] : [],
  }));
}

// The store's currency (ISO code): Shopify's cart says it (/cart.js), WooCommerce's prices carry it. null when unknown.
export async function readCurrency(origin, platform) {
  try {
    if (platform === "woocommerce") return (await fetchJson(`${origin}/wp-json/wc/store/v1/products?per_page=1`)).data?.[0]?.prices?.currency_code || null;
    return (await fetchJson(`${origin}/cart.js`)).data?.currency || null;
  } catch {
    return null;
  }
}

// The first read: the home page and one page of products. complete: false until fillStore() ran.
export async function readStore(input) {
  const { origin, domain } = normalizeUrl(input);
  // the language its own home page declares, read beside the scan (language.js; langOf decides without it)
  const [facts, lang] = await Promise.all([scanSite(origin, { quick: true }), readLang(origin)]);
  let platform = facts.platform;
  let first = { products: [], count: null, done: false };
  if (platform === "shopify") first = await shopifyFirst(origin);
  else if (platform === "woocommerce") first = await wooFirst(origin);
  else {
    first = await shopifyFirst(origin);
    if (first.products.length) platform = "shopify";
    else if ((first = await wooFirst(origin)).products.length) platform = "woocommerce";
  }
  const currency = await readCurrency(origin, platform);
  return {
    origin,
    domain,
    name: facts.name || domain,
    platform,
    currency,
    hebrew: facts.hebrew,
    lang,
    searchApp: facts.searchApp || null,
    productCount: first.count || first.products.length,
    // no count found: what was read so far is a minimum
    countIsMinimum: !first.count && !first.done,
    products: first.products,
    complete: first.done,
    readAt: new Date().toISOString(),
  };
}

// The rest of the catalogue, read in the background after the first demo is on screen.
export async function fillStore(store) {
  if (store.complete) return store;
  const all = store.platform === "woocommerce" ? await wooAll(store.origin) : await shopifyAll(store.origin);
  if (all.products.length >= store.products.length) {
    store.products = all.products;
    store.productCount = all.more ? Math.max(store.productCount, all.products.length) : all.products.length;
    store.countIsMinimum = all.more && store.productCount === all.products.length;
  }
  store.complete = true;
  return store;
}
