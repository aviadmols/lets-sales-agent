// "הגולשים", the list, as Admin/resources/views/merchant/shoppers.blade.php (and shoppers-head.blade.php) draws it:
// the ready groups, the flow map (drawn by the page's own script, read from source, model-more-b.js), its notes, the
// find bar and filters, and a row per shopper. Every word from LETS's lang (admin::shoppers, admin::profiles).
// The sample: model-more-b.js. The shopper whose cart waits opens their way (the flow screen).

import { t, tc } from "../../lang.js";
import { esc, MARK } from "../shell.js";
import { money } from "../model.js";
import { moreB, shopperIcons, drawFlow, P, ic, ring, ago, story, sourceName, nf } from "../model-more-b.js";

const GROUPS = ["live", "left", "again", "miss", "adout"];
const FACETS = ["src", "did", "level", "nv", "dev"];

export default function shoppersScreen(m, { store }) {
  const b = moreB(m, store);
  const I = shopperIcons();

  const head = `
<header class="lp-d-top" data-screen-head>
  <div>
    <h1 class="lp-d-hello">${esc(t("admin::shoppers.title"))}</h1>
    <p class="lp-d-lede">${esc(t("admin::profiles.lede"))}</p>
  </div>
  <div class="lp-d-top-tools">
    <div class="lp-d-seg" role="group" aria-label="${esc(P("period.label"))}" data-sh-period>
      ${[1, 7, 30].map((d) => `<button type="button" aria-pressed="${d === 7}">${esc(d === 1 ? P("period.today") : P("period.days", { n: d }))}</button>`).join("")}
    </div>
  </div>
</header>`;

  // ---- the ready groups
  const g = b.groups;
  const sub = {
    live: P("groups.live.sub"),
    left: P("groups.left.sub", { money: money(g.left.money) }),
    again: tc("admin::profiles.groups.again.sub", g.again.not_bought),
    miss: g.miss.top ? P("groups.miss.sub", { q: g.miss.top }) : P("groups.miss.none"),
    adout: P("groups.adout.sub", { pct: g.adout.pct }),
  };
  const groups = `
<div class="lp-sh-groups" role="group" aria-label="${esc(P("groups_label"))}" data-sh-groups>
  ${GROUPS.map((k) => `<div class="lp-sh-g-wrap"><button type="button" class="lp-sh-g${k === "live" ? " lp-sh-g-live" : ""}" aria-pressed="false" data-group="${k}">
    <span class="lp-sh-g-top"><span>${esc(P(`groups.${k}.label`))}</span>${k === "live" ? '<span class="lp-sh-pulse"></span>' : `<span class="lp-sh-g-ic">${ic(I, k)}</span>`}</span>
    <span class="lp-sh-g-n">${nf(g[k].n)}</span>
    <span class="lp-sh-g-l" dir="auto">${esc(sub[k])}</span>
  </button></div>`).join("")}
</div>`;

  // ---- the flow map: flowData as the page builds it, drawn by the page's own script
  const F = (k, p) => P("flow." + k, p);
  const nodes = (col, keys, marks = {}) => keys.map((k) => ({ id: `${col}:${k}`, n: F(`nodes.${col}.${k}`), ...(marks[k] || {}) }));
  const data = {
    mode: "map",
    filtered: false,
    chosen: [],
    rtl: P("dir") === "rtl",
    cols: [
      { t: F("cols.src"), nodes: b.flow.sources.map((k) => ({ id: "src:" + k, n: sourceName(k) })) },
      { t: F("cols.first"), nodes: nodes("first", ["search", "ask", "browse", "bounce"], { bounce: { end: 1 } }) },
      { t: F("cols.p"), nodes: nodes("p", ["yes", "no"], { no: { end: 1 } }) },
      { t: F("cols.c"), nodes: nodes("c", ["yes", "no"], { no: { end: 1 } }) },
      { t: F("cols.b"), nodes: nodes("b", ["yes", "no"], { yes: { win: 1 }, no: { end: 1, warn: 1 } }) },
    ],
    paths: b.flow.paths,
    words: { stayed: F("stayed"), saw: F("saw"), added: F("added"), bought: F("bought"), of: F("of"), shoppers: F("shoppers"), aria: F("aria") },
    table: { src: F("table.src"), n: F("table.n"), p: F("table.p"), c: F("table.c"), b: F("table.b") },
    locale: "he",
  };
  let map = "";
  try {
    map = drawFlow(data, 940);
  } catch {
    map = "";
  }
  // its notes, as tips() says them: searchers or browsers buy more, the source that loses the most, the carts
  const T = (k, p) => P("tips." + k, p);
  const [hi, lo, more] = b.flow.searchRate >= b.flow.browseRate ? [b.flow.searchRate, b.flow.browseRate, "search"] : [b.flow.browseRate, b.flow.searchRate, "browse"];
  const tips = [];
  if (hi > 0 && lo > 0) tips.push({ n: (hi / lo).toFixed(1) + "×", title: T(`${more}.title`), text: T(`${more}.text`, { a: (100 * hi).toFixed(1), b: (100 * lo).toFixed(1) }), go: T(`${more}.go`) });
  tips.push({ n: b.flow.worstPct + "%", title: T(`bounce.sources.${b.flow.worst}`), text: T("bounce.text"), go: T("bounce.go") });
  tips.push({ n: money(g.left.money), title: T("carts.title"), text: tc("admin::profiles.tips.carts.text", g.left.n), go: T("carts.go"), screen: "flow" });
  const flow = `
<section class="lp-sh-flow" aria-labelledby="lp-sh-flow-t" data-sh-flow-section>
  <div class="lp-sh-flow-head">
    <div><h2 id="lp-sh-flow-t">${esc(F("title"))}</h2><p>${esc(F("sub_map"))}</p></div>
    <div class="lp-d-seg lp-d-seg-ink" role="group" aria-label="${esc(F("view"))}">
      <button type="button" aria-pressed="true">${esc(F("map"))}</button>
      <button type="button" aria-pressed="false">${esc(F("by_source"))}</button>
    </div>
  </div>
  ${map ? `<div class="lp-sh-flow-scroll"><div class="lp-sh-flow-box" data-sh-flow>${map}</div></div>` : `<div class="lp-sh-flow-zero">${esc(F("zero"))}</div>`}
  <div class="lp-sh-notes" data-sh-tips>
    ${tips.map((x) => `<div class="lp-sh-tip"><span class="lp-sh-tip-n">${esc(x.n)}</span><div><b>${esc(x.title)}</b> ${esc(x.text)}<br><button type="button"${x.screen ? ` data-screen="${x.screen}"` : ""}>${esc(x.go)}</button></div></div>`).join("")}
  </div>
</section>`;

  // ---- find and filters
  const find = `
<div class="lp-sh-find" data-sh-find>
  <label class="lp-sh-q">${ic(I, "search")}<input type="search" placeholder="${esc(P("find.placeholder"))}" aria-label="${esc(P("find.label"))}" maxlength="80"></label>
  <div class="lp-sh-filters">
    ${FACETS.map((f) => `<div class="lp-sh-fbtn" data-facet="${f}"><button type="button" aria-haspopup="true" aria-expanded="false">${esc(P("facets." + f))}${ic(I, "down", "")}</button></div>`).join("")}
  </div>
</div>`;

  // ---- the list
  const status = (r) =>
    r.live ? { cls: "lp-d-chip-ink", text: P("status.live"), dot: true }
    : r.cart_waiting ? { cls: "lp-d-chip-sun", text: r.cart > 0 ? P("status.cart", { money: money(r.cart) }) : P("status.cart_plain") }
    : r.bought ? { cls: "lp-d-chip-lime", text: r.order_total > 0 ? P("status.bought", { money: money(r.order_total) }) : P("status.bought_plain") }
    : r.missed ? { cls: "lp-d-chip-sun", text: P("status.miss") }
    : { cls: "lp-d-chip-quiet", text: P("level_one." + r.level) };
  const marks = (r) => {
    const out = [];
    for (const k of r.trail) if (!out.length || out.at(-1) !== k) out.push(k);
    if (!r.live && out.at(-1) !== "buy") out.push("out");
    return out.length > 5 ? [...out.slice(0, 2), ...out.slice(-3)] : out;
  };
  const rows = b.rows.map((r) => {
    const s = status(r);
    const thumbs = r.products.filter(Boolean).slice(0, 3).map((p) => (p.picture ? `<img src="${esc(p.picture)}" alt="${esc(p.title)}" loading="lazy" width="38" height="38" onerror="this.classList.add('is-missing')">` : `<span class="lp-d-tile" title="${esc(p.title)}">${MARK}</span>`)).join("");
    const opens = r.one ? ' data-screen="flow"' : "";
    return `<a class="lp-sh-row" href="#"${opens} data-shopper="${r.number}">
    <span class="lp-sh-heat" title="${esc(P("list.interest", { n: r.interest }))}">${ring(r.interest)}<b>${r.interest}</b></span>
    <span style="min-width: 0">
      <span class="lp-sh-what" dir="auto">${story(r)}</span>
      <span class="lp-sh-meta"><span>#${r.number}</span><i></i><span>${esc(sourceName(r.source))}</span><i></i><span>${esc(P("devices." + r.device))}</span><i></i><span>${esc(tc("admin::profiles.list.visits", r.visits))}</span></span>
    </span>
    <span class="lp-sh-thumbs">${thumbs}${r.viewed > 3 ? `<span>+${r.viewed - 3}</span>` : ""}</span>
    <span class="lp-sh-trail">${marks(r).map((k) => `<i class="${k}" title="${esc(P("trail." + k))}">${ic(I, k)}</i>`).join("")}</span>
    <span class="lp-sh-end"><span class="lp-d-chip ${s.cls}">${s.dot ? '<i class="lp-sh-dot"></i>' : ""}${esc(s.text)}</span><span>${esc(r.live ? P("right_now") : ago(r.ago))}</span></span>
    ${ic(I, "chev", "")}
  </a>`;
  }).join("");
  const left = b.total - b.rows.length;
  const list = `
<section class="lp-d-card lp-sh-list" aria-labelledby="lp-sh-list-t" data-sh-list>
  <div class="lp-sh-list-head">
    <h2 id="lp-sh-list-t">${esc(tc("admin::profiles.list.count", b.total))}</h2>
    <div class="lp-sh-fbtn lp-sh-fbtn-end"><button type="button" aria-haspopup="true" aria-expanded="false">${esc(P("sorts.hot"))}${ic(I, "down", "")}</button></div>
  </div>
  ${rows}
  ${left > 0 ? `<div class="lp-sh-more"><button class="lp-d-btn lp-d-btn-line lp-d-btn-sm" type="button" data-sh-more>${esc(P("list.more"))} <span>· ${esc(P("list.left", { n: nf(left) }))}</span></button></div>` : ""}
</section>`;

  return `${head}<div class="lp-page lp-d lp-sh" data-shoppers>${groups}${flow}${find}${list}</div>`;
}
