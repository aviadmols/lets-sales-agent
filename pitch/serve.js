// The playground: a local page with the floating chat, apart from everything that runs today.
// npm run pitch, then http://localhost:4488
// Every demo is built live from the visitor's store, during the conversation (CLAUDE.md ה).

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SHARED_FILES, sharedFilesMissing, letsFile, letsCommit, LETS_REF, dockArcScript } from "./lib/lets.js";
import { usageSummary } from "./lib/claude.js";
import { readStore, fillStore, readCurrency } from "./lib/catalog.js";
import { findShowcases, letsSearch, topWords } from "./lib/showcase.js";
import { searchWindow, photoSearch, similarInStock, railOf, soldOutPick } from "./lib/search-window.js";
import { productPage } from "./lib/product-page.js";
import { semanticShowcases, sampleProducts } from "./lib/semantic.js";
import { tagCards, colourWindow, meaningSearches } from "./lib/tags.js";
import { storeAnswer, POLICY_QUESTION } from "./lib/answers.js";
import { storeCards, productCard, row } from "./lib/cards.js";
import { storePages } from "./lib/pages.js";
import { renderPanel } from "./lib/panel/index.js";
import { letsSite } from "./lib/site.js";
import { lead, knownLead, allLeads, forget, storeFor, keepStore, addMessage, save, newVisitorId } from "./lib/memory.js";
import { opening, storeIntro, storeMore, storeHow, searchHow, searchIntro, searchNamedIntro, answersIntro, scanIntro, freeTurn, readPhoto, claudeState, chipsFor, isDemoStore } from "./lib/brain.js";
import { moduleOf, nextFor, offerLine, whyLines, introLines, howLines, resolve, answerLines, skipped, pass, FLOW } from "./lib/bank.js";
import { readAbout } from "./lib/about.js";
import { writeStory } from "./lib/store-story.js";
import { langOf, inLang, screenMeta, screenContent, inChat, chatLang, chatLangOf, chatDir, chatContent } from "./lib/language.js";
import { noteStore, noteNoSite, remember, forVisitor, memoryOf } from "./lib/recall.js";
import { line, content, fill, pick } from "./lib/words.js";
import { adminList, adminLead } from "./lib/admin.js";
import { callTurn, callOpen } from "./lib/call.js";
import { clientEvent, served } from "./lib/events.js";
import { runSearch, normalizeUrl } from "../lib/scan.js";
import { heroSearch } from "./lib/hero-search.js";
import { landingOf, allLandings, newLanding, viewed, spotlightOf, seen, greeting, landingHtml, saveLandings, words as landingWords } from "./lib/landing.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
if (fs.existsSync(path.join(root, ".env"))) process.loadEnvFile(path.join(root, ".env"));
// on a server (Railway gives PORT) it listens on every address; on this machine only locally
const PORT = Number(process.env.PORT || process.env.PITCH_PORT || 4488);
const HOST = process.env.PORT ? "0.0.0.0" : "127.0.0.1";
// the transcripts are every visitor's conversation: on a server only with PITCH_ADMIN_KEY (?key=)
const ADMIN_KEY = process.env.PITCH_ADMIN_KEY || "";
// the conversations are open on this machine, and on a server only with the key
const adminOnly = (q) => {
  if (HOST !== "127.0.0.1" && (!ADMIN_KEY || q.key !== ADMIN_KEY)) throw new Problem("not found", 404);
};
const STORE_FRESH_MS = 24 * 60 * 60 * 1000;
const PREPARE_WAIT_MS = 75000;
// how many products a row of cards (M.rail) shows at most
const RAIL_MOST = 12;
const pickWords = (from, ...keys) => Object.fromEntries(keys.map((k) => [k, from[k]]));

class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// every line the chat says goes through the memory (lib/recall.js): on our demo store it speaks of it as ours
const say = (l, lines, extra) => {
  const said = forVisitor(l, lines);
  for (const line of said) addMessage(l, "bot", line, extra);
  return said;
};

// the language the chat speaks in this request (language.js): asked now (?lang=), else the visitor's, else Hebrew
const chatLangFor = (q, body) => chatLangOf(q.lang || body.lang) || knownLead(q.vid || body.vid)?.lang || "he";

function leadOf(vid) {
  if (!vid) throw new Problem(line("problem.no_visitor"));
  return lead(vid);
}

// The chips under a free reply: when it ends by offering something, the yes to it comes first ("כן, תראה לי" opens the
// module it offered; "כן" answers a yes/no question), then the usual ones.
function yesFirst(l, store, turn) {
  const rest = chipsFor(l, store);
  const offered = turn.offers && turn.offers !== "none" && turn.offers !== turn.show ? turn.offers : null;
  if (!offered) return rest;
  const yes = offered === "yes_no" ? { label: line("flow.yes_short"), say: line("flow.yes_short") } : moduleOf(offered) ? { id: offered, label: line("flow.yes") } : null;
  return yes ? [yes, ...rest.filter((c) => c.id !== offered)].slice(0, FLOW.options) : rest;
}

