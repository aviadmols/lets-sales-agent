// "היום", the panel's home, as Admin/resources/views/merchant/home.blade.php and home-head.blade.php draw it:
// the money through search on ink, what waits for the owner, the searches as they happen, the words searched
// most, a fix that worked, what went to the cart. Words from LETS's own lang files (admin::today, admin::home).

import { t, tc } from "../../lang.js";
import { esc, MARK } from "../shell.js";
import { w } from "../words.js";
import { ARROW } from "../kit-a.js";

const T = (k, p) => esc(t("admin::today." + k, p));
const N = (k, n, p) => tc("admin::today." + k, n, p);
const UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
const MORE = '<svg class="lp-d-flip" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
// LETS's arrow (kit-a), turned by the page's direction as its merchant.css turns it
const img = (src) => (src ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.classList.add('is-missing')">` : `<span class="lp-d-tile">${MARK}</span>`);
const nf = (n) => Number(n).toLocaleString("en-US");
const CHIP = { required: "sun", quick: "lime", asked: "sun", nice: "quiet", bigger: "ink" };

// the hero's line: the week's searches as a path in a 560×86 box, as ShopOverview draws it
function spark(week) {
  const max = Math.max(...week.map((w) => w.searches)), min = Math.min(...week.map((w) => w.searches));
  const pts = week.map((w, i) => [(i / (week.length - 1)) * 560, 78 - ((w.searches - min) / Math.max(1, max - min)) * 62]);
  const stroke = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${stroke} L560,86 L0,86 Z`;
  const [dx, dy] = pts[week.findIndex((w) => w.best)];
  return { stroke, area, dot: { x: dx.toFixed(1), y: dy.toFixed(1) } };
}

export default function homeScreen(m) {
  const s = m.sample;
  const line = spark(s.week);
  const greeting = m.owner ? t(`admin::home.greeting.${m.greet}`, { name: m.owner }) : t(`admin::home.greeting.${m.greet}_plain`);
  const head = `
<header class="lp-d-top" data-home-head>
  <div>
    <h1 class="lp-d-hello"><span>${esc(greeting)}.</span> <em>${T("mood.strong.week")}</em></h1>
    <p class="lp-d-lede">${T("lede.more.week")} ${T("lede.waiting")}</p>
  </div>
  <div class="lp-d-top-tools">
    <div class="lp-period"><div class="lp-tabs" role="group" aria-label="${esc(t("admin::home.period"))}">
      ${[7, 30, 90].map((d) => `<button type="button" class="${d === 7 ? "is-on" : ""}" aria-pressed="${d === 7}">${esc(t("admin::home.days", { n: d }).replace(/\{n:([^/]+)\/([^}]+)\}/, (x, one, many) => (d === 1 ? one : many)))}</button>`).join("")}
      <button type="button">${esc(t("admin::home.dates"))}</button>
    </div></div>
    <a class="lp-d-btn lp-d-btn-line" href="${esc(m.store.url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg><span>${T("see")}</span></a>
  </div>
</header>`;

  const hero = `
<section class="lp-d-hero" aria-labelledby="hero-label" data-hero>
  <div>
    <p class="lp-d-hero-label" id="hero-label">${MARK}<span>${T("hero.label", { period: w("model", "period_7") })}</span><span class="lp-d-chip lp-d-chip-lime lp-d-num">${UP}${s.change.revenue}%</span></p>
    <p class="lp-d-hero-money lp-d-num" data-number="revenue"><bdi>${esc(s.revenue)}</bdi></p>
    <p class="lp-d-hero-why">${N("hero.orders_started", s.orders, { n: `<b>${nf(s.orders)}</b>` })} ${s.bestQuery ? `${T("hero.best_with", { day: s.bestDay })} <bdi>“${esc(s.bestQuery)}”</bdi>.` : T("hero.best", { day: s.bestDay })}</p>
    <svg class="lp-d-spark" viewBox="0 0 560 86" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="lp-d-spark-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2ff78" stop-opacity=".28"/><stop offset="1" stop-color="#e2ff78" stop-opacity="0"/></linearGradient></defs>
      <path d="${line.area}" fill="url(#lp-d-spark-fill)"/>
      <path d="${line.stroke}" fill="none" stroke="#e2ff78" stroke-width="2.2" vector-effect="non-scaling-stroke"/>
      <circle cx="${line.dot.x}" cy="${line.dot.y}" r="4.5" fill="#e2ff78"/>
    </svg>
    <div class="lp-d-days" aria-hidden="true">${s.week.map((w) => `<span${w.best ? ' class="is-best"' : ""}>${esc(w.label)}</span>`).join("")}</div>
  </div>
  <div class="lp-d-hero-side">
    ${[
      ["adds", '<path d="M3 4h2.2l2.3 11h10.8l2-8H7"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>'],
      ["orders", '<path d="M5 7h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>'],
    ].map(([key, path]) => `<div class="lp-d-stat" data-number="${key}"><span class="lp-d-stat-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg></span><span><span class="lp-d-stat-n lp-d-num">${nf(s[key])}</span><span class="lp-d-stat-l">${esc(N("hero." + key, s[key]))}</span></span><span class="lp-d-chip lp-d-chip-on-ink lp-d-num">${UP}${s.change[key]}%</span></div>`).join("")}
    <div class="lp-d-found" data-found>
      <div class="lp-d-found-row"><span>${esc(N("hero.asked", s.asked))}</span><b class="lp-d-num">${T("hero.found_pct", { pct: s.foundPct })}</b></div>
      <div class="lp-d-found-bar" aria-hidden="true"><i style="width: ${s.foundPct}%"></i><u style="width: ${100 - s.foundPct}%"></u></div>
      <div class="lp-d-found-key"><span>${T("hero.found_key")}</span><span>${T("hero.waiting_key")}</span></div>
    </div>
  </div>
</section>`;

  const todo = `
<section class="lp-d-card lp-d-todo" aria-labelledby="todo-title" data-attention>
  <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="todo-title">${T("todo.title")}</h2><p class="lp-d-card-sub">${T("todo.sub")}</p></div>
  <a class="lp-d-more" href="?screen=improvements" data-screen="improvements"><span>${esc(N("todo.all", s.fixesTotal))}</span>${MORE}</a></div>
  <div class="lp-d-tasks">${s.fixes.map((f) => {
    let title = esc(f.title);
    if (f.struck) title = title.replace(esc(f.struck), `<s dir="auto">${esc(f.struck)}</s>`);
    return `<article class="lp-d-task" data-fix="${esc(f.key)}">
      <div class="lp-d-task-pics">${f.pictures.length ? f.pictures.slice(0, 2).map(img).join("") : `<span class="lp-d-tile">${MARK}</span>`}</div>
      <div><div class="lp-d-task-tags"><span class="lp-d-chip lp-d-chip-${CHIP[f.chip] || "quiet"}">${T("chips." + f.chip)}</span>${f.count ? `<span class="lp-d-chip lp-d-chip-quiet lp-d-num">${esc(N("units." + f.unit, f.count))}</span>` : ""}</div>
      <h3 class="lp-d-task-title" dir="auto">${title}</h3><p class="lp-d-task-text">${esc(f.text)}</p></div>
      <div class="lp-d-task-do"><button type="button" class="lp-d-btn lp-d-btn-ink lp-d-btn-sm" data-approve><span>${esc(f.action)}</span></button>${f.chip !== "required" ? `<button type="button" class="lp-d-link" data-later>${T("todo.later")}</button>` : ""}</div>
    </article>`;
  }).join("")}</div>
</section>`;

  // the searches as they happen, as today-feed.blade.php draws them: a picture, what was typed, and what the shopper got
  const KIND = {
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m20 20-4-4"/></svg>',
    ask: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a8 8 0 0 0-6.8 12.2L4 20l3.9-1.2A8 8 0 1 0 12 4z"/></svg>',
    photo: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2.5"/><circle cx="12" cy="12.5" r="3.2"/></svg>',
  };
  const L = (k) => esc(t("admin::today.live." + k));
  const rows = s.feed.map((r) => `<li><button type="button" class="lp-d-feed-row">${img(r.picture)}<span class="lp-d-feed-text"><span class="lp-d-feed-q" dir="auto" title="${esc(r.query)}">${esc(r.query)}</span><span class="lp-d-feed-a"><span class="lp-d-feed-kind" title="${L("kinds." + r.kind)}">${KIND[r.kind]}</span><bdi>${esc(r.got)}</bdi></span></span><span class="lp-d-feed-when lp-d-num">${esc(r.when)}</span></button></li>`).join("");
  const live = `
<section class="lp-d-card lp-d-live" aria-labelledby="live-title">
  <div class="lp-d-live-in" data-live-feed>
    <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="live-title"><span class="lp-d-pulse" aria-hidden="true"></span><span>${L("title")}</span></h2><p class="lp-d-card-sub">${L("sub")}</p></div>
      <button type="button" class="lp-d-pause" aria-label="${L("pause")}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button></div>
    <label class="lp-d-live-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><span class="sr-only">${L("search")}</span><input type="search" placeholder="${L("search")}" autocomplete="off" dir="auto"></label>
    <ul class="lp-d-feed">${rows}</ul>
    <p class="lp-d-live-foot">${L("foot")}</p>
  </div>
</section>`;

  const most = Math.max(1, ...s.top.map((x) => x.searches));
  const want = `
<section class="lp-d-card lp-d-want" aria-labelledby="want-title" data-top>
  <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="want-title">${T("want.title.week")}</h2><p class="lp-d-card-sub">${T("want.sub")}</p></div></div>
  <ol class="lp-d-terms">${s.top.slice(0, 6).map((q, i) => {
    const pct = q.before ? Math.round(((q.searches - q.before) / q.before) * 100) : null;
    const chip = pct == null ? `<span class="lp-d-chip lp-d-chip-ink">${T("trend.new")}</span>` : pct > 0 ? `<span class="lp-d-chip ${pct >= 50 ? "lp-d-chip-lime" : "lp-d-chip-line"}">${UP}${pct}%</span>` : `<span class="lp-d-chip lp-d-chip-quiet">${Math.abs(pct)}%</span>`;
    return `<li class="lp-d-term"><span class="lp-d-term-rank lp-d-num">${i + 1}</span>${img(q.picture)}<span class="lp-d-term-text"><span class="lp-d-term-q" dir="auto">${esc(q.query)}</span><span class="lp-d-term-found" title="${esc(q.found)}">${q.found ? `<span aria-hidden="true">${ARROW}</span> <bdi>${esc(q.found)}</bdi>` : T("want.no_click")}</span></span><span class="lp-d-term-bar" aria-hidden="true"><i style="width: ${Math.round((100 * q.searches) / most)}%"></i></span><span class="lp-d-term-n lp-d-num"><b>${nf(q.searches)}</b>${chip}</span></li>`;
  }).join("")}</ol>
</section>`;

  const win = s.wins[0];
  const proof = win
    ? `
<section class="lp-d-card lp-d-proof" aria-labelledby="proof-title" data-wins>
  <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="proof-title">${T("proof.title")}</h2><p class="lp-d-card-sub">${T("proof.sub")}</p></div></div>
  <article class="lp-d-fixed">
    <div class="lp-d-fixed-img">${img(win.picture)}<span class="lp-d-chip lp-d-chip-lime">${T("proof.approved", { date: win.approved })}</span></div>
    <div class="lp-d-fixed-body">
      <p class="lp-d-fixed-was"><span dir="auto">${esc(win.searched)}</span><svg class="lp-d-flip" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg><b>${T("proof.now_find", { what: win.finds })}</b></p>
      <div class="lp-d-fixed-nums"><div><b class="lp-d-num">${nf(win.found)}</b><span>${esc(N("proof.found", win.found))}</span></div><div><b class="lp-d-num">${nf(win.adds)}</b><span>${esc(N("proof.adds", win.adds))}</span></div><div><b class="lp-d-num"><bdi>${esc(win.sales)}</bdi></b><span>${T("proof.sales")}</span></div></div>
    </div>
  </article>
  ${s.wins.slice(1).map((o) => `<div class="lp-d-minis"><div class="lp-d-minifix">${img(o.picture)}<span><bdi>“<b>${esc(o.searched)}</b>”</bdi> ${ARROW} <bdi>${esc(o.finds)}</bdi></span><span class="lp-d-num">${esc(N("proof.found_short", o.found))}</span></div></div>`).join("")}
</section>`
    : "";

  const picks = `
<section class="lp-d-card lp-d-picks" aria-labelledby="picks-title" data-sold>
  <div class="lp-d-card-head"><div><h2 class="lp-d-card-title" id="picks-title">${T("picks.title")}</h2><p class="lp-d-card-sub">${T("picks.sub")}</p></div></div>
  <div class="lp-d-shelf">${s.sold.map((p, i) => `<article class="lp-d-prod"><div class="lp-d-prod-img">${img(p.picture)}${p.photo ? `<span class="lp-d-chip lp-d-chip-ink">${T("picks.from_photo")}</span>` : i === 0 ? '<span class="lp-d-chip lp-d-chip-lime lp-d-num">#1</span>' : ""}</div><p class="lp-d-prod-name" dir="auto" title="${esc(p.title)}">${esc(p.title)}</p><p class="lp-d-prod-via">${N("picks.to_cart", p.adds, { n: `<b>${nf(p.adds)}</b>` })} ${p.photo ? `· ${T("picks.by_photo")}` : `· <bdi>“${esc(p.phrase)}”</bdi>`}</p></article>`).join("")}</div>
</section>`;

  const mail = `
<section class="lp-d-mail" data-weekly-mail>
  <span class="lp-d-mail-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg></span>
  <p>${t("admin::today.mail.text", { when: `<b>${esc(t("admin::today.mail.when.weekly"))}</b>` })} <a href="?screen=settings" data-screen="settings" style="text-decoration: underline; text-underline-offset: 3px">${T("mail.settings")}</a></p>
  <form class="lp-d-mail-send" data-report-send onsubmit="return false"><input type="email" dir="ltr" placeholder="you@store.com" aria-label="${T("mail.to")}" autocomplete="email"><button type="submit" class="lp-d-btn lp-d-btn-ink lp-d-btn-sm">${T("mail.send")}</button></form>
</section>`;

  return `${head}<div class="lp-page lp-d" data-home><div class="lp-d-grid">${hero}${todo}${live}${want}${proof}${picks}${mail}</div></div>`;
}
