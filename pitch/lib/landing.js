// A store's own page: Let's on that store, made for one store and sent to its team, drawn like bylets.com's personal
// pages (e.g. /for-howler/) with the site's own stylesheet and font (lib/site.js). Made from the admin page
// (public/admin/pages.html), kept in pitch/data/landings.json, served at /for/<slug> (serve.js).
// Everything on it is the store's own: its products, the searches checked on its live site, Let's demos played on its
// products in a phone, its panel drawn for it. The page's words: content/landing.json.
// The chat floats on it (pitch.js with cfg.landing): it knows what the visitor saw and tapped on the page (seen()), and
// greets by it when opened (greeting()).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { chatContent, money } from "./language.js";
import { fill } from "./words.js";
import { sampleProducts } from "./semantic.js";
import { storeAnswer } from "./answers.js";
import { railOf } from "./search-window.js";
import { moduleOf } from "./bank.js";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const file = path.join(dir, "landings.json");
let db;
function load() {
  if (db) return db;
  try {
    db = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    db = { pages: {} };
  }
  return db;
}
export function saveLandings() {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(load(), null, 1));
  fs.renameSync(file + ".tmp", file);
}

export const landingOf = (slug) => (/^[a-z0-9-]{4,80}$/.test(String(slug || "")) ? load().pages[slug] || null : null);
export const allLandings = () => Object.values(load().pages).sort((a, b) => b.at.localeCompare(a.at));

// its address: the store's name in Latin letters, and six random ones (a page no one finds by guessing)
function slugOf(store) {
  const base = store.domain.split(".")[0].toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "store";
  return `${base}-${randomBytes(4).toString("hex").slice(0, 6)}`;
}

export function newLanding(store, lang, made) {
  const page = { slug: slugOf(store), domain: store.domain, name: store.name || store.domain, lang, at: new Date().toISOString(), views: 0, visitors: [], ...made };
  load().pages[page.slug] = page;
  saveLandings();
  return page;
}

export function viewed(page, vid) {
  page.views = (page.views || 0) + 1;
  page.lastView = new Date().toISOString();
  if (vid && !page.visitors.includes(vid)) page.visitors.push(vid);
  saveLandings();
}

export const words = () => chatContent("landing.json");

// ---------------------------------------------------------------- Spotlight, played on 10-20 of the store's products
// The questions are made from the products the demo holds, and answered from them only: a colour and a kind of product
// several of them share, a gift under a price, and how long shipping takes (answered from the store's own pages, as Let's
// answers, lib/answers.js). The products the demo holds are said under the phone (content/landing.json spot_note).
const POOL_MOST = 18;
const SHOWN_MOST = 8;
const ROUND = [10, 20, 25, 50, 100, 200, 250, 500, 1000];

