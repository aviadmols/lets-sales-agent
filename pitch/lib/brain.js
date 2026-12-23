// What the chat says, and how it decides what to show. The words are in pitch/content (chat/voice.json, agents/sales.md,
// chat/intents.json, knowledge/); the modules it can show are the bank (pitch/bank, lib/bank.js). Openings and the guided flow
// never wait for a model; free text goes to Claude when it is reachable, and to the intents when it is not.
// What the chat knows about Let's comes from bylets.com (site.js), read live.

import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ask, claudeState } from "./claude.js";
import { captionPrompt, searchEngine } from "./lets.js";
import { typoExample } from "./showcase.js";
import { aboutLine } from "./about.js";
import { sampleProducts } from "./semantic.js";
import { faqAnswer } from "./site.js";
import { memoryForAgent, memoryOf } from "./recall.js";
import { content, entry, fill, line, lines, pick, variants, fillLines } from "./words.js";
import { BANK, FLOW, ORDER, moduleOf, seenOf, chipsFor, forAgent, skipped } from "./bank.js";

export { claudeState, chipsFor };

// Our own demo store (demo.bylets.com), for a visitor with no store of their own.
// our demo store (lib/demo-store.js, shared with the bank)
export { DEMO_STORE, isDemoStore } from "./demo-store.js";
import { DEMO_STORE, isDemoStore } from "./demo-store.js";
import { chatLang, chatContent } from "./language.js";

// The greeting by the visitor's own clock and day (sent by the page), as a person would say it.
function greetingOf(when = {}) {
  const h = Number.isFinite(when.hour) ? when.hour : new Date().getHours();
  const d = Number.isFinite(when.day) ? when.day : new Date().getDay();
  const g = entry("greeting");
  if ((d === 5 && h >= 13) || (d === 6 && h < 19)) return g.shabbat;
  if (d === 6 || (d === 0 && h < 12)) return g.week;
  return h < 5 ? g.night : h < 12 ? g.morning : h < 17 ? g.noon : h < 21 ? g.evening : g.night;
}

// one of the options (lists of lines), not the one this visitor heard last time
function fresh(l, options) {
  const last = l.lastOpening;
  const left = options.filter((o) => o.join(" ") !== last);
  const chosen = pick(left.length ? left : options);
  l.lastOpening = chosen.join(" ");
  return chosen;
}

// a product's name the way a person says it: before any " - " / " | " / "," detail, at most seven words
const shortTitle = (t) => (t ? String(t).split(/\s[-–|]\s|,/)[0].trim().split(/\s+/).slice(0, 7).join(" ") : null);
// a name of its own: words beyond its type and who it's for ("טי שירט קצרה לגברים Loose Pocket": "Loose Pocket")
const FOR_WHOM = /^(ל?גברים|ל?נשים|יוניסקס|ל?ילדים|ל?ילדות|ל?תינוקות|men'?s?|women'?s?|unisex|kids)$/i;
function ownName(p) {
  const type = new Set(String(p.type || "").toLowerCase().split(/\s+/));
  return shortTitle(p.title).toLowerCase().split(/\s+/).some((w) => w && !type.has(w) && !FOR_WHOM.test(w));
}
// the product the return greeting names: the first their store demo showed that has a name of its own, else the first
function namedProduct(store) {
  const shown = sampleProducts(store, 12).filter((x) => x.price > 0);
  return shortTitle((shown.find(ownName) || shown[0])?.title);
}
const daysSince = (iso) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / 86400000) : 0);
const all = (key, p) => variants(key).map((v) => fillLines(v, p).join(" "));

