// A shopper's question about the store (returns, shipping), answered the way Let's answers it in the
// store: from the store's own pages, with the prompt LETS runs (answer_site, newest version), and the
// page it came from. Without Claude, the store's own words are quoted, as Let's does when an answer
// could not be checked.

import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ask } from "./claude.js";
import { answerSitePrompt } from "./lets.js";
import { storePages, passagesOf } from "./pages.js";

export const POLICY_QUESTION = { he: "תוך כמה זמן אפשר להחזיר מוצר?", en: "How long do I have to return an item?" };

const POLICY_WORDS = /החזר|החלפ|ביטול|זיכוי|ימים|יום|return|refund|exchange|days/i;
const words = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2);

// the passages nearest the question: shared words, policy words, the returns page first
function nearest(passages, question, most = 6) {
  const q = words(question);
  const scored = passages.map((p, i) => {
    const t = p.text.toLowerCase();
    let n = q.filter((w) => t.includes(w.slice(0, Math.max(3, w.length - 1)))).length * 2;
    n += (p.text.match(new RegExp(POLICY_WORDS, "gi")) || []).length * 0.3;
    if (/refund|החזר|החלפ/i.test(p.url + p.title)) n += 2;
    return { p, i, n };
  });
  return scored.sort((a, b) => b.n - a.n).slice(0, most).sort((a, b) => a.i - b.i).map((s) => s.p);
}

const Answer = z.object({
  found: z.boolean(),
  answer: z.string(),
  refs: z.array(z.string()),
  picks: z.array(z.object({ ref: z.string(), why: z.string() })),
  not_found: z.string(),
  fine: z.boolean(),
});

// the sentences of a passage that say the most about the question, for a quote
function quote(passages, question) {
  const q = words(question);
  let best = null;
  for (const p of passages) {
    for (const s of p.text.split(/(?<=[.!?])\s+/)) {
      const n = q.filter((w) => s.includes(w.slice(0, 4))).length + (s.match(new RegExp(POLICY_WORDS, "gi")) || []).length;
      if (s.length > 30 && s.length < 400 && (!best || n > best.n)) best = { n, text: s.trim(), page: p };
    }
  }
  return best;
}

export async function storeAnswer(store, question) {
  const pages = await storePages(store);
  const passages = nearest(passagesOf(pages), question);
  if (!passages.length) return { question, outcome: "no_pages" };

  const prompt = answerSitePrompt();
  const input = {
    question,
    products: [],
    analysis: { asks: null, in_stock_cheapest_first: [], out_of_stock: [], on_sale: [], brands: [] },
    passages: passages.map((p, i) => ({ ref: `s${i + 1}`, title: p.title, text: p.text })),
  };
  const out = await ask({
    system: prompt.text,
    messages: [{ role: "user", content: JSON.stringify(input) }],
    output_config: { effort: "low", format: zodOutputFormat(Answer) },
  }, "answer");
  if (out?.found && out.answer) {
    const ref = out.refs.map((r) => passages[Number(String(r).replace(/\D/g, "")) - 1]).find(Boolean) || passages[0];
    return { question, outcome: "answered", answer: out.answer, source: { title: ref.title, url: ref.url }, prompt: prompt.name };
  }
  if (out && !out.found) return { question, outcome: "not_found", answer: out.not_found || "", prompt: prompt.name };
  const q = quote(passages, question);
  return q ? { question, outcome: "quoted", answer: q.text, source: { title: q.page.title, url: q.page.url } } : { question, outcome: "no_pages" };
}
