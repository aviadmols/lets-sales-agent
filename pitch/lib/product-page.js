// The product-page demo (bank module search.pdp): one real product of the visitor's store, on a picture of its product
// page, with Let's row under "add to cart" as LETS draws it (drawer/21-nudge.js inlineRow) and the product's own view it
// opens (drawer/15-about.js: the product, its key facts, the questions Let's offers to ask). The product and its facts
// are the store's; the page around them is a picture. Words: LETS's (drawerKit) and the demo's own
// (content/search-pdp.json), in the store's language (language.js).

import { drawerKit } from "./lets.js";
import { screenContent, screenMeta } from "./language.js";
import { money } from "./cards.js";
import { sampleProducts } from "./semantic.js";

const ownWords = () => screenContent("search-pdp.json");

// a product a shopper would land on: in stock, with a photo, a type and a price; the store's sample order first
function pickProduct(store) {
  const fine = (p) => p.image && p.inStock && p.price > 0 && p.title.length <= 70;
  return sampleProducts(store, 24).find((p) => fine(p) && p.type) || store.products.find(fine) || store.products.find((p) => p.image) || null;
}

// product: a page for this product (the out-of-stock demo's sold-out one), else one a shopper would land on
export function productPage(store, product = null) {
  const p = product || pickProduct(store);
  if (!p) return null;
  const { words, sprite, facetNames } = drawerKit();
  const pick = (...keys) => Object.fromEntries(keys.map((k) => [k, words[k]]));
  // the product's key facts, as the store gives them
  const facts = [
    p.type && { l: facetNames.type, v: p.type },
    p.vendor && p.vendor !== store.name && { l: facetNames.brand, v: p.vendor },
  ].filter(Boolean);
  let path = p.url;
  try {
    path = new URL(p.url).pathname;
  } catch {
    /* a relative address stays as it is */
  }
  return {
    store: { name: store.name, domain: store.domain },
    product: { id: p.id, title: p.title, image: p.image, url: p.url, path: decodeURIComponent(path), priceText: money(p.price), type: p.type || "", vendor: p.vendor || "", onSale: !!p.onSale },
    facts,
    // ...and for a sold-out page, the drawer's own row under add-to-cart (drawer/22-size-oos.js) and its like in stock
    words: pick("placeholderProduct", "photo", "add", "about", "specs", "askOneBrief", "askOneWho", "askOneKnow", "aboutNote", "close", "onSaleBadge", "outStock", "oosProduct", "similarInStock", "noSimilar"),
    sprite,
    ...screenMeta(),
    lines: ownWords(),
  };
}
