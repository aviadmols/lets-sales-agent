// What the panel demo shows, for one store. Rule ו: no private data. Two kinds of facts, kept apart:
//   real   – the store's products, pictures, prices, types, pages and policies, and searches measured on its
//            own site (store.showcases), all public;
//   sample – the activity (how many searched, added, bought), invented for the example and marked as one on
//            every screen. The sample is built on the real catalogue: the searches are the store's own words,
//            what they found are its own products. The same store always gets the same sample.

import { letsSearch, topWords } from "../showcase.js";
import { storeInsights } from "../insights.js";
import { w } from "./words.js";

const seedOf = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
// a small steady random, from the store's address
function rng(seed) {
  let x = seed || 1;
  return () => ((x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32);
}

import { money as price } from "../language.js";
export const money = (n) => price(n || 0); // the store's currency (language.js)
export const pic = (src, w = 240) => (src ? src + (src.includes("?") ? "&" : "?") + "width=" + w : null);
const W = (key, params) => w("model", key, params);
// the days' names in the screen's language (content/panel/model*.json), read when a panel is drawn
const DAY = (i) => W(`day_${i}`);
const SHORT = (i) => W(`short_${i}`);
const dateOf = (d) => `${d.getDate()}.${d.getMonth() + 1}`;

export function panelModel(store, { owner, pages = [], hour } = {}) {
  const r = rng(seedOf(store.domain));
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const d = storeInsights(store);
  const products = store.products;
  const byId = new Map(products.map((p) => [p.id, p]));
  const withPic = products.filter((p) => p.image);
  const prices = products.map((p) => p.price).filter((n) => n > 0).sort((a, b) => a - b);
  const median = prices[Math.floor(prices.length / 2)] || 150;

  // the searches: the store's own kinds of product first, then the words its titles repeat
  const words = [...new Set([...d.topTypes.map((t) => t.name), ...topWords(products, 10)])].filter(Boolean).slice(0, 8);
  const base = Math.max(18, Math.min(520, Math.round((d.products || 120) * 0.1) + int(8, 40)));
  const top = words.map((q, i) => {
    const hit = letsSearch(store, q, 1).ids[0];
    const p = hit && byId.get(hit);
    const searches = Math.max(4, Math.round(base * (1.25 - i * 0.13) * (0.85 + r() * 0.3)));
    return { query: q, searches, before: i === 2 ? 0 : Math.round(searches / (0.75 + r() * 0.6)), found: p?.title || "", picture: pic(p?.image, 120), product: p || null };
  });

  // a week of searches, day by day (today last)
  const today = new Date();
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today.getTime() - (6 - i) * 864e5);
    return { day, searches: Math.round(base * 1.9 * (0.7 + r() * 0.6)) };
  });
  const asked = week.reduce((s, w) => s + w.searches, 0);
  const foundPct = int(83, 92);
  const adds = Math.round(asked * (0.045 + r() * 0.03));
  const orders = Math.max(1, Math.round(adds * (0.3 + r() * 0.12)));
  const revenue = orders * median * (1.3 + r() * 0.5);
  const best = week.reduce((a, b) => (b.searches > a.searches ? b : a));

  // what waits for the owner: measured on their site first (real), then the sample
  const misses = (store.showcases || []).filter((s) => s.store?.status === "zero" || s.store?.count === 0);
  const fixes = [];
  for (const s of misses.slice(0, 1)) {
    const found = (s.lets?.ids || []).map((id) => byId.get(id)).filter(Boolean);
    fixes.push({ key: "miss", chip: "quick", unit: "searches", count: int(4, 14), title: W("miss_title", { query: s.query }), struck: s.query, text: W("miss_text", { count: found.length || s.lets?.count || "" }).replace("  ", " "), action: W("miss_action"), pictures: found.slice(0, 2).map((p) => pic(p.image, 120)), real: true });
  }
  const thin = withPic.find((p) => p.text.length < 40);
  if (thin) fixes.push({ key: "info", chip: "nice", unit: "products", count: 1, title: thin.title, text: W("thin_text"), action: W("thin_action"), pictures: [pic(thin.image, 120)], real: true });
  const returns = pages.find((p) => /החזר|החלפ|return|refund/i.test(p.title));
  fixes.push({ key: "ask", chip: "asked", unit: "times", count: int(3, 9), title: W("ask_question"), text: returns ? W("ask_ready", { page: returns.title }) : W("ask_missing"), action: returns ? W("ask_ready_action") : W("ask_missing_action"), pictures: [], real: false });
  if (fixes.length < 3 && top[3]) fixes.push({ key: "noclick", chip: "nice", unit: "searches", count: int(5, 12), title: W("noclick_title", { query: top[3].query }), text: W("noclick_text"), action: W("noclick_action"), pictures: top[3].picture ? [top[3].picture] : [], real: false });

  // a fix approved, and what it did since (sample)
  const winOf = top[1] || top[0];
  const wins = winOf ? [{ searched: winOf.query, finds: winOf.product?.type || winOf.found, picture: winOf.picture, approved: dateOf(new Date(today.getTime() - 9 * 864e5)), found: int(18, 60), adds: int(3, 12), sales: money(median * int(2, 6)) }] : [];
  if (top[4]) wins.push({ searched: top[4].query, finds: top[4].product?.type || top[4].found, picture: top[4].picture, found: int(6, 20) });

  // what went to the cart through search (sample, the store's products)
  const sold = top.filter((t) => t.product).slice(0, 5).map((t, i) => ({ title: t.product.title, picture: pic(t.product.image, 360), adds: Math.max(1, Math.round(adds * (0.22 - i * 0.035))), phrase: t.query, photo: i === 3 }));

  // right now in the store: searches, a question answered from a real page, a photo search (sample)
  const policy = pages.find((p) => /החזר|החלפ|משלוח|return|refund|shipping/i.test(p.title));
  const feed = [];
  top.slice(0, 5).forEach((q, i) => {
    feed.push({ kind: "search", query: q.query, got: q.found || "", picture: q.picture, when: i === 0 ? W("now") : W("minutes", { n: i * 4 + 1 }) });
    if (i === 1 && policy) feed.push({ kind: "ask", query: W("ask_question"), got: W("answered_from", { page: policy.title }), picture: null, when: W("minutes", { n: 6 }) });
    if (i === 2 && sold[0]) feed.push({ kind: "photo", query: W("photo_search"), got: sold[0].title, picture: sold[0].picture, when: W("minutes", { n: 11 }) });
  });

  const greet = hour == null || !Number.isFinite(hour) ? "morning" : hour < 5 ? "night" : hour < 12 ? "morning" : hour < 17 ? "noon" : hour < 21 ? "evening" : "night";
  return {
    store: { name: store.name, domain: store.domain, url: store.origin, platform: store.platform, initials: initialsOf(store.name) },
    owner: owner || "",
    greet,
    real: { products: d.products, photos: store.complete === false ? d.products : withPic.length, pages, types: d.topTypes, sample: withPic.slice(0, 12) },
    sample: {
      days: 7,
      revenue: money(revenue),
      orders,
      adds,
      asked,
      foundPct,
      change: { revenue: int(8, 34), adds: int(4, 22), orders: int(3, 18) },
      week: week.map((w) => ({ label: SHORT(w.day.getDay()), searches: w.searches, best: w === best })),
      bestDay: DAY(best.day.getDay()),
      bestQuery: top[0]?.query || "",
      top,
      fixes: fixes.slice(0, 3),
      fixesTotal: fixes.length + int(2, 6),
      wins,
      sold,
      feed: feed.slice(0, 6),
    },
  };
}

function initialsOf(name) {
  return String(name).trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "L";
}
