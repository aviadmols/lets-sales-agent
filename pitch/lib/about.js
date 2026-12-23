// The store's About page, read live while it is being read: found from the home page's own links (אודות, הסיפור
// שלנו, About...), else at the usual addresses. Claude reads it for what makes the store itself (its story, how it
// makes its products, who is behind it), for one true good word (pitch/content/agents/store-unique.md).
// Kept with the store as store.about: { url, title, unique, unique_en, points, at }. Without the page or Claude, unique is null.

import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ask } from "./claude.js";
import { get, plain } from "./pages.js";
import { content } from "./words.js";
import { chatLang } from "./language.js";

const KEEP_MS = 24 * 60 * 60 * 1000;
const LINK_WORDS = /אודות|הסיפור שלנו|הסיפור|מי אנחנו|קצת עלינו|עלינו|about|our story|who we are/i;
const PATHS = ["/pages/about", "/pages/about-us", "/pages/our-story", "/pages/אודות", "/about", "/about-us", "/אודות"];
const TEXT_MOST = 6000;

// the home page's links whose words or address say "about"
function aboutLinks(html, origin) {
  const out = [];
  for (const m of String(html).matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const words = plain(m[2]);
    let href = m[1];
    try { href = decodeURIComponent(href); } catch {}
    // a menu link: a few words that say "about", or an address that does (not a post that mentions it)
    const menu = words.length <= 25 && LINK_WORDS.test(words);
    if (!menu && !/\/(pages\/)?(about|about-us|our-story|אודות)\/?$/i.test(href)) continue;
    try {
      const url = new URL(m[1], origin);
      if (url.origin === new URL(origin).origin && !out.includes(url.href)) out.push(url.href);
    } catch {}
  }
  return out.slice(0, 4);
}

async function readPage(url) {
  const res = await get(url);
  if (!res) return null;
  const html = await res.text();
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] || html;
  const text = plain(main).slice(0, TEXT_MOST);
  if (text.length < 150) return null;
  const title = plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/&ndash;|&mdash;/g, "–").split(/[|\-–\n]/)[0].trim();
  return { url: res.url || url, title, text };
}

async function findAbout(store) {
  const home = await get(store.origin);
  const links = home ? aboutLinks(await home.text(), store.origin) : [];
  for (const url of [...links, ...PATHS.map((p) => store.origin + encodeURI(p))]) {
    const page = await readPage(url);
    if (page) return page;
  }
  return null;
}

const Unique = z.object({
  unique: z.string().nullable().describe("One short Hebrew line, founder to founder, about what makes this store itself; null when the page says nothing specific"),
  unique_en: z.string().nullable().describe("The same line in English, the same register; null when unique is null"),
  points: z.array(z.string()).describe("Up to 3 short facts from the page that set the store apart, in Hebrew"),
});

// Reads the store's About page once a day; never throws. store.about.unique is the good word (Hebrew), unique_en the
// same in English, or null; aboutLine gives it in the chat's language.
export async function readAbout(store) {
  if (store.about && Date.now() - Date.parse(store.about.at) < KEEP_MS) return store.about;
  const at = new Date().toISOString();
  try {
    const page = await findAbout(store);
    if (!page) return (store.about = { url: null, title: null, unique: null, unique_en: null, points: [], at });
    const out = await ask({
      system: content("agents/store-unique.md"),
      messages: [{ role: "user", content: `Store: ${store.name}\nPage: ${page.url}\n\n${page.text}` }],
      output_config: { effort: "low", format: zodOutputFormat(Unique) },
    }, "about");
    return (store.about = { url: page.url, title: page.title, unique: out?.unique || null, unique_en: out?.unique_en || null, points: out?.points || [], at });
  } catch (e) {
    console.error("about:", e.message);
    return (store.about = { url: null, title: null, unique: null, unique_en: null, points: [], at });
  }
}

// the good word in the chat's language (language.js chatLang); null when this store was read before English was kept
export const aboutLine = (store) => (chatLang() === "en" ? store.about?.unique_en : store.about?.unique) || null;
