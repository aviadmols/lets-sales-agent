// The admin panel's data: every visitor the chat met, their visits (who came back), and for each visit what they did
// (the conversation and their actions, events.js, on one timeline), what happened in short, and where and likely why
// it stopped. Read only. The page is public/admin/, its words content/admin.json; on a server it opens only with
// PITCH_ADMIN_KEY (serve.js). The summary and the stop are rules on the data, not a model: a cause is "likely", and
// its evidence is shown beside it.

import { callOf } from "./call.js";
import { allLeads, storeFor } from "./memory.js";
import { seenOf, moduleOf } from "./bank.js";
import { content, fill } from "./words.js";

const W = (k, p) => fill(content("admin.json")[k] ?? k, p);
const last = (l) => l.messages.at(-1)?.at || l.visits.at(-1)?.at || null;
const ms = (iso) => Date.parse(iso);

const SLOW_MS = 10000;          // an answer this slow may lose a visitor
const SHOWN_SERVED_MS = 5000;   // answers shown on the timeline: this slow or failed
const ACTIVE_MS = 15 * 60000;   // a visit with something this recent may still be going on
const PRICE = /מחיר|עולה|עלות|כמה זה|תמחור|price|cost/i;
const CALL_ASKED = /שיחה|לקבוע|פגישה|זום|נקבע/;
const CALL_OFFERED = /15 דקות|שיחה|נקבע/;

function span(t) {
  const s = Math.max(0, Math.round(t / 1000));
  if (s < 60) return W("t_s", { n: s });
  if (s < 3600) return W("t_m", { n: Math.round(s / 60) });
  if (s < 172800) return W("t_h", { n: Math.round(s / 3600) });
  return W("t_d", { n: Math.round(s / 86400) });
}
const modName = (id) => (id ? moduleOf(id)?.name || id : "");
// a rating as stars: ★★★★☆
const RATE_MOST = 5;
const starsOf = (n) => "★".repeat(n) + "☆".repeat(Math.max(0, RATE_MOST - n));
const sec = (n) => (n / 1000).toFixed(1);

// what a server answer was, in words
function what(e) {
  if (e.route === "module") return W("what_module", { name: modName(e.module) });
  return W("what_" + e.route);
}

// one event as a line of the timeline; null for those not shown (fast answers)
function eventText(e) {
  switch (e.type) {
    case "tap": return W(e.kind === "nudge" ? "ev_tap_nudge" : e.kind === "offer" ? "ev_tap_offer" : "ev_tap_chip", { label: e.label || "" });
    case "demo": return W("ev_demo", { module: modName(e.module), action: W("act_" + e.action) });
    case "error": return W("ev_error", { message: e.message || "" });
    case "served":
      if (e.error) return W("ev_failed", { what: what(e), message: e.error });
      return e.ms >= SHOWN_SERVED_MS ? W("ev_slow", { what: what(e), sec: sec(e.ms) }) : null;
    default: return W("ev_" + e.type);
  }
}

// one visit's timeline: its messages and its events, by time
function timeline(v, messages) {
  const items = messages.map((m) => ({ at: m.at, kind: m.role === "me" ? "me" : "you", text: m.text, moduleId: m.module || null, mkind: m.kind || null, by: m.by || null, stars: m.stars || null }));
  for (const e of v.events || []) items.push({ at: e.at, kind: "event", event: e });
  items.sort((a, b) => ms(a.at) - ms(b.at));
  let prev = null;
  const out = [];
  for (const it of items) {
    // the stars they gave (the "rate" module), before the chat's answer to them
    if (it.kind === "you" && it.mkind === "rate" && it.stars) out.push({ at: it.at, kind: "event", tone: "rate", text: W("ev_rate", { stars: starsOf(it.stars), n: it.stars }), gap: null });
    // the module a line opened, named once (all of its lines carry it)
    const opened = it.kind === "you" && it.mkind === "module" && it.moduleId && out.at(-1)?.moduleId !== it.moduleId;
    const row = { at: it.at, kind: it.kind, gap: prev && ms(it.at) - prev > 4000 ? W("gap", { t: span(ms(it.at) - prev) }) : null };
    if (it.kind === "event") {
      const text = eventText(it.event);
      if (text == null) continue;
      row.text = text;
      row.tone = it.event.type === "error" || it.event.error ? "err" : it.event.type === "served" ? "slow" : it.event.type;
    } else {
      Object.assign(row, { text: it.text, by: it.by, moduleId: it.moduleId, module: opened ? modName(it.moduleId) : null, mkind: it.mkind });
    }
    out.push(row);
    prev = ms(it.at);
  }
  return out;
}

