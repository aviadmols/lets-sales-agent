// What each demo shows, in one place. The chat draws these as Let's own cards: a product card of
// Let's Dock (a picture or a big number, a name, a value, a badge, a note over the picture) and the
// product rows of Let's search window. To change what the store owner sees, change it here.

import { storeInsights } from "./insights.js";
import { chatContent } from "./language.js";
import { fill } from "./words.js";

// the cards' words, in the chat's language (content/chat/cards.json)
const C = (key, params) => fill(chatContent("chat/cards.json")[key], params);
const nf = (n) => Number(n || 0).toLocaleString("he-IL");
import { money } from "./language.js"; // the store's currency (language.js)
export { money };

// a product as a row of Let's search window: picture, name, a short line, price
export const row = (p, why = "") => ({ id: p.id, title: p.title, image: p.image, price: money(p.price), url: p.url, why });

// a product as a card on the Dock's arc
export const productCard = (p) => ({ image: p.image, name: p.title, value: money(p.price), url: p.url, badge: p.onSale ? C("on_sale") : "" });

// What was read in the store, card by card. Right after the first read only one page of products is
// in (store.complete === false): the cards then count only the whole store's number, never the page's.
export function storeCards(store) {
  const d = storeInsights(store);
  const all = store.complete !== false;
  const count = (n, text = "") => (all ? text || nf(n) : "");
  const withImage = store.products.filter((p) => p.image);
  const platform = d.platform === "shopify" ? "Shopify" : "WooCommerce";
  const cards = [{ big: (d.countIsMinimum ? "+" : "") + nf(d.products), small: all ? C("products_read") : C("products_in_store"), name: store.name, value: platform }];
  for (const t of d.topTypes.slice(0, 3)) {
    const p = withImage.find((x) => x.type === t.name);
    if (p) cards.push({ image: p.image, name: t.name, value: count(t.count, C("products_n", { n: nf(t.count) })), url: p.url });
  }
  if (d.onSale) {
    const p = withImage.find((x) => x.onSale);
    if (p) cards.push({ image: p.image, badge: C("on_sale"), name: C("on_sale_now"), value: count(d.onSale), url: p.url });
  }
  if (d.thinText) {
    const p = withImage.find((x) => x.text.length < 40);
    if (p) cards.push({ image: p.image, name: p.title, value: d.thinText > 1 ? count(d.thinText, C("thin_n", { n: nf(d.thinText) })) : "", url: p.url, panel: { label: C("thin_label"), text: C("thin_text") } });
  }
  if (d.outOfStock) {
    const p = store.products.find((x) => !x.inStock && x.image);
    if (p) cards.push({ image: p.image, badge: C("out"), name: C("out_now"), value: count(d.outOfStock), url: p.url });
  }
  if (d.price && all) cards.push({ big: money(d.price.median), small: C("median"), name: C("price_range"), value: `${money(d.price.min)}–${money(d.price.max)}` });
  cards.push({ big: d.searchApp || platform, small: C("search_today"), name: C("search_today_name"), value: "" });
  return cards;
}

