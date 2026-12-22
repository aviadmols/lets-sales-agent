import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load, save, newId } from "./lib/store.js";
import { scanSite, runSearches, runSearch, normalizeUrl } from "./lib/scan.js";
import { planQueries, writeDraft, analyzeReply, lessonFromEdit } from "./lib/ai.js";
import { angleStats, pickAngle, winningExamples, activeLessons } from "./lib/learn.js";

const here = path.dirname(fileURLToPath(import.meta.url));
if (fs.existsSync(path.join(here, ".env"))) process.loadEnvFile(path.join(here, ".env"));

const PORT = Number(process.env.PORT) || 4477;
const PUBLIC = path.join(here, "public");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
const db = load();

class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const state = () => ({ ...db, stats: angleStats(db) });
const findStore = (id) => {
  const s = db.stores.find((x) => x.id === id);
  if (!s) throw new Problem("החנות לא נמצאה", 404);
  return s;
};
const usable = (s) => s.findings.filter((f) => f.verified && (f.status === "zero" || f.status === "missed"));
const wasContacted = (s) => Boolean(s.sent) || db.contacted.some((c) => c.domain === s.domain);

// Things in a draft that would turn a permission request into an advertisement,
// or make it weaker. Shown to the user as warnings, never auto-fixed.
function draftWarnings(body, findings) {
  const w = [];
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  if (words > 85) w.push(`המייל ארוך (${words} מילים). עדיף עד 75.`);
  if (/https?:\/\/|www\./i.test(body)) w.push("יש קישור בגוף המייל. בפנייה הראשונה עדיף בלי.");
  if (/₪|מחיר|הנחה|חינם|מבצע|ניסיון/.test(body)) w.push("יש מילה שמריחה מהצעה מסחרית (מחיר, הנחה, חינם). זה עלול להפוך את הפנייה לפרסומת.");
  if (body.includes("!")) w.push("יש סימן קריאה.");
  if (!findings.some((f) => body.includes(f.query))) w.push("השאילתה מהממצא לא מופיעה במייל.");
  return w;
}

async function scanStore(store) {
  const site = await scanSite(store.url);
  Object.assign(store, site, { email: store.email || site.email, emailSource: store.emailSource || site.emailSource });
  const plan = await planQueries(store);
  store.vertical = plan.vertical;
  store.summary = plan.summary;
  const results = await runSearches(store, plan.queries);
  store.findings = results.map((r) => ({ id: newId(), verified: false, ...r }));
  store.status = "scanned";
}

