// What the chat says, and how it decides what to show. The words are in pitch/content (voice.json, agent.md,
// intents.json); the modules it can show are the bank (pitch/bank, lib/bank.js). Openings and the guided flow
// never wait for a model; free text goes to Claude when it is reachable, and to the intents when it is not.
// What the chat knows about Let's comes from bylets.com (site.js), read live.

import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ask, claudeState } from "./claude.js";
import { captionPrompt } from "./lets.js";
import { faqAnswer } from "./site.js";
import { content, entry, fill, line, lines, pick, variants, fillLines } from "./words.js";
import { BANK, FLOW, ORDER, moduleOf, seenOf, chipsFor, forAgent } from "./bank.js";

export { claudeState, chipsFor };

// Our own demo store (demo.bylets.com), for a visitor with no store of their own.
export const DEMO_STORE = process.env.LETS_DEMO_STORE || "https://demo.bylets.com";
export const isDemoStore = (store) => !!store && store.domain === new URL(DEMO_STORE).hostname.replace(/^www\./, "");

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

const daysSince = (iso) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / 86400000) : 0);
const all = (key, p) => variants(key).map((v) => fillLines(v, p).join(" "));

// The first thing the chat says on this visit. `how`: link (came with a personal link), back (returning), new.
// `when`: the visitor's hour and weekday. Each kind of visit has many ways in, and a returning visitor never
// hears the same one twice in a row.
export function opening(l, store, how, when) {
  const p = { name: l.name, store: store?.name, greeting: greetingOf(when) };
  let out;
  if (how === "link" && l.visits.length <= 1) {
    out = fresh(l, variants(store ? "opening.link_store" : "opening.link_nostore").map((v) => fillLines(v, p)));
  } else if (how !== "new" && l.visits.length > 1) {
    const away = daysSince(l.visits.at(-2)?.at) >= 2;
    const seen = seenOf(l);
    const left = ORDER.find((m) => !seen.has(m));
    const q = { ...p, module: left ? BANK[left].name : "" };
    const hi = l.name ? [...all("opening.back_hi_named", q), ...(away ? all("opening.back_hi_named_away", q) : [])] : [...all("opening.back_hi", q), ...(away ? all("opening.back_hi_away", q) : [])];
    const next = store
      ? [line(left ? "opening.back_resume" : "opening.back_resume_done", q), line("opening.back_more", q), line(left ? "opening.back_store_left" : "opening.back_store_done", q)]
      : all("opening.back_nostore", q);
    out = fresh(l, hi.flatMap((a) => next.map((b) => [a, b])));
  } else {
    out = fresh(l, variants("opening.new").map((v) => fillLines(v, p)));
  }
  return { lines: out, chips: chipsFor(l, store) };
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

// What the chat says when the store has just been read, before showing it: a true good word first, then the count.
export function storeIntro(store) {
  const n = store.productCount;
  const count = n ? line(store.countIsMinimum ? "store.count_more" : "store.count", { n: n.toLocaleString("he-IL") }) : line("store.unreadable");
  const p = { store: store.name, count };
  if (isDemoStore(store)) return lines("store.demo", p);
  const good = praise(store);
  const read = line("store.read", p);
  return good ? [good, read] : [read];
}

export function searchIntro(showcase, store, query) {
  if (showcase?.kind === "semantic") return lines("search.semantic", { query: showcase.query });
  if (showcase) {
    const theirs = showcase.store.status === "zero" ? line("search.theirs_zero") : showcase.store.count != null ? line("search.theirs_count", { count: showcase.store.count }) : line("search.theirs_some");
    return lines("search.showcase", { query: showcase.query, kind: showcase.kind, theirs });
  }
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
  reply: z.string().describe("Hebrew, 1-3 short lines, WhatsApp register"),
  show: z.enum([...Object.keys(BANK), "none"]),
  search_query: z.string().nullable().describe("When show is search and the visitor named something to search"),
  visitor_name: z.string().nullable().describe("The visitor's first name, only if they said it in this message"),
  store_url: z.string().nullable().describe("A store address the visitor gave in this message"),
});

export async function freeTurn({ l, store, showcases, text, site }) {
  const facts = {
    about_lets: site?.about || "",
    from_the_founder: content("facts.md"),
    demo_store: DEMO_STORE,
    modules: forAgent(),
    call_after: FLOW.call_after,
    visitor_name: l.name,
    visits: l.visits.length,
    previous_visit: l.visits.at(-2)?.at || null,
    store: store
      ? { name: store.name, platform: store.platform, products_read: store.productCount, current_search_app: store.searchApp, hebrew: store.hebrew }
      : null,
    measured_searches: (showcases || []).map((s) => ({ query: s.query, their_results: s.store.count, lets_results: s.lets.count })),
    already_shown: [...seenOf(l)],
    offered_next: l.next || null,
    recent: l.messages.slice(-12).map((m) => `${m.role === "me" ? "them" : "you"}: ${m.text}`),
  };
  const out = await ask({
    system: content("agent.md"),
    messages: [{ role: "user", content: `Facts:\n${JSON.stringify(facts, null, 1)}\n\nTheir new message:\n${text}` }],
    output_config: { effort: "low", format: zodOutputFormat(Turn) },
  });
  return out ? { ...out, by: "claude" } : { ...rules(text, l, store, site), by: "rules" };
}

// the first sentence or two of a site answer, short enough for a chat line
const brief = (s) => (s.match(/[^.!?]+[.!?]/g) || [s]).slice(0, 2).join(" ").trim();

// Without Claude: the intents (pitch/content/intents.json), first match wins, and bylets.com's own answers.
function rules(text, l, store, site) {
  const t = text.trim();
  const I = content("intents.json");
  const url = t.match(/(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?/i)?.[0] || null;
  const name = t.match(new RegExp(I.name, "i"))?.[1] || null;
  const base = { search_query: null, visitor_name: name, store_url: url, show: "none" };
  const said = new Set(l.messages.filter((m) => m.role === "bot").map((m) => m.text));
  const once = (options) => options.find((o) => !said.has(o)) ?? options.at(-1);

  if (url) return { ...base, reply: once(I.url_reply) };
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
  });
  return out ? { ...out, prompt: prompt.name } : null;
}