// The owner's dashboard, in three tabs as Let's panel has them (apps/api/app/Modules/Admin merchant
// panel: "היום", "הידע של החנות", "הגדרות"; labels as the panel says them).
// Rule ו: no private data here. The activity numbers are an example and say so; the products,
// pages, policies and the searches measured on the store's own site are real and public.
// a tag a person wrote ("קיץ"), not a theme's or an app's code ("tag__sale_40%", "YGroup_x")
const humanTag = (t) => t.length <= 24 && !/[_:=]|^\d+$/.test(t);
const seedOf = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function dashboardData(store, { owner, pages = [] } = {}) {
  const d = storeInsights(store);
  const seed = seedOf(store.domain);
  const searches = Math.max(140, Math.min(4200, Math.round((d.products || 200) * 0.8) + (seed % 260)));
  const found = 84 + (seed % 9);
  const carts = Math.round(searches * (0.04 + (seed % 4) / 100));
  const top = d.topTypes.slice(0, 4).map((t, i) => ({ q: t.name, n: Math.round(searches * (0.09 - i * 0.017)) }));

  // what waits for the owner: searches measured on their own site that came back empty (real), else an example
  const misses = (store.showcases || []).filter((s) => s.store?.status === "zero" || s.store?.count === 0).slice(0, 2);
  const waiting = misses.length
    ? misses.map((s) => ({ kind: "לא מצאו", text: `"${s.query}"`, note: `בחיפוש שלכם 0 תוצאות · Let's מצא ${s.lets.count}`, real: true }))
    : [{ kind: "לא מצאו", text: top[0] ? `"${top[0].q} בהנחה"` : "", note: "לחבר למוצרים במבצע?", real: false }];
  const product = store.products.find((p) => p.image && p.text.length > 40) || store.products.find((p) => p.image);
  const caption = product && store.captions?.[product.id];
  const thin = store.products.find((p) => p.image && p.text.length < 40);
  if (thin) waiting.push({ kind: "פרטי מוצר", text: thin.title, note: "כמעט בלי תיאור. Let's משלים מהתמונה, ואתם מאשרים", real: true });
  const photos = store.complete === false ? d.products : store.products.filter((p) => p.image).length;

  return {
    store: store.name,
    today: {
      greet: owner ? `בוקר טוב, ${owner}` : "בוקר טוב",
      stats: [
        { n: nf(searches), label: "חיפושים ושאלות" },
        { n: `${found}%`, label: "מצאו" },
        { n: nf(carts), label: "הוספות לסל מתוך החיפוש" },
      ],
      top,
      waiting,
    },
    knows: {
      stats: [
        { n: nf(d.products), label: "מוצרים" },
        { n: nf(photos), label: "תמונות לקריאה" },
        { n: nf(pages.length), label: "דפים ומדיניות" },
      ],
      pages: pages.slice(0, 4).map((p) => ({ title: p.title, url: p.url })),
      product: product
        ? {
            ...row(product),
            from: [product.type && ["מהכותרת", product.type], product.vendor && ["מהדף", product.vendor], ...product.tags.filter(humanTag).slice(0, 2).map((t) => ["מהדף", t]), ...(caption?.words || []).slice(0, 3).map((w) => ["מהתמונה", w])].filter(Boolean),
          }
        : null,
      inputs: [
        { title: "ללמד את Let's משהו", example: "משלוח לאילת לוקח 3–5 ימים" },
        { title: "להדביק פסקה או מסמך", example: "Let's מחפש בו ועונה רק מהחלק שעונה על השאלה" },
        { title: "פוסט שלא נקרא?", example: "מדביקים את הקישור" },
        { title: "כללים לקבוצת מוצרים", example: "פעיל אחרי שאתם מאשרים" },
      ],
    },
    controls: [
      { label: "חיפוש לפי תמונה", on: true },
      { label: "שאלות בתיבת החיפוש", on: true },
      { label: "פריטים דומים", on: true },
      { label: "הוספה לסל מהחיפוש", on: true },
      { label: "טון התשובות", options: ["חם ושירותי", "קליל וחברי", "ענייני ומקצועי", "קצר ולעניין"] },
      { label: "כשאין תשובה באתר", options: ["הצוות + וואטסאפ", "השארת פרטים", "רק \"לא מצאנו\""] },
      { label: "עד כמה החיפוש מרחיב", options: ["רחב", "רגיל", "מילים מדויקות"], sel: 1 },
      { label: "דוח החנות למייל", options: ["יומי", "שבועי", "חודשי"], sel: 1 },
      { label: "משפחות מילים", text: "שגיאות הקלדה ומילים נרדפות מתחברות לבד. אתם מאשרים או מבטלים." },
      { label: "מוסתרים מהחיפוש", text: "מוצר שלא צריך להופיע, מכל החיפושים או מחיפוש אחד." },
    ],
  };
}

// An example visitors report, each visitor a card: the product they looked at most, what they did,
// and the follow-up worth sending. Marked as an example on every card.
export function visitorCards(data) {
  return data.visitors.map((v) => ({
    image: v.saw[0]?.image,
    badge: "דוגמה",
    name: `${v.who} · ${v.device}`,
    value: `${v.minutes} דק'`,
    url: v.saw[0]?.url,
    panel: { label: v.did, text: v.followUp },
  }));
}
