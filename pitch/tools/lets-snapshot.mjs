// Makes the LETS snapshot a server needs: the LETS files the pitch reads, taken from the LETS git repo at LETS_REF
// with `git ls-tree` / `git show` (read only: nothing checked out, nothing written to that repo).
// Run at deploy time, into the deploy bundle: node pitch/tools/lets-snapshot.mjs <out folder>
// The output is never committed (the pitch's repo is public, the LETS code is not).

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { LETS_REPO, LETS_REF } from "../lib/lets.js";

// what the pitch reads from LETS: folders (all files under them) and the words of every module, Hebrew and English
// (the demo screens are drawn in the store's language, screen-lang.js)
const TAKE = [
  "apps/api/app/Modules/Search/resources/search",
  // Let's Gift's stylesheet: the stage and segmented bar of the chat's steps (lets.js SHARED_FILES /lets/gift.css)
  "apps/api/public/lets-search/gift/gift.css",
  // ...and the gift on its own (gift.solo): its thin progress line over the steps (lets.js SHARED_FILES /lets/gift-solo.css)
  "apps/api/public/lets-search/gift/solo.css",
  "apps/api/app/Modules/Admin/resources/css",
  "apps/api/app/Modules/Admin/resources/views",
  "apps/api/app/Modules/Admin/Filament/Merchant/Pages",
  "apps/api/app/Modules/Retrieval/Prompts",
  "apps/api/app/Modules/Assistant/Prompts",
  // how a product's colours are tagged (lets.js colourVocabulary, colourNamesPrompt)
  "apps/api/app/Modules/Enrichment/Prompts",
  "apps/api/app/Modules/Catalog/Enums",
  "apps/api/app/Modules/Catalog/Support/ColorWords.php",
  "apps/api/app/Core/Text/HebrewFinals.php",
];
const WORDS = /^apps\/api\/app\/Modules\/[^/]+\/lang\/(he|en)\/[^/]+\.php$/;

const out = path.resolve(process.argv[2] || "pitch/vendor/lets");
const git = (...args) => execFileSync("git", ["-C", LETS_REPO, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

// every folder of TAKE is listed (a file of TAKE lists itself), and the modules for their words
const all = git("ls-tree", "-r", "--name-only", LETS_REF, "apps/api/app/Modules", ...TAKE).split("\n").filter(Boolean);
const files = all.filter((f) => WORDS.test(f) || TAKE.some((t) => f === t || f.startsWith(t + "/")));

fs.rmSync(out, { recursive: true, force: true });
for (const f of files) {
  const to = path.join(out, "files", f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, execFileSync("git", ["-C", LETS_REPO, "show", `${LETS_REF}:${f}`], { maxBuffer: 64 * 1024 * 1024 }));
}
const commit = git("log", "-1", "--format=%h %cd", "--date=short", LETS_REF).trim();
fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify({ ref: LETS_REF, commit, files }, null, 1));
console.log(`LETS snapshot: ${files.length} files from ${LETS_REF} (${commit}) -> ${out}`);
