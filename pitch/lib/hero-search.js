// The search on top of a store's page (lib/landing.js): what a shopper types when they know what they want and how much
// they will spend, "ג'ינס ארוך כחול עד ₪300", or what they saw in a photo with a price. Measured when the page is made:
// 0 results on the store's own search, and on Let's the right products up to that price (Let's reads a price said in
// a search and shows only what costs up to it: LETS HebrewSearch::priceRange, SearchCatalog). Never assumed: none held,
// null, and the page keeps its other searches.

import { runSearch } from "../../lib/scan.js";
import { letsSearch } from "./showcase.js";
import { money, chatContent } from "./language.js";
import { fill } from "./words.js";

// round prices a shopper says
const ROUND = [50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000];
const LEAST = 2; // Let's finds at least this many up to the price
const STORE_CHECKS = 4; // searches run on the store's own site, at most
const HITS = 60;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// what a shopper might ask for: a search read from a product's photo (when one was measured), a kind of product in a
// colour several share, a kind of product. `fits`: whether a product found is what the words ask for
function wishes(store) {
  const out = [];
  for (const s of store.showcases || []) {
    if (s.kind === "semantic" && s.productId) out.push({ base: s.query, kind: "semantic", must: s.productId, fits: () => true });
  }
  const ok = store.products.filter((p) => p.inStock && p.price > 0 && p.type);
  const pairs = new Map();
  const kinds = new Map();
  for (const p of ok) {
    kinds.set(p.type, (kinds.get(p.type) || 0) + 1);
    for (const c of new Set(p.colours || [])) pairs.set(`${p.type}\u0000${c}`, (pairs.get(`${p.type}\u0000${c}`) || 0) + 1);
  }
  for (const [k] of [...pairs.entries()].filter(([, n]) => n >= LEAST + 1).sort((a, b) => b[1] - a[1]).slice(0, 3)) {
    const [type, colour] = k.split("\u0000");
    out.push({ base: `${type} ${colour}`, kind: "colour", fits: (p) => p.type === type && (p.colours || []).includes(colour) });
  }
  for (const [type] of [...kinds.entries()].filter(([, n]) => n >= LEAST + 2).sort((a, b) => b[1] - a[1]).slice(0, 2)) {
    out.push({ base: type, kind: "kind", fits: (p) => p.type === type });
  }
  return out;
}

// a round price that leaves some of what was found out, keeps a few in (and the product that must be there)
function capOf(found, must) {
  const least = Math.max(LEAST, Math.ceil(found.length / 3));
  for (const r of ROUND) {
    const n = found.filter((p) => p.price <= r).length;
    if (n >= least && n < found.length && (!must || must.price <= r)) return r;
  }
  return null;
}

// what Let's shows for the words and the price: what it finds for the words, only what costs up to the price
function letsFor(store, w) {
  const byId = new Map(store.products.map((p) => [p.id, p]));
  const found = letsSearch(store, w.base, HITS).ids.map((id) => byId.get(id)).filter((p) => p && p.inStock && p.price > 0);
  // what Let's puts first is what the words ask for
  if (found.length < LEAST || !found.slice(0, 3).every(w.fits)) return null;
  const must = w.must ? byId.get(w.must) : null;
  if (must && !found.slice(0, 3).some((p) => p.id === must.id)) return null;
  const cap = capOf(found, must);
  if (!cap) return null;
  const within = found.filter((p) => p.price <= cap);
  return { cap, within };
}

// a product's handle, from its address (/products/<handle>), as the store's results page links it
const handleOf = (p) => {
  try {
    return decodeURIComponent(new URL(p.url).pathname.split("/products/")[1] || "").toLowerCase();
  } catch {
    return "";
  }
};
const OVER_LEAST = 2; // products over the price among the first of their results, to say their search missed the price
const FIRST = 6; // the first results whose price is read
const KNOWN_LEAST = 4; // of them, this many with a price read

// the price of a product of a Shopify store by its handle: from the products read, else its own /products/<handle>.js
// (in the store's minor units)
async function priceOf(store, byHandle, handle) {
  const p = byHandle.get(handle);
  if (p) return p.price;
  if (store.platform !== "shopify") return null;
  // gently: one at a time, a pause between (a store limits how fast it is asked)
  await sleep(400);
  try {
    const res = await fetch(`${store.origin}/products/${encodeURIComponent(handle)}.js`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const j = await res.json();
    return Number.isFinite(j?.price) ? j.price / 100 : null;
  } catch {
    return null;
  }
}

// The search: one their search answered with 0 first; else one it answered with products over the price (counted on the
// first page of its results, the products known from the store's own catalogue). kind: "priced" or "priced_many".
// log: what each step found (for checking it on a store), nothing by default
export async function heroSearch(store, log = () => {}) {
  const W = chatContent("landing.json").hero_search;
  const byHandle = new Map(store.products.map((p) => [handleOf(p), p]));
  let checked = 0;
  let many = null;
  for (const w of wishes(store)) {
    if (checked >= STORE_CHECKS) break;
    const lets = letsFor(store, w);
    log(w.base, lets ? `Let's: ${lets.within.length} up to ${lets.cap}` : "Let's: not what the words ask");
    if (!lets) continue;
    const price = money(lets.cap);
    const query = fill(W.query, { base: w.base, price });
    if (checked) await sleep(600);
    checked++;
    const theirs = await runSearch(store, query, lets.within.slice(0, 3).map((p) => p.title)).catch(() => null);
    log(query, `store: ${theirs?.status} ${theirs?.count ?? ""}, shown ${theirs?.shown?.length ?? 0}`);
    if (!theirs || theirs.status === "unknown") continue;
    const found = { query, base: w.base, price, productId: lets.within[0].id, lets: { count: lets.within.length, ids: lets.within.slice(0, 12).map((p) => p.id), first: lets.within[0].title } };
    // a plain 0 (as lib/showcase.js)
    if (theirs.status === "zero") return { ...found, kind: "priced", store: theirs };
    if (many) continue;
    // the prices of the first of their results, each read, so "X of the first Y" is exact
    const prices = [];
    for (const h of (theirs.shown || []).slice(0, FIRST)) {
      const price = await priceOf(store, byHandle, h);
      if (price == null) break;
      prices.push(price);
    }
    const over = prices.filter((x) => x > lets.cap).length;
    log(query, `prices read ${prices.length}, over ${over}`);
    if (prices.length >= KNOWN_LEAST && over >= OVER_LEAST) {
      const { shown, ...kept } = theirs;
      many = { ...found, kind: "priced_many", store: { ...kept, seen: prices.length, over } };
    }
  }
  return many;
}
