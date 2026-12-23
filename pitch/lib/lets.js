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
import { screenLang } from "./language.js";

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
  // Let's Gift's stage (its ink band, the segmented bar of its steps, the back button, the step's line): the look of a
  // module's steps in the chat (pitch.js stepper)
  "/lets/gift.css": "apps/api/public/lets-search/gift/gift.css",
  // the gift on its own (gift.solo, the new look): its header, back button and thin progress line, over the chat's steps
  "/lets/gift-solo.css": "apps/api/public/lets-search/gift/solo.css",
};

// ---------------------------------------------------------------- the Dock's arc, for the chat's rows of cards
// Let's Dock draws products as big cards on a gentle arc that turns slowly and swipes (dock/03-arc.js). That file is a
// part of the Dock's one function: it reads the Dock's state (DK), its frame's constants (DOCK_*, dock/00-frame.js) and a
// few of the drawer's helpers by name. Built here from those two files as they are on LETS_REF, never edited: the
// constants it uses taken from 00-frame.js, then 03-arc.js whole, inside a function that is handed the rest (the chat's
// own small stand-ins: public/arc.js) and gives back the arc's functions. Served at /lets/dock-arc.js.
const DOCK = `${SEARCH}/lets-search/dock`;
// the names 03-arc.js uses that the Dock's other parts define, handed in by public/arc.js
const ARC_GIVEN = ["DK", "DIR", "win", "doc", "rec", "pid", "decode", "safeUrl", "esc", "t", "off", "sized", "money", "cardPrice", "shopPrice",
  "dockHas", "dockCardWant", "dockPickerClose", "dockColourAt", "dockCartClick", "dockPlusShow", "countClick", "itemOf", "variantsOf",
  "S", "SWATCH", "CFG", "SHOPIFY", "DOCK_WOO_ATTRIBUTE", "DOCK_VARIANT_PARAM"];
const ARC_GIVES = ["ARC", "dockArc", "dockArcStop", "dockWireArc", "dockMeasure", "dockPose", "dockCenter", "dockNearest", "dockFrame", "dockLeave"];
let arcScript;
export function dockArcScript() {
  if (arcScript) return arcScript;
  const arc = letsFile(`${DOCK}/03-arc.js`);
  const frame = letsFile(`${DOCK}/00-frame.js`);
  const given = new Set(ARC_GIVEN);
  // (one const may name several: const DOCK_A = 1, DOCK_B = 2)
  const defined = new Set([...arc.matchAll(/\b(DOCK_[A-Z_]+)\s*=(?!=)/g)].map((m) => m[1]));
  const used = [...new Set([...arc.matchAll(/\bDOCK_[A-Z_]+\b/g)].map((m) => m[0]))].filter((n) => !defined.has(n) && !given.has(n));
  const consts = used.map((n) => {
    const m = frame.match(new RegExp(`^\\s*const ${n} = .*;.*$`, "m"));
    if (!m) throw new Error(`dock-arc: ${n} is not in dock/00-frame.js`);
    return m[0].trim();
  });
  for (const n of ARC_GIVES) if (!new RegExp(`\\b(function ${n}\\b|const ${n}\\b)`).test(arc)) throw new Error(`dock-arc: ${n} is not in dock/03-arc.js`);
  arcScript = [
    `/* Built by the pitch's server (lib/lets.js dockArcScript) from LETS ${LETS_REF}: ${DOCK}/00-frame.js (its constants) and ${DOCK}/03-arc.js (whole). */`,
    `window.LetsDockArc = function (env) {`,
    `  var ${ARC_GIVEN.map((n) => `${n} = env.${n}`).join(", ")};`,
    ...consts.map((c) => "  " + c),
    arc,
    `  return { ${ARC_GIVES.join(", ")}, DOCK_PLUS: typeof DOCK_PLUS === "undefined" ? "" : DOCK_PLUS, DOCK_CHECK: typeof DOCK_CHECK === "undefined" ? "" : DOCK_CHECK };`,
    `};`,
  ].join("\n");
  return arcScript;
}

