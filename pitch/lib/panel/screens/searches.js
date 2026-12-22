// "מה מחפשים", as Admin/resources/views/merchant/searches.blade.php draws it: four numbers, the searches by day, what
// rises, the top searches with what they opened and sold, what shoppers ask and where the answer came from, photo
// searches, their own words, and a search to try. Words from admin::searches (and admin::today). The searches are
// the store's own words, what they find its own products (model-more-a.js); the counts are the sample.

import { t, tc } from "../../lang.js";
import { moreA } from "../model-more-a.js";
import { esc, MARK, UP, DOWN, MORE, ARROW, nf, img, screenHead, change } from "../kit-a.js";
import { money } from "../model.js";

const T = (k, p) => esc(t("admin::searches." + k, p));
const N = (k, n, p) => tc("admin::searches." + k, n, p);
const NEW = () => esc(t("admin::today.trend.new"));
const zero = (title, body) => `<div class="lp-d-zero"><span class="lp-d-zero-mark">${MARK}</span><b>${esc(title)}</b><span>${esc(body)}</span></div>`;
const ICONS = {
  searches: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  questions: '<path d="M12 4a8 8 0 0 0-6.8 12.2L4 20l3.9-1.2A8 8 0 1 0 12 4z"/>',
  photos: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><circle cx="12" cy="12.5" r="3.2"/><path d="M8.5 6l1.5-2h4l1.5 2"/>',
  found: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};

