// How Let's tags a store's products by itself, built live on the visitor's store with LETS's own mechanism (read
// only, lib/lets.js), for three demos (pitch/bank tags, colors, semantic):
// - the photo, read with LETS's caption prompt (brain.js readPhoto; kept in store.captions by semantic.js readProducts);
// - the colours, read the way LETS's ColorWords reads a colour name (its names, prefixes and Hebrew forms, read from
//   its file): the values of the store's own colour option, and each word of the photo reading that is wholly a colour;
//   a name the code does not know is placed among LETS's shades by LETS's colour_names prompt, as PlaceColourNames does
//   (kept in store.colourNames); every shade in its families, with LETS's swatch colour (ColorShade, ColorFamily);
// - the search by meaning: the searches semantic.js measured on the store, shown with the tags that found them.
// Nothing is guessed: without Claude, only what the store's own colour names say, and the demos say so.

import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { colourVocabulary, colourNamesPrompt, searchEngine, colourName } from "./lets.js";
import { screenContent, chatContent } from "./language.js";
import { t } from "./lang.js";
import { readProducts, sampleProducts } from "./semantic.js";
import { ask, claudeState } from "./claude.js";
import { letsSearch, topWords } from "./showcase.js";
import { searchWindow } from "./search-window.js";
import { content, fill, pick, fillLines } from "./words.js";

const TAGGED = 3; // products the tags demo reads
const ATTRS_MOST = 7; // tags of one product shown beside its kind and colours
const NAMES_MOST = 60; // colour names placed by the model in one request
const KINDS_TRIED = 8; // searches tried for the colour filter's window
// the demos' words: on the screen in the store's language (tags.<lang>.json over tags.json); what the chat says stays Hebrew
const W = () => screenContent("tags.json");
// the lines said in the chat instead of a demo (needs_model, unread, none): in the chat's language, not the store's
const S = () => chatContent("tags.json");

