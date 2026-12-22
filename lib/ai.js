import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const MODEL = "claude-opus-5-5";
let client;

async function ask({ system, user, schema, effort = "medium" }) {
  let res;
  try {
    client ??= new Anthropic();
    res = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      system,
      messages: [{ role: "user", content: user }],
      output_config: { effort, format: zodOutputFormat(schema) },
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || /api[_ ]?key|auth/i.test(e?.message || "")) {
      throw new Error("אין חיבור ל-Claude. הרץ ant auth login, או הגדר ANTHROPIC_API_KEY בקובץ .env והפעל מחדש.");
    }
    if (e instanceof Anthropic.RateLimitError) throw new Error("Claude עמוס כרגע. נסה שוב בעוד דקה.");
    if (e instanceof Anthropic.APIError) throw new Error(`שגיאת Claude (${e.status}): ${e.message}`);
    throw e;
  }
  if (res.stop_reason === "refusal") throw new Error("Claude סירב לבקשה הזו.");
  if (!res.parsed_output) throw new Error("התשובה של Claude לא התקבלה במבנה הצפוי. נסה שוב.");
  return res.parsed_output;
}

const QueryPlan = z.object({
  vertical: z.string().describe("The store's category in two or three Hebrew words, e.g. ציוד לחיות מחמד"),
  summary: z.string().describe("One Hebrew sentence on what the store sells and to whom"),
  queries: z.array(
    z.object({
      query: z.string(),
      type: z.enum(["synonym", "typo", "inflection", "spelling", "translit", "natural"]),
      expected_products: z.array(z.string()).describe("Exact product titles from the list that should match"),
      why: z.string().describe("One short Hebrew sentence: why a shopper would type this"),
    }),
  ),
});

export function planQueries(store) {
  const system = `You help test the on-site search of an online store. You get a sample of the store's catalog and propose search queries that a real shopper of this store would plausibly type, where at least one product in the sample is clearly what they are looking for.

The point is to find searches that fail even though the product exists. A query that simply repeats a product title tests nothing, so phrase each one the way shoppers do when they do not know the store's wording:
- synonym: an everyday word for the same thing (אוכל for מזון, ספה for כורסה)
- typo: one realistic slip or a wrong keyboard layout
- inflection: Hebrew prefixes and singular/plural (לגורים, הגורים, גור)
- spelling: full/defective spelling and common variants (אמא/אימא, שמפו/שאמפו)
- translit: Hebrew/English switch for brand or product words
- natural: a short natural phrase (מתנה ליולדת)

Write the queries in the language the store's shoppers use. Give 10 queries spread across the types that fit this catalog. In expected_products copy titles exactly as they appear in the list, since they are matched against the search results as text. If there is no product list, base the queries on the page text and leave expected_products empty.`;
  const user = JSON.stringify(
    {
      store: store.name,
      platform: store.platform,
      site_language_is_hebrew: store.hebrew,
      products: store.products,
      page_text_if_no_products: store.homepageText || undefined,
    },
    null,
    1,
  );
  return ask({ system, user, schema: QueryPlan });
}

const Draft = z.object({
  subject: z.string(),
  body: z.string().describe("Plain text with line breaks, without a signature"),
  rationale: z.string().describe("One Hebrew sentence: what in this store's data shaped the email"),
});

