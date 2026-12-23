// The one way the playground calls Claude: a structured answer or null. Null when there is no
// connection (no ANTHROPIC_API_KEY and no `ant auth login`), a refusal, or an error; callers then fall
// back to what they can do without it, and claudeState() says why.

import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";
let client;
let down = null; // the reason, once a call showed Claude cannot be reached

export function claudeState() {
  return down ? { on: false, reason: down } : { on: true };
}

// What each call cost in tokens, by its kind (chat, photo, answer...): the input read anew, the input read from the
// cache, the input written to it, and the output. Kept in memory since the server started (usageSummary, the admin
// panel's /api/admin/usage) and one line per call in the server's log.
const usage = {};
export const usageSummary = () => ({ since: STARTED, kinds: usage });
const STARTED = new Date().toISOString();
function count(kind, u) {
  if (!u) return;
  const k = (usage[kind] ??= { calls: 0, input: 0, cache_read: 0, cache_write: 0, output: 0 });
  k.calls++;
  k.input += u.input_tokens || 0;
  k.cache_read += u.cache_read_input_tokens || 0;
  k.cache_write += u.cache_creation_input_tokens || 0;
  k.output += u.output_tokens || 0;
  console.log(`claude ${kind}: in ${u.input_tokens} · cache read ${u.cache_read_input_tokens || 0} · cache write ${u.cache_creation_input_tokens || 0} · out ${u.output_tokens}`);
}

export async function ask(params, kind = "other") {
  if (down) return null;
  try {
    client ??= new Anthropic();
    const res = await client.messages.parse({ model: MODEL, max_tokens: 4000, ...params });
    count(kind, res.usage);
    if (res.stop_reason === "refusal" || !res.parsed_output) return null;
    return res.parsed_output;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || /api[_ ]?key|auth|credential/i.test(e?.message || "")) {
      down = "אין חיבור ל-Claude (חסר ANTHROPIC_API_KEY)";
      return null;
    }
    console.error("claude:", e?.message);
    return null;
  }
}
