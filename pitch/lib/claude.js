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

export async function ask(params) {
  if (down) return null;
  try {
    client ??= new Anthropic();
    const res = await client.messages.parse({ model: MODEL, max_tokens: 4000, ...params });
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
