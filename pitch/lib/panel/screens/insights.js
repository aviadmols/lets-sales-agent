// "תובנות והמלצות": what the system found and recommends, as the panel shows it in two of its screens:
// the notices (Admin/resources/views/merchant/notices.blade.php: tabs by kind, a card per notice) and the analytics
// lists (Analytics/resources/views/merchant/analytics.blade.php and report-row.blade.php): the products seen most and
// added least, and the searches that failed. Recommendations about the store come from its real catalogue (thin
// descriptions, out of stock, no picture, counted); the shoppers' ones from the sample (model-more-b.js).
// Words: LETS lang (admin::home.notices, admin::profiles.tips, analytics::report) and content/panel/insights.json.

import { t, tc } from "../../lang.js";
import { esc } from "../shell.js";
import { w } from "../words.js";
import { moreB, P, ago, nf } from "../model-more-b.js";

const W = (k, p) => w("insights", k, p);
const H = (k, p) => t("admin::home." + k, p);
const R = (k, p) => t("analytics::report." + k, p);
// the notices' marks and tones (notices.blade.php)
const ICONS = { todo: "M12 3l10 18H2z M12 10v4M12 17h.01", setup: "M12 6v6l4 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", insight: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.6 1 1.3 1 2.5h6c0-1.2.3-1.9 1-2.5A6 6 0 0 0 12 3z", report: "M5 12l5 5L20 7" };
const TONES = { todo: "warn", setup: "warn", insight: "tip", report: "good" };
const KINDS = ["todo", "setup", "insight", "report"];

export default function insightsScreen(m, { store }) {
  const b = moreB(m, store);
  const f = b.facts;
  const period = P("period.days_words", { n: 7 });
  const shoppers = t("admin::shoppers.nav");
  const catalogue = W("source_catalogue");

  // ---- the notices: the shoppers' (sample), then the catalogue's (real counts)
  const fl = b.flow;
  const [hi, lo, more] = fl.searchRate >= fl.browseRate ? [fl.searchRate, fl.browseRate, "search"] : [fl.browseRate, fl.searchRate, "browse"];
  const notices = [];
  notices.push({ kind: "todo", source: shoppers, at: 35, title: P("tips.carts.title"), body: tc("admin::profiles.tips.carts.text", b.groups.left.n), action: P("tips.carts.go"), screen: "flow" });
  if (b.viewedNoAdd.length) notices.push({ kind: "todo", source: shoppers, at: 90, title: W("notice_viewed_title", { n: b.viewedNoAdd.length }), body: W("notice_viewed_body"), action: W("notice_viewed_go"), href: "#lp-viewed" });
  if (hi > 0 && lo > 0) notices.push({ kind: "insight", source: shoppers, at: 180, title: P(`tips.${more}.title`), body: P(`tips.${more}.text`, { a: (100 * hi).toFixed(1), b: (100 * lo).toFixed(1) }), action: P(`tips.${more}.go`), screen: "shoppers" });
  notices.push({ kind: "insight", source: shoppers, at: 240, title: P(`tips.bounce.sources.${fl.worst}`), body: P("tips.bounce.text"), action: P("tips.bounce.go"), screen: "shoppers" });
  if (f.thinText > 0) notices.push({ kind: "setup", source: catalogue, at: 600, title: W("notice_thin_title", { n: nf(f.thinText) }), body: W("notice_thin_body"), action: W("notice_thin_go"), screen: "knowledge" });
  if (f.outOfStock > 0) notices.push({ kind: "setup", source: catalogue, at: 600, title: W("notice_stock_title", { n: nf(f.outOfStock) }), body: store.platform === "shopify" ? t("catalog::features.stock_checks.description") : "" });
  if (f.noImage > 0) notices.push({ kind: "setup", source: catalogue, at: 600, title: W("notice_noimage_title", { n: nf(f.noImage) }), body: W("notice_noimage_body") });

  const count = (k) => (k === "all" ? notices.length : k === "done" ? 0 : notices.filter((n) => n.kind === k).length);
  const tabs = `
<nav class="la-tabs" style="padding: 0" aria-label="${esc(H("notices.title"))}">
  ${["all", ...KINDS, "done"].map((k) => `<button type="button" aria-selected="${k === "all"}">${esc(H("notices.tabs." + k))}${count(k) > 0 ? `<span class="la-badge" data-tone="${k === "todo" || k === "setup" ? "warn" : ""}" style="margin-inline-start: 4px; padding: 0 8px">${count(k)}</span>` : ""}</button>`).join("")}
</nav>`;
  const cards = notices.map((n) => {
    const tone = TONES[n.kind];
    const go = n.screen ? `<a href="?screen=${n.screen}" data-screen="${n.screen}" class="la-btn ${n.kind === "todo" || n.kind === "setup" ? "la-btn-primary" : ""}">${esc(n.action)}</a>` : n.href ? `<a href="${n.href}" class="la-btn la-btn-primary">${esc(n.action)}</a>` : "";
    return `<article class="la-notice" data-tone="${tone}">
    <span class="la-notice-icon"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[n.kind]}"></path></svg></span>
    <div class="la-notice-body">
      <div class="la-notice-meta"><span class="la-badge" data-tone="${tone}">${esc(H("kinds." + n.kind))}</span><span>${esc(n.source)} · ${esc(ago(n.at))}</span></div>
      <h3>${esc(n.title)}</h3>
      ${n.body ? `<p>${esc(n.body)}</p>` : ""}
      <div class="la-actions">${go}<button type="button" class="la-btn la-btn-quiet" data-approve>${esc(H("notices.mark_done"))}</button></div>
    </div>
  </article>`;
  }).join("");

  // ---- seen most, added least: an analytics list (report-row), each with what its own listing says
  const why = (p) => (p.why === "price" ? W("why_price", { kind: p.kind }) : p.why === "text" ? W("why_text") : p.why === "stock" ? t("assistant::facts.out_of_stock") : "");
  const viewed = `
<section class="lp-card" id="lp-viewed" data-card-list="viewed">
  <div class="lp-card-t"><h2>${esc(W("viewed_title"))}</h2><span class="lp-note">${esc(W("viewed_note", { period }))}</span></div>
  ${b.viewedNoAdd.map((p, i) => {
    const pct = p.views ? Math.round((1000 * p.adds) / p.views) / 10 : 0;
    const reason = why(p);
    return `<div class="lp-row" data-row="viewed">
    <span class="lp-rank">${i + 1}</span>
    <span class="lp-thumb" aria-hidden="true">${p.picture ? `<img src="${esc(p.picture)}" alt="" loading="lazy">` : '<svg><use href="#lp-i-doc"/></svg>'}</span>
    <div class="lp-grow">
      <span class="lp-row-t" dir="auto">${esc(p.title)}</span>
      <span class="lp-row-s">${esc(p.adds === 0 ? W("viewed_adds_none") : p.adds === 1 ? W("viewed_adds_one") : W("viewed_adds", { n: nf(p.adds) }))} · <span class="lp-pill" data-tone="warn">${esc(W("viewed_added", { pct }))}</span>${reason ? ` · <span class="lp-pill" data-tone="bad">${esc(reason)}</span>` : ""}</span>
    </div>
    <span class="lp-v">${esc(R("views", { n: nf(p.views) }))}</span>
  </div>`;
  }).join("")}
</section>`;

  // ---- searches that failed: no results (measured on the store's own search, real) and results not opened (sample)
  const empty = b.miss ? [{ query: b.miss, n: b.groups.miss.n || 1 }] : [];
  const row = (x, i) => `<div class="lp-row" data-row="noclick"><span class="lp-rank">${i + 1}</span><div class="lp-grow"><span class="lp-row-t" dir="auto">${esc(x.query)}</span></div><span class="lp-v">${nf(x.n)}</span></div>`;
  const failed = `
<section class="lp-card" data-card-list="failed" data-tabs>
  <div class="lp-card-t">
    <h2>${esc(R("failed.title"))}</h2>
    <div class="lp-tabs lp-tabs-sm" role="tablist">
      <button type="button" role="tab" data-tab="noclick" class="is-on">${esc(R("failed.noclick"))} <span class="lp-pill" data-tone="warn">${nf(b.noclick.length)}</span></button>
      <button type="button" role="tab" data-tab="empty">${esc(R("failed.empty"))} <span class="lp-pill" data-tone="bad">${nf(empty.length)}</span></button>
    </div>
  </div>
  <div data-tab-pane="noclick"><p class="lp-note" style="margin: 0 0 8px">${esc(R("failed.noclick_help"))}</p>${b.noclick.map(row).join("") || `<p class="lp-empty">${esc(R("failed.none"))}</p>`}</div>
  <div data-tab-pane="empty" hidden><p class="lp-note" style="margin: 0 0 8px">${esc(R("failed.empty_help"))}</p>${empty.map(row).join("") || `<p class="lp-empty">${esc(R("failed.none"))}</p>`}</div>
</section>`;

  const head = `
<header class="lp-head" data-analytics-head>
  <div><h1>${esc(H("notices.title"))}</h1><p>${esc(H("notices.subheading"))}</p></div>
</header>`;

  return `${head}<div class="la-page" data-notices-screen>${tabs}${cards}</div><div class="lp-page" data-analytics><div class="lp-grid-2">${viewed}${failed}</div></div>`;
}