// what happened in the visit, in a line
function summary(l, v, messages, next) {
  const ev = v.events || [];
  const parts = [];
  if (v.how === "link") parts.push(W("s_link"));
  if (v.n > 1) parts.push(W("s_back"));
  const stores = ev.filter((e) => e.type === "served" && e.route === "store");
  if (stores.some((e) => !e.error)) parts.push(W("s_store_ok", { store: (l.storeDomain && storeFor(l.storeDomain)?.name) || l.storeDomain || "" }));
  else if (stores.length) parts.push(W("s_store_bad"));
  const demos = new Set(messages.filter((m) => m.kind === "module" && m.module && m.module !== "store").map((m) => m.module)).size;
  if (demos) parts.push(demos === 1 ? W("s_demo_one") : W("s_demos", { n: demos }));
  const mine = messages.filter((m) => m.role === "me");
  const taps = ev.filter((e) => e.type === "tap" && e.kind !== "nudge").length;
  // a chip with words sends them as a message: what was typed is what has no tap just before it
  const typed = mine.filter((m) => !ev.some((e) => e.type === "tap" && e.kind !== "nudge" && Math.abs(ms(e.at) - ms(m.at)) < 3000)).length;
  if (typed) parts.push(typed === 1 ? W("s_said_one") : W("s_said", { n: typed }));
  if (taps) parts.push(W("s_taps", { n: taps }));
  if (mine.some((m) => PRICE.test(m.text))) parts.push(W("s_price"));
  if (mine.some((m) => CALL_ASKED.test(m.text))) parts.push(W("s_call"));
  const rated = messages.find((m) => m.kind === "rate" && m.stars);
  if (rated) parts.push(W("s_rated", { n: rated.stars }));
  if (ev.some((e) => e.type === "error" || e.error)) parts.push(W("s_error"));
  if (ev.length && !ev.some((e) => e.type === "open") && !mine.length) parts.push(W("s_never_opened"));
  else if (ev.some((e) => e.type === "open") && !mine.length && !taps && !demos) parts.push(W("s_quiet"));
  if (v.n) parts.push(next ? W("s_back_after", { t: span(ms(next.at) - ms(v.at)) }) : W("s_no_return"));
  return parts.join(", ");
}

// where the visit stopped, and the likely cause with its evidence
function stopOf(v, messages, isLatest) {
  const ev = v.events || [];
  const recorded = ev.length > 0;
  const items = [
    ...messages.map((m) => ({ at: m.at, m })),
    ...ev.map((e) => ({ at: e.at, e })),
  ].sort((a, b) => ms(a.at) - ms(b.at));
  if (!items.length) return null;
  const END = new Set(["leave", "hide", "show", "close"]);
  // the last thing that happened, before the visitor went quiet (closing, hiding or leaving are how they went)
  const core = items.filter((x) => !(x.e && (END.has(x.e.type) || (x.e.type === "served" && !x.e.error))));
  const lastCore = core.at(-1) || items.at(-1);
  const after = items.filter((x) => ms(x.at) >= ms(lastCore.at) && x !== lastCore && x.e && END.has(x.e.type));
  const lastMine = [...core].reverse().find((x) => x.m?.role === "me" || (x.e && ["tap", "demo"].includes(x.e.type)));
  const sinceMine = core.filter((x) => !lastMine || ms(x.at) >= ms(lastMine.at));
  const evidence = [];
  let kind = null;

  const failed = sinceMine.find((x) => x.e && (x.e.type === "error" || x.e.error));
  const slowest = items.filter((x) => x.e?.type === "served" && (!lastMine || ms(x.at) >= ms(lastMine.at))).sort((a, b) => b.e.ms - a.e.ms)[0];
  const lastBot = [...sinceMine].reverse().find((x) => x.m?.role === "bot");
  const lastMineMsg = [...messages].reverse().find((m) => m.role === "me");
  const shown = sinceMine.find((x) => x.m?.kind === "module" && x.m.module);

  if (failed) {
    kind = failed.e.route === "store" ? "store" : "error";
    evidence.push(W("e_error", { message: failed.e.message || failed.e.error }));
  } else if (slowest && slowest.e.ms >= SLOW_MS) {
    kind = "slow";
    evidence.push(W("e_slow", { sec: sec(slowest.e.ms) }));
  } else if (lastBot && CALL_OFFERED.test(lastBot.m.text)) {
    kind = "call";
    evidence.push(W("e_offer", { text: lastBot.m.text }));
  } else if (lastMineMsg && PRICE.test(lastMineMsg.text) && lastMine?.m === lastMineMsg) {
    kind = "price";
  } else if (shown) {
    kind = "demo";
    if (lastBot) evidence.push(W("e_offer", { text: lastBot.m.text }));
  }
  // how they went
  for (const x of after) {
    const t = span(ms(x.at) - ms(lastCore.at));
    if (x.e.type === "close") evidence.push(W("e_after_close", { t }));
    if (x.e.type === "hide") evidence.push(W("e_after_hide", { t }));
    if (x.e.type === "leave") evidence.push(W("e_after_leave", { t }));
  }
  if (!kind) {
    if (recorded && !ev.some((e) => e.type === "open") && !messages.some((m) => m.role === "me")) kind = "never";
    else if (after.some((x) => x.e.type === "close")) kind = "closed";
    else if (after.some((x) => x.e.type === "leave" || x.e.type === "hide")) kind = "left";
  }
  const quiet = Date.now() - ms(items.at(-1).at);
  if (!kind && isLatest && quiet < ACTIVE_MS) kind = "active";
  if (!after.length && kind !== "active") evidence.push(W("e_quiet"));
  if (!recorded) evidence.push(W("e_no_events"));

  let lastText;
  if (lastCore.m) lastText = lastCore.m.role === "me" ? W("last_said", { text: lastCore.m.text }) : lastCore.m.kind === "module" && lastCore.m.module ? W("last_module", { name: modName(lastCore.m.module) }) : W("last_you", { text: lastCore.m.text });
  else lastText = eventText(lastCore.e) || W("ev_" + lastCore.e.type);
  return {
    kind: kind || "unknown",
    label: W("stop_" + (kind || "unknown"), { t: span(quiet) }),
    last: W("stop_last", { what: lastText }),
    at: lastCore.at,
    evidence,
  };
}

