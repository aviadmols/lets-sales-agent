// "שיפורים", as Admin/resources/views/merchant/improvements.blade.php draws it: since the start, the fixes waiting (by
// kind, each with Let's suggestion and the one tap that approves it), what was fixed alone, what was approved, and the
// share of searches that find, against the goal. Words from admin::improvements and the modules' own today lines
// (improvement::today, search::today, assistant::today), as LETS writes each fix. The fixes are built on the store's
// own words, pages and products (model-more-a.js); the counts are the sample.

import { t, tc } from "../../lang.js";
import { moreA } from "../model-more-a.js";
import { esc, MARK, ARROW, nf, img, screenHead, TAB_JS } from "../kit-a.js";

const T = (k, p) => esc(t("admin::improvements." + k, p));
const N = (k, n, p) => tc("admin::improvements." + k, n, p);
const ICONS = {
  nothing: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2M8.8 8.8l4.4 4.4M13.2 8.8l-4.4 4.4"/>',
  noclick: '<path d="M5 3.5l13 6.2-5.6 1.9-1.9 5.6z"/><path d="m12.4 11.6 6.1 6.1"/>',
  question: '<path d="M12 4a8 8 0 0 0-6.8 12.2L4 20l3.9-1.2A8 8 0 1 0 12 4z"/>',
  info: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8-9.1 9.1z"/><circle cx="8.5" cy="8.5" r="1.4"/>',
  idea: '<path d="M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9z"/><path d="M18.5 15.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/>',
};
const CHIPS = { required: "sun", quick: "lime", asked: "sun", nice: "quiet", bigger: "ink" };
const EQUALS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14M5 15h14"/></svg>';
// the kind filter: the fixes of one kind, or all
const KIND_JS = "var k=this.getAttribute('data-kind-to');[].forEach.call(this.parentNode.children,function(b){b.setAttribute('aria-pressed',b===this)},this);this.closest('[data-pane]').querySelectorAll('.lp-d-fix').forEach(function(f){f.hidden=k==='all'?false:f.getAttribute('data-kind')!==k})";
const zero = (title, body) => `<section class="lp-d-card"><div class="lp-d-zero"><span class="lp-d-zero-mark">${MARK}</span><b>${esc(title)}</b><span>${esc(body)}</span></div></section>`;

