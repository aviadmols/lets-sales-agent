const app = document.getElementById("app");
const toastEl = document.getElementById("toast");
let db = null;
let tab = "stores";
let openId = null;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const val = (id) => document.getElementById(id)?.value ?? "";

const STATUS = { new: "חדשה", scanned: "נסרקה", drafted: "יש טיוטה", sent: "נשלח, ממתין", replied: "התקבלה תגובה", closed: "נסגר" };
const OUTCOME = { yes: "כן", question: "שאלה", later: "אחר כך", no: "לא", angry: "כועס", other: "אחר", noreply: "אין תשובה" };
const PLATFORM = { shopify: "Shopify", woocommerce: "WooCommerce", unknown: "לא זוהתה" };
const RESULT = { zero: "אפס תוצאות", missed: "המוצר לא בתוצאות", ok: "תקין", unknown: "לא ודאי" };
const TYPE = { synonym: "מילה נרדפת", typo: "שגיאת הקלדה", inflection: "הטיה / תחילית", spelling: "כתיב", translit: "עברית / אנגלית", natural: "ביטוי טבעי" };
const SOURCE = { reply: "מתגובה", edit: "מעריכה שלך", manual: "ידני" };

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (toastEl.hidden = true), 6000);
}

async function api(method, path, body, waitMsg) {
  app.classList.add("busy");
  if (waitMsg) toast(waitMsg);
  try {
    const res = await fetch(path, {
      method,
      headers: { "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "שגיאה");
    db = data;
    if (data.openId) openId = data.openId;
    if (waitMsg) toastEl.hidden = true;
    if (data.note) toast(data.note);
    render();
    return true;
  } catch (e) {
    toast(e.message);
    return false;
  } finally {
    app.classList.remove("busy");
  }
}

function gmailUrl(to, subject, body) {
  const p = new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body });
  return "https://mail.google.com/mail/?" + p.toString();
}

/* ---------- stores ---------- */

function storesView() {
  const list = db.stores
    .map(
      (s) => `<li data-act="open" data-id="${s.id}" class="${s.id === openId ? "is-open" : ""}">
        <strong>${esc(s.name)}</strong>
        <span class="muted">${esc(s.domain)} · ${STATUS[s.status] || ""}${s.outcome ? " · " + OUTCOME[s.outcome] : ""}</span>
      </li>`,
    )
    .join("");
  const store = db.stores.find((s) => s.id === openId);
  return `<div class="layout">
    <aside>
      <label>כתובת החנות
        <input type="text" id="new-url" placeholder="example.co.il" dir="ltr">
      </label>
      <button class="btn is-primary" data-act="scan">סרוק חנות</button>
      <ul class="store-list">${list || '<li class="muted">עוד לא נסרקה חנות.</li>'}</ul>
    </aside>
    <section>${store ? storeView(store) : '<h2>בחר חנות, או <b>סרוק חדשה</b></h2><p class="muted">הכלי קורא את הקטלוג, מריץ חיפושים אמיתיים באתר, ומנסח פנייה אחת שמבוססת על מה שמצא.</p>'}</section>
  </div>`;
}

function storeView(s) {
  const count = s.productCount == null ? "לא ידוע" : s.productCount + (s.productCountIsMinimum ? "+" : "");
  const verified = s.findings.filter((f) => f.verified && (f.status === "zero" || f.status === "missed")).length;
  return `<h2><span>${esc(s.name)}</span></h2>
    <p class="muted">${esc(s.summary || "")}</p>
    <dl class="facts">
      <div><dt>פלטפורמה</dt><dd>${PLATFORM[s.platform] || "?"}</dd></div>
      <div><dt>מוצרים</dt><dd>${count}</dd></div>
      <div><dt>חיפוש מותקן</dt><dd>${esc(s.searchApp || "ברירת מחדל")}</dd></div>
      <div><dt>תחום</dt><dd>${esc(s.vertical || "?")}</dd></div>
    </dl>
    <div class="row">
      <label class="grow">שם פרטי של איש הקשר
        <input type="text" id="contact" value="${esc(s.contactName || "")}">
      </label>
      <label class="grow">מייל
        <input type="email" id="email" dir="ltr" value="${esc(s.email || "")}">
      </label>
      <label><button class="btn is-small" data-act="save-contact">שמור</button></label>
    </div>
    ${s.emailSource ? `<p class="muted">מקור הכתובת: <span dir="ltr">${esc(s.emailSource)}</span></p>` : ""}

    <h3>חיפושים שהורצו באתר</h3>
    <p class="muted">הכלי ספר תוצאות אוטומטית, וזה לא תמיד מדויק. פתח כל ממצא, ודא בעיניים שהחיפוש באמת נכשל, ורק אז סמן אותו. רק ממצא מסומן נכנס למייל.</p>
    <table>
      <thead><tr><th>שאילתה</th><th>תוצאה</th><th>היה צריך להופיע</th><th class="num">מאומת</th></tr></thead>
      <tbody>${s.findings.map((f) => findingRow(s, f)).join("")}</tbody>
    </table>
    ${s.sent ? "" : `<div class="actions"><button class="btn is-small" data-act="rescan">סרוק מחדש</button></div>`}

    ${s.sent ? sentView(s) : draftView(s, verified)}
    <div class="actions"><button class="link muted" data-act="delete">מחק חנות מהרשימה</button></div>`;
}

function findingRow(s, f) {
  const bad = f.status === "zero" || f.status === "missed";
  const cls = bad ? "is-bad" : f.status === "ok" ? "is-good" : "";
  return `<tr>
    <td><span class="query">${esc(f.query)}</span><br><span class="muted">${TYPE[f.type] || ""} · ${esc(f.why || "")}</span></td>
    <td><span class="tag ${cls}">${RESULT[f.status]}</span>${f.count ? `<br><span class="muted">כ-${f.count} מוצרים בעמוד</span>` : ""}
      <br><a class="muted" href="${esc(f.url)}" target="_blank" rel="noopener">בדוק באתר</a>
      ${s.sent ? "" : `· <button class="link muted" data-act="recheck" data-f="${f.id}">הרץ שוב</button>`}</td>
    <td class="muted">${(f.expected_products || []).slice(0, 3).map(esc).join("<br>") || "לא צוין"}</td>
    <td class="num">${bad ? `<input type="checkbox" data-act="verify" data-f="${f.id}" ${f.verified ? "checked" : ""} ${s.sent ? "disabled" : ""}>` : ""}</td>
  </tr>`;
}

function draftView(s, verified) {
  const angles = db.angles
    .filter((a) => a.active)
    .map((a) => `<option value="${a.id}">${esc(a.name)}</option>`)
    .join("");
  const controls = `<div class="row">
      <label class="grow">זווית פתיחה
        <select id="angle"><option value="">בחירה אוטומטית לפי מה שעבד</option>${angles}</select>
      </label>
      <label><button class="btn is-primary" data-act="draft" ${verified ? "" : "disabled"}>${s.draft ? "נסח מחדש" : "נסח מייל"}</button></label>
    </div>
    ${verified ? "" : '<p class="muted">סמן לפחות ממצא אחד כמאומת כדי לנסח.</p>'}`;
  if (!s.draft) return `<h3>המייל</h3>${controls}`;
  const d = s.draft;
  const angle = db.angles.find((a) => a.id === d.angleId);
  return `<h3>המייל</h3>${controls}
    <div class="draft">
      <p class="muted">זווית: ${esc(angle?.name || "")} · ${esc(d.rationale || "")}</p>
      ${d.warnings?.length ? `<div class="note is-warn"><ul>${d.warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>` : ""}
      <label>נושא<input type="text" id="subject" value="${esc(d.subject)}"></label>
      <label>גוף<textarea id="body">${esc(d.body)}</textarea></label>
      <p class="muted" id="wc"></p>
      <div class="actions">
        <button class="btn is-primary" data-act="gmail" ${s.email ? "" : "disabled"}>פתח כטיוטה ב-Gmail</button>
        <button class="btn" data-act="sent">סימנתי שנשלח</button>
      </div>
      ${s.email ? "" : '<p class="muted">חסרה כתובת מייל לחנות.</p>'}
      <p class="muted">אחרי שתסמן שנשלח, אי אפשר לנסח לחנות הזו פנייה נוספת. מה ששינית בטקסט נלמד לקראת הטיוטות הבאות.</p>
    </div>`;
}

function sentView(s) {
  const when = new Date(s.sent.at).toLocaleDateString("he-IL");
  let html = `<h3>נשלח ב-${when}</h3>
    <div class="draft"><p><strong>${esc(s.sent.subject)}</strong></p><p style="white-space:pre-wrap">${esc(s.sent.body)}</p></div>`;
  if (s.reply) {
    html += `<h3>התגובה: ${OUTCOME[s.outcome] || ""}</h3>
      <p>${esc(s.reply.summary)}</p>
      <div class="note" style="white-space:pre-wrap">${esc(s.reply.text)}</div>`;
    if (s.reply.nextBody) {
      html += `<h3>ההודעה הבאה, להצעה</h3>
        <div class="draft">
          <label>נושא<input type="text" id="next-subject" value="${esc(s.reply.nextSubject)}"></label>
          <label>גוף<textarea id="next-body">${esc(s.reply.nextBody)}</textarea></label>
          <div class="actions"><button class="btn is-primary" data-act="gmail-next" ${s.email ? "" : "disabled"}>פתח כטיוטה ב-Gmail</button></div>
          <p class="muted">עדיף להשיב בתוך השרשור המקורי ב-Gmail ולהדביק לשם את הטקסט. קרא אותו לפני שליחה.</p>
        </div>`;
    }
  } else if (s.outcome === "noreply") {
    html += `<p class="muted">סומן שלא התקבלה תשובה.</p>`;
  } else {
    html += `<h3>הדבק את התגובה</h3>
      <label>מה בעל החנות ענה<textarea id="reply" rows="6"></textarea></label>
      <div class="actions">
        <button class="btn is-primary" data-act="reply">נתח תגובה</button>
        <button class="btn" data-act="noreply">לא התקבלה תשובה</button>
      </div>`;
  }
  return html;
}

/* ---------- learning ---------- */

function learnView() {
  const totals = Object.values(db.stats).reduce((t, r) => ({ sent: t.sent + r.sent, yes: t.yes + r.yes }), { sent: 0, yes: 0 });
  const rows = db.angles
    .map((a) => {
      const r = db.stats[a.id];
      const done = r.sent - r.pending;
      return `<tr>
        <td><strong>${esc(a.name)}</strong><br><span class="muted">${esc(a.instruction)}</span></td>
        <td class="num">${r.sent}</td><td class="num">${r.yes}</td><td class="num">${r.question + r.later}</td>
        <td class="num">${r.no + r.angry}</td><td class="num">${r.noreply}</td>
        <td class="num">${done ? Math.round((r.yes / done) * 100) + "%" : "-"}</td>
        <td class="num"><input type="checkbox" data-act="angle-toggle" data-id="${a.id}" ${a.active ? "checked" : ""}></td>
      </tr>`;
    })
    .join("");
  const lessons = db.lessons
    .slice()
    .reverse()
    .map(
      (l) => `<tr>
        <td>${esc(l.text)}<br><span class="muted">${SOURCE[l.source] || ""} · ${new Date(l.at).toLocaleDateString("he-IL")}</span></td>
        <td class="num"><input type="checkbox" data-act="lesson-toggle" data-id="${l.id}" ${l.active ? "checked" : ""}></td>
        <td class="num"><button class="link muted" data-act="lesson-delete" data-id="${l.id}">מחק</button></td>
      </tr>`,
    )
    .join("");
  return `<div class="row" style="align-items:flex-start;gap:64px">
      <div><div class="big-number">${totals.sent}</div><p class="eyebrow">פניות נשלחו</p></div>
      <div><div class="big-number">${totals.yes}</div><p class="eyebrow">ענו כן</p></div>
    </div>
    <h3>זוויות פתיחה</h3>
    <p class="muted">הכלי בוחר זווית לפי התוצאות עד עכשיו, ועדיין נותן סיכוי לזוויות שנוסו מעט. עם עשרות פניות בלבד ההבדלים בין הזוויות אינם מובהקים, אז קרא את המספרים ככיוון ולא כהוכחה.</p>
    <table>
      <thead><tr><th>זווית</th><th class="num">נשלחו</th><th class="num">כן</th><th class="num">התעניינו</th><th class="num">לא</th><th class="num">שתיקה</th><th class="num">כן מתוך שנסגרו</th><th class="num">פעילה</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="row" style="margin-block-start:24px">
      <label class="grow">שם לזווית חדשה<input type="text" id="angle-name"></label>
      <label class="grow">איך לפתוח את המייל<input type="text" id="angle-inst"></label>
      <label><button class="btn is-small" data-act="angle-add">הוסף זווית</button></label>
    </div>
    <h3>לקחים</h3>
    <p class="muted">לקחים נכתבים אוטומטית מתגובות שהדבקת ומהשינויים שעשית בטיוטות. כל לקח פעיל נכנס לניסוח של המיילים הבאים, אז מחק או כבה מה שלא נכון בעיניך.</p>
    <table>
      <thead><tr><th>לקח</th><th class="num">פעיל</th><th></th></tr></thead>
      <tbody>${lessons || '<tr><td class="muted" colspan="3">עדיין אין לקחים.</td></tr>'}</tbody>
    </table>
    <div class="row" style="margin-block-start:24px">
      <label class="grow">הוסף לקח משלך<input type="text" id="lesson-text" placeholder="למשל: לא לפתוח בשאלה"></label>
      <label><button class="btn is-small" data-act="lesson-add">הוסף</button></label>
    </div>`;
}

/* ---------- settings ---------- */

function settingsView() {
  const s = db.settings;
  return `<h2>מי <b>שולח</b></h2>
    <div class="row">
      <label class="grow">שם פרטי<input type="text" id="set-senderName" value="${esc(s.senderName)}"></label>
      <label class="grow">שם החברה<input type="text" id="set-company" value="${esc(s.company)}"></label>
    </div>
    <label>שורת הזדהות במייל הראשון (מי אתם, בלי יתרונות ובלי הבטחות)
      <input type="text" id="set-descriptor" value="${esc(s.descriptor)}"></label>
    <label>חתימה<textarea id="set-signature" rows="3">${esc(s.signature)}</textarea></label>
    <label>כתובת העסק (נכנסת למייל השני, שמסומן כפרסומת)
      <input type="text" id="set-address" value="${esc(s.address)}"></label>
    <label>מה LET's Search עושה (המקור היחיד לתיאור המוצר במייל השני; מה שלא כתוב כאן לא ייכתב)
      <textarea id="set-productDescription" rows="6">${esc(s.productDescription)}</textarea></label>
    <div class="actions"><button class="btn is-primary" data-act="settings-save">שמור</button></div>`;
}

/* ---------- render + events ---------- */

function render() {
  if (!db) return;
  app.innerHTML = tab === "stores" ? storesView() : tab === "learn" ? learnView() : settingsView();
  countWords();
}

function countWords() {
  const el = document.getElementById("wc");
  const body = document.getElementById("body");
  if (el && body) el.textContent = `${body.value.trim().split(/\s+/).filter(Boolean).length} מילים, כולל החתימה`;
}

document.getElementById("tabs").addEventListener("click", (e) => {
  const t = e.target.dataset.tab;
  if (!t) return;
  tab = t;
  for (const b of e.currentTarget.children) b.classList.toggle("is-active", b.dataset.tab === t);
  render();
});

app.addEventListener("input", (e) => e.target.id === "body" && countWords());

app.addEventListener("change", (e) => {
  const { act, f, id } = e.target.dataset;
  if (act === "verify") api("PATCH", `/api/stores/${openId}`, { verify: { findingId: f, value: e.target.checked } });
  if (act === "angle-toggle") api("PATCH", `/api/angles/${id}`, { active: e.target.checked });
  if (act === "lesson-toggle") api("PATCH", `/api/lessons/${id}`, { active: e.target.checked });
});

app.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.tagName === "INPUT") return;
  const { act, id, f } = el.dataset;
  const store = db.stores.find((s) => s.id === openId);
  const base = `/api/stores/${openId}`;
  switch (act) {
    case "open":
      openId = id;
      render();
      break;
    case "scan":
      if (val("new-url").trim()) await api("POST", "/api/stores", { url: val("new-url") }, "סורק את החנות ומריץ חיפושים. זה לוקח כדקה.");
      break;
    case "rescan":
      await api("POST", `${base}/rescan`, {}, "סורק מחדש. זה לוקח כדקה.");
      break;
    case "recheck":
      await api("POST", `${base}/recheck`, { findingId: f });
      break;
    case "save-contact":
      if (await api("PATCH", base, { contactName: val("contact"), email: val("email") })) toast("נשמר");
      break;
    case "draft":
      await api("POST", `${base}/draft`, { angleId: val("angle") || undefined }, "מנסח מייל לחנות הזו.");
      break;
    case "gmail":
      window.open(gmailUrl(store.email, val("subject"), val("body")), "_blank", "noopener");
      break;
    case "gmail-next":
      window.open(gmailUrl(store.email, val("next-subject"), val("next-body")), "_blank", "noopener");
      break;
    case "sent":
      if (confirm("לסמן שהמייל נשלח? אחרי זה אי אפשר לנסח לחנות הזו פנייה נוספת."))
        await api("POST", `${base}/sent`, { subject: val("subject"), body: val("body") });
      break;
    case "reply":
      await api("POST", `${base}/reply`, { text: val("reply") }, "קורא את התגובה ומנסח המשך.");
      break;
    case "noreply":
      await api("POST", `${base}/noreply`, {});
      break;
    case "delete":
      if (confirm("למחוק את החנות מהרשימה?")) {
        await api("DELETE", base);
        openId = null;
        render();
      }
      break;
    case "angle-add":
      await api("POST", "/api/angles", { name: val("angle-name"), instruction: val("angle-inst") });
      break;
    case "lesson-add":
      await api("POST", "/api/lessons", { text: val("lesson-text") });
      break;
    case "lesson-delete":
      await api("DELETE", `/api/lessons/${id}`);
      break;
    case "settings-save": {
      const body = {};
      for (const key of Object.keys(db.settings)) body[key] = val("set-" + key);
      if (await api("PUT", "/api/settings", body)) toast("נשמר");
      break;
    }
  }
});

api("GET", "/api/state");
