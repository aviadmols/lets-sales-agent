// The sample behind the shoppers, a shopper's way, insights and saved screens, built on the store's real catalogue
// (its products, pictures, prices, kinds and its own search words from model.js) with invented activity, the same for
// the same store every time. Rule ו: no private data, no people: a shopper is a number, a source and a device.
// Also the parts of LETS these screens draw with, read from source: the shopper marks (Shoppers::ICONS) and the
// flow map's own script (merchant/shoppers.blade.php), run here on the sample to draw the map as the panel does.

import vm from "node:vm";
import { letsFile } from "../lets.js";
import { storeInsights } from "../insights.js";
import { t, tc } from "../lang.js";
import { esc } from "./shell.js";
import { pic, money } from "./model.js";
import { w } from "./words.js";

// ------------------------------------------------------------------ how the four screens write, as Shoppers.php does

export const P = (k, p) => t("admin::profiles." + k, p);
export const nf = (n) => Number(n).toLocaleString("en-US");
// a mark of Shoppers::ICONS in its svg ($ic)
export const ic = (I, k, cls = "lp-sh-ic") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[k] || ""}</svg>`;
// the interest ring ($ring)
export function ring(score, big = false) {
  const r = big ? 46 : 19, size = big ? 104 : 46, c = 2 * Math.PI * r, h = size / 2;
  return `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="t" cx="${h}" cy="${h}" r="${r}"/><circle class="v" cx="${h}" cy="${h}" r="${r}" stroke-dasharray="${((c * Math.max(0, Math.min(100, score))) / 100).toFixed(1)} ${c.toFixed(1)}"/></svg>`;
}
// "לפני 12 דק׳", "לפני 3 שע׳", "אתמול", "לפני 5 ימים" (ago), from minutes
export function ago(min) {
  if (min < 60) return tc("admin::profiles.ago.minutes", min);
  if (min < 1440) return P("ago.hours", { n: Math.floor(min / 60) });
  const days = Math.floor(min / 1440);
  return days <= 1 ? P("ago.yesterday") : P("ago.days", { n: days });
}
// "40 שנ׳", "3 דק׳ 20 שנ׳", "12 דק׳" (duration)
export function duration(s) {
  const mm = Math.floor(s / 60);
  if (s < 60) return P("seconds", { n: s });
  if (s < 600 && s % 60 >= 10) return P("minutes_seconds", { m: mm, s: s % 60 });
  if (s < 3600) return P("minutes", { n: mm });
  return P("hours", { h: Math.floor(mm / 60), m: mm % 60 });
}
// Hebrew before a name in another script takes a hyphen (Shoppers::joint)
export const joint = (name) => (/^\s*[^\u0590-\u05FF\s]/.test(String(name || "")) ? "-" : "");
export function sourceName(k) {
  if (k.endsWith("_ad")) return P("ad", { source: P("sources." + k.slice(0, -3)) });
  return P("sources." + k);
}
// the question the sample shoppers ask (the demo's words: content/panel/shoppers.json)
export const sampleAsk = () => w("shoppers", "ask");
// a row's story (Shoppers::story): how it ended first, then the search that led there
export function story(row) {
  const q = row.first_search ? `<q dir="auto">${esc(row.first_search)}</q>` : null;
  const title = (x) => `<bdi>${esc(x)}</bdi>`;
  const S = (k, p) => P("story." + k, p);
  const ps = row.products.filter(Boolean);
  if (row.bounced) return esc(S("bounced"));
  if (row.cart_waiting && row.cart_title) return S((q ? "searched_" : "") + (row.live ? "cart" : "cart_left"), { q: q || "", title: title(row.cart_title) });
  if (row.bought) return !row.bought_title ? esc(S("bought_plain")) : q ? S("searched_bought", { q, title: title(row.bought_title) }) : S("bought", { title: title(row.bought_title) });
  if (row.missed) return S("missed", { q: `<q dir="auto">${esc(row.missed)}</q>` });
  if (row.viewed === 1 && ps.length) return S(q ? "searched_one" : "looked_one", { q: q || "", title: joint(ps[0].title) + title(ps[0].title) });
  if (row.viewed > 0) return S(q ? "searched_looked" : "looked", { q: q || "", n: nf(row.viewed) });
  if (row.first_ask) return S("asked", { q: `<q dir="auto">${esc(sampleAsk())}</q>` });
  if (q) return S("searched", { q });
  return esc(S("browsed"));
}
export { money };

const SHOPPERS_PAGE = "apps/api/app/Modules/Admin/Filament/Merchant/Pages/Shoppers.php";
const SHOPPERS_VIEW = "apps/api/app/Modules/Admin/resources/views/merchant/shoppers.blade.php";

const seedOf = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 11);
function rng(seed) {
  let x = seed || 1;
  return () => ((x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32);
}

// ------------------------------------------------------------------ read from LETS

let icons;
// Shoppers::ICONS, the marks of a shopper's steps: 'key' => '<svg inner>'
export function shopperIcons() {
  if (!icons) {
    const src = letsFile(SHOPPERS_PAGE);
    const from = src.indexOf("public const ICONS = [");
    const block = src.slice(from, src.indexOf("];", from));
    icons = Object.fromEntries([...block.matchAll(/'([a-z]+)' => '([^']*)'/g)].map((x) => [x[1], x[2]]));
  }
  return icons;
}

let flowCode;
// the page's script (between @script and @endscript): the flow map drawn into a box
function flowScript() {
  if (flowCode == null) {
    const view = letsFile(SHOPPERS_VIEW);
    const at = view.indexOf("<script>", view.indexOf("@script"));
    flowCode = view.slice(at + "<script>".length, view.indexOf("</script>", at));
  }
  return flowCode;
}

// The map as the panel's own script draws it, for the data the page would hand it (flowData), at a width.
export function drawFlow(data, width = 900) {
  const box = { innerHTML: "", parentNode: { clientWidth: width }, contains: () => false, querySelector: () => null };
  const holder = { getAttribute: () => JSON.stringify(data) };
  const root = {
    querySelector: (sel) => (sel === "[data-sh-flow-data]" ? holder : sel === "[data-sh-flow]" ? box : null),
    addEventListener() {},
  };
  const sandbox = {
    $wire: { $el: root, $id: "demo", toggleFlow() {} },
    Livewire: { hook() {} },
    window: { addEventListener() {}, scrollY: 0, scrollTo() {} },
    document: { activeElement: null },
    clearTimeout() {},
    setTimeout() {},
    Math,
    Number,
    JSON,
    String,
    Object,
  };
  vm.runInNewContext(flowScript(), sandbox, { timeout: 500 });
  return box.innerHTML;
}

// ------------------------------------------------------------------ the sample

export function moreB(m, store) {
  const r = rng(seedOf(store.domain + ":b"));
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const d = storeInsights(store);
  const withPic = store.products.filter((p) => p.image);
  const top = m.sample.top.filter((t) => t.product);
  // the products shoppers meet first: what the searches find, then the rest of the catalogue with a picture
  const seen = new Set();
  const pool = [...top.map((t) => t.product), ...withPic].filter((p) => !seen.has(p.id) && seen.add(p.id));
  const prod = (i) => pool[i % Math.max(1, pool.length)] || null;
  const card = (p) => (p ? { title: p.title, picture: pic(p.image, 120), price: p.price, category: p.type || null, url: p.url || null } : null);
  const word = (i) => (top[i] || top[0] || m.sample.top[0] || {}).query || null;
  // a search that found nothing on the store's own site, measured (real), or none
  const miss = (store.showcases || []).find((s) => s.store?.status === "zero" || s.store?.count === 0)?.query || null;
  const prices = withPic.map((p) => p.price).filter((n) => n > 0).sort((a, b) => a - b);
  const median = prices[Math.floor(prices.length / 2)] || 150;
  const first = 1000 + int(120, 880);

  // ---- the list: a row per shopper, as ShopperJourneys::rows gives them
  const row = (o) => ({ live: false, bounced: false, cart_waiting: false, bought: false, cart: 0, order_total: 0, missed: null, first_search: null, first_ask: null, campaign: null, viewed: 0, products: [], visits: 1, level: "warm", ...o });
  const rows = [
    row({ live: true, interest: int(78, 92), source: "instagram", device: "iphone", visits: 2, first_search: word(0), viewed: 3, products: [card(prod(0)), card(prod(5)), card(prod(6))], trail: ["search", "view", "view"], ago: 0, level: "hot" }),
    row({ cart_waiting: true, interest: int(70, 84), source: "google", device: "android", visits: 3, first_search: word(1), cart_title: prod(1)?.title, cart: prod(1)?.price || median, viewed: 2, products: [card(prod(1)), card(prod(7))], trail: ["search", "view", "ask", "view", "cart"], ago: int(14, 50), level: "hot", one: true }),
    row({ bought: true, interest: int(64, 76), source: "google", device: "computer", first_search: word(2), bought_title: prod(2)?.title, order_total: Math.round((prod(2)?.price || median) * 1.4), viewed: 4, products: [card(prod(2)), card(prod(8)), card(prod(9))], trail: ["search", "view", "view", "cart", "buy"], ago: int(70, 180), level: "hot" }),
    ...(miss ? [row({ missed: miss, interest: int(40, 55), source: "direct", device: "iphone", first_search: miss, trail: ["miss", "browse"], ago: int(190, 300) })] : []),
    row({ interest: int(48, 60), source: "facebook", device: "iphone", visits: 4, viewed: 5, products: [card(prod(3)), card(prod(10)), card(prod(11))], trail: ["browse", "view", "view", "view"], ago: int(320, 600) }),
    row({ interest: int(30, 42), source: "whatsapp", device: "android", first_ask: true, trail: ["ask", "browse"], ago: int(700, 1100), level: "cold" }),
    row({ bought: true, interest: int(58, 68), source: "email", device: "computer", visits: 3, bought_title: prod(4)?.title, order_total: Math.round((prod(4)?.price || median) * 2), viewed: 2, products: [card(prod(4)), card(prod(12))], trail: ["browse", "view", "cart", "buy"], ago: int(1500, 2400) }),
    row({ bounced: true, interest: int(4, 12), source: "facebook_ad", device: "iphone", trail: [], ago: int(2600, 3400), level: "cold" }),
    row({ interest: int(22, 34), source: "google", device: "phone", first_search: word(3), viewed: 1, products: [card(prod(13))], trail: ["search", "view"], ago: int(3600, 5000), level: "cold" }),
  ].map((x, i) => ({ ...x, number: first + 37 - i * 4 }));

  // ---- the groups at the top (ShopperJourneys::groups)
  const total = int(180, 420);
  const groups = {
    live: { n: int(2, 6) },
    left: { n: int(5, 14), money: Math.round(median * int(6, 15)) },
    again: { n: int(9, 22), not_bought: int(4, 9) },
    miss: { n: miss ? int(3, 11) : 0, top: miss },
    adout: { n: int(6, 18), pct: int(38, 64) },
  };

  // ---- the flow: shoppers' paths, source → first step → product → cart → buy (ShopperJourneys::flow)
  const sources = ["google", "instagram", "facebook", "direct", "email"];
  const share = [0.36, 0.24, 0.18, 0.14, 0.08];
  const paths = [];
  sources.forEach((src, si) => {
    let left = Math.round(total * share[si]);
    const firsts = [["search", 0.34], ["ask", 0.06], ["browse", 0.38], ["bounce", 0.22 + (src === "facebook" ? 0.14 : 0)]];
    for (const [how, part] of firsts) {
      const n = Math.max(1, Math.round(left * part));
      if (how === "bounce") {
        paths.push({ path: [src, "bounce", null, null, null], n, f: 0 });
        continue;
      }
      const sawP = how === "search" ? 0.82 : how === "ask" ? 0.7 : 0.55;
      const saw = Math.round(n * sawP);
      const added = Math.round(saw * (how === "search" ? 0.34 : 0.18));
      const bought = Math.round(added * (how === "search" ? 0.62 : 0.45));
      if (n - saw > 0) paths.push({ path: [src, how, "no", null, null], n: n - saw, f: 0 });
      if (saw - added > 0) paths.push({ path: [src, how, "yes", "no", null], n: saw - added, f: 0 });
      if (added - bought > 0) paths.push({ path: [src, how, "yes", "yes", "no"], n: added - bought, f: 0 });
      if (bought > 0) paths.push({ path: [src, how, "yes", "yes", "yes"], n: bought, f: 0 });
    }
  });
  const sum = (test) => paths.filter(test).reduce((a, p) => a + p.n, 0);
  const rate = (how) => sum((p) => p.path[1] === how && p.path[4] === "yes") / Math.max(1, sum((p) => p.path[1] === how));
  const bounceOf = (src) => sum((p) => p.path[0] === src && p.path[1] === "bounce") / Math.max(1, sum((p) => p.path[0] === src));
  const worst = sources.reduce((a, b) => (bounceOf(b) > bounceOf(a) ? b : a));
  const flow = { sources, paths, searchRate: rate("search"), browseRate: rate("browse"), worst, worstPct: Math.round(bounceOf(worst) * 100) };

  // ---- one shopper's way: the one whose cart waits
  const A = prod(1), B = prod(7), C = prod(14) || prod(2);
  const cartPrice = A?.price || median;
  const step = (kind, o = {}) => ({ kind, text: null, n: null, url: null, picture: null, price: null, category: null, seconds: null, ...o });
  const view = (p, seconds) => step("view", { text: p?.title || null, picture: pic(p?.image, 120), price: p?.price ?? null, category: p?.type || null, url: p?.url || null, seconds });
  const days = int(2, 5);
  const one = {
    number: rows.find((x) => x.one).number,
    source: "google",
    device: "android",
    visits: 3,
    days,
    seconds: int(520, 760),
    searches: 3,
    questions: 1,
    viewed: 3,
    cart: cartPrice,
    cart_title: A?.title || null,
    interest: rows.find((x) => x.one).interest,
    level: "hot",
    last: int(14, 50),
    visits_shown: [
      { number: 1, at: days, source: "google", device: "android", seconds: int(180, 300), steps: [step("browse", { page: "home" }), step("search", { text: word(1), n: top[1]?.searches ? int(6, 24) : int(4, 12) }), view(A, int(35, 70)), view(B, int(12, 30)), step("out", { where: "product" })] },
      { number: 2, at: 1, source: "google", device: "android", seconds: int(90, 160), steps: [step("search", { text: word(1), n: int(6, 24) }), view(A, int(30, 60)), step("out", { where: "product" })] },
      { number: 3, at: 0, source: "google", device: "android", seconds: int(300, 460), steps: [step("search", { text: word(0), n: int(5, 18) }), view(C, int(15, 40)), step("ask", { ask: true }), view(A, int(60, 120)), step("cart", { text: A?.title || null, price: cartPrice, url: A?.url || null }), step("out", { where: "cart" })] },
    ],
    looked: [
      { ...card(A), views: 3, seconds: int(125, 240), inCart: true },
      { ...card(C), views: 1, seconds: int(15, 40) },
      { ...card(B), views: 1, seconds: int(12, 30) },
    ].filter((p) => p.title),
    // what else fits: the same kind of product (real kinds)
    suits: pool.filter((p) => p.id !== A?.id && p.type && p.type === A?.type).slice(0, 2).map((p) => ({ ...card(p), why: "alike" })),
    alikeCarts: int(2, 7),
  };
  const kinds = [A, B, C].map((p) => p?.type).filter(Boolean);
  const kindCount = new Map();
  for (const k of kinds) kindCount.set(k, (kindCount.get(k) || 0) + 1);
  one.interests = [...kindCount.entries()].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n, pct: Math.round((100 * n) / kinds.length) }));

  // ---- insights: the most viewed products that were not added (sample counts on real products), with what the
  // catalogue itself says about each (real: its price against its kind's, its description, its stock)
  const kindMedian = (type) => {
    const list = store.products.filter((p) => p.type === type && p.price > 0).map((p) => p.price).sort((a, b) => a - b);
    return list.length >= 3 ? list[Math.floor(list.length / 2)] : null;
  };
  const viewedNoAdd = pool.slice(2, 8).map((p, i) => {
    const views = Math.round(total * (0.42 - i * 0.05) * (0.9 + r() * 0.2));
    const adds = Math.max(0, Math.round(views * (0.004 + r() * 0.012)));
    const km = kindMedian(p.type);
    const why = !p.inStock ? "stock" : km && p.price > km * 1.25 ? "price" : (p.text || "").length < 120 ? "text" : null;
    return { title: p.title, picture: pic(p.image, 120), views, adds, why, kind: p.type };
  }).sort((a, b) => b.views - a.views);
  const noclick = top.slice(3, 6).map((t) => ({ query: t.query, n: int(4, 14) }));

  // ---- saved: hearts and sign-ups (sample counts on real products and the store's own search words)
  const savedShelf = pool.slice(0, 5).map((p, i) => ({ title: p.title, picture: pic(p.image, 360), saved: Math.max(3, int(28, 46) - i * int(4, 7)), bought: int(1, 6) }));
  const alerts = [
    { who: "customer", follows: [word(0), word(3)].filter(Boolean), since: int(3, 9), often: "weekly" },
    { who: "customer", follows: [word(1)].filter(Boolean), since: int(10, 20), often: "instant" },
    { who: "customer", follows: [word(2), word(4)].filter(Boolean), since: int(1, 2), often: "weekly", waiting: true },
  ];
  const savers = [
    { who: "anonymous", since: int(1, 4), products: [prod(0), prod(3), prod(6)].filter(Boolean) },
    { who: "customer", since: int(5, 12), products: [prod(1), prod(2)].filter(Boolean) },
    { who: "anonymous", since: int(12, 25), products: [prod(4)].filter(Boolean) },
  ].map((s) => ({ ...s, products: s.products.map(card) }));
  const signupsN = int(14, 40);
  const listsN = int(30, 90);
  const followed = [word(0), word(1), word(2), word(3)].filter(Boolean).map((q, i) => ({ query: q, people: Math.max(1, int(13, 17) - i * 4) }));
  const sent = int(40, 120);

  return {
    total,
    rows,
    groups,
    flow,
    one,
    miss,
    facts: d,
    viewedNoAdd,
    noclick,
    saved: {
      kpi: { visits: total, searched: Math.round(total * 0.41), waiting: 0, signups: signupsN, lists: listsN, products: listsN * int(2, 4) },
      shelf: savedShelf,
      alerts,
      alertsTotal: signupsN,
      savers,
      saversTotal: listsN,
      followed,
      mails: { following: signupsN, signups: int(4, 12), sent, opened: Math.round(sent * 0.52), clicked: Math.round(sent * 0.17), revenue: Math.round(median * int(2, 6)) },
    },
  };
}