function fixCard(f) {
  let title = esc(f.title);
  if (f.struck) title = title.replace(esc(f.struck), `<s dir="auto">${esc(f.struck)}</s>`);
  const s = f.suggestion;
  let sugg = "";
  if (s?.type === "rule") {
    sugg = `<div class="lp-d-sugg"><span class="lp-d-sugg-label">${MARK}<span>${T("sugg.ours")}</span></span>
      <div class="lp-d-sugg-rule"><span class="lp-d-word" dir="auto">${esc(s.from)}</span>${ARROW}<span class="lp-d-word lp-d-word-to" dir="auto">${esc(s.to)}</span>${s.products.length ? `<span class="lp-d-fix-why">${T("sugg.they_see")}</span>` : ""}</div>
      ${s.products.length ? `<div class="lp-d-preview">${s.products.map((p) => `<div class="lp-d-pv">${img(p.picture)}<b dir="auto">${esc(p.title)}</b>${p.price ? `<span class="lp-d-num"><bdi>${esc(p.price)}</bdi></span>` : ""}</div>`).join("")}${s.more > 0 ? `<div class="lp-d-pv lp-d-pv-more"><b>${esc(N("sugg.more", s.more))}</b></div>` : ""}</div>` : ""}</div>`;
  } else if (s?.type === "words") {
    sugg = `<div class="lp-d-sugg"><span class="lp-d-sugg-label">${MARK}<span>${T("sugg.as_one")}</span></span><div class="lp-d-sugg-rule">${s.words.map((x, i) => `${i ? EQUALS : ""}<span class="lp-d-word" dir="auto">${esc(x)}</span>`).join("")}</div></div>`;
  } else if (s?.type === "answer") {
    sugg = `<div class="lp-d-sugg"><span class="lp-d-sugg-label">${MARK}<span>${T("sugg.draft")}</span></span><textarea class="lp-d-answer" rows="3" dir="auto" aria-label="${T("sugg.draft")}">${esc(s.answer)}</textarea><div class="lp-d-answer-src">${T("sugg.where_shown")}</div></div>`;
  }
  const typed = f.typed.length
    ? `<details class="lp-d-why-more"><summary><span>${f.kind === "question" ? T("typed.asked") : T("typed.typed")}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div class="lp-d-typed">${f.typed.map((x) => `<span dir="auto">${esc(x.text)} <b class="lp-d-num">${nf(x.n)}</b></span>`).join("")}</div></details>`
    : "";
  return `<article class="lp-d-fix" data-fix="${esc(f.key)}" data-kind="${f.kind}">
    <div class="lp-d-fix-top"><span class="lp-d-fix-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[f.kind] || ICONS.nothing}</svg></span>
      <div><div class="lp-d-fix-tags"><span class="lp-d-chip lp-d-chip-${CHIPS[f.chip] || "quiet"}">${esc(t("admin::today.chips." + f.chip))}</span>${f.oneTap ? `<span class="lp-d-chip lp-d-chip-quiet">${T("one_tap")}</span>` : ""}</div>
      <h2 class="lp-d-fix-title" dir="auto" title="${esc(f.title)}">${title}</h2><p class="lp-d-fix-why">${esc(f.text)}</p></div>
      ${f.count > 0 ? `<div class="lp-d-fix-impact"><b class="lp-d-num">${nf(f.count)}</b>${esc(tc("admin::improvements.units." + f.unit, f.count))}</div>` : ""}</div>
    ${sugg}
    <div class="lp-d-fix-do"><button type="button" class="lp-d-btn lp-d-btn-ink" data-approve><span>${esc(f.action)}</span></button>${f.secondary ? `<button type="button" class="lp-d-btn lp-d-btn-line lp-d-btn-sm">${esc(f.secondary)}</button>` : ""}<span class="lp-d-spacer"></span>${typed}<button type="button" class="lp-d-ghost" data-later>${f.kind === "idea" ? esc(t("admin::today.todo.later")) : T("not_relevant")}</button></div>
  </article>`;
}