// The searches that show the difference, found while the owner looks at the first demo: the semantic
// ones (photos read live) first, the typed-differently ones when there are none. One run per store.
const preparing = new Map();
function prepare(store) {
  if (store.showcasesAt) return Promise.resolve(store);
  if (!preparing.has(store.domain)) {
    const run = (async () => {
      // the whole catalogue first (the first read had one page), so the searches run on every product
      if (store.complete === false) {
        await fillStore(store).catch((e) => console.error("fill:", e.message));
        keepStore(store);
      }
      let found = (await semanticShowcases(store).catch((e) => (console.error("semantic:", e), { showcases: [] }))).showcases;
      if (!found.length) found = (await findShowcases(store).catch(() => ({ showcases: [] }))).showcases;
      store.showcases = found;
      store.showcasesAt = new Date().toISOString();
      keepStore(store);
      return store;
    })().finally(() => preparing.delete(store.domain));
    preparing.set(store.domain, run);
  }
  return preparing.get(store.domain);
}
// a search in the chat on a store's page: what Let's finds among the products read, on the Dock's arc, with a note that
// it is a partial search (content/landing.json chat.search_note); null when nothing is found
function pageSearch(store, query) {
  const found = letsSearch(store, query, RAIL_MOST);
  const products = found.ids.map((id) => store.products.find((p) => p.id === id)).filter(Boolean);
  if (!products.length) return null;
  return { rail: inLang(store, () => railOf(products)), note: fill(landingWords().chat.search_note, { n: found.count }) };
}

// a search checked on the store's site, as the "found" demo shows it: the search, its count there, what Let's found
// first, and why the store's search missed it (site-modules.json found.verdict, by its kind)
function foundItem(store, s) {
  const W = chatContent("site-modules.json").found;
  const first = store.products.find((x) => x.id === (s.productId || s.lets.ids?.[0])) || store.products.find((x) => x.title === s.lets.first);
  const v = W.verdict[s.kind] || W.verdict.other;
  const params = { query: s.query, base: s.base || "", price: s.price || "", over: s.store.over ?? "", shown: s.store.seen ?? "", count: s.store.count ?? "" };
  return {
    query: s.query,
    kind: s.kind,
    theirs: { count: s.store.count ?? 0, url: s.store.url || null, label: s.kind === "priced_many" ? W.theirs_many : null },
    lets: { count: s.lets.count, first: first ? { title: first.title, image: first.image, url: first.url } : null },
    verdict: { title: fill(v.title, params), text: fill(v.text, params) },
  };
}
const ABOUT_WAIT_MS = 5000;
// the store demo's words written for the store (lib/store-story.js): waited for this long, else our own lines
const STORY_WAIT_MS = 8000;
const within = (promise, ms) => Promise.race([promise, new Promise((r) => setTimeout(r, ms))]);

async function loadStore(l, url) {
  const { domain } = normalizeUrl(url);
  let store = storeFor(domain);
  // read again when old, or when saved by an older reader (its products lack the colours that came later)
  const older = store && store.products?.length && !("colours" in store.products[0]);
  if (!store || older || Date.now() - Date.parse(store.readAt) > STORE_FRESH_MS) {
    store = await readStore(url);
    if (!store.products.length) throw new Problem(line("problem.unreadable_store", { domain }));
    keepStore(store);
  }
  if (store.currency === undefined) {
    store.currency = await readCurrency(store.origin, store.platform);
    keepStore(store);
  }
  prepare(store);
  // its About page, for what makes the store itself (lib/about.js): a few seconds at most, the rest goes on in the background
  if (!isDemoStore(store)) await within(readAbout(store).then(() => keepStore(store)), ABOUT_WAIT_MS);
  l.storeDomain = store.domain;
  noteStore(l, store, isDemoStore(store));
  return store;
}

// what the chat offers next, and the button that says yes to it: the next module of the bank while any is left,
// and a call only once everything was tried
function offer(l, id, store = null) {
  const next = nextFor(l, id, store);
  l.next = next;
  // a module with a question for the owner (bank "ask") is offered by asking it; its button is the "no"
  // ...but not on our demo store: a question about "your shoppers" there has no answer (lib/recall.js)
  const ask = next && !memoryOf(l).onDemo && moduleOf(next).ask;
  l.asked = ask ? next : null;
  // the next module's why is said when it opens, not here: one text at a time
  // its button: the "no" to its question, else the module's own (bank "button": a flow.<key> of voice.json), else the yes
  const button = moduleOf(next || "")?.button;
  if (next) return { after: offerLine(next, Boolean(ask)), next: { id: next, label: ask?.no || line(button ? `flow.${button}` : "flow.yes") } };
  // everything was seen: an open question, no button (the call stays one of the chips, never pushed)
  return { after: line("flow.call"), next: null };
}