export async function spotlightOf(store) {
  const W = words().spotlight;
  const ok = store.products.filter((p) => p.image && p.inStock && p.price > 0);
  const scenes = [];
  const used = new Set();
  const take = (list) => list.slice(0, SHOWN_MOST).map((p) => (used.add(p.id), p));

  // a colour and a kind shared by a few products (a product that comes in that colour counts)
  const groups = new Map();
  for (const p of ok) {
    if (!p.type) continue;
    for (const c of new Set(p.colours || [])) {
      const k = `${p.type}\u0000${c}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(p);
    }
  }
  const colour = [...groups.entries()].filter(([, g]) => g.length >= 2).sort((a, b) => b[1].length - a[1].length)[0];
  if (colour) {
    const [type, c] = colour[0].split("\u0000");
    const shown = take(colour[1]);
    scenes.push({ q: fill(W.colour_q, { type, colour: c }), lines: [fill(W.colour_a, { n: shown.length, colour: c })], products: shown });
  } else {
    // no colours in the store's options: a kind of product a few of them are
    const byType = new Map();
    for (const p of ok) if (p.type) byType.set(p.type, [...(byType.get(p.type) || []), p]);
    const kind = [...byType.entries()].filter(([, g]) => g.length >= 3).sort((a, b) => b[1].length - a[1].length)[0];
    if (kind) {
      const shown = take(kind[1]);
      scenes.push({ q: fill(W.kind_q, { type: kind[0] }), lines: [fill(W.kind_a, { n: shown.length, type: kind[0] })], products: shown });
    }
  }

  // a gift under a round price, from the other products
  const rest = ok.filter((p) => !used.has(p.id));
  const prices = rest.map((p) => p.price).sort((a, b) => a - b);
  if (prices.length >= 4) {
    const at = prices[Math.floor(prices.length * 0.4)];
    const cap = ROUND.find((r) => r >= at) || Math.ceil(at / 100) * 100;
    const under = rest.filter((p) => p.price <= cap).sort((a, b) => b.price - a.price);
    if (under.length >= 2) {
      const shown = take(under);
      scenes.push({ q: fill(W.price_q, { price: money(cap) }), lines: [fill(W.price_a, { n: shown.length, price: money(cap) })], products: shown });
    }
  }

  // shipping, from the store's own pages (only an answer found there; never "I don't know" played as a demo)
  const ship = await storeAnswer(store, W.ship_q).catch(() => null);
  if (ship && (ship.outcome === "answered" || ship.outcome === "quoted") && ship.answer) {
    scenes.splice(1, 0, { q: W.ship_q, lines: [ship.answer], source: ship.source || null, products: [] });
  }

  // the products the demo holds: those the questions show, then a few others of the store's kinds, up to POOL_MOST
  const pool = [...ok.filter((p) => used.has(p.id))];
  for (const p of sampleProducts(store, POOL_MOST)) if (pool.length < POOL_MOST && !used.has(p.id) && p.price > 0) pool.push(p);
  return {
    count: pool.length,
    chips: scenes.map((s) => s.q),
    opening: railOf(pool.slice(0, 12)),
    scenes: scenes.map((s) => ({ q: s.q, lines: s.lines, source: s.source || null, rail: s.products.length ? railOf(s.products) : null })),
  };
}

// ---------------------------------------------------------------- what the visitor did on the page
// a part of the page: its id as the page names it (data-part), seen (in view for a moment) or tapped
const PART = /^(hero|found|why|together|us|talk|show\.(search|spotlight)|panel(\.[a-z]+)?|feature\.[a-z.]+)$/;
export function seen(l, id, kind) {
  if (!PART.test(String(id || ""))) return false;
  l.page ??= { seen: {} };
  const s = (l.page.seen[id] ??= { first: new Date().toISOString(), taps: 0 });
  s.last = new Date().toISOString();
  if (kind === "tap") s.taps++;
  l.page.at = s.last;
  return true;
}

export function partName(id) {
  const W = words();
  if (W.parts[id]) return W.parts[id];
  if (id.startsWith("feature.")) return moduleOf(id.slice(8))?.name || null;
  return null;
}

// The chat's first words when the visitor opens it on the page: glad they are here, a part worth seeing they missed, the
// question; its tags take them back to what they tapped (or saw last), to a part they have not seen yet, or to a call.
// fresh: whether anything was done on the page since the last greeting (else the conversation is left as it is)
export function greeting(l, page, { nudged = false } = {}) {
  const W = words();
  const C = W.chat;
  const all = Object.entries(l.page?.seen || {}).map(([id, s]) => ({ id, ...s, name: partName(id) })).filter((s) => s.name);
  const recent = (a, b) => String(b.last).localeCompare(String(a.last));
  const tapped = all.filter((s) => s.taps > 0).sort(recent);
  const saw = all.filter((s) => !s.taps && s.id !== "hero" && s.id !== "panel").sort(recent);
  // the words never say what the visitor did here: a warm line, the same for all (content/landing.json chat), with a
  // recommendation when they have not seen one of the parts that matter most (chat.must_see, first first). The tags go by
  // what they did, each named by its part alone (a name of the page's own, first letter up)
  const label = (s, name) => { const t = fill(s, { name }); return t.charAt(0).toUpperCase() + t.slice(1); };
  const seenIt = (id) => Object.keys(l.page?.seen || {}).some((k) => k === id || (id.startsWith("panel") && k.startsWith("panel")));
  const missed = (C.must_see || []).find((m) => (page.parts || []).includes(m.id) && !seenIt(m.id));
  const chips = [];
  const back = [...tapped, ...saw].find((s) => s.id !== "talk");
  if (back) chips.push({ label: label(C.again, back.name), page: back.id });
  const unseen = missed ? null : (page.parts || []).find((id) => !l.page?.seen?.[id] && partName(id) && id !== back?.id && id !== "talk");
  if (missed) chips.push({ label: missed.tag, page: missed.id });
  else if (unseen) chips.push({ label: label(C.unseen, partName(unseen)), page: unseen });
  chips.push({ label: C.call, say: W.talk_say });
  // opened from its own notification (nudged, the page deep in its scroll): it says that is Let's, helping by itself at the
  // right moment, and offers the part they may have missed, the tag to it first
  let text = [C.hi_lead, missed ? fill(C.recommend, { what: missed.what }) : "", C.hi_ask].filter(Boolean).join(" ");
  if (nudged) {
    const offer = missed ? fill(C.missed, { what: missed.what }) : unseen ? fill(C.missed_part, { name: partName(unseen) }) : "";
    text = [C.active, offer, offer ? C.see_it : C.hi_ask].filter(Boolean).join(" ");
    if (offer) chips.unshift(chips.splice(back ? 1 : 0, 1)[0]);
  }
  const fresh = nudged || !l.page?.greeted || String(l.page.at || "") > l.page.greeted;
  // under the words, the store's products on the Dock's arc (Spotlight's own), said to be a part of the store only
  const rail = page.spotlight?.opening;
  const sample = rail?.items?.length ? { rail, note: fill(C.sample, { n: rail.items.length }) } : null;
  return { lines: [fill(text, { store: page.name })], chips, fresh, sample };
}

// ---------------------------------------------------------------- the page
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// a title's lines: the words escaped, the <em> the words file puts around a line kept
const titleLines = (list, p) => list.map((s) => esc(fill(s, p)).replace(/&#60;em&#62;/g, "<em>").replace(/&#60;\/em&#62;/g, "</em>")).join("<br> ");
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");

// what the page shows, from the store: o = { page, store, site, lang, dir, found, together, us, features, hero }
export function landingHtml(o) {
  const W = words();
  const { page, site } = o;
  const name = page.name;
  const p = { store: name };
  const first = o.found?.items?.[0];
  // a search their store answered with products over the price said: the title says so, not "found nothing"
  const heroTitle = first ? titleLines(first.kind === "priced_many" ? W.hero_priced : W.hero_found, { query: first.query }) : titleLines(W.hero_plain, p);
  const tab = (id, label, on, extra = "") => `<button class="pm__tab" role="tab" type="button" aria-selected="${on}"${on ? "" : ' tabindex="-1"'} data-tab="${esc(id)}" data-part="${esc(id)}"${extra}>${esc(label)}</button>`;
  const features = o.features
    .map((f, i) => tab(`feature.${f.id}`, f.name, i === 0))
    .join("");
  const panelTabs = W.panel_tabs.map((t, i) => tab(`panel.${t.screen}`, t.label, i === 0, ` data-screen="${esc(t.screen)}"`)).join("");
  const why = (o.found?.items || []).slice(0, 3).map((it) => `<li><svg class="ico" aria-hidden="true"><use href="#i-lets-search"/></svg><span dir="auto">${esc(it.query)}</span></li>`).join("");

  return `<!doctype html>
<html lang="${esc(o.lang)}" dir="${esc(o.dir)}" class="js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="description" content="${esc(fill(W.fine_meta, p))}">
<title>${esc(fill(W.title, p))}</title>
<link rel="icon" href="https://bylets.com/wp-content/themes/lets/assets/img/brand/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
${site.font ? `<link rel="stylesheet" href="${esc(site.font)}">` : ""}
${site.bundle ? `<link rel="stylesheet" href="${esc(site.bundle)}">` : ""}
<link rel="stylesheet" href="/landing/landing.css">
</head>
<body class="lets-site ls look-light lang-${esc(o.lang)} proposal-page agencies-page lp-land">
<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${site.sprite || site.icons || ""}</svg>
<header class="sh"><div class="sh__in">
<a class="sh__logo" href="https://bylets.com/${o.lang === "he" ? "he/" : ""}" target="_blank" rel="noopener" aria-label="Let's">${site.logo || "Let's"}</a>
<div class="sh__end"><button class="pill pill--lime sh__cta" type="button" data-talk>${esc(W.talk_cta)}</button></div>
</div></header>
<main id="main" class="agencies kk">

<section class="ag-hero kk-hero" data-part="hero" aria-labelledby="lp-title">
<div class="hero__glow" aria-hidden="true"></div>
<p class="kk-eyebrow">${esc(fill(W.eyebrow, p))}</p>
<h1 class="ag-hero__title" id="lp-title">${heroTitle}</h1>
<p class="ag-hero__lede">${first?.verdict?.text ? `${esc(first.verdict.text)} ` : ""}${esc(fill(W.hero_lede, p))}${o.hero?.first ? ` ${esc(o.hero.first)}` : ""}</p>
<div class="hero__ctas"><a class="pill pill--lime pill--lg" href="${first ? "#found" : "#show"}">${esc(first ? W.hero_cta : W.hero_cta_plain)}</a></div>
</section>

${first ? `<div id="found" class="lp-mount" data-part="found" data-mount="found"></div>

<section class="kk-big" id="why" data-part="why" aria-labelledby="lp-why">
<h2 class="kk-big__title" id="lp-why">${titleLines(W.why_title, p)}</h2>
<p class="kk-big__lede">${esc(W.why_lede)}</p>
<ul class="kk-chips">${why}</ul>
<p class="kk-big__end">${esc(W.why_end)}</p>
</section>` : ""}

<section class="chapter" id="show" aria-labelledby="lp-show">
<h2 class="chapter__title" id="lp-show">${esc(W.show_title)}</h2>
<p class="chapter__lede">${esc(fill(W.show_lede, p))}</p>
<div class="show" data-show data-on="search">
<div class="seg" role="group" aria-label="${esc(W.seg_label)}">
<button type="button" data-show-to="search" data-part="show.search" aria-pressed="true">${esc(W.seg_search)}</button>
<button type="button" data-show-to="spotlight" data-part="show.spotlight" aria-pressed="false">${esc(W.seg_spotlight)}<em class="beta">${esc(W.beta)}</em></button>
</div>
<div class="show__frame lp-stage">
<div class="lp-stage__v" data-show-v="search"><div class="lp-phone" data-phone="search.cart"></div></div>
<div class="lp-stage__v" data-show-v="spotlight"><div class="lp-phone" data-phone="spotlight"></div></div>
</div>
<p class="lp-stage__note" data-spot-note hidden></p>
</div>
</section>

<section class="chapter chapter--wide" id="features" aria-labelledby="lp-features">
<h2 class="chapter__title" id="lp-features">${esc(W.features_title)}</h2>
<p class="chapter__lede">${esc(W.features_lede)}</p>
<div class="pm lp-feat" data-tabs="features">
<div class="pm__tabs" role="tablist" aria-label="${esc(W.features_label)}">${features}</div>
<div class="lp-feat__stage">
<div class="lp-feat__phone"><div class="lp-phone" data-phone="${esc(o.features[0]?.id || "")}"></div></div>
<div class="lp-feat__text">${o.features.map((f, i) => `<div class="lp-feat__one" data-for="feature.${esc(f.id)}"${i ? " hidden" : ""}><p class="story__tag"><span>${String(i + 1).padStart(2, "0")}</span>${esc(f.name)}</p><p>${esc(f.how)}</p></div>`).join("")}</div>
</div>
</div>
</section>

<section class="chapter chapter--wide" id="panel" aria-labelledby="lp-panel">
<h2 class="chapter__title" id="lp-panel">${titleLines(W.panel_title, p)}</h2>
<p class="chapter__lede">${esc(W.panel_lede)}</p>
<div class="pm" data-tabs="panel" data-part="panel">
<div class="pm__tabs" role="tablist" aria-label="${esc(W.panel_label)}">${panelTabs}</div>
<div class="win win--shot lp-win"><div class="win__bar" aria-hidden="true"><i></i><i></i><i></i><span>Let's · ${esc(name)}</span></div>
<div class="win__body lp-win__body" data-panel-box></div></div>
</div>
</section>

<div class="lp-mount" data-part="together" data-mount="together"></div>
<div class="lp-mount" data-part="us" data-mount="us"></div>

<section class="kk-next" id="talk" data-part="talk" aria-labelledby="lp-talk">
<h2 class="chapter__title" id="lp-talk">${esc(W.talk_title)}</h2>
<p class="chapter__lede">${esc(W.talk_lede)}</p>
<button class="kk-sign" type="button" data-talk>${(o.us?.people || []).map((x) => `<img src="${esc(x.photo)}" alt="" width="96" height="96" loading="lazy">`).join("")}<span><b>${esc(W.founders)}</b><span>${esc(W.founders_role)}</span><u>${esc(W.talk_cta)}</u></span></button>
<p class="kk-fine">${esc(fill(W.fine, p))}</p>
</section>
</main>
<footer class="sf"><div class="sf__in"><div class="sf__start"><p class="sf__fine">${esc(W.copyright)}</p></div></div></footer>
<script>
window.LetsLanding = ${json({ slug: page.slug, lang: o.lang, dir: o.dir, sections: { found: o.found, together: o.together, us: o.us }, spotNote: fill(W.spot_note, { n: "{n}" }), talkSay: W.talk_say, nudge: W.chat.nudge })};
window.LetsPitch = { api: "", landing: ${json(page.slug)}, openOnEntry: false, nudgeAfter: false };
</script>
<script src="/lets/dock-arc.js"></script>
<script src="/arc.js"></script>
<script src="/modules.js"></script>
<script src="/modules-site.js"></script>
<script src="/landing/landing.js"></script>
<script src="/pitch.js"></script>
</body>
</html>`;
}
