// A store's policy pages, read live from its public site during the conversation: returns first, then
// shipping and terms. Shopify keeps them at /policies/*; WooCommerce pages are found by their words.
// Each page comes back as { title, url, text }, and as passages the answer is written from.

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

export async function get(url, accept = "text/html") {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, accept }, signal: AbortSignal.timeout(15000), redirect: "follow" });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

const decode = (s) =>
  String(s || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
export const plain = (html) =>
  decode(String(html || "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<(br|p|li|h\d|div|tr)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " "))
    .split("\n").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");

const SHOPIFY = [
  ["refund-policy", "מדיניות החזרות"],
  ["shipping-policy", "מדיניות משלוחים"],
  ["terms-of-service", "תנאי שימוש"],
];

async function shopify(store) {
  const out = [];
  for (const [slug, fallback] of SHOPIFY) {
    const url = `${store.origin}/policies/${slug}`;
    const res = await get(url);
    if (!res) continue;
    const html = await res.text();
    const body = html.match(/class="shopify-policy__body"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/)?.[1] || html.match(/<main[\s\S]*?<\/main>/)?.[0] || "";
    const title = plain(html.match(/class="shopify-policy__title"[^>]*>([\s\S]*?)<\/div>/)?.[1] || "") || fallback;
    const text = plain(body);
    if (text.length > 80) out.push({ title: title.split("\n")[0], url, text });
  }
  return out;
}

const WOO_WORDS = ["החזרות", "החזרה", "ביטול עסקה", "תקנון", "משלוחים", "returns", "refund", "shipping"];

async function woo(store) {
  const seen = new Set();
  const out = [];
  for (const word of WOO_WORDS) {
    if (out.length >= 3) break;
    const res = await get(`${store.origin}/wp-json/wp/v2/pages?search=${encodeURIComponent(word)}&per_page=3&_fields=id,title,link,content`, "application/json");
    const list = res ? await res.json().catch(() => []) : [];
    for (const p of Array.isArray(list) ? list : []) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      const text = plain(p.content?.rendered);
      if (text.length > 80) out.push({ title: plain(p.title?.rendered) || word, url: p.link, text });
    }
  }
  return out;
}

// the store's policy pages, read once per store and kept with it
export async function storePages(store) {
  if (store.pages && Date.now() - Date.parse(store.pages.at) < 24 * 60 * 60 * 1000) return store.pages.list;
  const list = store.platform === "shopify" ? await shopify(store) : store.platform === "woocommerce" ? await woo(store) : [];
  store.pages = { at: new Date().toISOString(), list };
  return list;
}

// pieces of about 500 characters, cut at sentence ends, each knowing its page
export function passagesOf(pages) {
  const out = [];
  for (const page of pages) {
    let piece = "";
    for (const sentence of page.text.split(/(?<=[.!?\n])\s+/)) {
      if (piece && (piece + " " + sentence).length > 500) {
        out.push({ title: page.title, url: page.url, text: piece.trim() });
        piece = "";
      }
      piece += " " + sentence;
    }
    if (piece.trim()) out.push({ title: page.title, url: page.url, text: piece.trim() });
  }
  return out;
}