// ---------------------------------------------------------------- the runners: each module of the bank (pitch/bank)
// names one, with its params; the runner builds the module from the visitor's store, live
const RUNNERS = {
  // what was read in the store: its products with their prices, side by side (the row, M.rail)
  // what we care about first (the experience, the look), their products on the Dock's arc, then what was read and what
  // else we care about (speed, understanding the shopper, the right thing for each)
  // the store first, as read (right after it was read), then us, then its products on our arc: written for this store
  // (lib/store-story.js) when Claude writes them in time, else our own lines (voice.json store.*)
  store: async (store) => {
    const data = { rail: railOf(sampleProducts(store, RAIL_MOST).filter((p) => p.price > 0)) };
    const seen = storeHow(store);
    const story = isDemoStore(store) ? null : await within(writeStory(store, seen[0]).then((s) => (keepStore(store), s)), STORY_WAIT_MS);
    if (story) return { first: [story.first], lines: story.us, more: [story.more, story.shown], how: [], data };
    return { first: seen, lines: storeIntro(store), more: storeMore(), how: [], data };
  },

  // the searches checked on their live store, as bylets.com's personal pages show them (#found): the query as typed,
  // what their search returned, what Let's returned, and why it missed (content/site-modules.json). Only real checks.
  found: async (store, p, l, m) => {
    // on our demo store, or a store whose search already is Let's, there is nothing to compare: a search instead
    if (skipped("found", store) && (isDemoStore(store) || /let.?s/i.test(store.searchApp || ""))) return RUNNERS.search(store, {}, l, moduleOf("search"));
    await within(prepare(store), PREPARE_WAIT_MS);
    const W = chatContent("site-modules.json").found;
    // the search module opens on the first of them: after it, the others (when there are others)
    const all = store.showcases || [];
    const fresh = l.shown.includes("search") && all.length > 1 ? all.slice(1) : all;
    const items = fresh.slice(0, 3).map((s) => foundItem(store, s));
    // nothing missed (checked, all found), or the checks are still running
    // nothing to show is never a step: the module passes its turn (showDemo)
    const date = new Date(store.showcasesAt || Date.now()).toLocaleDateString(chatLang() === "he" ? "he-IL" : "en-US", { day: "numeric", month: "long", year: "numeric" });
    // (its words also when it has nothing: a store's page shows its own search under them, lib/hero-search.js)
    const head = { title: W.title, lede: fill(W.lede, { date }), theirsZero: W.theirs_zero, letsFound: W.lets_found };
    if (!items.length) return { lines: store.showcasesAt ? W.none_done : W.none, data: { ...head, items }, said: true };
    return { lines: introLines(m), data: { ...head, items } };
  },

  // how Let's tags the store's products by itself, with LETS's own reading (lib/tags.js): a few products and their tags;
  // the search window's colour filter built from them; a search by meaning measured on the store. Without Claude, the
  // runner's own honest lines (said), never a made-up tag. Each waits for the store's preparing (its whole catalogue, and
  // the photos it reads), so no photo is read twice.
  tags: async (store, p, l, m) => {
    await within(prepare(store), PREPARE_WAIT_MS);
    const r = await tagCards(store);
    keepStore(store);
    return r.items.length ? { lines: introLines(m), data: r } : { lines: r.lines, data: r, said: true };
  },
  colors: async (store, p, l, m) => {
    await within(prepare(store), PREPARE_WAIT_MS);
    const r = await colourWindow(store);
    keepStore(store);
    if (!r.window) return { lines: r.lines, data: {}, said: true };
    // the intro says where the filter comes from; no count (it would count only the colour names the code could read)
    return { lines: introLines(m), data: { window: r.window, focus: "colors", query: r.query } };
  },
  semantic: async (store, p, l, m) => {
    await within(prepare(store), PREPARE_WAIT_MS);
    const r = meaningSearches(store);
    return r.items.length ? { lines: introLines(m), data: r } : { lines: r.lines, data: r, said: true };
  },

  // a section of bylets.com's personal pages (together: how we work with a store; us: who we are), its words from
  // content/site-modules.json with the store's name in them
  page: async (store, { section }, l, m) => {
    const W = chatContent("site-modules.json")[section];
    if (!W) throw new Problem(line("problem.no_module"), 404);
    const name = JSON.stringify(store.name || store.domain).slice(1, -1);
    return { lines: introLines(m), data: { section, ...JSON.parse(fill(JSON.stringify(W), { store: name })) } };
  },

  // their own search is read off its first page of results (lib/scan.js: Shopify's suggestions give at most 10)
  search: async (store, { query: q, focus = null }, l, m) => {
    let query = q;
    let showcase = null;
    if (!query) {
      await within(prepare(store), PREPARE_WAIT_MS);
      showcase = store.showcases?.[0] || null;
      // a feature demo (focus) shows one action, not the search's trick: it searches the clean word ("מיקו", not "oheu")
      if (focus && showcase) { query = showcase.base || null; showcase = null; }
      query = query || showcase?.query || topWords(store.products, 1)[0] || store.products[0]?.title.split(" ")[0];
    }
    const lets = letsSearch(store, query, 12);
    const byId = new Map(store.products.map((p) => [p.id, p]));
    const found = lets.ids.map((id) => byId.get(id)).filter(Boolean);
    const theirs = showcase?.store || (await runSearch(store, query));
    const seen = showcase?.kind === "semantic" ? showcase.seen : [];
    const results = found.slice(0, 3).map((p) => row(p, p.id === showcase?.productId && seen.length ? line("search.seen_in_photo", { seen: seen.join(", ") }) : p.type || ""));
    // a module that opens the window on one of its parts says so in its own words (pitch/bank search.*)
    const lines = m?.intro ? introLines(m, { query }) : q ? searchNamedIntro(q) : searchIntro(showcase, store, query);
    const base = { query, kind: showcase?.kind || "typed", theirs: { count: theirs.count, many: theirs.count >= THEIRS_MOST, status: theirs.status, url: theirs.url || null, from: theirs.from || null }, results, total: lets.count, focus };
    // a module of one part of the window (focus: saved, cart, notify, share, photo): Let's search window under it, with
    // its tags and filters, on the same search (search-window.js)
    if (focus) return { lines, data: { ...base, cards: found.map(productCard), window: searchWindow(store, query), labels: screenContent("screens.json").search } };
    // the search itself: what Let's found, as cards side by side (M.rail), and how
    // their own search did beside it (the window's own words for it)
    // and after it, what Let's gets right, on this store's own words (brain.js searchHow)
    return { lines, how: searchHow(store, showcase), data: { ...base, rail: railOf(found.slice(0, RAIL_MOST)), compare: pickWords(screenContent("search-window.json"), "theirs", "theirsMany", "theirsNone", "theirsUnknown", "theirsCheck", "letsFound", "compareDemo") } };
  },

  answers: async (store) => {
    const a = await storeAnswer(store, POLICY_QUESTION[langOf(store)] || POLICY_QUESTION.en);
    keepStore(store);
    return { lines: answersIntro(a), data: { store: store.name, ...a, labels: screenContent("screens.json").answers } };
  },

  scan: async (store) => {
    const options = sampleProducts(store);
    const p = options.find((x) => store.captions?.[x.id]) || options[0];
    if (!p) throw new Problem(line("problem.no_photo_product"));
    let reading = store.captions?.[p.id] || null;
    if (!reading) {
      const r = await readPhoto({ imageUrl: p.image, title: p.title, hebrew: langOf(store) === "he" });
      if (r?.words?.length) {
        store.captions ??= {};
        reading = store.captions[p.id] = { caption: r.caption, words: r.words, prompt: r.prompt, at: new Date().toISOString() };
        keepStore(store);
      }
    }
    let similar = [];
    if (reading) {
      const byId = new Map(store.products.map((x) => [x.id, x]));
      similar = letsSearch(store, reading.words.slice(0, 3).join(" "), 6).ids.filter((id) => id !== p.id).map((id) => byId.get(id)).filter(Boolean).slice(0, 2).map((x) => row(x));
    }
    return { lines: scanIntro(p, reading), data: { product: row(p), caption: reading?.caption || "", kind: reading?.words[0] || "", words: reading?.words.slice(0, 8) || [], similar, claude: claudeState(), labels: screenContent("screens.json").scan } };
  },

  // out of stock: a product page of the store, sold out, with the drawer's row under "add to cart" (drawer/22-size-oos.js)
  // that opens its like in stock. A product really sold out at the store; with everything in stock, one of its products
  // as an example, said so on the page (example). Its like in stock as the drawer finds them (similarInStock), real.
  oos: async (store, _params, _l, m) => {
    const pick = soldOutPick(store, []);
    const p = pick && store.products.find((x) => String(x.id) === String(pick.id));
    const page = p && productPage(store, p);
    if (!page) throw new Problem(line("problem.no_photo_product"));
    const alike = similarInStock(store, p.id);
    return { lines: introLines(m), data: { ...page, oos: { example: !!pick.example, tag: screenContent("search-window.json").oosExampleTag, similar: railOf((alike.products || []).map((x) => store.products.find((y) => String(y.id) === String(x.id)))) } } };
  },

  // a product page of the store with Let's row under "add to cart" (lib/product-page.js)
  pdp: async (store, _params, _l, m) => {
    const page = productPage(store);
    if (!page) throw new Problem(line("problem.no_photo_product"));
    return { lines: introLines(m), data: page };
  },

  // a screen of the merchant panel (lib/panel), drawn for this store at /panel and shown in the chat in a frame,
  // area by area (M.panel: each area a card, and a step of its own)
  panel: async (store, { screen }, l, m) => {
    await storePages(store).catch(() => []);
    keepStore(store);
    return { lines: introLines(m), data: { screen, name: m.name, src: `/panel?vid=${encodeURIComponent(l.id)}&screen=${encodeURIComponent(screen)}` } };
  },

  // how was it: five stars (M.rate); the pick goes to POST /api/rate
  rate: async (_store, _params, _l, m) => ({ lines: introLines(m), data: { stars: RATE_MOST, label: pick(m.stars_label) } }),
};
const RATE_MOST = 5;
// a rating this high or more is thanked; under it, the chat asks what they didn't like (intents.json "negative")
const RATE_GOOD = 4;

