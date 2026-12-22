// More of the panel demo's facts, for the searches, improvements, knowledge and settings screens. Same two kinds as
// model.js, kept apart: what is real (the store's products, words, pages and policies, and the searches its own site
// was measured on) and the sample (counts, invented for the example, marked as one by the frame). Built on the
// model's sample (panelModel) so the numbers agree across screens; the same store always gets the same sample.
// Every word shown comes from LETS's lang (lang.js) or from pitch/content/panel (words.js), never from here.

import { t, tc } from "../lang.js";
import { w } from "./words.js";
import { letsSearch, topWords } from "../showcase.js";
import { money, pic } from "./model.js";

const seedOf = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 11);
function rng(seed) {
  let x = seed || 1;
  return () => ((x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32);
}
const humanTag = (tag) => tag.length <= 24 && !/[_:=]|^\d+$/.test(tag);
const dayMonth = (d) => `${d.getDate()}.${d.getMonth() + 1}`;
const clock = (d) => `${dayMonth(d)}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

// the sentences of a page that answer: the first ones that name what was asked, up to a short answer's length
function excerpt(text, match, max = 240) {
  // whole sentences only: a table's headings or a menu's lines are not an answer
  const sentences = String(text || "").split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 40 && s.split(/\s+/).length >= 7);
  const start = Math.max(0, sentences.findIndex((s) => match.test(s)));
  let out = "";
  for (const s of sentences.slice(start)) {
    if ((out + " " + s).length > max) break;
    out = (out + " " + s).trim();
  }
  return out || sentences[start]?.slice(0, max) || String(text || "").replace(/\s+/g, " ").trim().slice(0, max);
}

// two of the store's own title words that are one word, singular and plural (the family a shopper types both ways)
function familyPair(products) {
  const words = topWords(products, 60);
  const has = new Set(words);
  for (const a of words) {
    if (!/^[א-ת]{3,}$/.test(a)) continue;
    const base = a.replace(/[ךםןףץ]$/, (c) => ({ ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" })[c]);
    for (const b of [base + "ים", base + "ות", a.replace(/ה$/, "ות")]) if (b !== a && has.has(b)) return [a, b];
  }
  return null;
}

// a slip of the keys in one of the store's words (two letters swapped), as Let's fixes it alone
const slip = (word) => {
  const i = Math.floor(word.length / 2);
  return word.slice(0, i - 1) + word[i] + word[i - 1] + word.slice(i + 1);
};

const cache = new WeakMap();
export function moreA(m, store) {
  if (cache.has(m)) return cache.get(m);
  const r = rng(seedOf(store.domain));
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const s = m.sample;
  const products = store.products;
  const byId = new Map(products.map((p) => [p.id, p]));
  const prices = products.map((p) => p.price).filter((n) => n > 0).sort((a, b) => a - b);
  const median = prices[Math.floor(prices.length / 2)] || 150;
  const card = (p, wd = 240) => ({ id: p.id, title: p.title, picture: pic(p.image, wd), price: p.price > 0 ? money(p.price) : "", url: p.url });
  const pages = m.real.pages || [];
  const misses = (store.showcases || []).filter((x) => x.store?.status === "zero" && x.lets?.count);
  const returnsRe = new RegExp(w("questions", "returns_match"), "i");
  const shippingRe = new RegExp(w("questions", "shipping_match"), "i");
  const returnsPage = pages.find((p) => returnsRe.test(p.title) || returnsRe.test(p.text.slice(0, 400)));
  const shippingPage = pages.find((p) => p !== returnsPage && (shippingRe.test(p.title) || shippingRe.test(p.text.slice(0, 400))));
  const now = new Date();
  const ago = (days, hours = 0) => new Date(now.getTime() - days * 864e5 - hours * 36e5);

  // ---------------------------------------------------------------- searches ("מה מחפשים")
  const questionsN = Math.round(s.asked * (0.06 + r() * 0.04));
  const photosN = Math.max(3, Math.round(s.asked * (0.02 + r() * 0.02)));
  const kpis = {
    searches: s.asked,
    before: Math.round(s.asked / (1 + int(6, 24) / 100)),
    questions: questionsN,
    answeredPct: int(78, 92),
    photos: photosN,
    photoAdds: Math.max(1, Math.round(photosN * (0.18 + r() * 0.2))),
    foundPct: s.foundPct,
    fixes: s.fixesTotal,
  };
  const most = Math.max(...s.week.map((d) => d.searches));
  const bars = s.week.map((d) => ({ label: d.label, n: d.searches, h: Math.round((100 * d.searches) / most), peak: d.best }));
  const peak = s.week.find((d) => d.best);
  const rising = s.top.filter((q) => !q.before || q.searches > q.before).slice(0, 4).map((q) => ({ ...q, pct: q.before ? Math.round(((q.searches - q.before) / q.before) * 100) : null }));
  const rows = [
    ...s.top.map((q) => {
      const adds = Math.max(0, Math.round(q.searches * (0.06 + r() * 0.14)));
      return { query: q.query, searches: q.searches, before: q.before, found: q.found, picture: q.picture, empty: false, clicked: int(36, 84), adds, sales: Math.round(adds * median * (0.25 + r() * 0.25)) };
    }),
    ...misses.slice(0, 2).map((x) => ({ query: x.query, searches: int(3, 12), before: 0, found: "", picture: null, empty: true, clicked: null, adds: 0, sales: 0 })),
  ].sort((a, b) => b.searches - a.searches);

  // what shoppers ask: the store's own policy pages answer the first ones; one waits for an answer
  const asked = [];
  if (returnsPage) asked.push({ key: "returns", page: returnsPage, re: returnsRe });
  if (shippingPage) asked.push({ key: "shipping", page: shippingPage, re: shippingRe });
  const questions = asked.map((a, i) => {
    const last = ago(i, int(1, 9));
    const times = int(3, 14);
    return { question: w("questions", a.key), times, from: "page", where: a.page.title, answered: true, answer: excerpt(a.page.text, a.re), last: clock(last), first: times > 1 ? clock(ago(int(3, 6))) : null };
  });
  questions.push({ question: w("questions", "gift"), times: int(2, 6), from: "none", answered: false, answer: null, last: clock(ago(0, int(2, 20))), first: null });

  // photo searches: what a shopper's photo found among the store's products (the photo here is one of its products)
  const withPic = products.filter((p) => p.image);
  const photos = [];
  for (const p of withPic.filter((_, i) => i % 5 === 2).slice(0, 3)) {
    const hit = letsSearch(store, p.type || topWords([p, p], 1)[0] || p.title, 12);
    const found = hit.ids.map((id) => byId.get(id)).filter((x) => x?.image).slice(0, 4);
    if (found.length) photos.push({ photo: pic(p.image, 240), title: found[0].title, found: found.map((f) => card(f, 120)), total: hit.count, at: clock(ago(int(0, 5), int(1, 20))) });
  }

  // their own words: the store's title words, by how often shoppers typed them (sample)
  const cloud = topWords(products, 14).map((word, i) => ({ phrase: word, n: Math.max(2, Math.round(s.top[0]?.searches * (1.1 - i * 0.07) * (0.8 + r() * 0.4)) || int(2, 20)) })).sort((a, b) => b.n - a.n);

  // a search tried here: the first searched words, run on the Let's engine over the store's real catalogue
  const tryQuery = rows.find((x) => !x.empty)?.query || "";
  const tried = tryQuery ? letsSearch(store, tryQuery, 8) : { count: 0, ids: [] };
  const tryIt = { words: tryQuery, total: tried.count, products: tried.ids.map((id) => byId.get(id)).filter(Boolean).map((p) => card(p, 240)) };

  // ---------------------------------------------------------------- improvements ("שיפורים")
  const fixes = [];
  for (const x of misses.slice(0, 2)) {
    const found = x.lets.ids.map((id) => byId.get(id)).filter(Boolean);
    const n = int(4, 16);
    fixes.push({
      key: "synonym:" + x.query, kind: "nothing", chip: "quick", count: n, unit: "searches", oneTap: true,
      title: t("improvement::today.synonym.title", { term: x.query }), struck: x.query,
      text: tc("improvement::today.synonym.text", x.lets.count, { means: x.base }),
      action: t("improvement::today.synonym.action"),
      suggestion: { type: "rule", from: x.query, to: x.base, products: found.slice(0, 3).map((p) => card(p, 160)), more: Math.max(0, x.lets.count - 3) },
      secondary: t("improvement::today.synonym.other"), typed: [{ text: x.query, n }],
    });
  }
  const pair = familyPair(products);
  if (pair) {
    const n = int(6, 22);
    fixes.push({
      key: "family:" + pair.join("|"), kind: "nothing", chip: n >= 10 ? "quick" : "nice", count: n, unit: "searches", oneTap: true,
      title: t("search::today.fix.family.title", { words: pair.join(" · ") }),
      text: tc("search::today.fix.family.text", pair.length),
      action: t("search::today.fix.family.action"),
      suggestion: { type: "words", words: pair },
      secondary: t("search::today.fix.family.edit"), typed: pair.map((x) => ({ text: x, n: int(2, 12) })),
    });
  }
  for (const q of questions.filter((x) => x.answered)) {
    fixes.push({
      key: "faq:" + q.question, kind: "question", chip: "asked", count: q.times, unit: "times", oneTap: !!q.answer,
      title: `“${q.question}”`, text: t("improvement::today.faq.text"), action: t(q.answer ? "improvement::today.faq.publish" : "improvement::today.faq.action"),
      suggestion: q.answer ? { type: "answer", answer: q.answer } : null,
      secondary: t("improvement::today.faq.open"), typed: [{ text: q.question, n: q.times }],
    });
  }
  const open = questions.find((x) => !x.answered);
  if (open) fixes.push({ key: "open", kind: "question", chip: "asked", count: open.times, unit: "times", oneTap: false, title: `“${open.question}”`, text: t("assistant::today.open.text"), action: t("assistant::today.open.action"), suggestion: null, secondary: null, typed: [] });
  const ideaWord = s.top[1]?.query || s.top[0]?.query;
  if (ideaWord) fixes.push({ key: "idea", kind: "idea", chip: "bigger", count: int(8, 30), unit: "searches", oneTap: false, title: w("questions", "idea_topic", { word: ideaWord }), text: t("improvement::today.gap.text"), action: t("improvement::today.gap.action"), suggestion: null, secondary: null, typed: [] });

  // fixed alone: slips of the keys in the store's words, each with what it found since
  const auto = topWords(products, 12).filter((x) => x.length >= 4).slice(0, 3).map((word, i) => {
    const hit = letsSearch(store, word, 1).ids[0];
    return { key: "typo:" + word, kind: "typo", from: slip(word), to: word, at: dayMonth(ago(int(2, 12) + i)), found: int(3, 40), picture: pic(byId.get(hit)?.image, 120) };
  });
  const autoTotal = auto.length + int(2, 9);

  // approved: the fixes the sample's owner approved (model.js's wins), and what they did since
  const approved = s.wins.map((x, i) => ({ searched: x.searched, finds: x.finds, picture: x.picture, approved: x.approved || dayMonth(ago(int(14, 25))), money: i === 0 ? x.sales : "", found: x.found, adds: x.adds ?? int(1, 6) }));
  const tally = { approved: approved.length + int(1, 4), found: approved.reduce((a, x) => a + x.found, 0) + int(20, 140), sales: money(median * int(4, 14)) };
  const GOAL = 95;
  const goal = { goal: GOAL, pct: s.foundPct, waiting: fixes.length, after: Math.min(GOAL, s.foundPct + fixes.length * int(1, 2)) };

  // ---------------------------------------------------------------- knowledge ("הידע של החנות")
  const strip = withPic.slice(0, 18).map((p) => ({ id: p.id, title: p.title, picture: pic(p.image, 160) }));
  const openP = withPic[0];
  const words = new Set(topWords(products, 40));
  let understood = null;
  if (openP) {
    const tags = [];
    for (const word of openP.title.split(/[^\p{L}]+/u)) if (words.has(word.toLowerCase())) tags.push({ label: word, from: "title" });
    if (openP.type) tags.push({ label: openP.type, from: "page" });
    if (openP.vendor) tags.push({ label: openP.vendor, from: "page" });
    for (const tag of (openP.tags || []).filter(humanTag).slice(0, 4)) tags.push({ label: tag, from: "page" });
    const cap = store.captions?.[openP.id];
    for (const word of (cap?.words || []).slice(0, 4)) tags.push({ label: word, from: "photo" });
    understood = { ...card(openP, 480), tags: tags.filter((x, i) => tags.findIndex((y) => y.label === x.label) === i).slice(0, 9), saw: cap?.caption || "" };
  }
  const knowledge = {
    pages: pages.map((p) => ({ title: p.title, url: p.url, summary: p.text.slice(0, 130).trim() + (p.text.length > 130 ? "…" : ""), answered: int(2, 30), read: true })),
    strip, open: understood,
    knows: { products: m.real.products, photos: m.real.photos, pages: pages.length, added: 0 },
  };

  // ---------------------------------------------------------------- settings ("הגדרות")
  const followedN = { following: int(12, 60), signups: int(4, 20), sent: int(20, 90) };
  followedN.opened = Math.round(followedN.sent * (0.42 + r() * 0.2));
  followedN.clicked = Math.round(followedN.opened * (0.3 + r() * 0.2));
  followedN.revenue = money(median * int(1, 5));
  const settings = {
    sells: [...new Set(m.real.types.map((x) => x.name).filter(Boolean))].slice(0, 5),
    reachWord: s.top[0]?.query || "",
    followed: followedN,
    followedRows: s.top.slice(0, 4).map((q, i) => ({ query: q.query, people: Math.max(1, Math.round(followedN.following * (0.32 - i * 0.07))) })),
    assistant: { asked: questionsN * 4, answered: Math.round(questionsN * 4 * (kpis.answeredPct / 100)), waiting: questions.filter((x) => !x.answered).length + int(0, 2) },
  };

  const out = { kpis, bars, peak, rising, rows, questions, photos, cloud, tryIt, fixes, auto, autoTotal, approved, tally, goal, knowledge, settings };
  cache.set(m, out);
  return out;
}
