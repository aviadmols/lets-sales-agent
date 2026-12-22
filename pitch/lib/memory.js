// What the chat remembers about each visitor: name, store, visits, what was shown, the conversation.
// One JSON file, local to the playground (pitch/data/leads.json).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const file = path.join(dir, "leads.json");
let db;

function load() {
  if (db) return db;
  try {
    db = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    db = { leads: {}, stores: {} };
  }
  return db;
}

export function save() {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(db, null, 1));
  fs.renameSync(file + ".tmp", file);
}

export function newVisitorId() {
  return randomUUID();
}

export function lead(visitorId) {
  const d = load();
  d.leads[visitorId] ??= { id: visitorId, name: null, nameSource: null, storeDomain: null, visits: [], shown: [], messages: [] };
  return d.leads[visitorId];
}

// a visitor already known, never made here (an id the server never gave stays unknown)
export const knownLead = (visitorId) => (visitorId ? load().leads[visitorId] || null : null);

export function allLeads() {
  return Object.values(load().leads);
}

export function forget(visitorId) {
  delete load().leads[visitorId];
  save();
}

// a store is read once and kept, so a returning visitor does not wait again
export function storeFor(domain) {
  return load().stores[domain] || null;
}

export function keepStore(store) {
  load().stores[store.domain] = store;
  save();
}

export function addMessage(l, role, text, extra = {}) {
  l.messages.push({ role, text, at: new Date().toISOString(), ...extra });
  if (l.messages.length > 200) l.messages.splice(0, l.messages.length - 200);
}
