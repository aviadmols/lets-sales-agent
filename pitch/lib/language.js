// The two languages of a visit, decided here and nowhere else:
// - the screens' (the store's): the demo screens are drawn in the store's own language, as LETS draws its search window
//   and its panel for it. LETS speaks Hebrew and English (the drawer's WORDS he/en, every module's lang/he and lang/en):
//   a store in any other language sees English. Decided once per store (langOf, kept as store.lang); a screen is built
//   inside inLang(), so every word it reads (LETS's lang files through lang.js and lets.js, the demo's own through
//   screenContent) is in that language.
// - the chat's (the visitor's): what the chat says, Hebrew unless the visitor opened it in English (?lang=en, kept on
//   the visitor as l.lang). A request runs inside inChat(), and every line the chat says (chatContent: voice.json, the
//   intents, the bank's talk) is in that language.
// The words of either are the Hebrew file with its <file>.<lang>.json over it (languageContent).

import { AsyncLocalStorage } from "node:async_hooks";
import { content } from "./words.js";

export const SCREEN_LANGS = ["he", "en"];
const FALLBACK = "en";
// a store whose product names are at least this share Hebrew letters is a Hebrew store (Hebrew stores name brands
// in Latin letters: "Myco Joy מיקו ג'וי")
const HEBREW_SHARE = 0.25;
const PAGE_WAIT_MS = 5000;

const known = (lang) => {
  const l = String(lang || "").toLowerCase().slice(0, 2);
  if (!l) return null;
  return l === "he" || l === "iw" ? "he" : SCREEN_LANGS.includes(l) ? l : FALLBACK;
};

// the language the store's own home page declares (<html lang="he-IL">), as its theme sets it from the shop's locale
export async function readLang(origin) {
  try {
    const res = await fetch(origin, { redirect: "follow", headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(PAGE_WAIT_MS) });
    const head = (await res.text()).slice(0, 4000);
    return known(head.match(/<html[^>]*\slang=["']?([a-zA-Z-]+)/i)?.[1]);
  } catch {
    return null;
  }
}

// without the page's word (a store read before, or a page that says nothing): the store's own product names
function fromText(store) {
  if (store.hebrew === false) return "en";
  const text = (store.products || []).slice(0, 80).map((p) => p.title).join(" ") || store.name || "";
  const he = (text.match(/[\u0590-\u05FF]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  if (!he && !latin) return store.hebrew ? "he" : FALLBACK;
  return he / (he + latin) >= HEBREW_SHARE ? "he" : "en";
}

export function langOf(store) {
  if (!store) return "he";
  if (!SCREEN_LANGS.includes(store.lang)) store.lang = fromText(store);
  return store.lang;
}

export const dirOf = (lang) => (lang === "he" ? "rtl" : "ltr");

const now = new AsyncLocalStorage();
const cash = new AsyncLocalStorage();
// build a screen in the store's language and currency: everything read inside fn (and what it awaits) is in them
export const inLang = (store, fn) => now.run(langOf(store), () => cash.run(store?.currency || null, fn));

// a price as the store shows it: its own currency (catalog.js readCurrency), whole numbers. ₪ before the number, as
// Israeli stores write it; a store whose currency is unknown yet: ₪ on a Hebrew screen, the bare number otherwise.
export function money(n) {
  if (n == null) return "";
  const currency = cash.getStore() || (now.getStore() === "en" ? null : "ILS");
  if (currency === "ILS") return "₪" + Math.round(n).toLocaleString("en-US");
  if (!currency) return Math.round(n).toLocaleString("en-US");
  try {
    return new Intl.NumberFormat(now.getStore() === "he" ? "he-IL" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return Math.round(n).toLocaleString("en-US") + " " + currency;
  }
}
export const screenLang = () => now.getStore() || "he";
export const screenDir = () => dirOf(screenLang());
// the screen's language for the page that draws it: its lang and dir attributes
export const screenMeta = () => ({ lang: screenLang(), dir: screenDir() });

// ---------------------------------------------------------------- the chat's language (the visitor's)
export const CHAT_LANGS = ["he", "en"];
export const chatLangOf = (asked) => (CHAT_LANGS.includes(String(asked || "").toLowerCase()) ? String(asked).toLowerCase() : null);
const chat = new AsyncLocalStorage();
export const inChat = (lang, fn) => chat.run(chatLangOf(lang) || "he", fn);
export const chatLang = () => chat.getStore() || "he";
export const chatDir = () => dirOf(chatLang());

// ---------------------------------------------------------------- the words of a language
// pitch/content/<file> is Hebrew; <file>.<lang>.json over it says it in another language (an object's keys one by one,
// a list as a whole).
const merged = new Map();
function over(base, top) {
  if (top == null) return base;
  if (Array.isArray(top) || typeof top !== "object" || typeof base !== "object" || base == null || Array.isArray(base)) return top;
  const out = { ...base };
  for (const k of Object.keys(top)) out[k] = over(base[k], top[k]);
  return out;
}
export function languageContent(file, lang) {
  if (lang === "he") return content(file);
  const key = `${lang}:${file}`;
  if (!merged.has(key)) {
    let top = null;
    try {
      top = content(file.replace(/\.json$/, `.${lang}.json`));
    } catch {
      /* no overlay: the Hebrew file as it is */
    }
    merged.set(key, over(content(file), top));
  }
  return merged.get(key);
}

// a screen's words in the store's language; the chat's in the visitor's
export const screenContent = (file) => languageContent(file, screenLang());
export const chatContent = (file) => languageContent(file, chatLang());
