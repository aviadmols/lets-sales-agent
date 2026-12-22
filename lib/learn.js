// Learning from outcomes. Each sent email carries the angle it used; each reply
// (or silence) is an outcome. Angles are picked by Thompson sampling, so a new or
// barely-tried angle still gets chances while proven ones are used more often.

const ENGAGED = { yes: 1, question: 0.5, later: 0.5 };
const MIN_SEGMENT = 8;

function emptyRow() {
  return { sent: 0, pending: 0, yes: 0, question: 0, later: 0, no: 0, angry: 0, noreply: 0, other: 0 };
}

export function angleStats(db, platform = null) {
  const rows = Object.fromEntries(db.angles.map((a) => [a.id, emptyRow()]));
  for (const s of db.stores) {
    if (!s.sent || !rows[s.sent.angleId]) continue;
    if (platform && s.platform !== platform) continue;
    const row = rows[s.sent.angleId];
    row.sent++;
    if (!s.outcome) row.pending++;
    else row[s.outcome in row ? s.outcome : "other"]++;
  }
  return rows;
}

function randn() {
  let u = 0;
  let v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function gamma(k) {
  if (k < 1) return gamma(k + 1) * Math.pow(Math.random(), 1 / k);
  const d = k - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x;
    let v;
    do {
      x = randn();
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = Math.random();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

function beta(a, b) {
  const x = gamma(a);
  return x / (x + gamma(b));
}

export function pickAngle(db, store) {
  const active = db.angles.filter((a) => a.active);
  if (!active.length) throw new Error("אין זווית פעילה. הפעל לפחות אחת בלשונית הלמידה.");
  let stats = angleStats(db, store.platform);
  const resolved = Object.values(stats).reduce((n, r) => n + r.sent - r.pending, 0);
  if (resolved < MIN_SEGMENT) stats = angleStats(db);
  let best = active[0];
  let bestScore = -1;
  for (const a of active) {
    const r = stats[a.id];
    const wins = r.yes * ENGAGED.yes + r.question * ENGAGED.question + r.later * ENGAGED.later;
    const losses = r.no + r.angry + r.noreply + r.other;
    const score = beta(1 + wins, 1 + losses);
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return best;
}

// Emails that got a "yes", closest stores first, as examples for the next draft.
export function winningExamples(db, store, max = 3) {
  return db.stores
    .filter((s) => s.id !== store.id && s.sent && s.outcome === "yes")
    .sort(
      (a, b) =>
        Number(b.platform === store.platform) +
        Number(b.vertical === store.vertical) -
        Number(a.platform === store.platform) -
        Number(a.vertical === store.vertical),
    )
    .slice(0, max)
    .map((s) => ({ store: s.name, vertical: s.vertical, subject: s.sent.subject, body: s.sent.body }));
}

export function activeLessons(db, max = 20) {
  return db.lessons
    .filter((l) => l.active)
    .slice(-max)
    .map((l) => l.text);
}