async function showDemo(l, store, id, query, passed = new Set()) {
  const m = moduleOf(resolve(id));
  if (!m || !RUNNERS[m.runs]) throw new Problem(line("problem.no_module"), 404);
  // the screen is drawn in the store's language (language.js); what the chat says around it stays Hebrew
  const run = await inLang(store, () => RUNNERS[m.runs](store, { ...(m.params || {}), query }, l, m));
  // nothing to show on this store (run.said: the runner's own words for why, e.g. a reading that needs the model, no
  // search missed): never a step; the module passes its turn on this store, and the one after it opens
  if (run.said) {
    pass(store, m.id);
    passed.add(m.id);
    const after = nextFor(l, m.id, store);
    if (after && !passed.has(after)) return showDemo(l, store, after, null, passed);
  }
  const data = { ...run.data, ...inLang(store, screenMeta) };
  // opened as the answer to the question it was offered with: its answer's words
  // (unless the runner has words of its own to say instead: run.said, when no module is left to open in its place)
  // ...and its why (bank "why") leads it: said here, when it opens, not under the demo before it
  const lines = (l.asked === m.id && !run.said && answerLines(m.id)) || (run.said ? run.lines : [...whyLines(m.id), ...run.lines]);
  // (said in the order shown: a runner's first step of words before its words, run.first)
  const first = run.said || !run.first ? [] : say(l, run.first, { kind: "module", module: m.id });
  const said = say(l, lines, { kind: "module", module: m.id });
  // a runner may have a second step of words before the demo (run.more)
  const more = run.said || !run.more ? [] : say(l, run.more, { kind: "module", module: m.id });
  // the module's steps (pitch.js stepper): these words, the demo, how it works (bank "how"), what comes next
  // (a runner may say its own: run.how)
  const how = run.said ? [] : say(l, run.how || howLines(m.id), { kind: "how", module: m.id });
  if (!l.shown.includes(m.id)) l.shown.push(m.id);
  save();
  return { first, lines: said, more, module: { id: m.runs, bank: m.id, name: m.name, data }, how, labels: { next: line("flow.next"), back: line("flow.back"), of: line("flow.step_of") }, ...nextStep(l, store, m.id) };
}

