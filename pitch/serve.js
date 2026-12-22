// The playground: a local page with the floating chat, apart from everything that runs today.
// npm run pitch, then http://localhost:4488
// Every demo is built live from the visitor's store, during the conversation (CLAUDE.md ה).

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SHARED_FILES, sharedFilesMissing, letsFile, letsCommit, LETS_REF } from "./lib/lets.js";
import { readStore, fillStore } from "./lib/catalog.js";
import { findShowcases, letsSearch, topWords } from "./lib/showcase.js";
import { searchWindow, photoSearch, similarInStock } from "./lib/search-window.js";
import { semanticShowcases, sampleProducts } from "./lib/semantic.js";
import { storeAnswer, POLICY_QUESTION } from "./lib/answers.js";
import { storeCards, productCard, row } from "./lib/cards.js";
import { storePages } from "./lib/pages.js";
import { renderPanel } from "./lib/panel/index.js";
import { letsSite } from "./lib/site.js";
import { lead, allLeads, forget, storeFor, keepStore, addMessage, save, newVisitorId } from "./lib/memory.js";
import { opening, storeIntro, searchIntro, searchNamedIntro, answersIntro, scanIntro, freeTurn, readPhoto, claudeState, chipsFor } from "./lib/brain.js";
import { moduleOf, nextFor, offerLine, introLines, resolve } from "./lib/bank.js";
import { line, content } from "./lib/words.js";
import { adminList, adminLead } from "./lib/admin.js";
import { runSearch, normalizeUrl } from "../lib/scan.js";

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

class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const say = (l, lines, extra) => {
  for (const line of lines) addMessage(l, "bot", line, extra);
  return lines;
};

