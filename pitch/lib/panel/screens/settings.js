// "הגדרות", as the LETS panel lays its settings out: Filament's heading, the screen's hint, the side menu by group
// (panel/merchant-section.blade.php), and each page as its own view draws it with the panel's components (card, row,
// toggle, chips, num, save): General (Admin merchant/settings/general), Search sign-up (SearchSubscriptions
// merchant/settings), and from "what shoppers see" the search window (Search merchant/settings/search), the assistant
// (Assistant merchant/settings/assistant) and the heart and wishlist (Shortlist merchant/settings/heart). Every word
// from those modules' lang. The values are the defaults a store starts with; the store's name, words and kinds are its
// own. Who signed up is not shown: that is private (rule ו), the list's empty line stands in its place.

import { t, tc, group } from "../../lang.js";
import { w } from "../words.js";
import { moreA } from "../model-more-a.js";
import { esc, MARK, nf, filamentHead, TAB_JS, CHOICE_JS, toggle, chips, num, field, row, card, save, label } from "../kit-a.js";

const fact = (body) => `<div class="lp-fact"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="flex: none"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg><span>${body}</span></div>`;
const kvRow = (lbl, body, tip = null) => `<dt>${esc(lbl)}${tip ? `<span class="lp-tip" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}">i</span>` : ""}</dt><dd>${body}</dd>`;

function general(m, a) {
  const G = (k) => t("admin::shop_settings.general." + k);
  const sells = a.settings.sells.map((x) => `<span class="lp-chip lp-chip-plus"><span>${esc(x)}</span><button type="button" class="lp-chip-x" aria-label="✕" onclick="this.parentNode.remove()">✕</button></span>`).join("");
  return card(G("title"), `<dl class="lp-kv">
    ${kvRow(G("name"), field(m.store.name, { label: G("name") }))}
    ${kvRow(G("kind"), chips(group("admin::shop_settings.general.kinds"), "store", { sm: false }), G("kind_tip"))}
    ${kvRow(G("matters"), chips(group("admin::shop_settings.general.matters_kinds"), "both", { sm: false }), G("matters_tip"))}
    ${kvRow(G("languages"), `<div class="lp-chips"><span class="lp-chip lp-chip-plus"><span>${esc(w("settings", "language_main"))} · ${esc(G("main"))}</span></span><span class="lp-chip lp-chip-plus" role="button" tabindex="0">+ ${esc(G("language"))}</span></div>`)}
    ${kvRow(G("sells"), `<div class="lp-chips">${sells}<span class="lp-set-field" style="max-width: 200px; min-height: 34px"><input type="text" placeholder="+ ${esc(G("field"))}"></span></div>`)}
  </dl>`, { help: G("help") }) + save();
}