// the last step of a module: what the chat offers next, its yes, and the other ways on
function nextStep(l, store, id) {
  const o = offer(l, id, store);
  return { after: say(l, [o.after]), next: o.next, chips: chipsFor(l, store, id) };
}

const THEIRS_MOST = 10;

// ---------------------------------------------------------------- a store's own page (lib/landing.js)
// Made from a store's address: the store read whole, its searches checked (prepare), a line written about it, and the
// Spotlight demo built on its products; then saved, with its address /for/<slug>.
const LANDING_STORY_WAIT_MS = 15000;
async function makeLanding(url) {
  // the store is read as a visitor's would be, for no visitor
  const scratch = { id: "page", shown: [], visits: [], messages: [] };
  const store = await loadStore(scratch, url);
  await within(prepare(store), PREPARE_WAIT_MS);
  const lang = langOf(store) === "he" ? "he" : "en";
  return inChat(lang, () =>
    inLang(store, async () => {
      const story = isDemoStore(store) ? null : await within(writeStory(store, storeHow(store)[0]).catch(() => null), LANDING_STORY_WAIT_MS);
      const [spotlight, priced] = await Promise.all([spotlightOf(store), heroSearch(store).catch(() => null)]);
      keepStore(store);
      return newLanding(store, lang, { url: store.origin, hero: story?.first ? { first: story.first } : null, spotlight, heroSearch: priced });
    }),
  );
}

// the features played in a phone on the page: those this store has (bank skip_when), the colour filter only with colours
function landingFeatures(store) {
  return landingWords()
    .features.filter((id) => moduleOf(id) && !skipped(id, store))
    .filter((id) => id !== "colors" || store.products.some((p) => p.colours?.length))
    .map((id) => ({ id, name: moduleOf(id).name, how: howLines(id).join(" ") }));
}

async function landingPage(slug) {
  const page = landingOf(slug);
  if (!page) throw new Problem("not found", 404);
  const store = storeFor(page.domain);
  if (!store) throw new Problem("not found", 404);
  const site = await letsSite();
  return inChat(page.lang, () =>
    inLang(store, async () => {
      const scratch = { id: "page", shown: [], visits: [], messages: [] };
      const f = await RUNNERS.found(store, {}, scratch, moduleOf("found")).catch(() => null);
      let found = f && !f.said && f.data?.items?.length ? f.data : null;
      // the search with a price (lib/hero-search.js) first: the page's headline. A page made before it: measured now, for
      // its next view
      if (page.heroSearch && Array.isArray(f?.data?.items)) found = { ...f.data, items: [foundItem(store, page.heroSearch), ...(found?.items || [])].slice(0, 3) };
      else if (!("heroSearch" in page)) {
        page.heroSearch = null;
        inChat(page.lang, () => inLang(store, () => heroSearch(store)))
          .then((h) => { page.heroSearch = h; saveLandings(); })
          .catch(() => {});
      }
      const together = (await RUNNERS.page(store, { section: "together" }, scratch, moduleOf("together"))).data;
      const us = (await RUNNERS.page(store, { section: "us" }, scratch, moduleOf("us"))).data;
      const features = landingFeatures(store);
      // its parts, in order: what the chat may point to (lib/landing.js greeting)
      const parts = [...(found ? ["found"] : []), "show.search", "show.spotlight", ...features.map((x) => `feature.${x.id}`), ...landingWords().panel_tabs.map((t) => `panel.${t.screen}`), "together", "us", "talk"];
      if (JSON.stringify(parts) !== JSON.stringify(page.parts)) {
        page.parts = parts;
        saveLandings();
      }
      return landingHtml({ page, store, site, lang: page.lang, dir: page.lang === "he" ? "rtl" : "ltr", found, together, us, features, hero: page.hero });
    }),
  );
}

// a visitor of a store's page: their store is the page's
function pageVisitor(vid) {
  const l = leadOf(vid);
  const page = landingOf(l.page?.slug);
  const store = page && storeFor(page.domain);
  if (!store) throw new Problem(line("problem.no_store"));
  return { l, page, store };
}

// a demo played in a phone on the page: its data only, nothing said into the conversation; kept a few hours per store
const PHONE_RUNS = new Set(["search", "colors", "oos", "pdp", "answers"]);
const PHONE_KEEP_MS = 6 * 60 * 60 * 1000;
const phoneKept = new Map();