// the same moment told twice is told once: leaving the page also hides it, and a failed answer is also shown by
// the chat as an error
function clean(events) {
  const near = (a, b, t) => Math.abs(ms(a.at) - ms(b.at)) <= t;
  return events.filter((e) => {
    if (e.type === "hide") return !events.some((x) => x.type === "leave" && near(x, e, 3000));
    if (e.type === "error") return !events.some((x) => x.type === "served" && x.error && x.error === e.message && near(x, e, 5000));
    return true;
  });
}

// one visitor's visits, each with its messages (by time) and events
function visitsOf(l) {
  const starts = l.visits.map((v) => ms(v.at));
  const visits = l.visits.map((v, i) => ({ at: v.at, how: v.how, n: i + 1, events: clean(v.events || []), messages: [] }));
  const early = { at: null, how: null, n: 0, events: [], messages: [] };
  for (const m of l.messages) {
    const t = ms(m.at);
    let i = -1;
    for (let k = 0; k < starts.length; k++) if (starts[k] <= t + 1000) i = k;
    (i >= 0 ? visits[i] : early).messages.push(m);
  }
  return early.messages.length ? [early, ...visits] : visits;
}

// one line per visitor, the latest first, and the totals over them
export function adminList() {
  const leads = allLeads().filter((l) => l.visits.length || l.messages.length);
  const rows = leads
    .map((l) => {
      const vs = visitsOf(l);
      const lastVisit = vs.at(-1);
      const stop = lastVisit ? stopOf(lastVisit, lastVisit.messages, true) : null;
      return {
        id: l.id,
        name: l.name,
        nameSource: l.nameSource,
        store: l.storeDomain,
        storeName: (l.storeDomain && storeFor(l.storeDomain)?.name) || null,
        came: l.visits[0]?.at || null,
        last: last(l),
        visits: l.visits.length,
        link: l.visits.some((v) => v.how === "link"),
        seen: [...seenOf(l)].length,
        said: l.messages.filter((m) => m.role === "me").length,
        lastWords: [...l.messages].reverse().find((m) => m.role === "me")?.text || null,
        stop: stop ? { kind: stop.kind, label: stop.label } : null,
        rating: l.rating ? { stars: l.rating.stars, shown: starsOf(l.rating.stars), at: l.rating.at } : null,
        call: callOf(l),
      };
    })
    .sort((a, b) => String(b.last).localeCompare(String(a.last)));
  const day = Date.now() - 864e5;
  return {
    totals: {
      visitors: rows.length,
      returning: rows.filter((r) => r.visits > 1).length,
      talked: rows.filter((r) => r.said > 0).length,
      withStore: rows.filter((r) => r.store).length,
      today: rows.filter((r) => Date.parse(r.last) > day).length,
      rated: rows.filter((r) => r.rating).length,
      calls: rows.filter((r) => r.call?.done).length,
    },
    rows,
  };
}

// one visitor: each visit with its timeline, what happened, and where it stopped
export function adminLead(id) {
  const l = allLeads().find((x) => x.id === id);
  if (!l) return null;
  const vs = visitsOf(l);
  const real = vs.filter((v) => v.n);
  return {
    id: l.id,
    name: l.name,
    nameSource: l.nameSource,
    store: l.storeDomain,
    storeName: (l.storeDomain && storeFor(l.storeDomain)?.name) || null,
    seen: [...seenOf(l)].map((id) => ({ id, name: modName(id) })),
    rating: l.rating ? { stars: l.rating.stars, shown: starsOf(l.rating.stars), at: l.rating.at } : null,
    call: callOf(l),
    visits: vs.map((v) => {
      const next = v.n ? real[real.indexOf(v) + 1] || null : null;
      return {
        at: v.at,
        how: v.how,
        n: v.n,
        recorded: v.events.length > 0,
        summary: v.n ? summary(l, v, v.messages, next) : null,
        stop: v.n ? stopOf(v, v.messages, v === real.at(-1)) : null,
        items: timeline(v, v.messages),
      };
    }),
  };
}