function searchSignup(a) {
  const S = (k, p) => t("search_subscriptions::merchant." + k, p);
  const n = a.settings.followed;
  const hours = [8, 9, 10, 12, 18, 20].map((h) => `<option value="${h}"${h === 10 ? " selected" : ""}>${String(h).padStart(2, "0")}:00</option>`).join("");
  const stat = (key, value, d = "") => `<div class="lp-stat lp-stat-flat"><span class="lp-stat-l">${esc(S("followed." + key))}</span><span class="lp-stat-n">${value}</span>${d ? `<span class="lp-stat-d">${esc(d)}</span>` : ""}</div>`;
  return `<div style="display: grid; gap: 16px" data-search-subscriptions>
    ${card(S("title"), `
      ${row(S("placement"), chips(group("search_subscriptions::merchant.placements"), "both", { label: S("placement") }), { sub: esc(S("placement_sub")) })}
      ${row(S("send_day"), `<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">${chips(group("search_subscriptions::merchant.days"), "thursday", { label: S("send_day") })}<select class="lp-d-pick" dir="ltr" aria-label="${esc(S("send_hour"))}">${hours}</select></div>`, { sub: esc(S("send_day_sub")) })}
      ${row(S("logo"), field("", { ltr: true, width: 320, type: "url", placeholder: "https://…/logo.png", label: S("logo") }), { sub: esc(S("logo_sub")) })}
      ${row(S("reply_to"), field("", { ltr: true, width: 320, type: "email", placeholder: "hello@store.com", label: S("reply_to") }), { sub: esc(S("reply_to_sub")) })}`, { help: S("help"), master: true })}
    <section class="lp-card" data-followed><div class="lp-card-t"><h2>${esc(S("followed.title"))}</h2></div>
      <p class="lp-set-help">${esc(S("followed.help", { days: 30 }))}</p>
      <div class="lp-grid-3">${stat("following", nf(n.following))}${stat("signups", nf(n.signups))}${stat("sent", nf(n.sent))}${stat("opened", nf(n.opened), S("followed.of_sent", { n: Math.round((100 * n.opened) / n.sent) }))}${stat("clicked", nf(n.clicked), S("followed.of_sent", { n: Math.round((100 * n.clicked) / n.sent) }))}${stat("revenue", esc(n.revenue))}</div>
      <div style="margin-top: 16px" data-followed-list>${a.settings.followedRows.map((r) => `<div class="lp-row"><span style="flex: 1; min-width: 0">${esc(tc("search_subscriptions::merchant.followed.row", r.people, { count: nf(r.people), query: "%Q%" })).replace("%Q%", `<bdi dir="auto" style="font-weight: 600">${esc(r.query)}</bdi>`)}</span></div>`).join("")}</div>
    </section>
    <section class="lp-card" data-signed-up><div class="lp-card-t"><h2>${esc(S("people.title"))}</h2></div><p class="lp-set-help">${esc(S("people.help", { n: 50 }))}</p><p class="lp-note" style="margin: 16px 0 0">${esc(S("people.none"))}</p></section>
  </div>` + save();
}

function searchWindow(a) {
  const S = (k) => t("search::shop_settings.search." + k);
  const R = (k, p) => t("search::shop_settings.reach." + k, p);
  const word = a.settings.reachWord;
  // the three steps, each with what shoppers get and an example in the store's own most searched word (SearchReach)
  const steps = [[-1, "wider"], [0, "standard"], [1, "exact"]].map(([step, name]) => ({ step, name: R("options." + step), line: R("help." + step), example: word ? R("examples." + name, { word }) : "" }));
  const choice = `<div class="lp-choices"><div class="lp-choices-in" role="radiogroup" aria-label="${esc(R("title"))}">${steps.map((s) => `<button type="button" role="radio" data-choice="${s.step}" aria-checked="${s.step === 0}" class="lp-choice${s.step === 0 ? " is-on" : ""}" onclick="${CHOICE_JS}"><span class="lp-choice-head"><span class="lp-choice-dot" aria-hidden="true"></span><span class="lp-choice-name">${esc(s.name)}</span><span class="lp-choice-on">${esc(t("admin::shop_settings.chosen"))}</span></span><span class="lp-choice-line">${esc(s.line)}</span>${s.example ? `<span class="lp-choice-eg">${esc(s.example)}</span>` : ""}</button>`).join("")}</div></div>`;
  const tg = (key, on, opts = {}) => row(S(key), toggle(on, S(key)), { sub: opts.sub ? esc(S(key + "_sub")) : null, tip: opts.tip ? S(key + "_tip") : null });
  return card(S("title"), `
    ${tg("field", true, { sub: 1, tip: 1 })}
    ${tg("nudge", true, { sub: 1, tip: 1 })}
    ${row(S("photos"), toggle(true, S("photos")), { sub: `${esc(S("photos_sub"))}<span class="lp-pill" data-tone="good">${esc(S("photos_ready"))}</span>`, tip: S("photos_tip") })}
    ${row(R("title"), choice, { tip: R("tip"), cls: "lp-set-row-wide" })}
    ${tg("ask", true, { sub: 1 })}
    ${tg("ai_share", false, { sub: 1, tip: 1 })}
    ${tg("similar", true, { tip: 1 })}
    ${row(S("similar_by"), chips(group("search::shop_settings.search.similar_by_options"), "both", { label: S("similar_by") }), { sub: esc(S("similar_by_sub")) })}
    ${row(S("similar_count"), num(8, { min: 0, max: 24, label: S("similar_count") }), { tip: S("similar_count_tip") })}
    ${tg("price", true)}
    ${tg("cart", true, { sub: 1 })}
    ${row(S("per_group"), num(6, { min: 2, max: 24, label: S("per_group") }), { tip: S("per_group_tip") })}
    ${tg("wishlist", true, { sub: 1 })}
    ${tg("header_heart", true, { sub: 1 })}
    ${tg("compare", true)}
    ${tg("rate", true, { sub: 1, tip: 1 })}
    ${row(S("oos"), toggle(true, S("oos")), { sub: esc(S("oos_sub")) })}
    ${tg("lets_posts", false, { sub: 1, tip: 1 })}`, { help: S("help"), master: true }) + save();
}