const routes = {
  // a store's page made from its address (the admin page public/admin/pages.html)
  "POST /api/admin/landing": async ({ q, body }) => {
    adminOnly(q);
    if (!String(body.url || "").trim()) throw new Problem("url");
    const page = await makeLanding(String(body.url).trim());
    return { slug: page.slug, path: `/for/${page.slug}`, name: page.name, lang: page.lang };
  },
  "GET /api/admin/landings": ({ q }) => {
    adminOnly(q);
    return allLandings().map((p) => ({ slug: p.slug, path: `/for/${p.slug}`, name: p.name, domain: p.domain, lang: p.lang, at: p.at, views: p.views || 0, visitors: (p.visitors || []).length, lastView: p.lastView || null }));
  },

  "GET /api/landing/demo": async ({ q }) => {
    const { l, store } = pageVisitor(q.vid);
    const m = moduleOf(resolve(String(q.id || "")));
    if (!m || !PHONE_RUNS.has(m.runs)) throw new Problem(line("problem.no_module"), 404);
    const key = `${store.domain}|${chatLang()}|${m.id}`;
    const kept = phoneKept.get(key);
    if (kept && Date.now() - kept.at < PHONE_KEEP_MS) return kept.out;
    const run = await inLang(store, () => RUNNERS[m.runs](store, { ...(m.params || {}) }, l, m));
    const out = run.said ? { module: null } : { module: { id: m.runs, bank: m.id, name: m.name, data: { ...run.data, ...inLang(store, screenMeta) } }, words: chatContent("chat/front.json") };
    phoneKept.set(key, { at: Date.now(), out });
    return out;
  },

  // Spotlight on the store's products: the questions, their answers and products (made with the page: lib/landing.js)
  "GET /api/landing/spotlight": async ({ q }) => {
    const { page, store } = pageVisitor(q.vid);
    if (!page.spotlight) {
      page.spotlight = await inChat(page.lang, () => inLang(store, () => spotlightOf(store)));
      saveLandings();
    }
    return { spotlight: page.spotlight, words: chatContent("chat/front.json"), ...inLang(store, screenMeta) };
  },

  // what the visitor saw or tapped on the page (public/landing/landing.js), for the chat's greeting
  "POST /api/landing/seen": ({ body }) => {
    const l = leadOf(body.vid);
    if (!l.page?.slug) return { ok: false };
    const ok = seen(l, body.id, body.kind === "tap" ? "tap" : "saw");
    if (ok) save();
    return { ok };
  },

  // the chat opened on the page: its words by what the visitor did there (nothing new: the conversation stays)
  "GET /api/landing/hi": ({ q }) => {
    const l = leadOf(q.vid);
    const page = landingOf(l.page?.slug);
    if (!page) throw new Problem(line("problem.no_store"));
    const g = greeting(l, page, { nudged: q.nudged === "1" });
    if (!g.fresh) return { fresh: false };
    l.page.greeted = new Date().toISOString();
    const lines = say(l, g.lines, { kind: "page_greet" });
    save();
    return { fresh: true, lines, chips: g.chips };
  },

  "GET /api/hello": ({ q }) => {
    const vid = q.vid || newVisitorId();
    const l = lead(vid);
    // on a store's own page (lib/landing.js): the page's store, in the page's language, a short line over the launcher
    const page = landingOf(q.landing);
    if (page) {
      l.storeDomain = page.domain;
      l.lang = page.lang;
      if (l.page?.slug !== page.slug) l.page = { slug: page.slug, seen: {} };
      l.visits.push({ at: new Date().toISOString(), how: "page", page: page.slug });
      viewed(page, vid);
      return inChat(page.lang, () => {
        const lines = say(l, [landingWords().chat.hello], { kind: "opening", how: "page" });
        save();
        return { vid, how: "page", lang: chatLang(), dir: chatDir(), words: chatContent("chat/front.json"), lines, chips: [], name: l.name, store: { name: page.name, domain: page.domain }, pendingStore: null, claude: claudeState(), lets: `${LETS_REF} · ${letsCommit()}` };
      });
    }
    // a personal link (simulated here; in the store it comes from Lead Journey's ?j=)
    if (q.name) {
      l.name = q.name;
      l.nameSource = "link";
    }
    if (q.store) l.storeDomain = normalizeUrl(q.store).domain;
    // opened in another language (?lang=en): the chat speaks it with this visitor from now on, also on the next visits
    if (chatLangOf(q.lang)) l.lang = chatLangOf(q.lang);
    l.visits.push({ at: new Date().toISOString(), how: q.name ? "link" : "page" });
    const how = q.name && l.visits.length <= 1 ? "link" : l.visits.length > 1 ? "back" : "new";
    const store = l.storeDomain ? storeFor(l.storeDomain) : null;
    if (store) prepare(store);
    // what comes next is known before the greeting, so the greeting can offer it (and its chip says yes to it)
    l.next = store ? nextFor(l, null, store) : null;
    l.asked = null; // a question from the last visit is not the last thing said now
    const open = opening(l, store, how, { hour: q.h == null ? NaN : Number(q.h), day: q.d == null ? NaN : Number(q.d) }, !store && l.storeDomain ? l.storeDomain : null);
    open.lines = say(l, open.lines, { kind: "opening", how });
    save();
    letsSite(); // read bylets.com ahead of the first question
    return { vid, how, lang: chatLang(), dir: chatDir(), words: chatContent("chat/front.json"), lines: open.lines, chips: open.chips, chipsMost: open.most ? open.chips.length : null, name: l.name, store: store ? { name: store.name, domain: store.domain } : null, pendingStore: !store && l.storeDomain ? l.storeDomain : null, claude: claudeState(), lets: `${LETS_REF} · ${letsCommit()}` };
  },

  "POST /api/store": async ({ body }) => {
    const l = leadOf(body.vid);
    const store = await loadStore(l, body.url);
    const out = await showDemo(l, store, "store");
    return { store: { name: store.name, domain: store.domain }, ...out };
  },

  // search by photo in the search demo's window (search-window.js): a photo the visitor gave, read and not kept, or one
  // of the store's own product photos
  // a product sold out and its like in stock, in the same window
  "GET /api/similar": ({ q }) => {
    const l = leadOf(q.vid);
    const store = l.storeDomain && storeFor(l.storeDomain);
    if (!store) throw new Problem(line("problem.no_store"));
    return inLang(store, () => similarInStock(store, q.id));
  },

  "POST /api/photo": async ({ body }) => {
    const l = leadOf(body.vid);
    const store = l.storeDomain && storeFor(l.storeDomain);
    if (!store) throw new Problem(line("problem.no_store"));
    return inLang(store, () => photoSearch(store, { productId: body.productId ?? null, image: body.image, type: String(body.type || "") }));
  },

  "GET /api/module": async ({ q }) => {
    const l = leadOf(q.vid);
    const store = l.storeDomain && storeFor(l.storeDomain);
    if (!store) throw new Problem(line("problem.no_store"));
    return showDemo(l, store, q.id, q.query ? String(q.query).slice(0, 80) : null);
  },

  "POST /api/say": async ({ body }) => {
    const l = leadOf(body.vid);
    const text = String(body.text || "").trim().slice(0, 1000);
    if (!text) throw new Problem(line("problem.empty_message"));
    addMessage(l, "me", text);
    const store = l.storeDomain && storeFor(l.storeDomain);
    // on a store's own page (lib/landing.js) the chat only answers, about Let's or the store: no demo, no search, no
    // store read, no tags that open one (a call asked for still goes on as anywhere)
    const page = body.landing ? landingOf(String(body.landing)) : null;
    const onPage = !!page;
    // on the page, its headline search first (lib/hero-search.js), as the page shows it
    const showcases = [...(page?.heroSearch ? [page.heroSearch] : []), ...(store?.showcases || [])];
    const turn = await freeTurn({ l, store, showcases, text, site: await letsSite(), answersOnly: onPage });
    // ...but when they search for products: the store's products Let's finds (on the products read: a partial search, said so)
    const sample = onPage && store && turn.show === "search" && turn.search_query ? pageSearch(store, turn.search_query) : null;
    if (onPage) Object.assign(turn, { show: "none", search_query: null, store_url: null, offers: turn.offers === "yes_no" ? "yes_no" : "none" });
    if (turn.visitor_name && !l.name) {
      l.name = turn.visitor_name;
      l.nameSource = "chat";
    }
    remember(l, turn.remember);
    if (turn.store_url && isDemoStore(normalizeUrl(turn.store_url))) noteNoSite(l);
    // a call asked for: its questions (name, time, phone) in place of the turn's reply, nothing shown, no buttons until set
    const call = callTurn(l, text, turn);
    if (call) {
      const reply = say(l, [call.reply], { by: turn.by, kind: "call" })[0];
      save();
      return { reply, by: turn.by, show: null, searchQuery: null, storeUrl: null, chips: callOpen(l) || onPage ? [] : chipsFor(l, store) };
    }
    const reply = turn.reply ? say(l, [turn.reply], { by: turn.by })[0] : turn.reply;
    save();
    return { reply, by: turn.by, show: turn.show === "none" ? null : turn.show, searchQuery: turn.search_query, storeUrl: turn.store_url, chips: onPage ? [] : yesFirst(l, store, turn), sample };
  },

  // how it was, 1-5 stars (the "rate" module): kept on the visitor, with when. High: thanks. Low: what they didn't like
  // (intents.json "negative", so their answer gets the same thanks as any complaint, brain.js). Then the last step.
  "POST /api/rate": ({ body }) => {
    const l = leadOf(body.vid);
    const stars = Number(body.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > RATE_MOST) throw new Problem("stars: 1-" + RATE_MOST, 400);
    const store = l.storeDomain && storeFor(l.storeDomain);
    l.rating = { stars, at: new Date().toISOString() };
    const m = moduleOf("rate");
    const lines = say(l, stars >= RATE_GOOD ? [pick(m.thanks)] : [chatContent("chat/intents.json").rules.find((r) => r.id === "negative").reply[0]], { kind: "rate", stars });
    save();
    return { lines, ask: stars < RATE_GOOD, ...nextStep(l, store, "rate") };
  },

  // what the visitor did in the chat (opened, tapped, closed, left, an error shown), for the admin panel (lib/events.js)
  "POST /api/event": ({ body }) => clientEvent(body),

  "POST /api/forget": ({ body }) => {
    forget(body.vid);
    return { ok: true };
  },

  // the admin panel (public/admin): its words, the visitors, one visitor's visits and conversation
  "GET /api/admin/words": () => content("admin.json"),
  // what the calls to Claude cost in tokens since the server started, by kind (claude.js usageSummary)
  "GET /api/admin/usage": ({ q }) => {
    adminOnly(q);
    return usageSummary();
  },
  "GET /api/admin/list": ({ q }) => {
    adminOnly(q);
    return adminList();
  },
  "GET /api/admin/lead": ({ q }) => {
    adminOnly(q);
    const one = adminLead(String(q.id || ""));
    if (!one) throw new Problem("not found", 404);
    return one;
  },

  "GET /api/transcripts": ({ q }) => {
    adminOnly(q);
    return allLeads().map((l) => ({ id: l.id, name: l.name, store: l.storeDomain, visits: l.visits.length, shown: l.shown, messages: l.messages }));
  },
};

