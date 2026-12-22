// The words of Let's merchant panel, read from its own language files (Laravel's lang/<lang>/*.php, PHP arrays)
// through lets.js: the panel demo says exactly what the panel says, and follows it when it changes. In the screen's
// language (language.js: the store's, he or en); a file that language lacks is read in Hebrew.
// t("admin::today.hero.label", { period: "השבוע" }) as Laravel's __(); tc() as trans_choice().

import { letsFile } from "./lets.js";
import { screenLang } from "./language.js";

const MODULES = "apps/api/app/Modules";

// A PHP file that returns an array of strings and arrays → a plain object. Enough for lang files:
// single- and double-quoted strings, "." between strings, [ ] and array( ), comments.
export function phpArray(src) {
  const at = /^\s*return\s*(\[|array\()/m.exec(src);
  let i = at ? at.index + at[0].indexOf("return") + 6 : src.length;
  const ws = () => {
    for (;;) {
      while (/\s/.test(src[i])) i++;
      if (src.startsWith("//", i) || src[i] === "#") i = src.indexOf("\n", i) + 1 || src.length;
      else if (src.startsWith("/*", i)) i = src.indexOf("*/", i) + 2;
      else return;
    }
  };
  const str = () => {
    const q = src[i++];
    let out = "";
    while (src[i] !== q) {
      if (src[i] === "\\") {
        const c = src[i + 1];
        if (q === "'") out += c === "'" || c === "\\" ? c : "\\" + c;
        else out += { n: "\n", t: "\t", '"': '"', "\\": "\\", $: "$" }[c] ?? "\\" + c;
        i += 2;
      } else out += src[i++];
    }
    i++;
    return out;
  };
  const value = () => {
    ws();
    if (src[i] === "[" || src.startsWith("array(", i)) return arr();
    if (src[i] === "'" || src[i] === '"') {
      let s = str();
      for (ws(); src[i] === "."; ws()) {
        i++;
        ws();
        s += str();
      }
      return s;
    }
    const m = /^[A-Za-z0-9_.:\\-]+/.exec(src.slice(i, i + 80));
    i += m ? m[0].length : 1;
    return m ? m[0] : null;
  };
  const arr = () => {
    const close = src[i] === "[" ? "]" : ")";
    i += close === "]" ? 1 : 6;
    const out = {};
    let n = 0;
    for (ws(); src[i] !== close; ws()) {
      const first = value();
      ws();
      if (src.startsWith("=>", i)) {
        i += 2;
        out[first] = value();
      } else out[n++] = first;
      ws();
      if (src[i] === ",") i++;
    }
    i++;
    return out;
  };
  ws();
  return value();
}

const files = new Map();
function file(ns, name) {
  const lang = screenLang();
  const key = `${lang}/${ns}/${name}`;
  if (!files.has(key)) {
    // a module's slug is its folder in snake case (search_subscriptions → SearchSubscriptions)
    const folder = ns.split("_").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("");
    let data = {};
    for (const l of [...new Set([lang, "he"])]) {
      try {
        data = phpArray(letsFile(`${MODULES}/${folder}/lang/${l}/${name}.php`));
        break;
      } catch {
        /* a missing file leaves its keys as they are, as Laravel does */
      }
    }
    files.set(key, data);
  }
  return files.get(key);
}

function raw(key) {
  const [ns, rest] = key.split("::");
  const [name, ...path] = rest.split(".");
  let v = file(ns, name);
  for (const p of path) v = v?.[p];
  return v;
}

const fill = (s, params) => String(s).replace(/:([a-z_]+)/gi, (m, k) => (params[k] ?? params[k.toLowerCase()]) ?? m);

export function t(key, params = {}) {
  const v = raw(key);
  return typeof v === "string" ? fill(v, params) : key;
}

// Laravel's plural lines: "one|many", or "{0} none|{1} one|[2,*] many"
export function tc(key, n, params = {}) {
  const v = raw(key);
  if (typeof v !== "string") return key;
  const parts = v.split("|");
  let pick = null;
  for (const part of parts) {
    const m = /^\s*(\{(\d+)\}|\[(\d+|\*),(\d+|\*)\])\s*/.exec(part);
    if (!m) continue;
    const ok = m[2] != null ? Number(m[2]) === n : (m[3] === "*" || n >= Number(m[3])) && (m[4] === "*" || n <= Number(m[4]));
    if (ok) {
      pick = part.slice(m[0].length);
      break;
    }
  }
  if (pick == null) pick = parts.length > 1 ? (n === 1 ? parts[0] : parts[1]) : parts[0];
  return fill(pick.replace(/^\s*(\{\d+\}|\[[^\]]+\])\s*/, ""), { n: Number(n).toLocaleString("en-US"), ...params });
}

// a whole group, for lists drawn from the panel's own words (tabs, options)
export const group = (key) => raw(key) || {};
