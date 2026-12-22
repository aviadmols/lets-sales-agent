// The panel demo's own words: what LETS's lang files don't have (the sample's descriptions, demo-only notes), kept in
// pitch/content/panel/<screen>.json, flat keys → Hebrew, :param placeholders as LETS writes them. The screens hold no
// text of their own: a word is LETS's (lang.js) or it is here.

import fs from "node:fs";

const files = new Map();
function file(screen) {
  if (!files.has(screen)) {
    let data = {};
    try {
      data = JSON.parse(fs.readFileSync(new URL(`../../content/panel/${screen}.json`, import.meta.url), "utf8"));
    } catch {
      /* a missing file leaves its keys as they are, as lang.js does */
    }
    files.set(screen, data);
  }
  return files.get(screen);
}

export function w(screen, key, params = {}) {
  const v = file(screen)[key];
  if (typeof v !== "string") return key;
  return v.replace(/:([a-z_]+)/gi, (m, k) => (params[k] ?? m));
}
