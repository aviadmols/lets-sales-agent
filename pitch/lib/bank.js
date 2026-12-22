// The module bank (pitch/bank): every demo and dashboard screen the agent can show, as data. A module says what it
// shows, what the owner controls there, when to use it, what comes after it, and its words for when there is no
// model. The code only runs modules (serve.js RUNNERS by `runs`); adding a module is adding a file.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { entry, pick, fillLines, content } from "./words.js";
import { isDemoStore } from "./demo-store.js";
import { claudeState } from "./claude.js";
import { chatLang } from "./language.js";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "../bank");
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));

export const FLOW = read("_flow.json");
export const BANK = Object.fromEntries(
  fs.readdirSync(DIR).filter((f) => f.endsWith(".json") && !f.startsWith("_")).map((f) => read(f)).map((m) => [m.id, m])
);
// the guided order of the visit
export const ORDER = Object.values(BANK).sort((a, b) => a.order - b.order).map((m) => m.id);
// a module as the chat speaks of it: in another language, its talk (name, chip, intro, how, why, offer, ask, again) from
// bank/<lang>/<id>.json over the Hebrew; what it shows and when stays one (language.js chatLang)
const talk = new Map();
function spoken(m) {
  const lang = chatLang();
  if (!m || lang === "he") return m;
  const key = `${lang}:${m.id}`;
  if (!talk.has(key)) {
    let top = {};
    try {
      top = read(`${lang}/${m.id}.json`);
    } catch {
      /* not said in that language yet: the Hebrew */
    }
    talk.set(key, { ...m, ...top });
  }
  return talk.get(key);
}
export const moduleOf = (id) => spoken(BANK[id] || null);

// older visits recorded the demos by their former names
const FORMER = { dashboard: "panel.home", visitors: "panel.shoppers" };
export const seenOf = (l) => new Set(l.shown.map((id) => FORMER[id] || id));

// A module that means nothing on this store (bank "skip_when"): on our demo store ("demo"), on a store whose search
// already is Let's ("has_lets"), while the searches checked on the store are not ready ("no_showcases"), when the photos
// can't be read now ("no_model": Claude is off), or until a search by meaning was measured on the store ("no_meaning").
// A skipped module passes its turn and comes back to the flow once it can run.
const SKIP = {
  no_model: () => !claudeState().on,
  no_meaning: (store) => !(store?.showcases || []).some((s) => s.kind === "semantic" && store.captions?.[s.productId]),
  demo: (store) => isDemoStore(store),
  has_lets: (store) => /let.?s/i.test(store?.searchApp || ""),
  no_showcases: (store) => !(store?.showcasesAt && store.showcases?.length),
  // the visitor already said how it was (POST /api/rate)
  rated: (_store, l) => !!l?.rating,
};
// A module that opened with nothing to show on a store (serve.js showDemo: its runner said why instead) passes its turn
// there until the server restarts, when it is tried again (the model back, the checks done)
const passedOn = new Map();
export const pass = (store, id) => passedOn.set(store.domain, new Set([...(passedOn.get(store.domain) || []), id]));
export const skipped = (id, store, l = null) => !!store && (passedOn.get(store.domain)?.has(id) || (moduleOf(id)?.skip_when || []).some((k) => SKIP[k]?.(store, l)));

// the module to offer after `id`: its next, else the first in the flow not seen yet; null when all were seen.
// A module skipped on this store passes its turn to the one after it.
export function nextFor(l, id, store = null) {
  const seen = seenOf(l);
  if (id) seen.add(id);
  for (let after = moduleOf(id)?.next, n = 0; after && n < 6; after = moduleOf(after)?.next, n++) {
    if (!seen.has(after) && !skipped(after, store, l)) return after;
    if (!skipped(after, store, l)) break;
  }
  return ORDER.find((m) => !seen.has(m) && m !== "store" && !skipped(m, store, l)) || null;
}