function assistant(a) {
  const A = (k, p) => t("assistant::shop_settings." + k, p);
  const st = a.settings.assistant;
  // "{asked:שאלה/שאלות}": the word for one or for many, as the view's line writes it
  const state = A("state", { asked: nf(st.asked), answered: nf(st.answered), waiting: nf(st.waiting) }).replace(/\{(\w+):([^/}]+)\/([^}]+)\}/g, (x, key, one, many) => (st[key] === 1 ? one : many));
  const tg = (key, on) => row(A(key), toggle(on, A(key)), { sub: esc(A(key + "_sub")) });
  return card(A("title"), `
    <div class="lp-set-state" style="display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; color: var(--la-muted); margin-bottom: 12px"><span class="lp-pill" data-tone="good"><i></i>${esc(A("on"))}</span><span>${esc(state)}</span></div>
    ${label(A("where"))}
    ${tg("on_products", true)}${tg("on_content", true)}
    ${row(A("on_search"), toggle(true, A("on_search")), { sub: esc(A("on_search_sub", { example: A("on_search_example.israel") })) })}
    ${label(A("limits"))}
    ${tg("visitor_limit", true)}
    ${row(A("per_visitor"), num(20, { min: 1, max: 100, label: A("per_visitor") }), { sub: esc(A("per_visitor_sub")), tip: A("per_visitor_tip") })}
    ${row(A("per_shop"), num(400, { min: 10, max: 2000, step: 10, label: A("per_shop") }), { sub: esc(A("per_shop_sub")), tip: A("per_shop_tip") })}
    ${row(A("no_answer"), chips(group("assistant::shop_settings.no_answer_options"), "team", { label: A("no_answer") }), { sub: esc(A("no_answer_sub")) })}
    ${label(A("tone_label"))}
    ${row(A("tone"), chips(group("assistant::shop_settings.tone_options"), "friendly", { label: A("tone") }), { sub: esc(A("tone_sub")) })}
    <div style="padding: 4px 0 12px"><label class="lp-set-label" for="lp-tone-note" style="margin-top: 0">${esc(A("tone_note"))}</label><textarea id="lp-tone-note" class="lp-textarea" rows="3" placeholder="${esc(A("tone_note_placeholder"))}" style="width: 100%"></textarea><p class="lp-note" style="margin: 4px 0 0">${esc(A("tone_note_sub"))}</p></div>
    ${tg("emoji", false)}
    ${row(A("not_sure"), chips(group("assistant::shop_settings.not_sure_options"), "inside", { label: A("not_sure") }), { sub: esc(A("not_sure_sub")) })}`, { help: A("help"), master: true }) + save();
}

