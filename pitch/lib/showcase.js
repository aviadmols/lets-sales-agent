// Picks searches that show the difference: a word the store's own catalogue uses, typed the way a
// shopper might (plural, a slip, the wrong keyboard), run on the store's search and on the LETS engine.
// Only measured results come back; nothing is assumed.

import { runSearch } from "../../lib/scan.js";
import { searchEngine } from "./lets.js";
import { indexItems } from "./catalog.js";

const STOP = new Set("של עם על את או גם לא כל זה זו בגודל סט ערכת דגם צבע מידה חדש חדשה the and for with set of in new".split(" "));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function topWords(products, max = 8) {
  const counts = new Map();
  for (const p of products) {
    const seen = new Set();
    for (const raw of p.title.split(/[^\p{L}]+/u)) {
      const w = raw.toLowerCase();
      if (seen.has(w) || STOP.has(w)) continue;
      if (!(/^[א-ת]{3,}$/.test(w) || /^[a-z]{4,}$/.test(w))) continue;
      seen.add(w);
      counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  return [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, max).map(([w]) => w);
}

let reverseKeys;
// Hebrew letters typed with the keyboard left on English (the engine reads it back, the store usually doesn't).
function onEnglishKeyboard(word, engine) {
  if (!reverseKeys) {
    reverseKeys = {};
    for (const c of "qwertyuiopasdfghjkl;zxcvbnm,.") {
      const he = engine.fromKeyboard(c);
      if (he && he.length === 1 && !reverseKeys[he]) reverseKeys[he] = c;
    }
  }
  const finals = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
  const out = [...word].map((ch) => reverseKeys[finals[ch] || ch]);
  return out.every(Boolean) ? out.join("") : null;
}

function variants(word, engine) {
  const out = [];
  const hebrew = /^[א-ת]+$/.test(word);
  if (hebrew) {
    if (/(ים|ות)$/.test(word)) out.push({ query: word.slice(0, -2), kind: "יחיד במקום רבים" });
    else out.push({ query: word.replace(/[ךםןףץ]$/, (c) => ({ ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" })[c]) + "ים", kind: "רבים במקום יחיד" });
    out.push({ query: "ה" + word, kind: "עם ה' הידיעה" });
    const typed = onEnglishKeyboard(word, engine);
    if (typed) out.push({ query: typed, kind: "מקלדת באנגלית" });
  }
  if (word.length >= 4) {
    const i = Math.floor(word.length / 2);
    out.push({ query: word.slice(0, i - 1) + word[i] + word[i - 1] + word.slice(i + 1), kind: "שגיאת הקלדה" });
  }
  return out;
}

// A slip on a word of this store's own catalogue that Let's still gets right, measured now: the slipped word, and the
// word it stands for, when what Let's puts first really is what the word names. `avoid`: a word already shown. null if none.
// The words tried: what the products are (their types, most common first), then the words their names use most.
// A slip that is itself a word of the catalogue ("אורך" for "ארוך") is no slip, and is skipped.
export function typoExample(store, avoid = null) {
  const engine = searchEngine();
  const titleOf = new Map(store.products.map((p) => [p.id, engine.normalize(p.title)]));
  const known = new Set([...titleOf.values()].flatMap((t) => t.split(/\s+/)));
  const types = new Map();
  for (const p of store.products) for (const w of String(p.type || "").toLowerCase().split(/[^\p{L}]+/u)) if (/^[א-ת]{4,}$|^[a-z]{4,}$/.test(w)) types.set(w, (types.get(w) || 0) + 1);
  const words = [...new Set([...[...types.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w), ...topWords(store.products)])];
  for (const word of words) {
    if (word === avoid) continue;
    const slip = variants(word, engine).find((v) => v.kind === "שגיאת הקלדה");
    if (!slip || slip.query === word || known.has(engine.normalize(slip.query))) continue;
    const core = engine.normalize(word);
    const lets = letsSearch(store, slip.query, 3);
    if (lets.count && lets.ids.every((id) => titleOf.get(id)?.includes(core))) return { slip: slip.query, word };
  }
  return null;
}

const buildCache = new Map();
// built again when more photos were read (their words join the index)
export function engineIndex(store) {
  const key = store.domain + "|" + store.readAt + "|" + store.products.length + "|" + Object.keys(store.captions || {}).length;
  if (!buildCache.has(key)) buildCache.set(key, searchEngine().build(indexItems(store.products, store.captions)));
  return buildCache.get(key);
}

export function letsSearch(store, query, max = 12) {
  const hits = searchEngine().search(engineIndex(store), query);
  return { count: hits.length, ids: hits.slice(0, max).map((h) => h.id) };
}

// up to `want` showcases where the store's search finds less than LETS; checks at most 6 searches on the store
export async function findShowcases(store, want = 3) {
  const engine = searchEngine();
  const candidates = [];
  const titleOf = new Map(store.products.map((p) => [p.id, engine.normalize(p.title)]));
  for (const base of topWords(store.products)) {
    const core = engine.normalize(base).replace(/(ימ|ות)$/, "");
    for (const v of variants(base, engine)) {
      const lets = letsSearch(store, v.query);
      // count only when what LETS put first really is the product the word names
      const relevant = lets.ids.slice(0, 3).every((id) => titleOf.get(id)?.includes(core));
      if (lets.count && relevant) candidates.push({ ...v, base, lets });
    }
  }
  // one per kind first, so the demo shows different ways shoppers type
  candidates.sort((a, b) => b.lets.count - a.lets.count);
  const order = [];
  const kinds = new Set();
  for (const c of candidates) if (!kinds.has(c.kind)) { kinds.add(c.kind); order.push(c); }
  for (const c of candidates) if (!order.includes(c)) order.push(c);

  const found = [];
  let checked = 0;
  for (const c of order) {
    if (found.length >= want || checked >= 6) break;
    if (checked) await sleep(700);
    checked++;
    // what Let's puts first: the store's page should show at least one of them
    const expected = c.lets.ids.slice(0, 3).map((id) => store.products.find((p) => p.id === id)?.title).filter(Boolean);
    const theirs = await runSearch(store, c.query, expected);
    // only a plain 0 counts: "missed" leans on what Let's put first, and a colour word ("קרם") can put the
    // wrong product first, so it would claim a failure that is not one
    if (theirs.status === "zero") {
      found.push({ query: c.query, kind: c.kind, base: c.base, store: theirs, lets: { ...c.lets, first: expected[0] } });
    }
  }
  return { showcases: found, checked };
}
