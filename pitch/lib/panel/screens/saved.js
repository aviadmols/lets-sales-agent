// Wishlists and sign-ups, as the panel draws them: the shoppers' inbox (Admin/resources/views/merchant/
// shopper-inbox.blade.php: four numbers, what they save for later, who signed up for alerts, who saved products) and
// the two settings that control it (Shortlist/.../merchant/settings/heart.blade.php, "the heart and the wishlist";
// SearchSubscriptions/.../merchant/settings.blade.php, "sign up to a search" and "searches people follow").
// No people: a sign-up is "a store customer" or "a shopper who didn't sign up", as the panel says it. The sample:
// model-more-b.js, on the store's real products and its own search words. Words: LETS lang only.

import { t, tc, group } from "../../lang.js";
import { letsFile } from "../../lets.js";
import { esc } from "../shell.js";
import { screenLang } from "../../language.js";
import { moreB, money, nf } from "../model-more-b.js";

const INBOX_VIEW = "apps/api/app/Modules/Admin/resources/views/merchant/shopper-inbox.blade.php";
const S = (k, p) => t("admin::shoppers." + k, p);
const N = (k, n, p) => tc("admin::shoppers." + k, n, p);
const HEART = (k, p) => t("shortlist::shop_settings.heart." + k, p);
const SUB = (k, p) => t("search_subscriptions::merchant." + k, p);
const MARK = '<svg viewBox="0 0 225 225" fill="currentColor" aria-hidden="true"><path d="m0,225c0-62.13,50.37-112.5,112.5-112.5s112.5,50.37,112.5,112.5H0Z"/><path d="m225,0c0,62.13-50.37,112.5-112.5,112.5S0,62.13,0,0h225Z"/></svg>';