// The search window's words and icons, as the drawer itself has them: its WORDS literal (drawer/02-words.js) and its
// icon sprite (drawer/08-shadow-root.js), read from the source and evaluated alone, in a sandbox with nothing in it.
// With them, the facet names the LETS panel gives a store's filters (Catalog lang: type, category, brand; Search
// lang: tags), in the language asked (the screen's, language.js): the drawer's WORDS of it, else its English, as the
// drawer falls back. Read once per language.
const kits = new Map();
export function drawerKit(lang = screenLang()) {
  if (kits.has(lang)) return kits.get(lang);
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
  const words$ = WORDS[lang] || WORDS.en;
  const langFile = (module, name) => {
    for (const l of [lang, "en", "he"]) {
      try {
        return phpArray(`apps/api/app/Modules/${module}/lang/${l}/${name}.php`, name === "catalog" ? "sku" : "tags");
      } catch {
        /* that language's file is not there: the next */
      }
    }
    return {};
  };
  const fields = langFile("Catalog", "catalog");
  const tabs = langFile("Search", "filter_choices");
  // the Saved tab's and "Notify me"'s own icons (drawer/16-saved-email.js): the bell, the envelope, the close X's shape
  const saved = letsFile(`${SEARCH}/lets-search/drawer/16-saved-email.js`);
  const quoted = (name) => saved.match(new RegExp(`const ${name} = '([^']+)';`))[1];
  const icons = { bell: quoted("BELL_ICON"), mail: quoted("MAIL_ICON"), close: saved.match(/function closeX\(attr\)[^\n]*?(<svg viewBox="0 0 14 14".*?<\/svg>)/)[1] };
  const kit = { lang, words: words$, sprite, icons, facetNames: { type: fields.type, category: fields.category, brand: fields.brand, tag: tabs.tags } };
  kits.set(lang, kit);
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

// ---------------------------------------------------------------- how LETS tags a product's colours
const ENRICH_DIR = "apps/api/app/Modules/Enrichment/Prompts";
const CATALOG = "apps/api/app/Modules/Catalog";

// The newest prompt LETS places a store's own colour names among its shades with (Enrichment, PlaceColourNames).
export function colourNamesPrompt() {
  return newestPrompt(ENRICH_DIR, "colour_names");
}

// the strings of a PHP list literal: ['a', "b's", 'c']
const phpStrings = (list) => [...list.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)].map((m) => (m[1] ?? m[2]).replace(/\\(.)/g, "$1"));
// the text of a PHP function's body or a constant's array, from its name to the end of its brackets
function phpBlock(text, start) {
  const at = text.indexOf(start);
  if (at < 0) throw new Error(`LETS colour files: "${start}" not found`);
  const open = text.indexOf("[", at) >= 0 && (text.indexOf("{", at) < 0 || text.indexOf("[", at) < text.indexOf("{", at)) ? "[" : "{";
  const close = open === "[" ? "]" : "}";
  let depth = 0;
  for (let i = text.indexOf(open, at); i < text.length; i++) {
    if (text[i] === open) depth++;
    else if (text[i] === close && --depth === 0) return text.slice(at, i + 1);
  }
  throw new Error(`LETS colour files: "${start}" not closed`);
}
// an enum's cases (CaseName => 'value') and a `match` of it (self::A, self::B => <value>)
const enumCases = (text) => Object.fromEntries([...text.matchAll(/case\s+(\w+)\s*=\s*'([^']+)'/g)].map((m) => [m[1], m[2]]));
function enumMatch(text, fn, cases, value) {
  const out = {};
  for (const m of phpBlock(text, `function ${fn}`).matchAll(/((?:self::\w+\s*,?\s*)+)=>\s*([^\n]+?),?\s*$/gm)) {
    for (const c of m[1].matchAll(/self::(\w+)/g)) out[cases[c[1]]] = value(m[2]);
  }
  return out;
}

let colourData;
// LETS's colours, read from its own files: the shades (ColorShade: their families and hex), the families
// (ColorFamily: hex), their names (Catalog lang he and en colors.php), the patterns (FabricPattern), and how a name is
// read in code (ColorWords: every shade's and pattern's names, the prefixes a Hebrew word takes; HebrewFinals). Read once.
export function colourVocabulary() {
  if (colourData) return colourData;
  const shadeFile = letsFile(`${CATALOG}/Enums/ColorShade.php`);
  const familyFile = letsFile(`${CATALOG}/Enums/ColorFamily.php`);
  const patternFile = letsFile(`${CATALOG}/Enums/FabricPattern.php`);
  const words = letsFile(`${CATALOG}/Support/ColorWords.php`);
  const he = letsFile(`${CATALOG}/lang/he/colors.php`);
  const en = letsFile(`${CATALOG}/lang/en/colors.php`);
  const finals = letsFile("apps/api/app/Core/Text/HebrewFinals.php");

  const shadeCases = enumCases(shadeFile);
  const familyCases = enumCases(familyFile);
  const hexOf = (v) => (v.match(/'(#[0-9A-Fa-f]{3,6})'/) || [])[1] || null;
  const shadeFamilies = enumMatch(shadeFile, "families", shadeCases, (v) => [...v.matchAll(/ColorFamily::(\w+)/g)].map((m) => familyCases[m[1]]));
  const shadeHex = enumMatch(shadeFile, "hex", shadeCases, hexOf);
  const familyHex = enumMatch(familyFile, "hex", familyCases, hexOf);
  const labels = (section, file = he) => Object.fromEntries([...phpBlock(file, `'${section}'`).matchAll(/'(\w+)'\s*=>\s*'([^']*)'/g)].map((m) => [m[1], m[2]]));
  const heFamilies = labels("families");
  const enFamilies = labels("families", en);
  const heShades = labels("shades");
  const hePatterns = labels("patterns");
  const enShades = labels("shades", en);
  const enPatterns = labels("patterns", en);
  const names = (constName) => Object.fromEntries([...phpBlock(words, `const ${constName}`).matchAll(/'(\w+)'\s*=>\s*\[([^\]]*)\]/g)].map((m) => [m[1], phpStrings(m[2])]));
  const shadeNames = names("SHADES");
  const patternNames = names("PATTERNS");

  colourData = {
    shades: Object.values(shadeCases).map((key) => ({ key, he: heShades[key] || key, en: enShades[key] || key, families: shadeFamilies[key] || [], hex: shadeHex[key] || null, names: shadeNames[key] || [] })),
    families: Object.values(familyCases).map((key) => ({ key, he: heFamilies[key] || key, en: enFamilies[key] || key, hex: familyHex[key] || null })),
    patterns: Object.values(enumCases(patternFile)).map((key) => ({ key, he: hePatterns[key] || key, en: enPatterns[key] || key, names: patternNames[key] || [] })),
    prefixes: (words.match(/PREFIXES\s*=\s*'([^']*)'/) || [])[1] || "",
    finals: Object.fromEntries([...phpBlock(finals, "const MAP").matchAll(/'(.)'\s*=>\s*'(.)'/gu)].map((m) => [m[1], m[2]])),
    from: { shades: `${CATALOG}/Enums/ColorShade.php`, words: `${CATALOG}/Support/ColorWords.php` },
  };
  return colourData;
}

// a colour's, a family's or a pattern's name in the screen's language (LETS's colors.php of it)
export const colourName = (x) => (x ? x[screenLang()] || x.en || x.he || x.key : "");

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
