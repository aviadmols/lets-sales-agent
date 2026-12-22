// The search the store's own search misses and Let's finds by what it sees, built live during the
// conversation: about ten of the store's products are read the way LETS reads its catalogue (the caption
// prompt, on the photo and the store's name for it); Claude writes, for each, what a shopper would type
// from what the photo shows; and a search is kept only when measured: 0 results on the store's own
// search, and that product among Let's first three (Let's indexes what it saw, as it does in the store).

import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ask, claudeState } from "./claude.js";
import { readPhoto } from "./brain.js";
import { letsSearch } from "./showcase.js";
import { runSearch } from "../../lib/scan.js";

const SAMPLE = 10;
const STORE_CHECKS = 8;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// different kinds of the store's products, in stock and with a photo; the same ones for the same store
export function sampleProducts(store, n = SAMPLE) {
  const byType = new Map();
  for (const p of store.products) {
    if (!p.image || !p.inStock) continue;
    const k = p.type || "-";
    if (!byType.has(k)) byType.set(k, []);
    byType.get(k).push(p);
  }
  const lists = [...byType.values()].sort((a, b) => b.length - a.length);
  const out = [];
  for (let i = 0; out.length < n && lists.some((l) => l[i]); i++) for (const l of lists) if (l[i] && out.length < n) out.push(l[i]);
  return out;
}

// what Let's sees in each product's photo, read once per product and kept with the store
export async function readProducts(store, products) {
  store.captions ??= {};
  await Promise.all(
    products.map(async (p) => {
      if (store.captions[p.id]) return;
      const r = await readPhoto({ imageUrl: p.image, title: p.title, hebrew: store.hebrew });
      if (r?.words?.length) store.captions[p.id] = { caption: r.caption, words: r.words, prompt: r.prompt, at: new Date().toISOString() };
    }),
  );
}

const Searches = z.object({
  products: z.array(z.object({ id: z.string(), searches: z.array(z.string()) })),
});

const WRITE = `For each product of an online store you get: the store's name for it, the start of its description, and what is seen in its photo. Write two searches a shopper might type into the store's search box when looking for something like it, in the store's language.

- Two to four everyday words: the kind of thing, and how it looks (colour, material, pattern, shape, style) as the photo shows it.
- Do not use any word of the store's name, description or tags, except the word for the kind of thing.
- Natural grammar: in Hebrew, adjectives agree with the noun in gender and number.
- No brands, no prices, no sizes.

Answer with one JSON object: {"products": [{"id": "...", "searches": ["...", "..."]}]}`;

async function shopperSearches(store, products) {
  const list = products.map((p) => ({
    id: p.id,
    name: p.title,
    description: p.text.slice(0, 200),
    tags: p.tags.slice(0, 8),
    seen_in_photo: store.captions[p.id].words,
  }));
  const out = await ask({
    system: WRITE,
    messages: [{ role: "user", content: `Store language: ${store.hebrew ? "Hebrew" : "English"}\n${JSON.stringify(list)}` }],
    output_config: { effort: "low", format: zodOutputFormat(Searches) },
  });
  return out?.products || [];
}

const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").trim();

// up to `want` measured searches; [] when Claude is not connected (nothing can be read)
export async function semanticShowcases(store, want = 2) {
  const products = sampleProducts(store);
  await readProducts(store, products);
  const read = products.filter((p) => store.captions[p.id]);
  if (!read.length) return { showcases: [], reason: claudeState().on ? "לא הצלחתי לקרוא את התמונות" : claudeState().reason };

  const candidates = [];
  for (const item of await shopperSearches(store, read)) {
    const p = read.find((x) => x.id === String(item.id));
    if (!p) continue;
    for (const query of item.searches.slice(0, 2)) {
      const lets = letsSearch(store, query);
      const at = lets.ids.indexOf(p.id);
      if (at >= 0 && at < 3) candidates.push({ query, product: p, lets });
    }
  }
  // fewest results first: a search that finds just the right products shows the point best
  candidates.sort((a, b) => a.lets.count - b.lets.count);

  const found = [];
  let checked = 0;
  for (const c of candidates) {
    if (found.length >= want || checked >= STORE_CHECKS) break;
    if (found.some((f) => f.productId === c.product.id)) continue;
    if (checked) await sleep(500);
    checked++;
    const theirs = await runSearch(store, c.query, [c.product.title]);
    if (theirs.status !== "zero") continue;
    const q = norm(c.query);
    const seen = store.captions[c.product.id].words.filter((w) => norm(w).split(/\s+/).some((x) => x.length > 2 && q.includes(x.slice(0, Math.max(3, x.length - 1)))));
    found.push({
      query: c.query,
      kind: "semantic",
      productId: c.product.id,
      seen,
      store: theirs,
      lets: { count: c.lets.count, ids: c.lets.ids, first: c.product.title },
    });
  }
  return { showcases: found, read: read.length, checked };
}