export default function searchesScreen(m, { store }) {
  const a = moreA(m, store);
  const k = a.kpis;
  const kpi = (key, n, foot) => `<div class="lp-d-kpi"><div class="lp-d-kpi-top"><span>${T("kpi." + key)}</span><span class="lp-d-kpi-icon"><svg viewBox="0 0 24 24">${ICONS[key]}</svg></span></div><span class="lp-d-kpi-n lp-d-num">${n}</span><span class="lp-d-kpi-l">${foot}</span></div>`;
  const c = change(k.searches, k.before);
  const kpis = `<div class="lp-d-kpis" data-kpis>
    ${kpi("searches", nf(k.searches), `<span class="lp-d-chip lp-d-chip-line lp-d-num">${UP}${c.pct}%</span> ${T("kpi.vs.week")}`)}
    ${kpi("questions", nf(k.questions), T("kpi.answered", { pct: k.answeredPct }))}
    ${kpi("photos", nf(k.photos), esc(N("kpi.photo_adds", k.photoAdds)))}
    ${kpi("found", k.foundPct + "%", `<a class="lp-d-more" href="?screen=improvements" data-screen="improvements"><span>${esc(N("kpi.fixes", k.fixes))}</span>${MORE}</a>`)}
  </div>`;

  const chart = `<section class="lp-d-card lp-d-chart" aria-labelledby="chart-title" data-chart>
    <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="chart-title">${T("chart.title")}</h2><p class="lp-d-card-sub">${T("chart.sub")}</p></div>
      <div class="lp-tabs" role="group" aria-label="${T("chart.measure")}">${["searches", "adds"].map((x, i) => `<button type="button" class="${i ? "" : "is-on"}" aria-pressed="${!i}">${T("chart." + x)}</button>`).join("")}</div></div>
    <div class="lp-d-bars">${a.bars.map((b) => `<div class="lp-d-bar${b.peak ? " is-peak" : ""}"><span class="lp-d-bar-n lp-d-num">${nf(b.n)}</span><span class="lp-d-bar-col" style="height: ${Math.max(3, b.h)}%"></span><span class="lp-d-bar-d">${esc(b.label)}</span></div>`).join("")}</div>
    ${a.peak ? `<p class="lp-d-chart-note">${tc("admin::searches.chart.peak_searches", a.peak.searches, { day: `<b>${esc(m.sample.bestDay)}</b>`, n: nf(a.peak.searches) })}${m.sample.bestQuery ? ` ${T("chart.peak_query")} <bdi>“${esc(m.sample.bestQuery)}”</bdi>.` : ""}</p>` : ""}
  </section>`;

  const rising = `<section class="lp-d-card lp-d-rising" aria-labelledby="rise-title" data-rising>
    <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="rise-title">${T("rising.title.week")}</h2><p class="lp-d-card-sub">${T("rising.sub")}</p></div></div>
    ${a.rising.length ? `<ul class="lp-d-rise">${a.rising.map((r) => `<li>${img(r.picture)}<span><b><bdi>${esc(r.query)}</bdi></b><span class="lp-d-num">${esc(N("searches_n", r.searches))}</span></span>${r.pct == null ? `<span class="lp-d-chip lp-d-chip-on-ink">${NEW()}</span>` : `<span class="lp-d-chip ${r.pct >= 40 ? "lp-d-chip-lime" : "lp-d-chip-on-ink"} lp-d-num">${UP}${r.pct}%</span>`}</li>`).join("")}</ul>` : zero(t("admin::searches.rising.none"), t("admin::searches.rising.none_body"))}
  </section>`;

  const trend = (r) => {
    const x = change(r.searches, r.before);
    if (x.dir === "new") return `<span class="lp-d-chip lp-d-chip-ink">${NEW()}</span>`;
    if (x.dir === "up") return `<span class="lp-d-chip ${x.pct >= 50 ? "lp-d-chip-lime" : "lp-d-chip-line"} lp-d-num">${UP}${x.pct}%</span>`;
    if (x.dir === "down") return `<span class="lp-d-chip lp-d-chip-quiet lp-d-num">${DOWN}${x.pct}%</span>`;
    return '<span class="lp-d-chip lp-d-chip-quiet lp-d-num">0%</span>';
  };
  const top = `<section class="lp-d-card lp-d-top-list" aria-labelledby="top-title" data-top-searches>
    <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="top-title">${T("top.title")}</h2><p class="lp-d-card-sub">${T("top.sub")}</p></div>
      <div class="lp-tabs" role="group" aria-label="${T("top.sort")}">${["searched", "sales", "fix"].map((x, i) => `<button type="button" class="${i ? "" : "is-on"}" aria-pressed="${!i}">${T("top.sorts." + x)}</button>`).join("")}</div></div>
    <div class="lp-d-scroll-x"><table class="lp-d-tbl">
      <thead><tr><th>${T("top.cols.search")}</th><th class="r">${T("top.cols.searches")}</th><th>${T("top.cols.clicked")}</th><th class="r">${T("top.cols.adds")}</th><th class="r">${T("top.cols.sales")}</th><th class="r">${T("top.cols.trend")}</th></tr></thead>
      <tbody>${a.rows.map((r) => `<tr>
        <td><span class="lp-d-t">${img(r.picture)}<span><b><bdi>${r.empty ? `<s>${esc(r.query)}</s>` : esc(r.query)}</bdi></b><span>${ARROW} ${r.empty ? T("top.nothing") : r.found ? `<bdi>${esc(r.found)}</bdi>` : T("top.no_click")}</span></span></span></td>
        <td class="r lp-d-num">${nf(r.searches)}</td>
        <td><span class="lp-d-meter lp-d-num"><i><u style="width: ${r.clicked || 0}%"></u></i>${r.clicked == null ? "—" : r.clicked + "%"}</span></td>
        <td class="r lp-d-num">${nf(r.adds)}</td>
        <td class="r lp-d-num"><bdi>${esc(money(r.sales))}</bdi></td>
        <td class="r">${trend(r)}</td></tr>`).join("")}</tbody>
    </table></div>
    <div class="lp-d-card-foot"><a class="lp-d-more" href="#" data-all-searches><span>${T("top.all")}</span>${MORE}</a></div>
  </section>`;

  const qIcon = `<span class="lp-d-q-icon"><svg viewBox="0 0 24 24">${ICONS.questions}</svg></span>`;
  const questions = `<section class="lp-d-card lp-d-questions" aria-labelledby="q-title" data-questions>
    <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="q-title">${T("questions.title")}</h2><p class="lp-d-card-sub">${T("questions.sub")}</p></div>
      <div class="lp-d-head-links"><a class="lp-d-more" href="?screen=improvements" data-screen="improvements"><span>${T("questions.unanswered")}</span>${MORE}</a></div></div>
    <ul class="lp-d-qs">${a.questions.map((q, i) => `<li class="lp-d-q-item"><details class="lp-d-q-open"${i === 0 ? " open" : ""}>
      <summary class="lp-d-q">${qIcon}<span><b><bdi>${esc(q.question)}</bdi></b><span class="lp-d-num">${esc(N("questions.times", q.times))} · ${q.from === "page" ? t("admin::searches.questions.from.page", { page: `<bdi>${esc(q.where)}</bdi>` }) : T("questions.from." + q.from)}</span></span>
        <span class="lp-d-q-end">${q.answered ? `<span class="lp-d-chip lp-d-chip-line">${T("questions.answered")}</span>` : `<span class="lp-d-chip lp-d-chip-sun">${T("questions.open")}</span>`}<svg class="lp-d-q-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></summary>
      <div class="lp-d-q-answer" data-answer>
        <p class="lp-d-q-when">${q.first ? `${T("questions.asked_last")} <bdi>${esc(q.last)}</bdi> · ${T("questions.asked_first")} <bdi>${esc(q.first)}</bdi>` : `${T("questions.asked")} <bdi>${esc(q.last)}</bdi>`}</p>
        ${q.answer ? `<span class="lp-d-q-label">${T("questions.they_got")}</span><p class="lp-d-q-text" dir="auto">${esc(q.answer)}</p>` : `<p class="lp-d-q-text lp-d-q-none">${T("questions.no_answer")}</p>`}
        ${q.answered ? `<button type="button" class="lp-d-btn lp-d-btn-line lp-d-btn-sm" data-edit-answer>${T("questions.edit")}</button>` : `<a class="lp-d-btn lp-d-btn-ink lp-d-btn-sm" href="?screen=improvements" data-screen="improvements">${T("questions.answer_it")}</a>`}
      </div></details></li>`).join("")}</ul>
  </section>`;

  const photos = `<section class="lp-d-card lp-d-photos" aria-labelledby="ph-title" data-photos>
    <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="ph-title">${T("photos.title")}</h2><p class="lp-d-card-sub">${T("photos.sub")}</p></div><a class="lp-d-more" href="#" data-all-photos><span>${T("photos.all")}</span>${MORE}</a></div>
    ${a.photos.length ? `<div class="lp-d-ph">${a.photos.map((p) => `<div class="lp-d-ph-item"><img src="${esc(p.photo)}" alt="${T("photos.theirs")}"><span class="lp-d-ph-found is-${Math.min(p.found.length, 4)}">${p.found.map((f) => `<img src="${esc(f.picture)}" alt="${esc(f.title)}" title="${esc(f.title)}" loading="lazy" onerror="this.classList.add('is-missing')">`).join("")}</span><span class="lp-d-ph-arrow">${ARROW}</span><p><b dir="auto">${esc(p.title)}</b></p><p class="lp-d-ph-meta">${esc(N("photos.found", p.total))} · <bdi>${esc(p.at)}</bdi></p></div>`).join("")}</div>` : zero(t("admin::searches.photos.none"), t("admin::searches.photos.none_body"))}
  </section>`;

  const topN = a.cloud[0]?.n || 1;
  const words = `<section class="lp-d-card lp-d-words" aria-labelledby="w-title" data-words>
    <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="w-title">${T("words.title")}</h2><p class="lp-d-card-sub">${T("words.sub")}</p></div></div>
    ${a.cloud.length ? `<div class="lp-d-cloud">${a.cloud.map((x) => `<span class="${x.n >= topN * 0.8 ? "xl" : x.n >= topN * 0.5 ? "lg" : ""}" dir="auto">${esc(x.phrase)} <b class="lp-d-num">${nf(x.n)}</b></span>`).join("")}</div>
    <p class="lp-d-words-insight">${tc("admin::searches.words.insight", a.cloud[0].n, { phrase: `<b><bdi>“${esc(a.cloud[0].phrase)}”</bdi></b>`, n: nf(a.cloud[0].n) })}</p>` : zero(t("admin::searches.words.none"), t("admin::searches.words.none_body"))}
  </section>`;

  // try a search: what the Let's engine finds in this store's catalogue for its most searched words (real results)
  const reach = (key) => esc(t("search::shop_settings.reach." + key));
  const tryIt = `<section class="lp-d-card lp-d-try" aria-labelledby="try-title" id="try" data-try>
    <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="try-title">${T("try.title")}</h2><p class="lp-d-card-sub">${T("try.sub")}</p></div></div>
    <details class="lp-d-reach" data-reach><summary class="lp-d-reach-sum"><span class="lp-d-reach-title" id="reach-title">${T("reach.title")}</span><b class="lp-d-reach-now" data-reach-now>${reach("options.0")}</b><span class="lp-d-reach-open">${T("reach.change")}</span></summary><p class="lp-d-reach-sub">${T("reach.sub")}</p></details>
    <form class="lp-d-try-field" role="search"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.searches}</svg><label class="sr-only" for="try-q">${T("try.label")}</label><input id="try-q" autocomplete="off" placeholder="${T("try.placeholder")}" dir="auto" value="${esc(a.tryIt.words)}"><button class="lp-d-btn lp-d-btn-ink lp-d-btn-sm" type="submit">${T("try.button")}</button></form>
    <div class="lp-d-try-chips">${a.rows.filter((r) => !r.empty).slice(0, 4).map((r) => `<button type="button" dir="auto">${esc(r.query)}</button>`).join("")}</div>
    <div class="lp-d-try-out" aria-live="polite">${a.tryIt.words ? `<div class="lp-d-try-top"><p class="lp-d-try-read">${a.tryIt.total ? esc(N("try.found", a.tryIt.total)) : T("try.none")}</p></div>
      ${a.tryIt.products.length ? `<div class="lp-d-try-res" data-try-res>${a.tryIt.products.map((p) => `<div class="lp-d-pv lp-d-tpv" data-try-product="${esc(p.id)}"><button type="button" class="lp-d-tpv-hit" aria-expanded="false">${img(p.picture)}<b dir="auto">${esc(p.title)}</b>${p.price ? `<span class="lp-d-num"><bdi>${esc(p.price)}</bdi></span>` : ""}</button></div>`).join("")}</div>` : ""}` : ""}</div>
  </section>`;

  return `${screenHead(t("admin::searches.title"), t("admin::searches.lede"), { period: true })}
<div class="lp-page lp-d" data-searches><p class="lp-d-sub" data-preview-note style="margin:0 0 12px">${T("preview_note")}</p>
<div class="lp-d-grid">${kpis}${chart}${rising}${top}${questions}${photos}${words}${tryIt}</div></div>`;
}
