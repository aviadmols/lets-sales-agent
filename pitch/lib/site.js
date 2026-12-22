// What the chat knows about Let's, and how its demos look, read from bylets.com itself:
// - the text of the home, pricing and FAQ pages (what Let's is, what it does, prices, questions);
// - the FAQ as question/answer pairs, so the chat answers from them even without Claude;
// - the site's demo-card rules (.story__cards, .orb__) taken out of its stylesheet, and its "doc" icon.
// Nothing is copied into this project: it is read when needed and kept in memory for a few hours.

const SITE = process.env.LETS_SITE || "https://bylets.com/he/";
const KEEP_MS = 6 * 60 * 60 * 1000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

let kept = null;
let reading = null;

async function page(url) {
  const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
}

const entities = (s) =>
  s.replace(/&#0?39;|&#8217;/g, "'").replace(/&quot;|&#8221;|&#8220;/g, '"').replace(/&amp;/g, "&").replace(/&nbsp;|&#160;/g, " ").replace(/&rarr;/g, "→");

// the page's words, one block per line, without navigation, scripts or the footer
function text(html) {
  let h = html;
  const main = h.indexOf("<main");
  if (main > 0) h = h.slice(main);
  const foot = h.indexOf("<footer");
  if (foot > 0) h = h.slice(0, foot);
  h = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, "");
  h = h.replace(/<(h[1-6]|p|li|button|summary|dt|dd|div|tr)[^>]*>/g, "\n").replace(/<[^>]+>/g, " ");
  return entities(h)
    .split("\n")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 1 && !/email.protected/.test(s))
    .join("\n");
}

// FAQ pairs: a <summary> (or heading) followed by its answer
function faq(html) {
  const pairs = [];
  for (const m of html.matchAll(/<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)) {
    const q = text(`<main>${m[1]}`).replace(/\n/g, " ").trim();
    const a = text(`<main>${m[2]}`).split("\n")[0] || "";
    if (q && a) pairs.push({ q, a });
  }
  return pairs;
}

// The top-level blocks of a stylesheet: rules and @-blocks, in order.
function blocks(css) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) {
      out.push(css.slice(start, i + 1).trim());
      start = i + 1;
    }
  }
  return out;
}
const DEMO = /\.story__cards|\.orb__(card|q|pick|caret)/;
const NOT_HERE = /\.hero--orb|\.look-light/;
function demoRule(rule) {
  const sel = rule.slice(0, rule.indexOf("{"));
  return DEMO.test(sel) && !NOT_HERE.test(sel);
}
// the site's demo cards' rules, with the @media they sit in, and the caret's blink
function demoCss(css) {
  const out = [];
  for (const b of blocks(css)) {
    if (/^@keyframes\s+caret\b/.test(b)) out.push(b);
    else if (/^@media/.test(b)) {
      const inner = b.slice(b.indexOf("{") + 1, -1);
      const kept = blocks(inner).filter(demoRule);
      if (kept.length) out.push(`${b.slice(0, b.indexOf("{"))}{${kept.join("")}}`);
    } else if (!b.startsWith("@") && demoRule(b)) out.push(b);
  }
  return out.join("\n");
}

async function readSite() {
  const home = await page(SITE);
  const [pricing, faqPage] = await Promise.all([page(new URL("pricing/", SITE).href), page(new URL("faq/", SITE).href)]);
  const cssUrl = home.match(/href=['"]([^'"]+bundle\.min\.css[^'"]*)['"]/)?.[1];
  const css = cssUrl ? await page(entities(cssUrl)) : "";
  const doc = home.match(/<symbol id="i-doc"[\s\S]*?<\/symbol>/)?.[0] || "";
  return {
    at: Date.now(),
    about: [text(home), text(pricing), text(faqPage)].join("\n\n").slice(0, 14000),
    faq: faq(faqPage).concat(faq(pricing)),
    css: demoCss(css),
    icons: doc,
  };
}

// The site as last read; read again after KEEP_MS. Never throws: without the site the chat still runs.
export async function letsSite() {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept;
  reading ??= readSite()
    .then((s) => (kept = s))
    .catch((e) => {
      console.error("bylets.com:", e.message);
      return kept || { at: 0, about: "", faq: [], css: "", icons: "" };
    })
    .finally(() => (reading = null));
  return reading;
}

const words = (s) => new Set(String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 1));
const STOP = new Set("זה זו את של על עם מה איך האם יש לי לך אני אתם אתה כמה גם רק לא כן או אם the a is".split(" "));

// how store owners ask the site's questions in their own words: what they typed → a piece of the FAQ question
const INTENTS = [
  [/מה זה|מה אתם עושים|מה זה עושה|לא הבנתי|אפליקציה או|מה זה לטס/, "מה זה Let"],
  [/תבנית|ערכת נושא|ישבר|יהרוס|ישנה לי|נוגע ל/, "התבנית"],
  [/התקנ|להתקין|מתכנת|איך מתחילים|לבד|כמה זמן לוק/, "איך מתחילים"],
  [/יקר|זול|הנחה|זה הרבה|הרבה כסף|לא מתאים לי/, "לא מתאים לחנות שלי"],
  [/יאט|מאט|כבד|מהירות|איטי/, "יאט את החנות"],
  [/פרטיות|מידע של הלקוחות|גדפר|gdpr/i, "הפרטיות"],
  [/עברית|שגיאות|שגיאת|יחיד|רבים|נרדפ|סמנטי|משמעות/, "איזה סוג חיפוש"],
  [/מאיפה.*תשוב|תשובות.*מאיפה|ממציא/, "מאיפה מגיעות התשובות"],
  [/פלטפורמ|ווקומרס|woo|וורדפרס|שופיפיי|shopify|wordpress/i, "פלטפורמות"],
  [/לבטל|ביטול|מבטלים/, "איך מבטלים"],
  [/ניסיון|חינם|לנסות/, "לא מתאים לחנות שלי"],
  [/מדבר עם מישהו|ווטסאפ|whatsapp|נציג/i, "לדבר עם מישהו"],
];

// The FAQ answer for a question: by the owner's usual wording first, else by the words they share
// (none under two shared words).
export function faqAnswer(site, question) {
  for (const [re, piece] of INTENTS) {
    if (!re.test(question)) continue;
    const pair = site.faq.find((p) => p.q.includes(piece));
    if (pair) return pair;
  }
  const q = [...words(question)].filter((w) => !STOP.has(w));
  let best = null;
  for (const pair of site.faq) {
    const have = words(pair.q);
    const n = q.filter((w) => have.has(w) || [...have].some((h) => h.length > 3 && (h.startsWith(w) || w.startsWith(h)))).length;
    if (n >= 2 && (!best || n > best.n)) best = { ...pair, n };
  }
  return best;
}