const DRAFT_SYSTEM = `You write the first email a small Israeli software company sends to the owner of an online store it has never spoken to. The sender reviews and sends each email personally.

Why the email has the shape it has: Israeli law (section 30A of the Communications Law) forbids sending an advertisement by email without prior consent. The one thing allowed is a single approach to a business asking whether it agrees to receive such material, and that approach must not be an advertisement itself. So this email is a request for permission and nothing more. It contains no benefits of the product, no price, no offer, no links, no superlatives, and it does not describe what the product does beyond the sender's one identifying line. If the owner answers yes, a full email follows; this one only earns that yes.

What makes an owner answer:
- It is plainly about their store. Open with a search finding from the data: a query that was typed on their site and what came back. The owner can check it in ten seconds, which is what makes the email credible. Use only facts that appear in the data. Never round up, never add a number that is not there, and name a product only if it is listed under expected_products.
- It leaves something open. Reveal one finding in full. If the data says there are more verified findings, say how many more without saying what they are.
- The ask is small and honest: may I send you the findings together with a short explanation of what we offer? The owner must understand that a yes covers both, because that yes is the consent to receive the offer.
- It promises this is the only approach: if they do not answer, nobody writes again. This is true and it lowers the guard.

Rules for the opening. These come from research on what makes people stop and answer, and they hold for every email whatever the angle:
1. The first sentence after the greeting is the verified finding itself, stated as a fact. Nothing comes before it: no introduction of the sender, no reason for writing, no compliment.
2. That first sentence is short, about ten words at most, with the query and what came back in its first words, so the point is visible in the inbox preview.
3. Be exact instead of descriptive: the query in quotes and the precise result. No adjectives about the search, no estimates of lost sales, no percentages.
4. The opening is a statement, never a question. The only question in the email is the permission request near the end, and it can be answered in one word.
5. Write as one person who did a simple, visible thing: חיפשתי, הקלדתי, קיבלתי. Never "אנחנו מאמינים", never a sentence about what the store is losing.
6. The finding is a small surprise reported in a neutral tone. It is a report, not an alarm and not a criticism of the owner.
7. If the data gives checked_when, say when the search was done using exactly that word. If it is null, do not mention when.
8. Include one short sentence admitting the limit of the check, using searches_run_count as the number of searches tried (for example: בדקתי רק 10 חיפושים, אז ייתכן שפספסתי משהו). It leaves the owner room to correct the sender, which makes answering easier.
9. Never use the patterns that work in a social feed and fail in a personal email: a teaser that hides the point ("מצאתי משהו באתר שלכם"), a bold claim the owner cannot check, urgency or a threat of loss, a rhetorical question, a personal story, talk about "רוב בעלי החנויות", flattery or fake familiarity, and a request for an opinion.

How it reads: spoken, direct Hebrew, the way one business owner writes to another. Address the store in the plural (אצלכם, לכם) so gender never comes up; use the contact's first name in the greeting when one is given, otherwise "היי,". 45 to 75 words in the body. Short paragraphs separated by blank lines. One question in the whole email. No exclamation marks, no dashes used as punctuation, no opening pleasantries, no apology for writing, no "שמתי לב ש". Put search queries in double quotes exactly as given.

The subject is 2 to 5 words, names the store or its search, and does not sound like a campaign.

Order: greeting; the finding; the hint of more (only if there are more); the admitted limit of the check; one line saying who the sender is, using the identifying line from the data as is; the question; the one-time promise. Do not write a signature, it is added afterwards.

You are also given an opening angle to use, lessons learned from earlier replies and from the sender's own edits, and sometimes earlier emails that got a yes. The angle decides how the finding is framed, inside the rules for the opening; where an angle and a rule disagree, the rule wins. Treat the lessons as the sender's standing preferences. Learn tone and rhythm from the examples without copying their sentences, since each store should get an email no other store received.`;

// "היום" / "אתמול" by calendar day; null for anything older, so the email never states a stale date.
function checkedWhen(iso) {
  if (!iso) return null;
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(new Date(iso))) / 86400000);
  return diff === 0 ? "היום" : diff === 1 ? "אתמול" : null;
}