export default function improvementsScreen(m, { store }) {
  const a = moreA(m, store);
  const kinds = [...new Set(a.fixes.map((f) => f.kind))];
  const tally = `<section class="lp-d-tally" aria-label="${T("tally.label")}">
    <div><span class="lp-d-tally-n lp-d-num"><em>${nf(a.tally.approved)}</em></span><span class="lp-d-tally-l">${esc(N("tally.approved", a.tally.approved))}</span></div>
    <div><span class="lp-d-tally-n lp-d-num">${nf(a.tally.found)}</span><span class="lp-d-tally-l">${T("tally.found")}</span></div>
    <div><span class="lp-d-tally-n lp-d-num"><bdi>${esc(a.tally.sales)}</bdi></span><span class="lp-d-tally-l">${T("tally.sales")}</span></div>
    <span class="lp-d-tally-mark">${MARK}</span></section>`;
  const tabs = `<div class="lp-d-tabs" role="tablist" aria-label="${T("title")}">${[["waiting", a.fixes.length], ["auto", a.autoTotal], ["done", a.approved.length]].map(([tab, n], i) => `<button type="button" role="tab" aria-selected="${!i}" data-pane-to="${tab}" onclick="${TAB_JS}"><span>${T("tabs." + tab)}</span><span class="lp-d-tabs-n lp-d-num">${nf(n)}</span></button>`).join("")}</div>`;

  const waiting = `<div data-pane="waiting">${a.fixes.length ? `${kinds.length > 1 ? `<div class="lp-d-kinds" role="group" aria-label="${T("kinds.label")}"><button type="button" class="lp-d-kind" aria-pressed="true" data-kind-to="all" onclick="${KIND_JS}"><span>${T("kinds.all")}</span></button>${kinds.map((k) => `<button type="button" class="lp-d-kind" aria-pressed="false" data-kind-to="${k}" onclick="${KIND_JS}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg><span>${T("kinds." + k)}</span></button>`).join("")}</div>` : ""}
    <div class="lp-d-fixes">${a.fixes.map(fixCard).join("")}</div>` : zero(t("admin::improvements.waiting.none"), t("admin::improvements.waiting.none_body"))}</div>`;

  const auto = `<div data-pane="auto" hidden><p class="lp-d-card-sub lp-d-tab-sub">${T("auto.sub")}</p>
    ${a.auto.length ? `<div class="lp-d-rows">${a.auto.map((r) => `<div class="lp-d-row">${img(r.picture)}<span><span class="lp-d-row-what"><s dir="auto">${esc(r.from)}</s>${ARROW}<span dir="auto">${esc(r.to)}</span></span><span class="lp-d-row-when">${T("auto.kinds." + r.kind)} · ${esc(r.at)}</span></span><span class="lp-d-row-since"><b class="lp-d-num">${nf(r.found)}</b>${T("auto.found_since")}</span><button type="button" class="lp-d-ghost" data-later>${T("auto.undo")}</button></div>`).join("")}</div>
    ${a.autoTotal > a.auto.length ? `<p class="lp-d-note">${esc(N("auto.earlier", a.autoTotal - a.auto.length))}</p>` : ""}` : zero(t("admin::improvements.auto.none"), t("admin::improvements.auto.none_body"))}</div>`;

  const done = `<div data-pane="done" hidden><p class="lp-d-card-sub lp-d-tab-sub">${T("done.sub")}</p>
    ${a.approved.length ? `<div class="lp-d-rows">${a.approved.map((x) => `<div class="lp-d-row">${img(x.picture)}<span><span class="lp-d-row-what"><span dir="auto">${esc(x.searched)}</span>${ARROW}<span dir="auto">${esc(x.finds)}</span></span><span class="lp-d-row-when">${esc(t("admin::today.proof.approved", { date: x.approved }))}</span></span><span class="lp-d-row-since">${x.money ? `<b class="lp-d-num"><bdi>${esc(x.money)}</bdi></b>` : ""}${esc(N("done.found", x.found))} · ${esc(N("done.adds", x.adds))}</span><span></span></div>`).join("")}</div>` : zero(t("admin::today.proof.none"), t("admin::today.proof.none_body"))}</div>`;

  const g = a.goal;
  const aside = `<aside class="lp-d-imp-aside">
    <section class="lp-d-goal" aria-labelledby="goal-title"><h2 class="lp-d-card-title" id="goal-title">${T("goal.title")}</h2>
      <div class="lp-d-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="var(--lp-d-card)" stroke-width="12"/><circle cx="60" cy="60" r="50" fill="none" stroke="var(--lp-d-ink)" stroke-width="12" stroke-linecap="round" stroke-dasharray="314.16" stroke-dashoffset="${(314.16 * (1 - g.pct / 100)).toFixed(2)}" transform="rotate(-90 60 60)"/></svg>
        <div class="lp-d-ring-n"><b class="lp-d-num">${g.pct}%</b><span>${T("goal.goal", { pct: g.goal })}</span></div></div>
      ${g.waiting > 0 && g.after > g.pct ? `<p>${tc("admin::improvements.goal.after", g.waiting, { n: `<b>${g.waiting}</b>`, pct: `<b>${g.after}%</b>` })}</p>` : ""}
    </section>
    <section class="lp-d-tip"><b>${MARK}<span>${T("tip.title")}</span></b><span>${T("tip.body")}</span></section>
  </aside>`;

  return `${screenHead(t("admin::improvements.title"), t("admin::improvements.lede"))}
<div class="lp-page lp-d" data-improvements><div class="lp-d-imp">${tally}<div class="lp-d-imp-main" data-lp-tabs>${tabs}${waiting}${auto}${done}</div>${aside}</div></div>`;
}