function heart(m) {
  const H = (k, p) => t("shortlist::shop_settings.heart." + k, p);
  const reach = m.store.platform === "shopify"
    ? `<b style="display: block">Shopify</b>${esc(H("reach.shopify"))}`
    : `<b style="display: block">WooCommerce</b>${esc(H("reach.woocommerce", { code: "%CODE%", hash: "%HASH%" })).replace("%CODE%", '<code dir="ltr">[let_agents_wishlist]</code>').replace("%HASH%", '<code dir="ltr">#wishlist</code>')}`;
  return card(H("title"), `<div class="lp-set-grid">
    <div>
      ${row(H("on_product"), toggle(true, H("on_product")), { sub: esc(H("on_product_sub")) })}
      ${row(H("on_cards"), toggle(true, H("on_cards")), { sub: esc(H("on_cards_sub")) })}
      ${row(H("in_results"), toggle(true, H("in_results")))}
      ${row(H("place"), chips(group("shortlist::shop_settings.heart.places"), "corner", { label: H("place") }))}
      ${row(H("click"), chips(group("shortlist::shop_settings.heart.clicks"), "open", { label: H("click") }))}
      ${row(H("phone"), toggle(false, H("phone")), { sub: esc(H("phone_sub")), tip: H("phone_tip") })}
    </div>
    <div>
      ${label(H("detect_label"))}
      <p style="font-size: 14px; color: var(--la-ink-2); margin: 0 0 10px; line-height: 1.55">${esc(H("detect_text"))}</p>
      <form style="display: flex; gap: 8px; align-items: center; margin-bottom: 10px"><div class="lp-set-field lp-set-wide" style="flex: 1"><input type="url" dir="ltr" placeholder="${esc(m.store.url)}/collections/all" aria-label="${esc(H("detect_label"))}"></div><button type="submit" class="lp-btn lp-btn-primary lp-btn-sm">${esc(H("detect"))}</button></form>
      ${label(H("reach_label"))}
      ${fact(reach)}
      <div style="margin-top: 12px"><a class="lp-link" href="?screen=saved" data-screen="saved">${esc(H("lists"))}</a></div>
    </div>
  </div>`, { help: H("help"), master: true }) + save();
}

export default function settingsScreen(m, { store }) {
  const a = moreA(m, store);
  // the side menu: the store's own pages, then (as before the redesign moved them) what shoppers see
  const pages = [
    { key: "general", group: "store", label: t("admin::shop_settings.general.title"), draw: () => general(m, a) },
    { key: "search-subscriptions", group: "store", label: t("search_subscriptions::merchant.nav"), draw: () => searchSignup(a) },
    { key: "search", group: "shoppers", label: t("search::shop_settings.search.nav"), draw: () => searchWindow(a) },
    { key: "assistant", group: "shoppers", label: t("assistant::shop_settings.title"), draw: () => assistant(a) },
    { key: "heart", group: "shoppers", label: t("shortlist::shop_settings.heart.title"), draw: () => heart(m) },
  ];
  let last = null;
  const side = `<nav class="lp-section lp-section-side" aria-label="${esc(t("admin::panels.screens.settings"))}" data-section="settings">${pages.map((p, i) => {
    const head = p.group !== last ? `<div class="lp-side-g">${esc(t("admin::panels.side_groups." + p.group))}</div>` : "";
    last = p.group;
    return `${head}<a href="#" class="${i ? "" : "is-on"}" data-pane-to="${p.key}" onclick="${TAB_JS}"><span>${esc(p.label)}</span></a>`;
  }).join("")}</nav>`;
  const hint = `<div class="lp-hint" role="note" data-hint="settings"><span class="lp-mark lp-mark-sm" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 3h14a7 7 0 0 1-14 0zM5 21h14a7 7 0 0 0-14 0z" fill="currentColor"/></svg></span><span>${esc(t("admin::panels.hints.settings"))}</span><button type="button" aria-label="${esc(t("admin::panels.close"))}" onclick="this.parentNode.remove()"><svg viewBox="-2.5 -2.5 19 19" aria-hidden="true"><path d="M2.47 2.47a.75.75 0 0 1 1.06 0L7 5.94l3.47-3.47a.75.75 0 1 1 1.06 1.06L8.06 7l3.47 3.47a.75.75 0 1 1-1.06 1.06L7 8.06l-3.47 3.47a.75.75 0 0 1-1.06-1.06L5.94 7 2.47 3.53a.75.75 0 0 1 0-1.06z" style="fill:currentColor;stroke:none"/></svg></button></div>`;
  const panes = pages.map((p, i) => `<div data-pane="${p.key}"${i ? " hidden" : ""} style="display: grid; gap: 16px">${p.draw()}</div>`).join("");
  return `${filamentHead(t("admin::shop_settings.title"), t("admin::shop_settings.subheading"))}<div class="fi-page-content" data-lp-tabs>${side}${hint}${panes}</div>`;
}
