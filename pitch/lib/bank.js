// The module bank (pitch/bank): every demo and dashboard screen the agent can show, as data. A module says what it
// shows, what the owner controls there, when to use it, what comes after it, and its words for when there is no
// model. The code only runs modules (serve.js RUNNERS by `runs`); adding a module is adding a file.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { entry, pick, fillLines } from "./words.js";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "../bank");
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));

export const FLOW = read("_flow.json");
export const BANK = Object.fromEntries(
  fs.readdirSync(DIR).filter((f) => f.endsWith(".json") && !f.startsWith("_")).map((f) => read(f)).map((m) => [m.id, m])
);
// the guided order of the visit
export const ORDER = Object.values(BANK).sort((a, b) => a.order - b.order).map((m) => m.id);
export const moduleOf = (id) => BANK[id] || null;

// older visits recorded the demos by their former names
const FORMER = { dashboard: "panel.home", visitors: "panel.shoppers" };
export const seenOf = (l) => new Set(l.shown.map((id) => FORMER[id] || id));

// the module to offer after `id`: its next, else the first in the flow not seen yet; null when all were seen
export function nextFor(l, id) {
  const seen = seenOf(l);
  if (id) seen.add(id);
  const after = moduleOf(id)?.next;
  if (after && !seen.has(after)) return after;
  return ORDER.find((m) => !seen.has(m) && m !== "store") || null;
}

// the line that offers module `id`, or the call once enough was seen
export const offerLine = (id) => pick(moduleOf(id).offer);
export const introLines = (m, params) => fillLines(pick(m.intro), params);

// What the visitor can tap now, beside writing: modules not seen yet, or the same ones again on something else, then
// the questions owners ask; a call only after FLOW.call_after modules. Each is { id } (a module) or { say }.
export function chipsFor(l, store) {
  const asked = new Set((l.messages || []).filter((m) => m.role === "me").map((m) => m.text));
  const ask = entry("ask");
  const fresh = (keys) => keys.map((k) => ask[k]).filter((a) => !asked.has(a.say));
  if (!store) return fresh(["none", "what", "price", "install"]).slice(0, FLOW.options);
  const seen = seenOf(l);
  const unseen = ORDER.filter((m) => !seen.has(m)).map((m) => ({ id: m, label: BANK[m].chip }));
  const again = ORDER.filter((m) => seen.has(m) && BANK[m].again).map((m) => ({ id: m, label: BANK[m].again }));
  const play = [...unseen, ...again].slice(0, FLOW.play_options);
  // what was read from the store opens by itself: only what they chose to try counts
  const late = [...seen].filter((m) => m !== "store").length >= FLOW.call_after;
  // after a couple of demos: try leaving and coming back, to see it remembers
  const tried = [...seen].filter((m) => m !== "store").length;
  const back = tried >= FLOW.come_back_after ? ["back"] : [];
  return [...play, ...fresh(late ? ["call", ...back, "price", "install", "what"] : [...back, "price", "install", "what"])].slice(0, FLOW.options);
}

// the bank as the agent sees it
export const forAgent = () => ORDER.map((id) => ({ id, name: BANK[id].name, shows: BANK[id].shows, control: BANK[id].control, use_when: BANK[id].use_when, next: BANK[id].next }));

// a module id as asked (older chats may still ask by a former name)
export const resolve = (id) => (BANK[id] ? id : FORMER[id] || id);
