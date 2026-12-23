// A call with a founder, asked for in the chat: their name, when suits them, and how to reach them (a phone first, an
// email is fine too). One question at a time, each only while not known (a name from a personal link is known), each
// answer read off the visitor's next message. Kept on the visitor (l.call) and shown in the admin panel; nothing is
// sent anywhere from here. Its words: voice.json "call".
import { line } from "./words.js";

const PHONE = /\+?\d[\d\s\-().]{6,}\d/;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const isQuestion = (t) => /\?\s*$/.test(t);
// a first name, said alone: a few words, no digits, not a question
const asName = (t) => (t.length <= 30 && t.split(/\s+/).length <= 3 && !/\d/.test(t) && !isQuestion(t) ? t.replace(/[.!,]+$/, "") : null);

export const callOpen = (l) => !!l.call && !l.call.done && !l.call.dropped;

// the next thing still missing for the call
const missing = (l) => (!l.name ? "name" : !l.call.when ? "when" : !l.call.phone && !l.call.email ? "contact" : null);

// The visitor's message, while a call is being set or when they asked for one (turn.wants_call, from the chat's turn).
// Returns { reply } for the chat to say in place of the turn's own, or null when no call is being set.
export function callTurn(l, text, turn) {
  const t = text.trim();
  const starting = !callOpen(l) && turn.wants_call;
  if (!starting && !callOpen(l)) return null;
  if (!starting && new RegExp(line("call.cancel_match"), "i").test(t)) {
    l.call.dropped = new Date().toISOString();
    return { reply: line("call.cancelled") };
  }
  if (starting) l.call = { at: new Date().toISOString(), asked: null };
  const c = l.call;
  const phone = t.match(PHONE)?.[0];
  const email = t.match(EMAIL)?.[0];
  if (phone) c.phone = phone.trim();
  if (email) c.email = email;
  // the answer to the question asked last
  if (c.asked === "name" && !l.name) {
    const name = turn.visitor_name || asName(t);
    if (name) {
      l.name = name;
      l.nameSource = "chat";
    }
  }
  if (turn.call_when) c.when = turn.call_when;
  else if (c.asked === "when" && !c.when && !isQuestion(t) && !phone && !email) c.when = t;

  const next = missing(l);
  if (!next) {
    c.done = new Date().toISOString();
    c.asked = null;
    return { reply: line("call.done", { name: l.name, when: c.when, contact: c.phone || c.email }) };
  }
  // not answered (a question of theirs in between): their question gets its answer, then the same question again
  const again = !starting && c.asked === next;
  c.asked = next;
  // (its answer without a question of its own at the end: one question at a time)
  const answer = isQuestion(t) && turn.reply ? turn.reply.replace(/[^.!?\n]*\?\s*$/, "").trim() : "";
  if (again) return { reply: [answer, line(`call.again_${next}`, { name: l.name || "" })].filter(Boolean).join(" ") };
  return { reply: [starting ? line("call.start") : "", line(`call.ask_${next}`, { name: l.name || "" })].filter(Boolean).join(" ") };
}

// for the admin panel: what was asked for, or how far it got
export const callOf = (l) => (l.call ? { at: l.call.at, done: l.call.done || null, dropped: l.call.dropped || null, name: l.name || null, when: l.call.when || null, phone: l.call.phone || null, email: l.call.email || null } : null);