function leadOf(vid) {
  if (!vid) throw new Problem(line("problem.no_visitor"));
  return lead(vid);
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
const within = (promise, ms) => Promise.race([promise, new Promise((r) => setTimeout(r, ms))]);

async function loadStore(l, url) {
  const { domain } = normalizeUrl(url);
  let store = storeFor(domain);
  if (!store || Date.now() - Date.parse(store.readAt) > STORE_FRESH_MS) {
    store = await readStore(url);
    if (!store.products.length) throw new Problem(line("problem.unreadable_store", { domain }));
    keepStore(store);
  }
  prepare(store);
  l.storeDomain = store.domain;
  return store;
}

// what the chat offers next, and the button that says yes to it: the next module of the bank while any is left,
// and a call only once everything was tried
function offer(l, id) {
  const next = nextFor(l, id);
  l.next = next;
  if (next) return { after: offerLine(next), next: { id: next, label: line("flow.yes") } };
  return { after: line("flow.call"), next: { say: line("flow.call_yes_say"), label: line("flow.call_yes_label") } };
}

// ---------------------------------------------------------------- the runners: each module of the bank (pitch/bank)
// names one, with its params; the runner builds the module from the visitor's store, live
const RUNNERS = {
  store: async (store) => ({ lines: storeIntro(store), data: { cards: storeCards(store) } }),

  search: async (store, { query: q, focus = null }, l, m) => {
    let query = q;
    let showcase = null;
    if (!query) {
      await within(prepare(store), PREPARE_WAIT_MS);
      showcase = store.showcases?.[0] || null;
      query = showcase?.query || topWords(store.products, 1)[0] || store.products[0]?.title.split(" ")[0];
    }
    const lets = letsSearch(store, query, 12);
    const byId = new Map(store.products.map((p) => [p.id, p]));
    const found = lets.ids.map((id) => byId.get(id)).filter(Boolean);
    const theirs = showcase?.store || (await runSearch(store, query));
    const seen = showcase?.kind === "semantic" ? showcase.seen : [];
    const results = found.slice(0, 3).map((p) => row(p, p.id === showcase?.productId && seen.length ? line("search.seen_in_photo", { seen: seen.join(", ") }) : p.type || ""));
    // a module that opens the window on one of its parts says so in its own words (pitch/bank search.*)
    const lines = m?.intro ? introLines(m, { query }) : q ? searchNamedIntro(q) : searchIntro(showcase, store, query);
    // ...and Let's search window under it, with its tags and filters, on the same search (search-window.js)
    return { lines, data: { query, kind: showcase?.kind || "typed", theirs: { count: theirs.count, status: theirs.status, url: theirs.url || null, from: theirs.from || null }, results, total: lets.count, cards: found.map(productCard), window: searchWindow(store, query), focus } };
  },

  answers: async (store) => {
    const a = await storeAnswer(store, store.hebrew === false ? POLICY_QUESTION.en : POLICY_QUESTION.he);
    keepStore(store);
    return { lines: answersIntro(a), data: { store: store.name, ...a } };
  },

  scan: async (store) => {
    const options = sampleProducts(store);
    const p = options.find((x) => store.captions?.[x.id]) || options[0];
    if (!p) throw new Problem(line("problem.no_photo_product"));
    let reading = store.captions?.[p.id] || null;
    if (!reading) {
      const r = await readPhoto({ imageUrl: p.image, title: p.title, hebrew: store.hebrew });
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
    return { lines: scanIntro(p, reading), data: { product: row(p), caption: reading?.caption || "", kind: reading?.words[0] || "", words: reading?.words.slice(0, 8) || [], similar, claude: claudeState() } };
  },

  // a screen of the merchant panel (lib/panel), drawn for this store at /panel and shown in the chat in a frame
  panel: async (store, { screen }, l, m) => {
    await storePages(store).catch(() => []);
    keepStore(store);
    return { lines: introLines(m), data: { screen, name: m.name, src: `/panel?vid=${encodeURIComponent(l.id)}&screen=${encodeURIComponent(screen)}` } };
  },
};

async function showDemo(l, store, id, query) {
  const m = moduleOf(resolve(id));
  if (!m || !RUNNERS[m.runs]) throw new Problem(line("problem.no_module"), 404);
  const { lines, data } = await RUNNERS[m.runs](store, { ...(m.params || {}), query }, l, m);
  say(l, lines, { kind: "module", module: m.id });
  if (!l.shown.includes(m.id)) l.shown.push(m.id);
  const o = offer(l, m.id);
  const after = say(l, [o.after]);
  save();
  return { lines, module: { id: m.runs, bank: m.id, data }, after, next: o.next, chips: chipsFor(l, store) };
}

const routes = {
  "GET /api/hello": ({ q }) => {
    const vid = q.vid || newVisitorId();
    const l = lead(vid);
    // a personal link (simulated here; in the store it comes from Lead Journey's ?j=)
    if (q.name) {
      l.name = q.name;
      l.nameSource = "link";
    }
    if (q.store) l.storeDomain = normalizeUrl(q.store).domain;
    l.visits.push({ at: new Date().toISOString(), how: q.name ? "link" : "page" });
    const how = q.name && l.visits.length <= 1 ? "link" : l.visits.length > 1 ? "back" : "new";
    const store = l.storeDomain ? storeFor(l.storeDomain) : null;
    if (store) prepare(store);
    const open = opening(l, store, how, { hour: q.h == null ? NaN : Number(q.h), day: q.d == null ? NaN : Number(q.d) });
    say(l, open.lines, { kind: "opening", how });
    l.next = store ? nextFor(l, null) : null;
    save();
    letsSite(); // read bylets.com ahead of the first question
    return { vid, how, lines: open.lines, chips: open.chips, name: l.name, store: store ? { name: store.name, domain: store.domain } : null, pendingStore: !store && l.storeDomain ? l.storeDomain : null, claude: claudeState(), lets: `${LETS_REF} · ${letsCommit()}` };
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
    if (!store) throw new Problem("קודם צריך כתובת של חנות");
    return similarInStock(store, q.id);
  },

  "POST /api/photo": async ({ body }) => {
    const l = leadOf(body.vid);
    const store = l.storeDomain && storeFor(l.storeDomain);
    if (!store) throw new Problem("קודם צריך כתובת של חנות");
    return photoSearch(store, { productId: body.productId ?? null, image: body.image, type: String(body.type || "") });
  },

  "GET /api/module": async ({ q }) => {
    const l = leadOf(q.vid);
    const store = l.storeDomain && storeFor(l.storeDomain);
    if (!store) throw new Problem("קודם צריך כתובת של חנות");
    return showDemo(l, store, q.id, q.query ? String(q.query).slice(0, 80) : null);
  },

  "POST /api/say": async ({ body }) => {
    const l = leadOf(body.vid);
    const text = String(body.text || "").trim().slice(0, 1000);
    if (!text) throw new Problem("הודעה ריקה");
    addMessage(l, "me", text);
    const store = l.storeDomain && storeFor(l.storeDomain);
    const turn = await freeTurn({ l, store, showcases: store?.showcases, text, site: await letsSite() });
    if (turn.visitor_name && !l.name) {
      l.name = turn.visitor_name;
      l.nameSource = "chat";
    }
    if (turn.reply) say(l, [turn.reply], { by: turn.by });
    save();
    return { reply: turn.reply, by: turn.by, show: turn.show === "none" ? null : turn.show, searchQuery: turn.search_query, storeUrl: turn.store_url, chips: chipsFor(l, store) };
  },

  "POST /api/forget": ({ body }) => {
    forget(body.vid);
    return { ok: true };
  },

  // the admin panel (public/admin): its words, the visitors, one visitor's visits and conversation
  "GET /api/admin/words": () => content("admin.json"),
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
  if (!store) throw new Problem("קודם צריך כתובת של חנות");
  const pages = await storePages(store).catch(() => []);
  return renderPanel(store, { screen: q.screen || "home", owner: l.name, pages, hour: q.h == null ? NaN : Number(q.h), vid: q.vid });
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
      try {
        res.writeHead(200, { "content-type": TYPES[path.extname(url.pathname)], "cache-control": "no-store" });
        return res.end(letsFile(SHARED_FILES[url.pathname]));
      } catch (e) {
        return res.writeHead(404).end("LETS file not found: " + e.message);
      }
    }
    // bylets.com's demo cards (their rules, read from the site) and its icons
    if (url.pathname === "/site/demo.css" || url.pathname === "/site/icons.svg") {
      const site = await letsSite();
      const svg = url.pathname.endsWith(".svg");
      res.writeHead(200, { "content-type": svg ? TYPES[".svg"] : TYPES[".css"], "cache-control": "no-store" });
      return res.end(svg ? `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${site.icons}</svg>` : site.css);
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
        const html = await panelHtml(Object.fromEntries(url.searchParams));
        return res.writeHead(200, { "content-type": TYPES[".html"], "cache-control": "no-store" }).end(html);
      } catch (e) {
        if (!(e instanceof Problem)) console.error(e);
        return res.writeHead(e.status || 500, { "content-type": TYPES[".html"] }).end(`<p dir="rtl" style="font-family:sans-serif">${String(e.message).replace(/</g, "&lt;")}</p>`);
      }
    }
    const key = `${req.method} ${url.pathname}`;
    if (routes[key]) {
      let body = {};
      if (req.method === "POST") {
        let raw = "";
        for await (const chunk of req) raw += chunk;
        try {
          body = raw ? JSON.parse(raw) : {};
        } catch {
          body = {};
        }
      }
      try {
        const out = await routes[key]({ q: Object.fromEntries(url.searchParams), body });
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" }).end(JSON.stringify(out));
      } catch (e) {
        if (!(e instanceof Problem)) console.error(e);
        res.writeHead(e.status || 500, { "content-type": "application/json; charset=utf-8" }).end(JSON.stringify({ error: e.message }));
      }
      return;
    }
    const page = url.pathname === "/" ? "index.html" : url.pathname === "/admin" || url.pathname === "/admin/" ? "admin/index.html" : url.pathname;
    const file = path.normalize(path.join(here, "public", page));
    if (!file.startsWith(path.join(here, "public"))) return res.writeHead(404).end();
    serveFile(res, file);
  })
  .listen(PORT, HOST, () => {
    const missing = sharedFilesMissing();
    if (missing.length) console.warn(`Missing LETS files at ${LETS_REF} (set LETS_REPO / LETS_REF):`, missing);
    console.log(`Playground: http://localhost:${PORT}`);
  });
