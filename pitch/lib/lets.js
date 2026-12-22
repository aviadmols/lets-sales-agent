// The existing LETS code, read only. Files are read from the LETS git repo at a ref (default origin/main,
// what runs on the stores) with `git show`: nothing is checked out, nothing written, nothing copied
// into this project. LETS_REPO and LETS_REF override the folder and the ref.
// Where there is no LETS repo (a server), the files come from a snapshot made at deploy time from that same ref by
// pitch/tools/lets-snapshot.mjs (pitch/vendor/lets, never committed): same files, same commit.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

export const LETS_REPO = process.env.LETS_REPO || "C:/Users/user/Desktop/Projects/UPSELL";
export const LETS_REF = process.env.LETS_REF || "origin/main";

const SNAPSHOT = process.env.LETS_SNAPSHOT || path.join(path.dirname(fileURLToPath(import.meta.url)), "../vendor/lets");
const snapshot = fs.existsSync(path.join(SNAPSHOT, "manifest.json")) && !fs.existsSync(LETS_REPO)
  ? JSON.parse(fs.readFileSync(path.join(SNAPSHOT, "manifest.json"), "utf8"))
  : null;

// the file names directly in a LETS folder
function listDir(dir) {
  if (snapshot) return snapshot.files.filter((f) => f.startsWith(dir + "/") && !f.slice(dir.length + 1).includes("/")).map((f) => f.slice(dir.length + 1));
  return execFileSync("git", ["-C", LETS_REPO, "ls-tree", "--name-only", `${LETS_REF}:${dir}`], { encoding: "utf8" }).split("\n").filter(Boolean);
}

const SEARCH = "apps/api/app/Modules/Search/resources/search";

// Files the browser loads, by the address the playground serves them at.
export const SHARED_FILES = {
  "/lets/engine.js": `${SEARCH}/hebrew-search-engine.js`,
  "/lets/tokens.css": `${SEARCH}/lets-search/tokens.css`,
  "/lets/dock.css": `${SEARCH}/lets-search/dock.css`,
  // the search window's parts (answer, source, product row, tag): bylets.com's demo cards are built from them
  "/lets/components.css": `${SEARCH}/lets-search/components.css`,
  // the search window's own rules (chip row, chosen filters, filter sheet), for the search demo's window
  "/lets/drawer.css": `${SEARCH}/lets-search/drawer.css`,
};

// The search window's words and icons, as the drawer itself has them: its WORDS literal (drawer/02-words.js) and its
// icon sprite (drawer/08-shadow-root.js), read from the source and evaluated alone, in a sandbox with nothing in it.
// With them, the facet names the LETS panel gives a store's filters (Catalog lang: type, category, brand; Search
// lang: tags). Read once.
let kit;
export function drawerKit() {
  if (kit) return kit;
  const words = letsFile(`${SEARCH}/lets-search/drawer/02-words.js`);
  const at = words.indexOf("const WORDS = {");
  const end = words.slice(at).match(/^ {2}\};$/m);
  const WORDS = vm.runInNewContext("(" + words.slice(at + "const WORDS =".length, at + end.index + 3) + ")", {});
  const shell = letsFile(`${SEARCH}/lets-search/drawer/08-shadow-root.js`);
  const from = shell.indexOf("const HEART_PATH");
  const close = "</defs></svg>';";
  const to = shell.indexOf(close, from);
  const sprite = vm.runInNewContext(`(function () { ${shell.slice(from, to + close.length)} return SPRITE; })()`, {});
  // a PHP lang file's flat array that holds `key`: its 'k' => 'v' pairs
  const phpArray = (file, key) => {
    const text = letsFile(file);
    const i = text.indexOf(`'${key}' =>`);
    const start = text.lastIndexOf("[", i);
    const stop = text.indexOf("]", i);
    return Object.fromEntries([...text.slice(start, stop).matchAll(/'([a-z_]+)' => '([^']*)'/g)].map((m) => [m[1], m[2]]));
  };
  const fields = phpArray("apps/api/app/Modules/Catalog/lang/he/catalog.php", "sku");
  const tabs = phpArray("apps/api/app/Modules/Search/lang/he/filter_choices.php", "tags");
  // the Saved tab's and "Notify me"'s own icons (drawer/16-saved-email.js): the bell, the envelope, the close X's shape
  const saved = letsFile(`${SEARCH}/lets-search/drawer/16-saved-email.js`);
  const quoted = (name) => saved.match(new RegExp(`const ${name} = '([^']+)';`))[1];
  const icons = { bell: quoted("BELL_ICON"), mail: quoted("MAIL_ICON"), close: saved.match(/function closeX\(attr\)[^\n]*?(<svg viewBox="0 0 14 14".*?<\/svg>)/)[1] };
  kit = { words: WORDS.he, sprite, icons, facetNames: { type: fields.type, category: fields.category, brand: fields.brand, tag: tabs.tags } };
  return kit;
}

const CAPTION_DIR = "apps/api/app/Modules/Retrieval/Prompts";
const ANSWER_DIR = "apps/api/app/Modules/Assistant/Prompts";

// the newest version of a versioned prompt (name.vN.md) in a LETS folder
function newestPrompt(dir, name) {
  const names = listDir(dir)
    .filter((f) => new RegExp(`^${name}\\.v\\d+\\.md$`).test(f))
    .sort((a, b) => Number(a.match(/\.v(\d+)\./)[1]) - Number(b.match(/\.v(\d+)\./)[1]));
  const newest = names.pop();
  return { name: newest, text: letsFile(`${dir}/${newest}`) };
}

// The prompt LETS answers a shopper's question about the store with (from its pages and products).
export function answerSitePrompt() {
  return newestPrompt(ANSWER_DIR, "answer_site");
}

const cache = new Map();
export function letsFile(repoPath) {
  if (!cache.has(repoPath)) {
    if (snapshot) {
      if (!snapshot.files.includes(repoPath)) throw new Error(`${repoPath} is not in the LETS snapshot (add its folder to pitch/tools/lets-snapshot.mjs)`);
      cache.set(repoPath, fs.readFileSync(path.join(SNAPSHOT, "files", repoPath), "utf8"));
      return cache.get(repoPath);
    }
    cache.set(repoPath, execFileSync("git", ["-C", LETS_REPO, "show", `${LETS_REF}:${repoPath}`], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }));
  }
  return cache.get(repoPath);
}

// which commit the playground is reading, shown in the playground
export function letsCommit() {
  if (snapshot) return snapshot.commit;
  return execFileSync("git", ["-C", LETS_REPO, "log", "-1", "--format=%h %cd", "--date=short", LETS_REF], { encoding: "utf8" }).trim();
}

let engine;
// The same search engine the storefront runs (a UMD file: module.exports when there is a module).
export function searchEngine() {
  if (!engine) {
    const module = { exports: {} };
    new Function("module", "exports", letsFile(SHARED_FILES["/lets/engine.js"]))(module, module.exports);
    engine = module.exports;
  }
  return engine;
}

// The newest catalogue-caption prompt LETS uses to read product photos.
export function captionPrompt() {
  return newestPrompt(CAPTION_DIR, "caption");
}

export function sharedFilesMissing() {
  return Object.values(SHARED_FILES).filter((f) => {
    try {
      letsFile(f);
      return false;
    } catch {
      return true;
    }
  });
}
