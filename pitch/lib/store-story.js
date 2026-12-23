// The store demo's words, written for each store: what we saw in it (its About page's good word, else what was read
// in its catalogue), then what we care about, then speed and understanding, then the lead-in to its products on our
// arc. Claude writes them once per store and language (pitch/content/agents/store-story.md) from these facts and from
// our own lines (voice.json store.ethos, ethos_more, shown), which are its brief: what to say, not how. Kept with the
// store as store.story[lang]. Without Claude, or when it is slow, the chat says our own lines as they are.

import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ask } from "./claude.js";
import { content, line, lines } from "./words.js";
import { chatLang } from "./language.js";
import { sampleProducts } from "./semantic.js";

const KEEP_MS = 24 * 60 * 60 * 1000;

const Story = z.object({
  first: z.string().describe("What we saw in this store: one line, a true and specific good word"),
  us: z.array(z.string()).describe("Two short lines: what we care about, said to this store"),
  more: z.string().describe("One line: speed, understanding what a shopper means, matching each to what they need, tied to this store's products"),
  shown: z.string().describe("The short lead-in to their products on our cards, ending with a colon"),
});

// what was read in the store, for the writer: only facts, nothing to invent from
function factsOf(store, seen) {
  const types = new Map();
  for (const p of store.products || []) if (p.type) types.set(p.type, (types.get(p.type) || 0) + 1);
  return {
    store: store.name,
    language_of_the_chat: chatLang() === "en" ? "English" : "Hebrew",
    what_we_saw: seen,
    about_page: store.about?.points?.length ? store.about.points : null,
    product_types: [...types.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => t),
    some_products: sampleProducts(store, 6).map((p) => p.title),
  };
}

// The words in the chat's language, written now or kept; null when Claude did not write them. `seen`: the line on the
// store as read (brain.js storeHow: its About page's good word, else a true word on its catalogue).
export async function writeStory(store, seen) {
  const lang = chatLang();
  const kept = store.story?.[lang];
  if (kept && Date.now() - Date.parse(kept.at) < KEEP_MS) return kept;
  const brief = { first: seen, us: lines("store.ethos"), more: line("store.ethos_more"), shown: line("store.shown") };
  try {
    const out = await ask({
      system: content("agents/store-story.md"),
      messages: [{ role: "user", content: `Our lines (the brief):\n${JSON.stringify(brief, null, 1)}\n\nThe store:\n${JSON.stringify(factsOf(store, seen), null, 1)}` }],
      output_config: { effort: "low", format: zodOutputFormat(Story) },
    }, "story");
    if (!out?.first || out.us?.length < 1 || !out.more || !out.shown) return null;
    store.story = { ...(store.story || {}), [lang]: { ...out, at: new Date().toISOString() } };
    return store.story[lang];
  } catch (e) {
    console.error("story:", e.message);
    return null;
  }
}

