// Writes the playground's conversations as plain text for the judges: one file per conversation in
// pitch/data/eval/<date>/, plus the rubric beside them. node pitch/eval/export.js [--all]
// Without --all, only conversations with at least one message from the visitor.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { allLeads } from "../lib/memory.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const day = new Date().toISOString().slice(0, 10);
const out = path.join(here, "..", "data", "eval", day);
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(here, "rubric.md"), path.join(out, "rubric.md"));

const all = process.argv.includes("--all");
let n = 0;
for (const l of allLeads()) {
  if (!l.messages.length || (!all && !l.messages.some((m) => m.role === "me"))) continue;
  const head = [
    `conversation: ${l.id}`,
    `name: ${l.name || "-"} (${l.nameSource || "-"})`,
    `store: ${l.storeDomain || "-"}`,
    `visits: ${l.visits.length}`,
    `demos shown: ${l.shown.join(", ") || "-"}`,
    "",
  ];
  const lines = l.messages.map((m) => `${m.role === "me" ? "me " : "bot"}: ${m.text}${m.module ? `  [demo: ${m.module}]` : ""}${m.by ? `  [${m.by}]` : ""}`);
  fs.writeFileSync(path.join(out, `${l.id}.txt`), head.concat(lines).join("\n"), "utf8");
  n++;
}
console.log(`${n} conversations → ${out}`);
