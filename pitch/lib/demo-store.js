// Our demo store (demo.bylets.com, "Plenty"): where a visitor without a site sees Let's. Its search already is Let's.
import { content } from "./words.js";
// its address is in pitch/content/knowledge/links.json (LETS_DEMO_STORE overrides it)
export const DEMO_STORE = (process.env.LETS_DEMO_STORE || content("knowledge/links.json").demo_store).replace(/\/$/, "");
export const isDemoStore = (store) => !!store && store.domain === new URL(DEMO_STORE).hostname.replace(/^www\./, "");