// the line that offers module `id`: its question to the owner when it has one ("ask"), else its offer
export const offerLine = (id, asking = true) => pick((asking && moduleOf(id).ask?.question) || moduleOf(id).offer);
// the words of module `id` when it opens as the answer to its own question
export const answerLines = (id) => (moduleOf(id)?.ask?.answer ? fillLines(pick(moduleOf(id).ask.answer)) : null);
// why it matters, said on the way to module `id` (from the founder's facts, pitch/content/knowledge/facts.md), when it has one
export const whyLines = (id) => (moduleOf(id)?.why ? fillLines(pick(moduleOf(id).why)) : []);
export const introLines = (m, params) => fillLines(pick(m.intro), params);
// how it works, said in its own step after the demo (bank "how"), when it has one
export const howLines = (id) => (moduleOf(id)?.how ? fillLines(pick(moduleOf(id).how)) : []);

// What the visitor can tap now, beside writing. The chips answer what the chat just said, and never send the visitor
// round in a loop:
// - an answer to the question just asked first ("I know", bank "ask");
// - then where the visit can go from here: modules not seen yet, the ones that follow what was just shown first;
// - "the same again" (bank "again") only right after that module (`just`), never later;
// - then one or two of the questions owners ask at this stage, each once; the call only late, as an option.
// Each is { id } (a module) or { say }. `just`: the module shown with this answer, if any.
export function chipsFor(l, store, just = null) {
  const asked = new Set((l.messages || []).filter((m) => m.role === "me").map((m) => m.text));
  const ask = entry("ask");
  const fresh = (keys) => keys.map((k) => ask[k]).filter((a) => !asked.has(a.say));
  if (!store) return fresh(["none", "what", "price", "install"]).slice(0, FLOW.options);
  const seen = seenOf(l);
  // the modules that follow `from` in the flow (its next, that one's next...), not seen yet
  const after = (from) => {
    const out = [];
    for (let id = moduleOf(from)?.next; id && !out.includes(id) && out.length < 4; id = moduleOf(id)?.next) if (!seen.has(id)) out.push(id);
    return out;
  };
  const from = just || l.next;
  // right after a module, the next one is already offered in the note (its button): the chips give other ways
  const ahead = [...new Set([...after(from), ...ORDER.filter((m) => !seen.has(m) && m !== "store")])].filter((m) => !(just && m === l.next) && !skipped(m, store, l));
  const play = ahead.slice(0, FLOW.play_options).map((m) => ({ id: m, label: moduleOf(m).chip }));
  const again = just && moduleOf(just)?.again ? [{ id: just, label: moduleOf(just).again }] : [];
  // what was read from the store opens by itself: only what they chose to try counts
  const tried = [...seen].filter((m) => m !== "store").length;
  const late = tried >= FLOW.call_after || !ahead.length;
  // after a couple of demos: try leaving and coming back, to see it remembers
  const back = tried >= FLOW.come_back_after ? ["back"] : [];
  const questions = fresh(late ? ["price", "install", "call", ...back] : [...back, "price", "install"]);
  // asked how to install: the plugin's page in the Shopify App Store (pitch/content/knowledge/links.json)
  if (asked.has(ask.install.say)) questions.unshift({ url: content("knowledge/links.json").shopify_app, label: ask.app.label });
  // the owner was asked a question ("ask"): "I know" is an answer too
  const q = l.asked && moduleOf(l.asked)?.ask;
  const knew = q?.knew && !asked.has(q.knew.say) ? [q.knew] : [];
  return [...knew, ...play, ...again, ...questions].slice(0, FLOW.options);
}

// the bank as the agent sees it
export const forAgent = () => ORDER.map((id) => moduleOf(id)).map((m) => ({ id: m.id, name: m.name, shows: m.shows, control: m.control, use_when: m.use_when, next: m.next, ask_first: m.ask?.question?.[0] || null }));

// a module id as asked (older chats may still ask by a former name)
export const resolve = (id) => (BANK[id] ? id : FORMER[id] || id);
