// Makes the LETS snapshot a server needs: the LETS files the pitch reads, at LETS_REF, read only (nothing checked out,
// nothing written to LETS). Two sources, one choice of files:
// - the LETS git repo on this machine (LETS_REPO): `git ls-tree` / `git show`, for the upload bundle;
// - LETS's repo on GitHub, when the server is built from the pitch's GitHub repo (no LETS repo there): its file tree
//   and each file over the GitHub API, with a read-only token (LETS_GITHUB_TOKEN: contents read, that repo only;
//   LETS_GITHUB_REPO, else aviadmols/let-agents). The token is never printed or written.
// Run: node pitch/tools/lets-snapshot.mjs <out folder> [--if-missing]   (--if-missing: a snapshot already there stays,
// as in the upload bundle, which brings its own)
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
const wanted = (f) => WORDS.test(f) || TAKE.some((t) => f === t || f.startsWith(t + "/"));

const out = path.resolve(process.argv[2] || "pitch/vendor/lets");
if (process.argv.includes("--if-missing") && fs.existsSync(path.join(out, "manifest.json"))) {
  console.log(`LETS snapshot: already in ${out}`);
  process.exit(0);
}

// the LETS git repo on this machine
function fromGit() {
  const git = (...args) => execFileSync("git", ["-C", LETS_REPO, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const files = git("ls-tree", "-r", "--name-only", LETS_REF, "apps/api/app/Modules", ...TAKE).split("\n").filter(Boolean).filter(wanted);
  return {
    files,
    commit: git("log", "-1", "--format=%h %cd", "--date=short", LETS_REF).trim(),
    read: async (f) => execFileSync("git", ["-C", LETS_REPO, "show", `${LETS_REF}:${f}`], { maxBuffer: 64 * 1024 * 1024 }),
  };
}

// LETS's repo on GitHub (the ref without its remote's name: origin/main is main there)
async function fromGitHub(token) {
  const repo = process.env.LETS_GITHUB_REPO || "aviadmols/let-agents";
  const ref = LETS_REF.replace(/^origin\//, "");
  const headers = { authorization: `Bearer ${token}`, "user-agent": "lets-sales-agent-build", "x-github-api-version": "2022-11-28" };
  const api = async (p, accept = "application/vnd.github+json") => {
    const res = await fetch(`https://api.github.com/repos/${repo}/${p}`, { headers: { ...headers, accept } });
    if (!res.ok) throw new Error(`GitHub ${res.status} on ${p.split("?")[0]}`);
    return res;
  };
  const commit = await (await api(`commits/${encodeURIComponent(ref)}`)).json();
  const tree = await (await api(`git/trees/${commit.sha}?recursive=1`)).json();
  if (tree.truncated) throw new Error("GitHub gave part of the LETS file tree only");
  return {
    files: tree.tree.filter((e) => e.type === "blob" && wanted(e.path)).map((e) => e.path),
    commit: `${commit.sha.slice(0, 7)} ${String(commit.commit.committer.date).slice(0, 10)}`,
    read: async (f) => Buffer.from(await (await api(`contents/${f.split("/").map(encodeURIComponent).join("/")}?ref=${commit.sha}`, "application/vnd.github.raw")).arrayBuffer()),
  };
}

const token = process.env.LETS_GITHUB_TOKEN;
const source = fs.existsSync(LETS_REPO) ? fromGit() : token ? await fromGitHub(token) : null;
if (!source) {
  console.error(`LETS snapshot: no LETS repo at ${LETS_REPO} and no LETS_GITHUB_TOKEN to read it from GitHub`);
  process.exit(1);
}

fs.rmSync(out, { recursive: true, force: true });
// a few at a time (GitHub's API is asked once per file)
const queue = [...source.files];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let f; (f = queue.shift()); ) {
    const to = path.join(out, "files", f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, await source.read(f));
  }
}));
fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify({ ref: LETS_REF, commit: source.commit, files: source.files }, null, 1));
console.log(`LETS snapshot: ${source.files.length} files from ${LETS_REF} (${source.commit}) -> ${out}`);
