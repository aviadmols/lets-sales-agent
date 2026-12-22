// Let's search window for the search demo: the products the search found in the visitor's store, with the filters
// their own data gives them, in the shape the window's chips and filter sheet read (the drawer's: facets with
// values, and each product's value codes, a code being facet * 1000 + value). Public data only: types or
// categories, brands, tags, price, stock, sale. The window's words, icons and facet names are LETS's own (drawerKit).

import { drawerKit } from "./lets.js";
import { screenContent, screenMeta, langOf } from "./language.js";
import { letsSearch } from "./showcase.js";
import { money } from "./cards.js";
import { sampleProducts } from "./semantic.js";
import { readPhoto, claudeState } from "./brain.js";

// Every product the search found is filtered and counted (up to ALL); the first FULL come with what a card shows,
// the rest only with what filtering needs, so the counts are the whole search's and the page stays light
const FULL = 120;
const ALL = 1000;
const TAGS_MOST = 40;
// search by photo: what the window takes (in MB, as LETS's photoPrivate says it), the store's own photos offered to
// try it in one tap, and how many products the photo's results show (LETS shows 6)
export const PHOTO_MAX_MB = 4;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_OFFERS = 4;
const PHOTO_SHOWN = 6;

// a tag a person wrote ("קיץ"), not a theme's or an app's code ("tag__sale_40%", "YGroup_x")
// (the same reading as the store cards' humanTag in cards.js)
const humanTag = (t) => t.length <= 24 && !/[_:=]|^\d+$/.test(t);

// The demo's own words, beside the window's (LETS's): content/search-window.json, flat keys, :param placeholders, in
// the screen's language (search-window.<lang>.json over it, language.js).
const ownWords = () => screenContent("search-window.json");

// extra (optional): one more filter, read elsewhere: { k, l, v: [{ l, k, h }], of: (product) => its values' l }
// (the colour filter of the colors demo, lib/tags.js)
export function searchWindow(store, query, extra = null) {
  const { words, sprite, icons, facetNames } = drawerKit();
  const byId = new Map(store.products.map((p) => [p.id, p]));
  const lets = letsSearch(store, query, ALL);
  const found = lets.ids.map((id) => byId.get(id)).filter(Boolean);

  const facets = [];
  const add = (k, values) => {
    const list = [...values.entries()].sort((a, b) => b[1] - a[1]).map(([l]) => l);
    if (list.length < 2) return null; // one value every product holds narrows nothing
    facets.push({ k, l: facetNames[k] || k, v: list.map((l) => ({ l })) });
    return facets.length - 1;
  };
  const count = (pick) => {
    const m = new Map();
    for (const p of found) for (const v of pick(p)) m.set(v, (m.get(v) || 0) + 1);
    return m;
  };
  const kindOf = (p) => (p.type ? [p.type.trim()] : []);
  const brandOf = (p) => (p.vendor ? [p.vendor.trim()] : []);
  const tagsOf = (p) => p.tags.map((t) => t.trim()).filter(humanTag);
  const kinds = count(kindOf);
  const brands = count(brandOf);
  const tags = new Map([...count(tagsOf).entries()].sort((a, b) => b[1] - a[1]).slice(0, TAGS_MOST));
  const groups = [
    [add(store.platform === "woocommerce" ? "category" : "type", kinds), kindOf],
    [add("brand", brands), brandOf],
    [add("tag", tags), tagsOf],
  ].filter(([g]) => g !== null);
  if (extra) {
    const held = new Set(found.flatMap(extra.of));
    const v = extra.v.filter((x) => held.has(x.l));
    if (v.length >= 2) {
      facets.push({ k: extra.k, l: extra.l, v });
      groups.push([facets.length - 1, extra.of]);
    }
  }

  const codesOf = (p) => groups.flatMap(([g, of]) => of(p).map((l) => facets[g].v.findIndex((v) => v.l === l)).filter((i) => i >= 0).map((i) => g * 1000 + i));
  const lean = (p) => ({ price: p.price, out: !p.inStock, sale: p.onSale, f: codesOf(p) });
  const products = found.slice(0, FULL).map((p) => ({ ...lean(p), ...shown(p) }));
  const rest = found.slice(FULL).map(lean);

  const pick = (...keys) => Object.fromEntries(keys.map((k) => [k, words[k]]));
  return {
    query,
    total: lets.count,
    products,
    rest,
    facets,
    sprite,
    icons,
    store: store.name,
    home: store.origin ? store.origin + "/" : null,
    // the photos the store already has a reading of first: those work in one tap even before Claude is connected
    photos: [...sampleProducts(store, PHOTO_OFFERS * 3)].sort((a, b) => !store.captions?.[a.id] - !store.captions?.[b.id]).slice(0, PHOTO_OFFERS).map((p) => ({ id: p.id, img: p.image, title: p.title })),
    photoMaxMb: PHOTO_MAX_MB,
    oos: soldOutPick(store, found),
    // drawn in the store's language, as LETS draws its drawer for it (lang and dir on the window's root)
    ...screenMeta(),
    lines: ownWords(),
    words: pick("placeholder", "photo", "filter", "sort", "sortRel", "sortAsc", "sortDesc", "inStock", "onSale", "productsCount", "oneProduct", "activeFilters", "removeFilter", "clearFilters", "clearAll", "showN", "noFilterMatch", "similar", "similarInStock", "add", "outBadge", "onSaleBadge", "showAll", "close", "saveBtn", "more", "powered", "privacyFoot",
      // add to cart as the drawer's demo does it, and sharing the search (its menu)
      "added", "demoAdded", "shareSearch", "shareHelp", "shareCopied", "shareText", "aiCopy", "copyLink", "shareWa",
      // the saved list (the heart) and "Notify me" (search subscriptions)
      "saved", "searchTab", "saveThis", "savedProducts", "savedEmptyT", "savedEmpty", "remove", "outStock",
      "subTitle", "subLine", "subBtn", "subClose", "subFormTitle", "subFormLine", "subEmail", "subConsent", "subSubmit", "subFine", "subSentTitle", "subSentTo", "subSentThen", "subNotGot", "subChange", "subErrEmail",
      "agreeA", "agreeLink", "agreeB",
      // search by photo
      // a product sold out, and its like in stock (the drawer's similar turn, and the product page's row)
      "oosHead", "oosProduct", "noSimilar",
      "photoTitle", "photoDrop", "photoDropMobile", "photoChoose", "photoTake", "photoPrivate", "photoBig", "photoType", "photoSeen", "photoBest", "photoUnclear", "photoAgain", "photoNothing", "photoNothingPlain", "photoFailed", "yourPhoto", "thinking"),
  };
}

