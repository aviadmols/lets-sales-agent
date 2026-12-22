// The admin panel's data: every visitor the chat met, their visits (who came back), what they saw and the whole
// conversation, from the chat's memory (memory.js). Read only. The page is public/admin/, its words
// content/admin.json; on a server it opens only with PITCH_ADMIN_KEY (serve.js).

import { allLeads, storeFor } from "./memory.js";
import { seenOf, moduleOf } from "./bank.js";

const last = (l) => l.messages.at(-1)?.at || l.visits.at(-1)?.at || null;

// one line per visitor, the latest first, and the totals over them
export function adminList() {
  const leads = allLeads().filter((l) => l.visits.length || l.messages.length);
  const rows = leads
    .map((l) => ({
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
    }))
    .sort((a, b) => String(b.last).localeCompare(String(a.last)));
  const day = Date.now() - 864e5;
  return {
    totals: {
      visitors: rows.length,
      returning: rows.filter((r) => r.visits > 1).length,
      talked: rows.filter((r) => r.said > 0).length,
      withStore: rows.filter((r) => r.store).length,
      today: rows.filter((r) => Date.parse(r.last) > day).length,
    },
    rows,
  };
}

// one visitor: each visit with what was said in it, and the modules they saw
export function adminLead(id) {
  const l = allLeads().find((x) => x.id === id);
  if (!l) return null;
  const starts = l.visits.map((v) => Date.parse(v.at));
  const visits = l.visits.map((v, i) => ({ at: v.at, how: v.how, n: i + 1, messages: [] }));
  const early = { at: null, how: null, n: 0, messages: [] };
  for (const m of l.messages) {
    const t = Date.parse(m.at);
    let i = -1;
    for (let k = 0; k < starts.length; k++) if (starts[k] <= t + 1000) i = k;
    const into = (i >= 0 ? visits[i] : early).messages;
    // the module a line opened, named once (all of its lines carry it)
    const opened = m.kind === "module" && m.module && into.at(-1)?.moduleId !== m.module;
    into.push({ role: m.role, text: m.text, at: m.at, moduleId: m.module || null, module: opened ? moduleOf(m.module)?.name || m.module : null, by: m.by || null, kind: m.kind || null });
  }
  return {
    id: l.id,
    name: l.name,
    nameSource: l.nameSource,
    store: l.storeDomain,
    storeName: (l.storeDomain && storeFor(l.storeDomain)?.name) || null,
    seen: [...seenOf(l)].map((id) => ({ id, name: moduleOf(id)?.name || id })),
    visits: early.messages.length ? [early, ...visits] : visits,
  };
}
