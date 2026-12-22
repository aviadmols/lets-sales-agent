// The chat's words live in pitch/content (never in the code), mapped in pitch/content/README.md: chat/voice.json for its lines, agents/ for the agents'
// instructions, intents.json for the rules without a model. A key holds one text or a list of variants; a variant
// may be a list of lines. :name placeholders are filled from params.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chatContent } from "./language.js";

export const CONTENT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../content");
const loaded = new Map();
export function content(file) {
  if (!loaded.has(file)) {
    const text = fs.readFileSync(path.join(CONTENT, file), "utf8");
    loaded.set(file, file.endsWith(".json") ? JSON.parse(text) : text);
  }
  return loaded.get(file);
}

export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const fill = (s, params = {}) => String(s).replace(/:([a-z_]+)/g, (m, k) => (k in params && params[k] != null ? String(params[k]) : m));

// the chat's lines in the visitor's language (language.js: chat/voice.<lang>.json over voice.json)
function at(key) {
  const v = key.split(".").reduce((o, k) => o?.[k], chatContent("chat/voice.json"));
  if (v == null) throw new Error(`no words for "${key}" in pitch/content/chat/voice.json`);
  return v;
}
// every variant of a key, each as lines, unfilled
export const variants = (key) => {
  const v = at(key);
  return (Array.isArray(v) ? v : [v]).map((x) => (Array.isArray(x) ? x : [x]));
};
// one variant's lines, filled
export const lines = (key, params) => fillLines(pick(variants(key)), params);
// one variant as one line, filled
export const line = (key, params) => lines(key, params).join(" ");
// the object at a key, as is (labels, option sets)
export const entry = (key) => at(key);
export const fillLines = (list, params) => list.map((s) => fill(s, params));
