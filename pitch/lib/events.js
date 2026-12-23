// What a visitor did in a visit, beside what was said: the chat sends its actions (opened, closed, tapped, left, an
// error it showed, a click inside a demo), and the server adds how long each answer took and whether it failed.
// Kept on the lead, inside the visit it happened in (memory.js); the admin panel reads them (admin.js).

import { allLeads, save } from "./memory.js";

const PER_VISIT = 400;
// what the chat may send, and the fields each keeps (short strings only)
const CLIENT = {
  open: [], close: [], hide: [], show: [], leave: [], nudge: [],
  tap: ["label", "kind", "id"],
  demo: ["action", "module"],
  error: ["message", "where"],
};
// the server's answers worth timing
export const TIMED = new Set(["POST /api/store", "GET /api/module", "POST /api/say", "POST /api/photo", "GET /api/similar"]);

const known = (vid) => (vid ? allLeads().find((l) => l.id === vid) || null : null);
const clip = (v, n = 160) => (v == null ? null : String(v).slice(0, n));

function add(l, e) {
  const v = l.visits.at(-1);
  if (!v) return;
  v.events ??= [];
  v.events.push({ at: new Date().toISOString(), ...e });
  if (v.events.length > PER_VISIT) v.events.splice(0, v.events.length - PER_VISIT);
}

// one action from the chat (POST /api/event, also by sendBeacon); unknown visitors and types are ignored
export function clientEvent(body) {
  const l = known(clip(body?.vid, 64));
  const fields = CLIENT[body?.type];
  if (!l || !fields) return { ok: false };
  const e = { type: body.type };
  for (const f of fields) if (body[f] != null) e[f] = clip(body[f]);
  add(l, e);
  save();
  return { ok: true };
}

// one answer of the server: what was asked, how long it took, and the error when it failed
export function served(key, { q = {}, body = {} }, ms, error) {
  if (!TIMED.has(key)) return;
  const l = known(clip(body.vid || q.vid, 64));
  if (!l) return;
  const e = { type: "served", route: key.split(" /api/")[1], ms: Math.round(ms) };
  if (q.id) e.module = clip(q.id, 60);
  if (key === "POST /api/store" && body.url) e.url = clip(body.url, 120);
  if (error) e.error = clip(error, 200);
  add(l, e);
  save();
}