// The first thing the chat says on this visit. `how`: link (came with a personal link), back (returning), new.
// `when`: the visitor's hour and weekday. Each kind of visit has many ways in, and a returning visitor never
// hears the same one twice in a row.
// `reading`: the store's domain when it came with the link and is being read right now (no store yet): the greeting
// says so, instead of asking for an address that is already here.
export function opening(l, store, how, when, reading = null) {
  const p = { name: l.name, store: store?.name || reading, greeting: greetingOf(when) };
  let out;
  if (!store && reading) {
    out = fresh(l, variants(l.name ? "opening.reading_named" : "opening.reading").map((v) => fillLines(v, p)));
    return { lines: out, chips: [] };
  }
  if (how === "link" && l.visits.length <= 1) {
    out = fresh(l, variants(store ? "opening.link_store" : "opening.link_nostore").map((v) => fillLines(v, p)));
  } else if (how !== "new" && l.visits.length > 1) {
    // A returning visitor: the time's greeting, then what is left to see (a few by name) and "נמשיך?", or, when they
    // saw most of it, an offer to go over a few things together (voice.json opening.revisit, as chips).
    const away = daysSince(l.visits.at(-2)?.at) >= 2;
    const hi = all(l.name ? (away ? "opening.back_hi_named_away" : "opening.back_hi_named") : away ? "opening.back_hi_away" : "opening.back_hi", p);
    if (!store) out = fresh(l, hi.flatMap((a) => all("opening.back_nostore", p).map((c) => [a, c])));
    else {
      // glad to see them, and a good word on one of their products: the first one their store demo showed
      // (never on our own demo store: it is not theirs). What is left to see is in the chips, not said again.
      const product = isDemoStore(store) ? null : namedProduct(store);
      const eye = product ? all("opening.back_eye", { ...p, product }) : [""];
      const glad = all("opening.back_glad", p).flatMap((g) => eye.map((e) => [g, e].filter(Boolean).join(" ")));
      const with3 = (key, q) => hi.flatMap((a) => glad.flatMap((g) => all(key, q).map((c) => [a, g, c])));
      if (seenMost(l, store)) {
        out = fresh(l, with3("opening.back_most", p));
        // ...and, when something is still left, going on from where they stopped first
        const resume = l.next ? [{ id: l.next, label: line("flow.resume") }] : [];
        return { lines: out, chips: [...resume, ...revisitChips(l)].slice(0, FLOW.options), most: true };
      }
      out = fresh(l, with3("opening.back_left", p));
    }
  } else {
    out = fresh(l, variants("opening.new").map((v) => fillLines(v, p)));
  }
  // the greeting asks to go on: its first chip is the yes to it ("כן, נמשיך"), then the rest
  // (back: going on from where they stopped, the next demo in the flow)
  const yes = store && l.next ? [{ id: l.next, label: line(how === "back" ? "flow.resume" : "flow.yes") }] : [];
  return { lines: out, chips: [...yes, ...chipsFor(l, store).filter((c) => c.id !== l.next)].slice(0, FLOW.options) };
}

// what a returning visitor still hasn't seen, and whether they saw most of it
const unseenOf = (l, store) => ORDER.filter((m) => m !== "store" && !seenOf(l).has(m) && !skipped(m, store, l));
const MOST_SEEN = 0.6;
function seenMost(l, store) {
  const all = ORDER.filter((m) => m !== "store" && !skipped(m, store, l));
  const left = unseenOf(l, store).length;
  return !left || (all.length - left) / all.length >= MOST_SEEN;
}
// the chips that go over a few things again (voice.json opening.revisit): a module, an owner's question, our demo store
function revisitChips(l) {
  const ask = entry("ask");
  return entry("opening.revisit")
    .map((r) => (r.ask ? ask[r.ask] : r.demo ? (memoryOf(l).onDemo ? null : { url: DEMO_STORE, label: r.label }) : BANK[r.id] ? { id: r.id, label: r.label } : null))
    .filter(Boolean);
}

