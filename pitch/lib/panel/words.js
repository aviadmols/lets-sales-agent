// The panel demo's own words: what LETS's lang files don't have (the sample's descriptions, demo-only notes), kept in
// pitch/content/panel/<screen>.json (Hebrew), with <screen>.<lang>.json over it for another language (language.js),
// flat keys, :param placeholders as LETS writes them. The screens hold no text of their own: a word is LETS's
// (lang.js) or it is here.

import { screenContent } from "../language.js";

function file(screen) {
  try {
    return screenContent(`panel/${screen}.json`);
  } catch {
    return {}; /* a missing file leaves its keys as they are, as lang.js does */
  }
}

export function w(screen, key, params = {}) {
  const v = file(screen)[key];
  if (typeof v !== "string") return key;
  return v.replace(/:([a-z_]+)/gi, (m, k) => (params[k] ?? m));
}