// A row of the store's products as the drawer's cards (public/modules.js M.rail): each product as the window shows it,
// the drawer's own words for its badges, its icons, in the store's language. One row for every demo that shows
// products side by side (the store as read, a search's results, a sold-out product's like in stock).
export function railOf(products) {
  const { words, sprite } = drawerKit();
  return {
    items: products.filter((p) => p?.image).map(shown),
    words: { outBadge: words.outBadge, onSaleBadge: words.onSaleBadge },
    sprite,
    ...screenMeta(),
  };
}

// The product the demo shows sold out: one the store really has out of stock (of this search first). A store with all
// in stock gets one of its products as an example, and says so (example: true).
export function soldOutPick(store, found) {
  const out = (p) => !p.inStock && p.image;
  const p = found.find(out) || store.products.find(out);
  if (p) return { ...shown(p), example: false };
  const any = found.find((x) => x.image) || store.products.find((x) => x.image);
  return any ? { ...shown(any), out: true, example: true } : null;
}

// Its like in stock, as the drawer's "similar in stock" shows them: by its name first, then its kind, never itself,
// only what can be bought now. A product the store has in stock is shown sold out only as an example (example: true).
export function similarInStock(store, id) {
  const p = store.products.find((x) => String(x.id) === String(id));
  if (!p) return { error: "no_product" };
  const byId = new Map(store.products.map((x) => [x.id, x]));
  const ids = [];
  for (const q of [p.title, p.type, p.title.split(/\s+/)[0]].filter(Boolean)) {
    for (const x of letsSearch(store, q, 40).ids) {
      const y = byId.get(x);
      if (y && y.id !== p.id && y.inStock && !ids.includes(x)) ids.push(x);
    }
    if (ids.length >= PHOTO_SHOWN) break;
  }
  return { of: { ...shown(p), out: true }, example: p.inStock, products: ids.slice(0, PHOTO_SHOWN).map((x) => shown(byId.get(x))) };
}

// what a card of the window shows of a product
const shown = (p) => ({ id: p.id, title: p.title, img: p.image, url: p.url, priceText: money(p.price), price: p.price, out: !p.inStock, sale: p.onSale });

// Search by photo, as Let's window does it: the photo read with LETS's own caption prompt (readPhoto, Claude), then the
// store searched for what was seen. A shopper's photo is read from memory and never kept; for one of the store's own
// photos (productId) the reading the store already has of it is used, if there is one. Without Claude nothing is
// guessed: { off }.
export async function photoSearch(store, { productId, image, type }) {
  let reading = null;
  let of = null;
  if (productId != null) {
    of = store.products.find((p) => String(p.id) === String(productId) && p.image);
    if (!of) return { error: "no_product" };
    reading = store.captions?.[of.id] || (await readPhoto({ imageUrl: of.image, title: of.title, hebrew: langOf(store) === "he" }));
  } else {
    if (!PHOTO_TYPES.includes(type)) return { error: "type" };
    const data = String(image || "").replace(/^data:[^,]*,/, "");
    if (!data) return { error: "type" };
    if (data.length * 0.75 > PHOTO_MAX_MB * 1024 * 1024) return { error: "big" };
    reading = await readPhoto({ image: { data, mediaType: type }, hebrew: langOf(store) === "he" });
  }
  if (!reading?.words?.length) return claudeState().on ? { unclear: true } : { off: true };
  const words = reading.words.slice(0, 5);
  const byId = new Map(store.products.map((p) => [p.id, p]));
  // the first words together; with nothing for them, the first alone (as the scan demo searches what it saw)
  let lets = letsSearch(store, words.slice(0, 3).join(" "), PHOTO_SHOWN);
  if (!lets.ids.length) lets = letsSearch(store, words[0], PHOTO_SHOWN);
  const products = lets.ids.map((id) => byId.get(id)).filter(Boolean).map(shown);
  return {
    seen: reading.depicted?.length ? reading.depicted.slice(0, 2).join(", ") : words[0],
    tags: words,
    products,
    // "the most alike" only where it is known: the store's own photo, found first
    best: of && products[0]?.id === of.id ? of.id : null,
  };
}