// A good word about the store, from what was read in it, never a general compliment: each line is true of
// this store (its own brand, photos, descriptions, a focused or a wide catalogue, its price level).
export function praise(store) {
  const p = store.products || [];
  if (!p.length) return null;
  const n = p.length;
  const types = new Map();
  for (const x of p) if (x.type) types.set(x.type, (types.get(x.type) || 0) + 1);
  const [topType, topCount] = [...types.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  const avg = (f) => p.reduce((s, x) => s + f(x), 0) / n;
  const vendorShare = Math.max(0, ...[...p.reduce((m, x) => m.set(x.vendor, (m.get(x.vendor) || 0) + 1), new Map())].filter(([v]) => v).map(([, c]) => c)) / n;
  const prices = p.map((x) => x.price).filter((x) => x > 0).sort((a, b) => a - b);
  const median = prices[Math.floor(prices.length / 2)] || 0;
  const good = [];
  if (vendorShare > 0.8 && n >= 10) good.push("own_brand");
  if (avg((x) => x.images || 0) >= 3) good.push("photos");
  if (avg((x) => x.text.length) >= 250) good.push("descriptions");
  if (topType && topCount / n >= 0.35 && n >= 12) good.push("focused");
  if (types.size >= 8) good.push("wide");
  if (median >= 300) good.push("premium");
  if (!good.length) return null;
  const options = good.flatMap((k) => all(`praise.${k}`, { store: store.name, type: topType, types: types.size }));
  return pick(options);
}

// The store's demo, in order: about us first, then the store. What we care about most: the experience, and that it
// looks its best (voice.json store.ethos); then what else we care about (store.ethos_more: speed, understanding, the
// right fit), leading into the store's products on the Dock's arc (store.shown).
export function storeIntro() {
  return lines("store.ethos");
}
export const storeMore = () => [line("store.ethos_more"), line("store.shown")];
// ...and after the products (the step "how"): only what was read in the store (what makes it itself, from its About
// page in the chat's language: lib/about.js; else a true good word on what was read; else what was read)
export function storeHow(store) {
  const n = store.productCount;
  const count = n ? line(store.countIsMinimum ? "store.count_more" : "store.count", { n: n.toLocaleString("he-IL") }) : line("store.unreadable");
  const p = { store: store.name, count };
  const read = isDemoStore(store) ? lines("store.demo", p).join(" ") : aboutLine(store) || praise(store) || line("store.read_short", p);
  return [read];
}

// After the search (its "how" step), what Let's gets right, on this store's own words, each measured now: a slip on
// one of its words that still finds it (showcase.js typoExample), and a search by meaning measured on its products
// (a semantic showcase whose words aren't in the product's name). Without a measured example, the same said plainly.
// `showcase`: the search just shown, so its word isn't the example again.
export function searchHow(store, showcase = null) {
  const slip = typoExample(store, showcase?.base || null);
  const meant = (store.showcases || []).find((s) => s.kind === "semantic" && s.productId);
  const product = meant && store.products.find((p) => p.id === meant.productId);
  const inName = product && searchEngine().normalize(meant.query).split(/\s+/).some((w) => w.length > 1 && searchEngine().normalize(product.title).includes(w));
  return [
    slip ? line("search.how_slip", slip) : line("search.how_slip_plain"),
    product && !inName ? line("search.how_meaning", { query: meant.query, product: shortTitle(product.title) }) : line("search.how_meaning_plain"),
  ];
}

export function searchIntro(showcase, store, query) {
  if (showcase?.kind === "semantic") return lines("search.semantic", { query: showcase.query });
  if (showcase) {
    const theirs = showcase.store.status === "zero" ? line("search.theirs_zero") : showcase.store.count != null ? line("search.theirs_count", { count: showcase.store.count }) : line("search.theirs_some");
    // how the query was typed, said the way a person says it (voice.json search.how, one per kind of showcase)
    const how = entry("search.how")[showcase.kind];
    const said = how ? fill(Array.isArray(how) ? pick(how) : how, { query: showcase.query, base: showcase.base || "" }) : line("search.typed_plain", { query: showcase.query });
    return lines("search.showcase", { how: said, theirs });
  }
  // our demo store already runs Let's: it is ours, not a customer of theirs
  if (isDemoStore(store)) return lines("search.demo", { query, store: store.name });
  if (/let.?s/i.test(store?.searchApp || "")) return lines("search.already_lets", { query });
  return lines("search.typed", { query });
}
export const searchNamedIntro = (query) => lines("search.named", { query });

export function answersIntro(a) {
  if (["answered", "quoted", "not_found"].includes(a.outcome)) return [line("answers.asked", { question: a.question }), line(`answers.${a.outcome}`)];
  return lines("answers.no_page");
}

export function scanIntro(p, reading) {
  return [line("scan.took", { title: p.title }), reading ? line("scan.read", { caption: reading.caption }) : line("scan.no_model")];
}

// The free-text turn: Claude picks what to say and which module of the bank to show.
const Turn = z.object({
  reply: z.string().describe("In the chat's language (facts.chat_language), 1-3 short lines, WhatsApp register"),
  show: z.enum([...Object.keys(BANK), "none"]),
  offers: z.enum([...Object.keys(BANK), "yes_no", "none"]).describe("When the reply ends by offering something (\"רוצה להכיר את מי שעומד מאחורי Let's?\"): the module it offers to show, or yes_no for a yes/no question about anything else; none when the reply asks nothing or asks an open question (\"מה לא אהבת?\"). The first chip under the reply is then the yes to it"),
  search_query: z.string().nullable().describe("When show is search and the visitor named something to search: the words a shopper of this store would type, in the language of the store's product names, Hebrew only when facts.store.hebrew (an English store: \"water bottle\", not \"בקבוק מים\")"),
  visitor_name: z.string().nullable().describe("The visitor's first name, only if they said it in this message"),
  store_url: z.string().nullable().describe("A store address the visitor gave in this message"),
  wants_call: z.boolean().describe("They asked in this message for a call, a meeting or to talk with a person. The chat then asks their name, a time and a phone or email itself, one at a time"),
  call_when: z.string().nullable().describe("When a call suits them, in their own words (\"מחר בעשר\", \"Tuesday afternoon\"), only if they said it in this message"),
  remember: z.array(z.string()).describe("New things worth remembering about this visitor for the rest of the conversation and their next visits (their business, role, what they care about or worry about, what they said no to). Short notes, only new ones; [] when none"),
});

// What every visitor's turn is told alike (Let's, the founder's facts, the links, the modules): kept by the API between
// turns (prompt caching), so only this visitor's facts and message are read anew each time. Same facts as before, the
// same words: only where they are sent changed.
function standingFacts(site) {
  return {
    about_lets: site?.about || "",
    from_the_founder: content("knowledge/facts.md"),
    about_us: content("knowledge/us.md"),
    demo_store: DEMO_STORE,
    links: content("knowledge/links.json"),
    modules: forAgent(),
  };
}

// answersOnly: the chat floats on the page made for the visitor's store (lib/landing.js), where the page itself shows
// the demos: here it only answers questions about Let's and about their store, and offers nothing to show
const ANSWERS_ONLY =
  "This chat floats on the page we made for their store, which already shows the demos. Here you answer their questions, about Let's or about their store, from the facts, and never offer to show a demo or a module. When they ask to find or see products of their store, show is search with search_query (their products are shown under your reply); otherwise show is none. offers is none or yes_no.";

export async function freeTurn({ l, store, showcases, text, site, answersOnly = false }) {
  const facts = {
    visitor_name: l.name,
    visits: l.visits.length,
    previous_visit: l.visits.at(-2)?.at || null,
    memory: memoryForAgent(l),
    // the language the chat speaks with this visitor (language.js): every reply in it, whatever the facts are written in
    chat_language: chatLang() === "en" ? "English" : "Hebrew",
    store: store
      ? { name: store.name, is_our_demo_store: isDemoStore(store), about_page: store.about?.url ? { url: store.about.url, unique: store.about.unique, points: store.about.points } : null, platform: store.platform, products_read: store.productCount, current_search_app: store.searchApp, hebrew: store.hebrew }
      : null,
    // what each search stands for, as measured (never guessed: "kdcrho" is "לגברים" typed on the English keyboard)
    measured_searches: (showcases || []).map((s) => ({ query: s.query, kind: s.kind, meant: s.base || null, price_said: s.price || null, their_results: s.store.count, their_first_over_price: s.store.over != null ? `${s.store.over} of the first ${s.store.seen}` : null, lets_results: s.lets.count })),
    already_shown: [...seenOf(l)],
    offered_next: l.next || null,
    recent: l.messages.slice(-12).map((m) => `${m.role === "me" ? "them" : "you"}: ${m.text}`),
  };
  const out = await ask({
    system: [
      { type: "text", text: content("agents/sales.md") },
      { type: "text", text: `Facts (the same for every visitor):\n${JSON.stringify(standingFacts(site), null, 1)}`, cache_control: { type: "ephemeral" } },
    ],
    messages: [{ role: "user", content: `${answersOnly ? ANSWERS_ONLY + "\n\n" : ""}Facts about this visitor and this conversation:\n${JSON.stringify(facts, null, 1)}\n\nTheir new message:\n${text}` }],
    output_config: { effort: "low", format: zodOutputFormat(Turn) },
  }, "chat");
  return out ? { ...out, by: "claude" } : { ...rules(text, l, store, site), by: "rules" };
}

// the first sentence or two of a site answer, short enough for a chat line
const brief = (s) => (s.match(/[^.!?]+[.!?]/g) || [s]).slice(0, 2).join(" ").trim();

// Without Claude: the intents (pitch/content/chat/intents.json), first match wins, and bylets.com's own answers.
function rules(text, l, store, site) {
  const t = text.trim();
  // the intents in the chat's language (chat/intents.<lang>.json over intents.json)
  const I = chatContent("chat/intents.json");
  // (an email's domain is not a store's address)
  const url = t.replace(/[^\s@]+@\S+/g, " ").match(/(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?/i)?.[0] || null;
  const name = t.match(new RegExp(I.name, "i"))?.slice(1).find(Boolean) || null;
  const base = { search_query: null, visitor_name: name, store_url: url, show: "none", offers: "none", wants_call: false, call_when: null };
  const said = new Set(l.messages.filter((m) => m.role === "bot").map((m) => m.text));
  const once = (options) => options.find((o) => !said.has(o)) ?? options.at(-1);

  if (url) return { ...base, reply: once(I.url_reply) };
  // a call asked for, with a store or without: the chat asks the rest itself (lib/call.js)
  const call = I.rules.find((r) => r.call);
  if (call && new RegExp(call.match, "i").test(t)) return { ...base, reply: "", wants_call: true };
  // the answer to "מה לא אהבת?": thanks, and that we learn every day (intents.json, negative.then)
  const neg = I.rules.find((r) => r.id === "negative");
  const lastBot = l.messages.filter((m) => m.role === "bot").at(-1)?.text;
  if (neg?.then && neg.reply.includes(lastBot) && !new RegExp(neg.match, "i").test(t)) return { ...base, reply: once(neg.then) };
  for (const r of I.rules) {
    if (r.when === "store" && !store) continue;
    if (r.when === "no_store" && store) continue;
    if (r.id === "faq") {
      const faq = site && faqAnswer(site, t);
      if (faq) return { ...base, reply: once([brief(faq.a), faq.a]) };
      continue;
    }
    if (r.id === "no_store_reply") return { ...base, reply: name ? fill(r.named, { name }) : once(r.reply) };
    if (r.match && !new RegExp(r.match, "i").test(t)) continue;
    const show = r.show === "next" ? l.next : r.show;
    if (r.show && !show) continue;
    return {
      ...base,
      reply: once(r.reply),
      show: show || "none",
      store_url: r.store === "demo" ? DEMO_STORE : base.store_url,
      search_query: r.query ? t.replace(new RegExp(r.query), "").trim() || null : null,
    };
  }
  return { ...base, reply: "" };
}


const Caption = z.object({
  caption: z.string(),
  words: z.array(z.string()),
  depicted: z.array(z.string()),
  pattern: z.object({ name: z.string().optional(), covers: z.string() }),
});

// Reads one product photo with the prompt LETS uses for its catalogue. A photo a shopper gave comes as
// image: { data (base64), mediaType }, read from memory, never kept.
export async function readPhoto({ imageUrl, image, title, hebrew }) {
  const prompt = captionPrompt();
  const source = image ? { type: "base64", media_type: image.mediaType, data: image.data } : { type: "url", url: imageUrl };
  const out = await ask({
    system: prompt.text,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source },
          { type: "text", text: `Store language: ${hebrew ? "Hebrew" : "English"}. ` + (title ? `The store's name for this product: ${title}` : "A shopper's own photo, searching the store for something like it.") },
        ],
      },
    ],
    output_config: { effort: "low", format: zodOutputFormat(Caption) },
  }, "photo");
  return out ? { ...out, prompt: prompt.name } : null;
}