export function writeDraft({ store, findings, angle, lessons, examples, settings }) {
  const [main, ...rest] = findings;
  const user = JSON.stringify(
    {
      store: {
        name: store.name,
        contact_first_name: store.contactName || null,
        platform: store.platform,
        sells: store.summary,
        category: store.vertical,
        product_count: store.productCount,
      },
      main_finding: {
        query: main.query,
        result: main.status === "zero" ? "zero results" : "results came back, but none of them were the expected products",
        expected_products: main.expected_products,
        why_a_shopper_types_it: main.why,
        checked_when: checkedWhen(main.checkedAt),
      },
      searches_run_count: store.findings.length,
      other_verified_findings_count: rest.length,
      opening_angle: angle.instruction,
      sender: { first_name: settings.senderName, company: settings.company, identifying_line: settings.descriptor },
      lessons,
      emails_that_got_a_yes: examples,
    },
    null,
    1,
  );
  return ask({ system: DRAFT_SYSTEM, user, schema: Draft, effort: "high" });
}

const ReplyAnalysis = z.object({
  outcome: z.enum(["yes", "question", "later", "no", "angry", "other"]),
  summary: z.string().describe("One Hebrew sentence: what the owner said"),
  lesson: z
    .string()
    .describe("One Hebrew sentence usable for future emails to other stores, or an empty string if the reply teaches nothing"),
  next_subject: z.string(),
  next_body: z.string(),
});

export function analyzeReply({ store, replyText, findings, settings }) {
  const system = `You help a small Israeli software company handle a reply from an online store owner. The company sent one short email asking permission to send search findings from the owner's site together with a short explanation of its product. You get that email, the reply, the verified findings, and what the company says about its own product.

Classify the reply:
- yes: agrees to receive the material
- question: asks something before deciding
- later: interested but not now
- no: declines
- angry: complains about being contacted or asks to be removed
- other: auto-reply, wrong person, unclear

Then write a lesson only if the reply shows something that would change how the next email to a different store should be written (what caught attention, what put them off, a wording they reacted to). One reply is weak evidence, so phrase it as an observation, and leave it empty when there is nothing specific.

Then draft the next message in spoken, direct Hebrew, plural address, no exclamation marks:
- yes: the full email. List every verified finding (query, what came back, what should have appeared). Then explain the product using only what appears under product_description; if that is empty, write the line [להשלים: תיאור המוצר] instead of inventing capabilities. End with one concrete next step. Because this message is an advertisement sent with consent, the subject starts with the word פרסומת, and the body ends with the sender's name, company and address if given, and the line: אם אינכם מעוניינים לקבל מאיתנו הודעות נוספות, השיבו "הסר".
- question: answer briefly and honestly from the data you have, without adding a sales pitch, and ask again whether to send the material.
- later: a two-line thanks, asking when it suits them.
- no or angry: a one-line apology confirming they will not be contacted again. Nothing else.
- other: leave next_subject and next_body empty.`;
  const user = JSON.stringify(
    {
      store: store.name,
      contact_first_name: store.contactName || null,
      email_we_sent: store.sent,
      reply: replyText,
      verified_findings: findings.map((f) => ({
        query: f.query,
        result: f.status === "zero" ? "zero results" : "results came back, but without the expected products",
        expected_products: f.expected_products,
        check_url: f.url,
      })),
      sender: {
        first_name: settings.senderName,
        company: settings.company,
        address: settings.address || null,
        signature: settings.signature,
      },
      product_description: settings.productDescription || "",
    },
    null,
    1,
  );
  return ask({ system, user, schema: ReplyAnalysis, effort: "high" });
}

const EditLesson = z.object({
  lesson: z.string().describe("One Hebrew sentence, or an empty string if the edit was only about this store's facts"),
});

export function lessonFromEdit({ aiBody, finalBody }) {
  const system = `A salesperson edited an email draft before sending it. Compare the draft with the version that was sent and say, in one Hebrew sentence, what the salesperson prefers that the draft got wrong, phrased as guidance for future drafts to other stores (tone, length, wording, order, what to leave out). If the change only corrected a fact about this particular store, or is too small to mean anything, return an empty string.`;
  return ask({ system, user: JSON.stringify({ draft: aiBody, sent: finalBody }, null, 1), schema: EditLesson, effort: "low" });
}
