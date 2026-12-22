// "הידע של החנות", as Assistant/resources/views/merchant/knowledge.blade.php draws it: teach Let's a line, then the
// knowledge by tab (pages and policies, products, what the team added, rules) beside what Let's knows. Words from
// assistant::store_knowledge. Everything listed here is real and public: the store's own pages and policies, its
// products and what their titles, pages and tags say (and their photo, once Let's read it). What the team added and
// the rules are empty, as they are before anyone adds one.

import { t, tc, group } from "../../lang.js";
import { w } from "../words.js";
import { moreA } from "../model-more-a.js";
import { esc, MARK, nf, screenHead, TAB_JS } from "../kit-a.js";

const T = (k, p) => esc(t("assistant::store_knowledge." + k, p));
const N = (k, n, p) => tc("assistant::store_knowledge." + k, n, p);
const PAGE = '<svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6"/></svg>';
const zero = (title, body) => `<div class="lp-d-zero"><span class="lp-d-zero-mark">${MARK}</span><b>${esc(title)}</b><span>${esc(body)}</span></div>`;
// an example fills the line, as the view's Alpine does
const EXAMPLE_JS = "var i=this.closest('.lp-d-teach').querySelector('#teach-in');i.value=this.textContent;i.focus()";
// a product in the strip opens what was understood of it: here, the one drawn open stays, the press is marked
const PICK_JS = "[].forEach.call(this.parentNode.children,function(b){b.setAttribute('aria-pressed',b===this)},this)";

export default function knowledgeScreen(m, { store }) {
  const k = moreA(m, store).knowledge;
  const examples = Object.values(group("assistant::store_knowledge.teach.examples"));
  const teach = `<section class="lp-d-teach" aria-labelledby="teach-title">
    <div><h2 id="teach-title">${T("teach.title")}</h2><p>${T("teach.text")}</p></div>
    <div><form class="lp-d-teach-box"><label class="sr-only" for="teach-in">${T("teach.label")}</label><input id="teach-in" autocomplete="off" placeholder="${T("teach.placeholder")}" dir="auto"><button class="lp-d-btn lp-d-btn-lime lp-d-btn-sm" type="submit">${T("teach.add")}</button></form>
      <div class="lp-d-teach-ex">${examples.map((x) => `<button type="button" onclick="${EXAMPLE_JS}">${esc(x)}</button>`).join("")}</div>
      <div data-text-new><button type="button" class="lp-d-teach-open" data-text-open>${T("text.open")}</button></div></div>
  </section>`;

  const counts = { pages: k.pages.length, products: k.knows.products, notes: 0, rules: 0 };
  const tabs = `<div class="lp-d-ktabs" role="tablist" aria-label="${T("tabs.label")}">${Object.entries(counts).map(([key, n], i) => `<button type="button" role="tab" aria-selected="${!i}" data-pane-to="${key}" onclick="${TAB_JS}"><span>${T("tabs." + key)}</span><span class="lp-d-ktabs-n lp-d-num">${nf(n)}</span></button>`).join("")}</div>`;

  const pages = `<section class="lp-d-card" data-pane="pages">
    ${k.pages.length ? k.pages.map((p) => `<div class="lp-d-srow"><span class="lp-d-srow-ic">${PAGE}</span><span class="lp-d-srow-main"><b dir="auto">${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}</b><span class="lp-d-srow-l" dir="auto">${esc(p.summary)}</span></span><span class="lp-d-srow-used">${N("pages.answers", p.answered)}</span><span class="lp-d-chip ${p.read ? "lp-d-chip-line" : "lp-d-chip-quiet"}">${p.read ? T("pages.read") : T("pages.not_read")}</span></div>`).join("") : `<p class="lp-d-note">${T("pages.none")}</p>`}
    <h3 class="lp-d-ksub">${T("pages.posts")}</h3>
    <form class="lp-d-kline"><input type="url" dir="ltr" placeholder="${T("pages.post_link")}" aria-label="${T("pages.post_link")}"><button type="submit" class="lp-d-btn lp-d-btn-line lp-d-btn-sm">${T("pages.post_add")}</button></form>
  </section>`;

  const o = k.open;
  const products = `<section class="lp-d-card" data-pane="products" hidden>
    <div class="lp-d-kline lp-d-kline-top"><input type="search" placeholder="${T("products.find")}" aria-label="${T("products.find")}" dir="auto"></div>
    ${k.strip.length ? `<div class="lp-d-plist" role="group" aria-label="${T("tabs.products")}">${k.strip.map((p, i) => `<button type="button" aria-pressed="${i === 0}" title="${esc(p.title)}" onclick="${PICK_JS}"><img src="${esc(p.picture)}" alt="${esc(p.title)}" loading="lazy"></button>`).join("")}</div>` : `<p class="lp-d-note">${T("products.none")}</p>`}
    ${o ? `<div class="lp-d-popen" data-product="${esc(o.id)}"><img src="${esc(o.picture)}" alt=""><div>
      <h3 dir="auto">${esc(o.title)}</h3>${o.price ? `<span class="lp-d-popen-price lp-d-num">${esc(o.price)}</span>` : ""}
      <div class="lp-d-kv"><div><h4>${T("products.understood")}</h4>${o.tags.length ? `<div class="lp-d-tags">${o.tags.map((x) => `<span class="lp-d-tag"><bdi>${esc(x.label)}</bdi> <i>${T("products.from." + x.from)}</i></span>`).join("")}</div>` : `<p class="lp-d-note">${T("products.nothing")}</p>`}</div>
        ${o.saw ? `<div><h4>${T("products.saw")}</h4><p class="lp-d-saw" dir="auto">${esc(o.saw)}</p></div>` : ""}
        <div class="lp-d-popen-do">${o.url ? `<a class="lp-d-btn lp-d-btn-line lp-d-btn-sm" href="${esc(o.url)}" target="_blank" rel="noopener">${T("products.see")}</a>` : ""}<a class="lp-d-ghost" href="#">${T("products.wrong")}</a></div></div>
    </div></div>` : ""}
  </section>`;

  const notes = `<section class="lp-d-card" data-pane="notes" hidden>${zero(t("assistant::store_knowledge.notes.zero"), t("assistant::store_knowledge.notes.zero_text"))}</section>`;
  const rules = `<section class="lp-d-card" data-pane="rules" hidden><p class="lp-d-card-sub lp-d-rules-sub">${T("rules.sub")}</p>${zero(t("assistant::store_knowledge.rules.zero"), t("assistant::store_knowledge.rules.zero_text"))}</section>`;

  const aside = `<aside class="lp-d-imp-aside"><section class="lp-d-goal lp-d-knows"><h2 class="lp-d-card-title">${T("knows.title")}</h2>
    <div class="lp-d-knows-grid">${[["products", k.knows.products], ["photos", k.knows.photos], ["pages", k.knows.pages], ["added", k.knows.added]].map(([key, n]) => `<div><span>${T("knows." + key)}</span><b class="lp-d-num">${nf(n)}</b></div>`).join("")}</div>
    <p>${t("assistant::store_knowledge.knows.read", { when: esc(w("knowledge", "read_when")) })}</p></section>
    <section class="lp-d-tip"><b>${MARK}<span>${T("tip.title")}</span></b><span>${T("tip.text")}</span></section></aside>`;

  return `${screenHead(t("assistant::store_knowledge.title"), t("assistant::store_knowledge.lede"))}
<div class="lp-page lp-d" data-store-knowledge><div class="lp-d-grid">${teach}<div class="lp-d-know"><div data-lp-tabs>${tabs}${pages}${products}${notes}${rules}</div>${aside}</div></div></div>`;
}
