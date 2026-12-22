// "המסלול של גולש": one shopper's way, as Admin/resources/views/merchant/shoppers.blade.php draws a shopper
// (?shopper=N): who they are and how it ended, what to do about it, every visit and step (the latest on top), what
// interests them, what they looked at, searched and asked, and what may suit them. Words from admin::profiles.
// The sample (the shopper whose cart waits in the list, on their third visit): model-more-b.js.

import { tc } from "../../lang.js";
import { esc, MARK } from "../shell.js";
import { moreB, shopperIcons, P, ic, ring, ago, duration, joint, sourceName, sampleAsk, money, nf } from "../model-more-b.js";

const dayOf = (days) => (days === 0 ? P("one.today") : days === 1 ? P("one.yesterday") : P("one.days_ago", { n: days }));
const gapOf = (days) => (days === 0 ? P("one.gap.same") : days === 1 ? P("one.gap.day") : P("one.gap.days", { n: days }));
const bdi = (x) => `<bdi>${esc(x)}</bdi>`;
const q = (x) => `<q dir="auto">${esc(x)}</q>`;
const iso = (x) => "\u2068" + x + "\u2069";
// a step with a page in the store opens it in a new tab (Shoppers::opens)
const opens = (url) => (url && /^https?:\/\//i.test(url) ? ["a", ` href="${esc(url)}" target="_blank" rel="noopener"`] : ["div", ""]);

export default function flowScreen(m, { store }) {
  const b = moreB(m, store);
  const I = shopperIcons();
  const one = b.one;
  const seen = ago(one.last);
  const period = { days: 7, period: P("period.days_words", { n: 7 }) };

  // ---- who: the sentence, the ring, the facts, and what to do
  const say = P("say.from", { source: esc(sourceName(one.source)) })
    + tc("admin::profiles.say.back", one.visits - 1)
    + " " + tc("admin::profiles.say.in_days", one.days)
    + P("say.cart", { title: bdi(one.cart_title) });
  const who = `
<section class="lp-sh-who" data-sh-who>
  <div class="lp-sh-who-top">
    <div>
      <div class="lp-sh-who-id">
        <b>${esc(P("one.shopper", { n: one.number }))}</b>
        <span class="lp-d-chip lp-sh-on">${esc(sourceName(one.source))}</span>
        <span class="lp-d-chip lp-sh-on">${esc(P("devices." + one.device))}</span>
        <span>${esc(P("one.last_seen", { when: seen }))}</span>
      </div>
      <h1 class="lp-sh-say">${say}</h1>
    </div>
    <div class="lp-sh-big" title="${esc(P("list.interest", { n: one.interest }))}">${ring(one.interest, true)}<b>${one.interest}</b><small>${esc(P("level_one." + one.level))}</small></div>
  </div>
  <div class="lp-sh-facts">
    <div class="lp-sh-fact"><span>${esc(P("one.facts.visits"))}</span><b>${nf(one.visits)}</b></div>
    <div class="lp-sh-fact"><span>${esc(P("one.facts.time"))}</span><b>${esc(duration(one.seconds))}</b></div>
    <div class="lp-sh-fact"><span>${esc(P("one.facts.asked"))}</span><b>${nf(one.searches + one.questions)}</b></div>
    <div class="lp-sh-fact"><span>${esc(P("one.facts.products"))}</span><b>${nf(one.viewed)}</b></div>
    <div class="lp-sh-fact"><span>${esc(P("one.facts.cart"))}</span><b>${esc(money(one.cart))}</b></div>
  </div>
  <div class="lp-sh-do" data-sh-advice="cart">
    <span class="lp-sh-do-ic">${ic(I, "cart")}</span>
    <p><b>${esc(P("advice.cart.title", { title: iso(one.cart_title), money: money(one.cart) }))}</b><span>${esc(tc("admin::profiles.advice.cart.text", one.alikeCarts, period))}</span></p>
    <button type="button" class="lp-d-btn lp-d-btn-ink lp-d-btn-sm" data-screen="shoppers">${esc(P("advice.cart.go"))}</button>
  </div>
</section>`;

  // ---- the way: where they are now, then the visits, the latest first, each with its last step on top
  const stepHtml = (s) => {
    const [tag, go] = opens(s.url);
    switch (s.kind) {
      case "search":
        return `<div class="lp-sh-ts" data-step="search"><span class="lp-sh-ts-ic">${ic(I, "search")}</span><span class="lp-sh-ts-t">${P("one.step.search", { q: q(s.text) })}<small>${esc(tc("admin::profiles.one.step.found", s.n))}</small></span><span class="lp-sh-ts-e"></span></div>`;
      case "ask":
        return `<div class="lp-sh-ts" data-step="ask"><span class="lp-sh-ts-ic">${ic(I, "ask")}</span><span class="lp-sh-ts-t">${P("one.step.ask", { q: q(sampleAsk()) })}</span><span class="lp-sh-ts-e"></span></div>`;
      case "browse":
        return `<div class="lp-sh-ts" data-step="browse"><span class="lp-sh-ts-ic">${ic(I, "browse")}</span><span class="lp-sh-ts-t">${P("one.step.browse_named", { name: `<b>${bdi(P("one.step.pages." + s.page))}</b>` })}</span><span class="lp-sh-ts-e"></span></div>`;
      case "view": {
        const under = [s.price != null ? money(s.price) : null, s.category ? iso(s.category) : null].filter(Boolean).join(" · ");
        return `<${tag} class="lp-sh-ts" data-step="view"${go}><span class="lp-sh-ts-ic">${s.picture ? `<img src="${esc(s.picture)}" alt="" loading="lazy" width="34" height="34" onerror="this.classList.add('is-missing')">` : ic(I, "view")}</span><span class="lp-sh-ts-t">${s.text ? P("one.step.view", { title: joint(s.text) + `<b>${bdi(s.text)}</b>` }) : esc(P("one.step.view_unknown"))}${under ? `<small>${esc(under)}</small>` : ""}</span><span class="lp-sh-ts-e">${s.seconds != null ? esc(duration(s.seconds)) : ""}</span></${tag}>`;
      }
      case "cart":
        return `<${tag} class="lp-sh-ts lp-sh-ts-cart" data-step="cart"${go}><span class="lp-sh-ts-ic">${ic(I, "cart")}</span><span class="lp-sh-ts-t"><b>${esc(P("one.step.cart"))}</b>${s.text ? `<small dir="auto">${esc(s.text)}</small>` : ""}</span><span class="lp-sh-ts-e">${s.price != null ? esc(money(s.price)) : ""}</span></${tag}>`;
      case "out":
        return `<div class="lp-sh-ts lp-sh-ts-out" data-step="out"><span class="lp-sh-ts-ic">${ic(I, "out")}</span><span class="lp-sh-ts-t">${esc(P("one.step.out", { where: P("one.step.left." + s.where) }))}</span><span class="lp-sh-ts-e"></span></div>`;
      default:
        return "";
    }
  };
  const latest = [...one.visits_shown].reverse();
  const visits = latest.map((v, i) => `${i > 0 ? `<div class="lp-sh-tgap">${esc(gapOf(v.at - latest[i - 1].at))}</div>` : ""}
    <div class="lp-sh-tv">
      <span class="lp-sh-tv-n">${v.number}</span>
      <div class="lp-sh-tv-head"><b>${esc(v.number <= 1 ? P("one.first_visit") : P("one.visit_n", { n: v.number }))} · ${esc(dayOf(v.at))}</b><span>${esc([v.number <= 1 ? sourceName(v.source) : P("one.came_back"), P("devices." + v.device), duration(v.seconds)].join(" · "))}</span></div>
      ${[...v.steps].reverse().map(stepHtml).join("")}
    </div>`).join("");
  const journey = `
<section class="lp-d-card" data-sh-journey>
  <div class="lp-d-card-head"><div>
    <h2 class="lp-d-card-title">${esc(P("one.journey"))}</h2>
    <p class="lp-d-card-sub">${esc(P("one.journey_sub"))}</p>
  </div></div>
  <div class="lp-sh-tl">
    <div class="lp-sh-tnow lp-sh-tnow-top" data-sh-now="cart"><span class="lp-sh-tnow-dot"><i></i></span><b>${esc(P("one.now.cart"))}</b><span>${esc(P("one.now.cart_sub", { money: money(one.cart), when: seen }))}</span></div>
    ${visits}
  </div>
</section>`;

  // ---- beside it: what interests them, what they looked at, what they searched and asked, what may suit them
  const top = Math.max(1, ...one.interests.map((x) => x.n));
  const interests = `
<section class="lp-d-card" data-sh-interests>
  <h3>${esc(P("one.interests"))}</h3>
  ${one.interests.length ? `<div class="lp-sh-ibars">${one.interests.map((x) => `<div class="lp-sh-ibar"><span dir="auto" title="${esc(x.name)}">${esc(x.name)}</span><i><u style="width: ${Math.round((100 * x.n) / top)}%"></u></i><span class="num">${x.pct}%</span></div>`).join("")}</div>` : `<p class="lp-sh-quiet">${esc(P("one.interests_none"))}</p>`}
</section>`;
  const plook = (p, line, chip = "") => {
    const [tag, go] = opens(p.url);
    return `<${tag} class="lp-sh-plook"${go}>${p.picture ? `<img src="${esc(p.picture)}" alt="" loading="lazy" width="44" height="44" onerror="this.classList.add('is-missing')">` : `<span class="lp-d-tile">${MARK}</span>`}<div style="min-width: 0"><b dir="auto">${esc(p.title)}</b><span>${esc(line)}</span></div>${chip}</${tag}>`;
  };
  const looked = `
<section class="lp-d-card" data-sh-looked>
  <h3>${esc(P("one.looked"))}</h3>
  ${one.looked.map((p) => plook(p, [tc("admin::profiles.one.looked_line", p.views), p.seconds ? duration(p.seconds) : null, p.price != null ? money(p.price) : null].filter(Boolean).join(" · "), p.inCart ? `<span class="lp-d-chip lp-d-chip-sun">${esc(P("one.in_cart"))}</span>` : "")).join("")}
</section>`;
  const said = one.visits_shown.flatMap((v) => v.steps);
  const asked = `
<section class="lp-d-card" data-sh-asked>
  <h3>${esc(P("one.asked"))}</h3>
  ${said.filter((s) => s.kind === "search").map((s) => `<div class="lp-sh-sq"><q dir="auto">${esc(s.text)}</q>${s.n === 0 ? `<span class="lp-d-chip lp-d-chip-sun">${esc(P("one.not_found"))}</span>` : `<span class="lp-d-chip lp-d-chip-line">${esc(P("one.found", { n: nf(s.n) }))}</span>`}</div>`).join("")}
  ${said.filter((s) => s.kind === "ask").map(() => `<div class="lp-sh-sq"><q dir="auto">${esc(sampleAsk())}</q><span class="lp-d-chip lp-d-chip-quiet">${esc(P("one.question"))}</span></div>`).join("")}
</section>`;
  const suits = one.suits.length
    ? `<section class="lp-d-card" data-sh-suits>
  <h3 class="lp-sh-beta-h"><span>${esc(P("one.suits"))}</span><span class="lp-d-chip lp-d-chip-line lp-sh-beta" title="${esc(P("beta_suits"))}">${esc(P("beta"))}</span></h3>
  ${one.suits.map((p) => plook(p, [P("one.suits_why." + p.why), p.price != null ? money(p.price) : null].filter(Boolean).join(" · "))).join("")}
</section>`
    : "";

  return `<div class="lp-page lp-d lp-sh" data-shoppers>
  <div><button type="button" class="lp-sh-back" data-screen="shoppers" data-sh-back>${ic(I, "back", "")}${esc(P("one.back"))}</button></div>
  ${who}
  <div class="lp-sh-pgrid">${journey}<div class="lp-sh-pside">${interests}${looked}${asked}${suits}</div></div>
</div>`;
}