// ---------------------------------------------------------------- the merchant panel demo (lib/panel)
const ADMIN_CSS = "apps/api/app/Modules/Admin/resources/css";
const PANEL_CSS = {
  "/panel/css/panel.css": `${ADMIN_CSS}/panel.css`,
  "/panel/css/merchant.css": `${ADMIN_CSS}/merchant.css`,
  "/panel/css/shoppers.css": `${ADMIN_CSS}/shoppers.css`,
};
async function panelHtml(q) {
  const l = leadOf(q.vid);
  const store = l.storeDomain && storeFor(l.storeDomain);
  if (!store) throw new Problem(line("problem.no_store"));
  const pages = await storePages(store).catch(() => []);
  return inLang(store, () => renderPanel(store, { screen: q.screen || "home", owner: l.name, pages, hour: q.h == null ? NaN : Number(q.h), vid: q.vid }));
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml" };

function serveFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(buf);
  });
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (SHARED_FILES[url.pathname]) {
      // read first, then answer: a missing file is a 404, never a second set of headers (that crashed the server)
      let body;
      try {
        body = letsFile(SHARED_FILES[url.pathname]);
      } catch (e) {
        return res.writeHead(404).end("LETS file not found: " + e.message);
      }
      res.writeHead(200, { "content-type": TYPES[path.extname(url.pathname)], "cache-control": "no-store" });
      return res.end(body);
    }
    // the Dock's arc, built from its LETS files (lets.js dockArcScript)
    if (url.pathname === "/lets/dock-arc.js") {
      let body;
      try {
        body = dockArcScript();
      } catch (e) {
        return res.writeHead(404).end("LETS file not found: " + e.message);
      }
      res.writeHead(200, { "content-type": TYPES[".js"], "cache-control": "no-store" });
      return res.end(body);
    }
    // bylets.com's demo cards (their rules, read from the site) and its icons
    if (url.pathname === "/site/demo.css" || url.pathname === "/site/page.css" || url.pathname === "/site/icons.svg") {
      const site = await letsSite();
      const svg = url.pathname.endsWith(".svg");
      res.writeHead(200, { "content-type": svg ? TYPES[".svg"] : TYPES[".css"], "cache-control": "no-store" });
      // page.css: the sections of its personal pages (the found, together and us modules)
      return res.end(svg ? `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${site.icons}</svg>` : url.pathname === "/site/page.css" ? site.page : site.css);
    }
    // the merchant panel demo: LETS's own stylesheets, read from its repo, and the screens drawn for this visitor's store
    if (PANEL_CSS[url.pathname]) {
      try {
        res.writeHead(200, { "content-type": TYPES[".css"], "cache-control": "no-store" });
        return res.end(letsFile(PANEL_CSS[url.pathname]));
      } catch (e) {
        return res.writeHead(404).end("LETS file not found: " + e.message);
      }
    }
    if (url.pathname === "/panel" || url.pathname === "/panel/") {
      try {
        const pq = Object.fromEntries(url.searchParams);
        const html = await inChat(chatLangFor(pq, {}), () => panelHtml(pq));
        return res.writeHead(200, { "content-type": TYPES[".html"], "cache-control": "no-store" }).end(html);
      } catch (e) {
        if (!(e instanceof Problem)) console.error(e);
        return res.writeHead(e.status || 500, { "content-type": TYPES[".html"] }).end(`<p dir="rtl" style="font-family:sans-serif">${String(e.message).replace(/</g, "&lt;")}</p>`);
      }
    }
    // a store's own page (lib/landing.js): private, never indexed
    const forPage = /^\/for\/([a-z0-9-]+)\/?$/.exec(url.pathname);
    if (forPage) {
      try {
        const html = await landingPage(forPage[1]);
        return res.writeHead(200, { "content-type": TYPES[".html"], "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" }).end(html);
      } catch (e) {
        if (!(e instanceof Problem)) console.error(e);
        return res.writeHead(e.status || 500, { "content-type": TYPES[".html"] }).end("not found");
      }
    }
    const key = `${req.method} ${url.pathname}`;
    if (routes[key]) {
      let body = {};
      if (req.method === "POST") {
        let raw = "";
        // an event is a few words: anything bigger is not read
        const most = key === "POST /api/event" ? 4096 : Infinity;
        for await (const chunk of req) if ((raw += chunk).length > most) break;
        try {
          body = raw.length > most ? {} : raw ? JSON.parse(raw) : {};
        } catch {
          body = {};
        }
      }
      const q = Object.fromEntries(url.searchParams);
      const t0 = performance.now();
      try {
        const out = await inChat(chatLangFor(q, body), () => routes[key]({ q, body }));
        served(key, { q, body }, performance.now() - t0);
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" }).end(JSON.stringify(out));
      } catch (e) {
        served(key, { q, body }, performance.now() - t0, e.message);
        if (!(e instanceof Problem)) console.error(e);
        res.writeHead(e.status || 500, { "content-type": "application/json; charset=utf-8" }).end(JSON.stringify({ error: e.message }));
      }
      return;
    }
    const page = url.pathname === "/" ? "index.html" : url.pathname === "/admin" || url.pathname === "/admin/" ? "admin/index.html" : url.pathname === "/admin/pages" ? "admin/pages.html" : url.pathname;
    const file = path.normalize(path.join(here, "public", page));
    if (!file.startsWith(path.join(here, "public"))) return res.writeHead(404).end();
    serveFile(res, file);
  })
  .listen(PORT, HOST, () => {
    const missing = sharedFilesMissing();
    if (missing.length) console.warn(`Missing LETS files at ${LETS_REF} (set LETS_REPO / LETS_REF):`, missing);
    console.log(`Playground: http://localhost:${PORT}`);
  });