const routes = {
  "GET /api/state": () => state(),

  "POST /api/stores": async ({ body }) => {
    const { origin, domain } = normalizeUrl(body.url);
    let store = db.stores.find((s) => s.domain === domain);
    if (store) return { ...state(), openId: store.id, note: "החנות כבר ברשימה." };
    store = { id: newId(), url: origin, domain, name: domain, findings: [], status: "new", createdAt: new Date().toISOString() };
    await scanStore(store);
    db.stores.unshift(store);
    save();
    return { ...state(), openId: store.id };
  },

  "POST /api/stores/:id/rescan": async ({ id }) => {
    const store = findStore(id);
    if (store.sent) throw new Problem("כבר נשלחה פנייה לחנות הזו, אין טעם לסרוק מחדש.");
    await scanStore(store);
    store.draft = null;
    save();
    return state();
  },

  "POST /api/stores/:id/recheck": async ({ id, body }) => {
    const store = findStore(id);
    const f = store.findings.find((x) => x.id === body.findingId);
    if (!f) throw new Problem("הממצא לא נמצא", 404);
    Object.assign(f, await runSearch(store, f.query, f.expected_products), { verified: false });
    save();
    return state();
  },

  "PATCH /api/stores/:id": ({ id, body }) => {
    const store = findStore(id);
    for (const key of ["email", "contactName", "name"]) if (typeof body[key] === "string") store[key] = body[key].trim();
    if (body.verify) {
      const f = store.findings.find((x) => x.id === body.verify.findingId);
      if (f) f.verified = Boolean(body.verify.value);
    }
    save();
    return state();
  },

  "DELETE /api/stores/:id": ({ id }) => {
    findStore(id);
    db.stores = db.stores.filter((s) => s.id !== id);
    save();
    return state();
  },

  "POST /api/stores/:id/draft": async ({ id, body }) => {
    const store = findStore(id);
    if (wasContacted(store)) throw new Problem("לחנות הזו כבר נשלחה פנייה. החוק מתיר פנייה אחת בלבד, ולכן אין ניסוח נוסף.");
    const findings = usable(store).sort((a, b) => Number(b.status === "zero") - Number(a.status === "zero"));
    if (!findings.length) throw new Problem("אין ממצא מאומת. פתח את הקישור של ממצא, ודא בעצמך שהחיפוש באמת נכשל, וסמן אותו כמאומת.");
    const angle = body.angleId ? db.angles.find((a) => a.id === body.angleId) : pickAngle(db, store);
    if (!angle) throw new Problem("הזווית לא נמצאה", 404);
    const draft = await writeDraft({
      store,
      findings,
      angle,
      lessons: activeLessons(db),
      examples: winningExamples(db, store),
      settings: db.settings,
    });
    const body2 = `${draft.body.trim()}\n\n${db.settings.signature}`.trim();
    store.draft = {
      angleId: angle.id,
      subject: draft.subject.trim(),
      body: body2,
      aiBody: body2,
      rationale: draft.rationale,
      warnings: draftWarnings(draft.body, findings),
      createdAt: new Date().toISOString(),
    };
    store.status = "drafted";
    save();
    return state();
  },

  "POST /api/stores/:id/sent": ({ id, body }) => {
    const store = findStore(id);
    if (!store.draft) throw new Problem("אין טיוטה לסמן כנשלחה.");
    if (store.sent) throw new Problem("כבר סומן כנשלח.");
    const subject = String(body.subject || "").trim();
    const text = String(body.body || "").trim();
    if (!subject || !text) throw new Problem("חסר נושא או גוף.");
    store.sent = { subject, body: text, angleId: store.draft.angleId, at: new Date().toISOString() };
    store.status = "sent";
    db.contacted.push({ domain: store.domain, email: store.email, emailSource: store.emailSource, at: store.sent.at });
    save();
    // The sender's own edits are the cheapest signal of what they want.
    if (text !== store.draft.aiBody.trim()) {
      lessonFromEdit({ aiBody: store.draft.aiBody, finalBody: text })
        .then(({ lesson }) => {
          if (!lesson.trim()) return;
          db.lessons.push({ id: newId(), text: lesson.trim(), source: "edit", storeId: store.id, active: true, at: new Date().toISOString() });
          save();
        })
        .catch((e) => console.error("lesson from edit failed:", e.message));
    }
    return state();
  },

  "POST /api/stores/:id/reply": async ({ id, body }) => {
    const store = findStore(id);
    if (!store.sent) throw new Problem("עוד לא סומן שנשלח מייל לחנות הזו.");
    const text = String(body.text || "").trim();
    if (!text) throw new Problem("הדבק את התגובה.");
    const a = await analyzeReply({ store, replyText: text, findings: usable(store), settings: db.settings });
    store.reply = { text, at: new Date().toISOString(), summary: a.summary, nextSubject: a.next_subject, nextBody: a.next_body };
    store.outcome = a.outcome;
    store.status = "replied";
    if (a.lesson.trim()) {
      db.lessons.push({ id: newId(), text: a.lesson.trim(), source: "reply", storeId: store.id, active: true, at: store.reply.at });
    }
    save();
    return state();
  },

  "POST /api/stores/:id/noreply": ({ id }) => {
    const store = findStore(id);
    if (!store.sent) throw new Problem("עוד לא נשלח מייל.");
    store.outcome = "noreply";
    store.status = "closed";
    save();
    return state();
  },

  "POST /api/angles": ({ body }) => {
    const name = String(body.name || "").trim();
    const instruction = String(body.instruction || "").trim();
    if (!name || !instruction) throw new Problem("חסר שם או הנחיה.");
    db.angles.push({ id: newId(), name, instruction, active: true });
    save();
    return state();
  },

  "PATCH /api/angles/:id": ({ id, body }) => {
    const a = db.angles.find((x) => x.id === id);
    if (!a) throw new Problem("הזווית לא נמצאה", 404);
    if (typeof body.active === "boolean") a.active = body.active;
    if (typeof body.instruction === "string" && body.instruction.trim()) a.instruction = body.instruction.trim();
    save();
    return state();
  },

  "POST /api/lessons": ({ body }) => {
    const text = String(body.text || "").trim();
    if (!text) throw new Problem("הלקח ריק.");
    db.lessons.push({ id: newId(), text, source: "manual", active: true, at: new Date().toISOString() });
    save();
    return state();
  },

  "PATCH /api/lessons/:id": ({ id, body }) => {
    const l = db.lessons.find((x) => x.id === id);
    if (!l) throw new Problem("הלקח לא נמצא", 404);
    if (typeof body.active === "boolean") l.active = body.active;
    save();
    return state();
  },

  "DELETE /api/lessons/:id": ({ id }) => {
    db.lessons = db.lessons.filter((x) => x.id !== id);
    save();
    return state();
  },

  "PUT /api/settings": ({ body }) => {
    for (const key of Object.keys(db.settings)) if (typeof body[key] === "string") db.settings[key] = body[key].trim();
    save();
    return state();
  },
};

function match(method, pathname) {
  for (const key of Object.keys(routes)) {
    const [m, pattern] = key.split(" ");
    if (m !== method) continue;
    const a = pattern.split("/");
    const b = pathname.split("/");
    if (a.length !== b.length) continue;
    let id = null;
    if (a.every((part, i) => (part === ":id" ? ((id = decodeURIComponent(b[i])), true) : part === b[i]))) {
      return { handler: routes[key], id };
    }
  }
  return null;
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith("/api/")) {
    try {
      const found = match(req.method, url.pathname);
      if (!found) throw new Problem("לא נמצא", 404);
      const body = req.method === "GET" ? {} : await readJson(req);
      const out = await found.handler({ id: found.id, body });
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(out));
    } catch (e) {
      if (!(e instanceof Problem)) console.error(e);
      res.writeHead(e.status || 500, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: e.message || "שגיאה לא צפויה" }));
    }
    return;
  }
  const file = path.join(PUBLIC, url.pathname === "/" ? "index.html" : path.normalize(url.pathname));
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "content-type": `${TYPES[path.extname(file)] || "application/octet-stream"}; charset=utf-8` });
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => console.log(`הכלי רץ: http://localhost:${PORT}`));
