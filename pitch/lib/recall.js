// The memory bank: what the chat knows about this visitor for the whole conversation (and their next visits), so
// it never says something that contradicts it. Two kinds of memory, kept on the lead as l.memory:
// - facts the server knows for sure: which store is open and whether it is ours (the demo store) or theirs, that
//   they said they have no site, the store they gave before the demo;
// - notes the agent writes as it learns them (Claude's "remember": their niche, a worry, a no to the call...).
// And one place that makes the fixed lines true to it: on our demo store, "המוצרים שלך" is Plenty's products
// (pitch/content/chat/demo-words.json).

import { content, fill } from "./words.js";
import { chatContent } from "./language.js";

const NOTES_MOST = 30;

export function memoryOf(l) {
  l.memory ||= { onDemo: false, demoStore: null, ownStore: null, noSite: false, notes: [] };
  return l.memory;
}

// a store was opened for this visitor: ours (the demo) or theirs
export function noteStore(l, store, isDemo) {
  const m = memoryOf(l);
  m.onDemo = Boolean(isDemo);
  if (isDemo) m.demoStore = store.name;
  else m.ownStore = store.domain;
}

// they said they have no site (or no store yet)
export function noteNoSite(l) {
  memoryOf(l).noSite = true;
}

// what the agent asked to remember: short notes, new ones only
export function remember(l, notes) {
  const m = memoryOf(l);
  for (const n of notes || []) {
    const t = String(n).trim().slice(0, 200);
    if (t && !m.notes.some((x) => x.text === t)) m.notes.push({ text: t, at: new Date().toISOString() });
  }
  m.notes = m.notes.slice(-NOTES_MOST);
}

// the memory as the agent reads it each turn
export function memoryForAgent(l) {
  const m = memoryOf(l);
  return {
    store_open_is_our_demo_store: m.onDemo,
    demo_store_name: m.onDemo ? m.demoStore : null,
    their_own_store: m.ownStore,
    said_they_have_no_site: m.noSite,
    notes: m.notes.map((n) => n.text),
  };
}

// Lines said on our demo store speak of it as ours, not theirs (demo-words.json: their words → the demo's,
// longest first). On their own store the lines stay as they are.
export function forVisitor(l, lines) {
  const m = memoryOf(l);
  if (!m.onDemo) return lines;
  const words = chatContent("chat/demo-words.json").replace;
  const keys = Object.keys(words).sort((a, b) => b.length - a.length);
  return lines.map((s) => keys.reduce((t, k) => t.split(k).join(fill(words[k], { store: m.demoStore || "" })), String(s)));
}