// the inbox's icons, as its view lists them (@php($icons = [...]))
let icons;
function inboxIcons() {
  if (!icons) {
    const view = letsFile(INBOX_VIEW);
    const from = view.indexOf("@php($icons = [");
    const block = view.slice(from, view.indexOf("])", from));
    icons = Object.fromEntries([...block.matchAll(/'([a-z]+)' => '([^']*)'/g)].map((x) => [x[1], x[2]]));
  }
  return icons;
}

// a date as the inbox writes it ("8 בנובמבר, 14:32"), days back from now
function when(daysBack, minute) {
  const d = new Date(Date.now() - daysBack * 864e5);
  d.setHours(9 + (minute % 11), minute % 60, 0, 0);
  const day = new Intl.DateTimeFormat(screenLang() === "he" ? "he-IL" : "en-US", { day: "numeric", month: "long" }).format(d);
  const time = new Intl.DateTimeFormat(screenLang() === "he" ? "he-IL" : "en-US", { hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return `${day}, ${time}`;
}

const toggle = (on, label) => `<button type="button" role="switch" class="lp-toggle${on ? " is-on" : ""}" aria-checked="${on}" aria-label="${esc(label)}"></button>`;
const chips = (options, chosen, label) => `<div class="lp-chips lp-set-chips" role="radiogroup" aria-label="${esc(label)}">${Object.entries(options).map(([k, v]) => `<button type="button" role="radio" class="lp-chip lp-chip-sm${k === chosen ? " is-on" : ""}" aria-checked="${k === chosen}">${esc(v)}</button>`).join("")}</div>`;
const setRow = (title, sub, control, tip) => `<div class="lp-set-row"><div class="lp-grow"><div class="lp-set-t">${esc(title)}${tip ? `<span class="lp-tip" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}">i</span>` : ""}</div>${sub ? `<div class="lp-set-s">${esc(sub)}</div>` : ""}</div><div class="lp-set-control">${control}</div></div>`;
const card = (title, help, master, inner) => `<section class="lp-card lp-set-card"><div class="lp-card-t"><h2>${esc(title)}</h2><div class="lp-set-head">${master}</div></div>${help ? `<p class="lp-set-help">${esc(help)}</p>` : ""}${inner}</section>`;

export default function savedScreen(m, { store }) {
  const b = moreB(m, store);
  const s = b.saved;
  const I = inboxIcons();
  const svg = (k) => `<svg viewBox="0 0 24 24">${I[k] || I.browse || ""}</svg>`;

  const head = `
<header class="lp-d-top" data-screen-head>
  <div>
    <h1 class="lp-d-hello">${esc(S("inbox.title"))}</h1>
    <p class="lp-d-lede">${esc(S("inbox.lede"))}</p>
  </div>
</header>`;

  // ---- four numbers
  const kpi = (label, icon, n, line) => `<div class="lp-d-kpi"><div class="lp-d-kpi-top"><span>${esc(label)}</span><span class="lp-d-kpi-icon">${svg(icon)}</span></div><span class="lp-d-kpi-n lp-d-num">${nf(n)}</span><span class="lp-d-kpi-l">${esc(line)}</span></div>`;
  const k = s.kpi;
  const kpis = `<div class="lp-d-kpis" data-kpis>
  ${kpi(S("kpi.visits"), "browse", k.visits, N("kpi.searched", k.searched))}
  ${kpi(S("kpi.waiting"), "ask", k.waiting, S("kpi.none_waiting"))}
  ${kpi(S("kpi.signups"), "lead", k.signups, S("kpi.signups_l"))}
  ${kpi(S("kpi.lists"), "heart", k.lists, N("kpi.products", k.products))}
</div>`;

  // ---- what they save for later
  const shelf = `
<section class="lp-d-card lp-d-saved" aria-labelledby="sv-title" data-saved>
  <div class="lp-d-card-head">
    <div><h2 class="lp-d-card-title" id="sv-title">${esc(S("saved.title"))}</h2><p class="lp-d-card-sub">${esc(S("saved.sub"))}</p></div>
    <button class="lp-d-btn lp-d-btn-line lp-d-btn-sm" type="button">${esc(S("saved.export"))}</button>
  </div>
  <div class="lp-d-shelf">
    ${s.shelf.map((p, i) => `<article class="lp-d-prod"><div class="lp-d-prod-img">${p.picture ? `<img src="${esc(p.picture)}" alt="" loading="lazy">` : '<span class="lp-d-tile"></span>'}${i === 0 ? '<span class="lp-d-chip lp-d-chip-lime lp-d-num">#1</span>' : ""}</div><p class="lp-d-prod-name" dir="auto">${esc(p.title)}</p><p class="lp-d-prod-via">${S("saved.via", { saved: nf(p.saved), bought: nf(p.bought) })}</p></article>`).join("")}
  </div>
</section>`;

  // ---- who signed up: for a search's alerts, and for the saved list
  const signups = (kind, icon, people, total) => `
<section class="lp-d-card lp-d-signups" aria-labelledby="su-${kind}" data-signups="${kind}">
  <div class="lp-d-card-head">
    <div><h2 class="lp-d-card-title" id="su-${kind}">${esc(S(`signups.${kind}.title`))}</h2><p class="lp-d-card-sub">${esc(S(`signups.${kind}.sub`))}</p></div>
    <span class="lp-d-chip lp-d-chip-line lp-d-num">${esc(N("signups.total", total))}</span>
  </div>
  <div class="lp-d-people">
    ${people.map((p, i) => `<article class="lp-d-person">
      <span class="lp-d-avatar" aria-hidden="true">${svg(icon)}</span>
      <div class="lp-d-lead-body">
        <b>${esc(p.who === "anonymous" ? S("signups.anonymous") : S("signups.customer"))}</b>
        <span class="lp-d-lead-meta">· ${esc(S("signups.since", { when: when(p.since, 7 + i * 13) }))}${p.often ? ` · ${esc(S("signups.often." + p.often))}` : ""}</span>
        ${p.follows?.length ? `<div class="lp-d-person-tags"><span class="lp-d-person-label">${esc(S("signups.follows"))}</span>${p.follows.map((x) => `<span class="lp-d-chip" dir="auto">${esc(x)}</span>`).join("")}</div>` : ""}
        ${p.products?.length ? `<details class="lp-d-person-saved"><summary>${esc(S("signups.see_saved"))}</summary><div class="lp-d-person-shelf">${p.products.map((x) => `<a class="lp-d-person-prod" href="${esc(x.url || "#")}" target="_blank" rel="noopener"><span class="lp-d-person-pic">${x.picture ? `<img src="${esc(x.picture)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span><span dir="auto">${esc(x.title)}</span></a>`).join("")}</div></details>` : ""}
      </div>
      <div class="lp-d-person-end">
        ${p.waiting ? `<span class="lp-d-chip lp-d-chip-sun">${esc(S("signups.waiting"))}</span>` : ""}
        ${kind === "saved" ? `<span class="lp-d-lead-meta lp-d-num">${esc(N("signups.items", p.products.length))}</span>` : ""}
      </div>
    </article>`).join("")}
  </div>
  ${total > people.length ? `<div class="lp-d-visits-more"><button class="lp-d-btn lp-d-btn-line lp-d-btn-sm" type="button">${esc(S("signups.more"))}</button></div>` : ""}
</section>`;

  // ---- the settings that control it: the heart and the wishlist; sign up to a search, and what it did
  const shopify = store.platform === "shopify";
  const reach = shopify
    ? `<span><b style="display: block">Shopify</b>${esc(HEART("reach.shopify"))}</span>`
    : `<span><b style="display: block">WooCommerce</b>${esc(HEART("reach.woocommerce", { code: "%CODE%", hash: "%HASH%" })).replace("%CODE%", '<code dir="ltr">[let_agents_wishlist]</code>').replace("%HASH%", '<code dir="ltr">#wishlist</code>')}</span>`;
  const heart = card(HEART("title"), HEART("help"), toggle(true, HEART("title")), `
  <div class="lp-set-grid">
    <div>
      ${setRow(HEART("on_product"), HEART("on_product_sub"), toggle(true, HEART("on_product")))}
      ${setRow(HEART("on_cards"), HEART("on_cards_sub"), toggle(true, HEART("on_cards")))}
      ${setRow(HEART("in_results"), null, toggle(true, HEART("in_results")))}
      ${setRow(HEART("place"), null, chips(group("shortlist::shop_settings.heart.places"), "corner", HEART("place")))}
      ${setRow(HEART("click"), null, chips(group("shortlist::shop_settings.heart.clicks"), "quiet", HEART("click")))}
      ${setRow(HEART("phone"), HEART("phone_sub"), toggle(false, HEART("phone")), HEART("phone_tip"))}
    </div>
    <div>
      <div class="lp-set-label">${esc(HEART("reach_label"))}</div>
      <div class="lp-fact"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="flex: none"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>${reach}</div>
    </div>
  </div>`);
  const follow = card(SUB("title"), SUB("help"), toggle(true, SUB("title")), `
  ${setRow(SUB("placement"), SUB("placement_sub"), chips(group("search_subscriptions::merchant.placements"), "end", SUB("placement")))}
  ${setRow(SUB("send_day"), SUB("send_day_sub"), chips(group("search_subscriptions::merchant.days"), "sunday", SUB("send_day")))}`);
  const mails = s.mails;
  const stat = (label, n, d) => `<div class="lp-stat lp-stat-flat"><span class="lp-stat-l">${esc(label)}</span><span class="lp-stat-n">${esc(n)}</span>${d ? `<span class="lp-stat-d">${esc(d)}</span>` : ""}</div>`;
  const followed = `
<section class="lp-card" data-followed>
  <div class="lp-card-t"><h2>${esc(SUB("followed.title"))}</h2></div>
  <p class="lp-set-help">${esc(SUB("followed.help", { days: 30 }))}</p>
  <div class="lp-grid-3">
    ${stat(SUB("followed.following"), nf(mails.following))}
    ${stat(SUB("followed.signups"), nf(mails.signups))}
    ${stat(SUB("followed.sent"), nf(mails.sent))}
    ${stat(SUB("followed.opened"), nf(mails.opened), SUB("followed.of_sent", { n: Math.round((100 * mails.opened) / mails.sent) }))}
    ${stat(SUB("followed.clicked"), nf(mails.clicked), SUB("followed.of_sent", { n: Math.round((100 * mails.clicked) / mails.sent) }))}
    ${stat(SUB("followed.revenue"), money(mails.revenue))}
  </div>
  <div style="margin-top: 16px" data-followed-list>
    ${s.followed.map((r) => `<div class="lp-row"><span style="flex: 1; min-width: 0">${esc(tc("search_subscriptions::merchant.followed.row", r.people, { count: nf(r.people), query: "%Q%" })).replace("%Q%", `<bdi dir="auto" style="font-weight: 600">${esc(r.query)}</bdi>`)}</span></div>`).join("")}
  </div>
</section>`;

  return `${head}<div class="lp-page lp-d" data-shoppers><div class="lp-d-grid">${kpis}${shelf}${signups("alerts", "lead", s.alerts, s.alertsTotal)}${signups("saved", "heart", s.savers, s.saversTotal)}</div></div>
<div class="lp-page" style="display: grid; gap: 16px; margin-top: 22px" data-control>${heart}${follow}${followed}</div>`;
}