// ---------------------------------------------------------------- a colour name, read in code (LETS ColorWords)
let phrases = null;
// ColorWords::normalize: lower case, one kind of apostrophe, separators as spaces
const normalize = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[׳’`]/g, "'")
    .replace(/״/g, '"')
    .replace(/[/\\|,;+&·()[\]{}_\-–—.:"]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function colourPhrases() {
  if (phrases) return phrases;
  const V = colourVocabulary();
  // ColorWords::inflect: a Hebrew adjective in its four forms; a final letter turns regular before an ending
  const inflect = (w) => {
    if (w.endsWith("ה")) return [w, w.slice(0, -1) + "ים", w.slice(0, -1) + "ות"];
    const stem = w.slice(0, -1) + (V.finals[w.slice(-1)] || w.slice(-1));
    return [w, stem + "ה", stem + "ים", stem + "ות"];
  };
  // ColorWords::forms: every spelling of a name, each "~" word in its forms
  const forms = (name) => {
    let out = [""];
    for (const word of normalize(name.replace(/~/g, " ~")).split(" ")) {
      if (!word) continue;
      const spellings = word.startsWith("~") ? inflect(word.slice(1)) : [word];
      out = out.flatMap((f) => spellings.map((s) => (f + " " + s).trim()));
    }
    return [...new Set(out)];
  };
  const byPhrase = new Map();
  for (const [kind, list] of [["shade", V.shades], ["pattern", V.patterns]]) {
    for (const x of list) for (const name of x.names) for (const f of forms(name)) if (!byPhrase.has(f)) byPhrase.set(f, { phrase: f, kind, key: x.key });
  }
  // the longest first, then by spelling (ColorWords::phrases)
  phrases = [...byPhrase.values()].sort((a, b) => b.phrase.length - a.phrase.length || (a.phrase < b.phrase ? -1 : 1));
  for (const p of phrases) p.re = new RegExp(`(?<![\\p{L}\\p{N}])${V.prefixes}${escape(p.phrase)}(?![\\p{L}\\p{N}])`, "gu");
  return phrases;
}

// the words around a colour that say nothing more ("בצבע ורוד", "in black"): a phrase of them and colours is wholly a colour
const FILLER = /^(?:[ובה]?צבע|[ובה]?גוון|בגוונ(?:י|ים)|colou?r|in|tone)$/;

// ColorWords::read: the shades, their families and the patterns a name says, in its order; whole: nothing else in it
export function readColour(name) {
  let text = normalize(name);
  const found = [];
  if (text) {
    for (const p of colourPhrases()) {
      if (!text.includes(p.phrase)) continue;
      const hits = [...text.matchAll(p.re)];
      for (const m of hits) {
        found.push([m.index, p.kind, p.key]);
        // taken out, the same length, so the places of the rest still hold
        text = text.slice(0, m.index) + " ".repeat(m[0].length) + text.slice(m.index + m[0].length);
      }
    }
  }
  found.sort((a, b) => a[0] - b[0]);
  const shades = [...new Set(found.filter((f) => f[1] === "shade").map((f) => f[2]))];
  const patterns = [...new Set(found.filter((f) => f[1] === "pattern").map((f) => f[2]))];
  const V = colourVocabulary();
  const families = [...new Set(shades.flatMap((k) => V.shades.find((s) => s.key === k)?.families || []))];
  const whole = found.length > 0 && text.split(" ").every((w) => !w || FILLER.test(w));
  return { shades, families, patterns, whole };
}

// ---------------------------------------------------------------- names the code does not know: LETS's colour_names prompt
const Placed = z.object({
  names: z.array(z.object({ name: z.string(), shades: z.array(z.string()), pattern: z.string().nullable() })),
});

async function placeNames(store, names) {
  store.colourNames ??= {};
  const todo = [...new Set(names)].filter((n) => !(n in store.colourNames)).slice(0, NAMES_MOST);
  if (!todo.length || !claudeState().on) return;
  const V = colourVocabulary();
  const input = {
    names: todo,
    shades: V.shades.map((s) => ({ key: s.key, he: s.he, en: s.en, families: s.families })),
    patterns: V.patterns.map((p) => ({ key: p.key, he: p.he, en: p.en })),
  };
  const out = await ask({
    system: colourNamesPrompt().text,
    messages: [{ role: "user", content: JSON.stringify(input) }],
    output_config: { effort: "low", format: zodOutputFormat(Placed) },
  }, "colours").catch(() => null);
  if (!out) return;
  const shadeKeys = new Set(V.shades.map((s) => s.key));
  const patternKeys = new Set(V.patterns.map((p) => p.key));
  // code keeps only keys on the list, as PlaceColourNames does
  for (const n of todo) {
    const e = out.names.find((x) => x.name === n);
    store.colourNames[n] = { shades: (e?.shades || []).filter((k) => shadeKeys.has(k)).slice(0, 2), pattern: patternKeys.has(e?.pattern) ? e.pattern : null, prompt: colourNamesPrompt().name };
  }
}

// the colour names of the store's products that the code reads as nothing
const unknownNames = (products) => products.flatMap((p) => (p.colours || []).filter((n) => !readColour(n).shades.length));

// ---------------------------------------------------------------- a product's colours and tags
const shade = (key) => colourVocabulary().shades.find((s) => s.key === key);
const family = (key) => colourVocabulary().families.find((f) => f.key === key);

// its colours: each shade once, where it came from (the store's colour name, or the photo) and the words that said it
export function productColours(store, p) {
  const out = new Map();
  const add = (keys, from, said) => keys.forEach((k) => out.has(k) || out.set(k, { from, said }));
  for (const name of p.colours || []) {
    const r = readColour(name);
    add(r.shades.length ? r.shades : store.colourNames?.[name]?.shades || [], "name", name);
  }
  const reading = store.captions?.[p.id];
  // the photo's words after its kind: a word that is wholly a colour ("כחול כהה", "בצבע ורוד"), never "קרם ידיים", and
  // never the word the product's name or type calls it ("קרם" of "קרם ידיים לבנדר" is what it is, not its colour)
  const kindWords = new Set([normalize(p.title).split(" ")[0], normalize(p.type)].filter(Boolean));
  if (reading) for (const w of reading.words.slice(1)) { const r = readColour(w); if (r.whole && r.shades.length && !kindWords.has(normalize(w))) add(r.shades, "photo", w); }
  return [...out].map(([key, x]) => ({ key, name: colourName(shade(key)) || key, hex: shade(key)?.hex || null, families: shade(key)?.families || [], ...x }));
}

export const familiesOf = (store, p) => [...new Set(productColours(store, p).flatMap((c) => c.families))];

// the words a title or the store's tags already say (so a tag Let's added is known as new)
const engineWords = (s) => {
  const E = searchEngine();
  return new Set(E.normalize(String(s || "")).split(/\s+/).filter((w) => w.length > 1).map((w) => E.stem(w)));
};
const saidIn = (have, phrase) => {
  const E = searchEngine();
  const ws = E.normalize(phrase).split(/\s+/).filter((w) => w.length > 1);
  return ws.length > 0 && ws.every((w) => have.has(E.stem(w)));
};

// What Let's gives one product: its kind, its colours (with LETS's swatches), a pattern, and the rest of what the photo
// showed; `fresh` marks what its name and the store's tags never said
function productTags(store, p) {
  const reading = store.captions[p.id];
  const V = colourVocabulary();
  const have = engineWords([p.title, ...(p.tags || [])].join(" "));
  const colours = productColours(store, p);
  const colourWords = new Set(colours.map((c) => c.said));
  const patternWord = reading.words.slice(1).find((w) => { const r = readColour(w); return r.whole && r.patterns.length; });
  const pattern = patternWord ? readColour(patternWord).patterns[0] : null;
  const attrs = reading.words.slice(1).filter((w) => !colourWords.has(w) && w !== patternWord).slice(0, ATTRS_MOST);
  const kind = reading.words[0] || "";
  const tag = (text, extra = {}) => ({ text, fresh: !saidIn(have, text), ...extra });
  return {
    id: p.id,
    title: p.title,
    image: p.image,
    url: p.url,
    kind: kind ? tag(kind) : null,
    colours: colours.map((c) => ({ ...tag(c.name), hex: c.hex, from: c.from, families: c.families.map((f) => colourName(family(f)) || f) })),
    pattern: pattern ? tag(colourName(V.patterns.find((x) => x.key === pattern)) || pattern) : null,
    attrs: attrs.map((a) => tag(a)),
  };
}

// ---------------------------------------------------------------- the demos
const needsModel = (key) => ({ items: [], lines: fillLines(pick(S()[key].needs_model)) });
// nothing to show: "none" when the model reads photos here, else "needs_model"
const instead = (key) => fillLines(pick(claudeState().on ? S()[key].none : S()[key].needs_model));

// tags: a few of the store's products, each with the tags and colours Let's gives it. Products already read come first.
export async function tagCards(store) {
  const sample = sampleProducts(store).sort((a, b) => !store.captions?.[a.id] - !store.captions?.[b.id]);
  const picks = sample.slice(0, TAGGED);
  if (!picks.length) return { items: [], lines: fillLines(pick(S().tags.none)) };
  await readProducts(store, picks);
  const read = picks.filter((p) => store.captions?.[p.id]);
  if (!read.length) return claudeState().on ? { items: [], lines: fillLines(pick(S().tags.unread)) } : needsModel("tags");
  await placeNames(store, unknownNames(read));
  const items = read.map((p) => productTags(store, p));
  const fresh = items.reduce((n, it) => n + [it.kind, ...it.colours, it.pattern, ...it.attrs].filter((t) => t && t.fresh).length, 0);
  const T = W().tags;
  return { items, fresh, words: { fresh: fill(T.fresh, { n: fresh }), line: T.line, fromPhoto: T.from_photo, fromName: T.from_name }, thumbs: items.map((i) => i.image).filter(Boolean) };
}

// colors: Let's search window on one of the store's kinds, its colour filter built from the products' colours; the
// window opens the filter and picks a colour (modules.js, focus "colors")
export async function colourWindow(store) {
  const T = W().colors;
  // the colours of the products read already, and the names the code doesn't know placed (when Claude is on)
  await placeNames(store, unknownNames(store.products));
  const familiesById = new Map();
  let fromName = 0;
  let fromPhoto = 0;
  for (const p of store.products) {
    const cs = productColours(store, p);
    if (!cs.length) continue;
    familiesById.set(p.id, [...new Set(cs.flatMap((c) => c.families))]);
    if (cs.some((c) => c.from === "name")) fromName++;
    else fromPhoto++;
  }
  if (!familiesById.size) return { window: null, lines: instead("colors") };

  // the search whose products have most colours between them: a kind of the store, or its most common word
  const kinds = [...new Set(store.products.map((p) => (p.type || "").trim()).filter(Boolean))];
  const tries = [...new Set([...kinds, ...topWords(store.products, KINDS_TRIED)])].slice(0, KINDS_TRIED * 2);
  let best = null;
  for (const q of tries) {
    const ids = letsSearch(store, q, 1000).ids;
    const counts = new Map();
    let coloured = 0;
    for (const id of ids) {
      const fs = familiesById.get(id);
      if (!fs) continue;
      coloured++;
      for (const f of fs) counts.set(f, (counts.get(f) || 0) + 1);
    }
    const useful = [...counts.values()].filter((n) => n >= 2 && n < ids.length).length;
    // a filter the window shows: colours on at least a fifth of the results (the window's own rule for a filter)
    if (useful < 2 || coloured < Math.max(3, ids.length * 0.2)) continue;
    const score = useful * 1000 + coloured;
    if (!best || score > best.score) best = { q, score, counts, total: ids.length };
  }
  if (!best) return { window: null, lines: instead("colors") };

  const V = colourVocabulary();
  const facet = {
    k: "variant_color",
    // LETS's own name of the colour filter (Search storefront.facet_colour), and its colours' names, in the screen's language
    l: t("search::storefront.facet_colour"),
    v: V.families.filter((f) => best.counts.has(f.key)).map((f) => ({ l: colourName(f), k: f.key, h: f.hex })),
    of: (p) => (familiesById.get(p.id) || []).map((k) => colourName(family(k)) || k),
  };
  const w = searchWindow(store, best.q, facet);
  const g = w.facets.findIndex((f) => f.k === "variant_color");
  if (g < 0) return { window: null, lines: instead("colors") };
  // the colour the window picks: the one that narrows most while it keeps a few
  const chosen = [...best.counts].filter(([, n]) => n >= 2 && n < best.total).sort((a, b) => b[1] - a[1])[0][0];
  w.focusCode = g * 1000 + w.facets[g].v.findIndex((v) => v.k === chosen);
  const lede = fromName && fromPhoto ? T.lede.both : fromPhoto ? T.lede.photo : T.lede.name;
  const shownThumbs = w.products.filter((p) => familiesById.has(p.id)).slice(0, 3).map((p) => p.img);
  return { window: w, query: best.q, lede: fill(lede, { name: fromName, photo: fromPhoto }), modelOff: !claudeState().on, thumbs: shownThumbs };
}

// semantic: the searches by meaning semantic.js measured on the store (0 on its own search, the product in Let's first
// three), each with the tags that found it and the words of the search its name never says
export function meaningSearches(store) {
  const T = W().semantic;
  const found = (store.showcases || []).filter((s) => s.kind === "semantic" && store.captions?.[s.productId]);
  if (!found.length) return { items: [], lines: instead("semantic") };
  const E = searchEngine();
  const byId = new Map(store.products.map((p) => [p.id, p]));
  const items = found.slice(0, 2).map((s) => {
    const p = byId.get(s.productId);
    const t = productTags(store, p);
    const title = engineWords(p.title);
    const asked = E.normalize(s.query).split(/\s+/).filter((w) => w.length > 1);
    const askedStems = new Set(asked.map((w) => E.stem(w)));
    const hit = (text) => E.normalize(text).split(/\s+/).some((w) => askedStems.has(E.stem(w)));
    const tags = [t.kind, ...t.colours, t.pattern, ...t.attrs].filter(Boolean).map((x) => ({ text: x.text, hex: x.hex || null, hit: hit(x.text) }));
    // the hits first, so what found it shows without scrolling
    tags.sort((a, b) => b.hit - a.hit);
    return {
      query: s.query,
      theirs: s.store.count ?? 0,
      lets: s.lets.count,
      product: { title: p.title, image: p.image, url: p.url },
      tags: tags.slice(0, 8),
      notInName: asked.filter((w) => !title.has(E.stem(w))).length === asked.length,
    };
  });
  return {
    items,
    words: { theirs: T.theirs, lets: T.lets, notInName: T.not_in_name, found: T.found_by },
    thumbs: items.map((i) => i.product.image).filter(Boolean),
  };
}
