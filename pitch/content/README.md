# The chat's knowledge, prompts and words

Everything the agents say or know is here (and in pitch/bank for the demos), never inside the code. Edit a file,
restart the server (`node pitch/serve.js`), and the chat uses it. Facts must stay true: nothing here may be invented.

## agents/: the prompts (how each agent thinks and talks)
| File | Agent | Read by |
|---|---|---|
| `agents/sales.md` | The sales agent in the chat: how it sells, never pushes, writes, shows modules | lib/brain.js `freeTurn` (system prompt) |
| `agents/store-unique.md` | Reads the store's About page (found by lib/about.js) for what makes it itself: the opening good word, and `about_page` for the sales agent | lib/about.js |
| `agents/shopper-searches.md` | Writes the searches a shopper would type for a product, from its photo (the photo-search demo) | lib/semantic.js |

Three more prompts are LETS's own and stay in the LETS repo (read only, never copied): the store-answer prompt
(`answer_site`, lib/answers.js), the photo-caption prompt (`caption`, lib/brain.js `readPhoto`) and the colour-names
prompt (`colour_names`, lib/tags.js). LETS's colours (shades, families, their Hebrew names and swatches, the names
its code reads) are read from its Catalog files too (lib/lets.js `colourVocabulary`).

## knowledge/: what the agents know (the knowledge center)
| File | What | Given to the agent as |
|---|---|---|
| `knowledge/facts.md` | What Let's does, what we believe, what we measured, the 3-store estimate, what is internal | `from_the_founder` |
| `knowledge/us.md` | Who we are, how we work with a store, what we offer every store, how the call is talked about | `about_us` |
| `knowledge/links.json` | Our addresses: the site, the demo store, the plugin in the Shopify App Store | `links`, and the link chips |
| bylets.com (read live, lib/site.js) | What Let's is, prices, FAQ | `about_lets` |

The agent also gets, each turn: the module bank (pitch/bank, as `modules`), the visitor (name, visits), their store,
the searches measured on it, what was shown and the last 12 messages.

## The memory bank (lib/recall.js)
What the chat knows about each visitor for the whole conversation and their next visits, kept on the visitor (`memory`):
whether the open store is our demo store or theirs, that they have no site, their own store, and the notes the agent
writes as it learns (`remember`: their business, a worry, a no). The agent gets it every turn as `memory`; every fixed
line passes through it.

## chat/: the fixed lines (used with or without Claude)
| File | What |
|---|---|
| `chat/voice.json` | Every line the chat says by itself: greetings, openings, praise, store, search, answers, scan, the end of the flow, the option chips, problems |
| `chat/intents.json` | Without Claude: what a message means (regex) and the reply, first match wins |
| `chat/demo-words.json` | On our demo store, how the fixed lines speak of the store as ours ("המוצרים שלך" → "המוצרים של Plenty") |
| `chat/front.json` | The chat window's own words: the input's rotating placeholders, the buttons' labels, "show the products" |
| `chat/cards.json` | The store card's words and the product card's badges |

## Two languages: the chat's and the screens'
lib/language.js holds both, and every file below follows one of them. A file in another language is the Hebrew file
with `<file>.en.json` beside it, laid over it: objects merge key by key, a list replaces the Hebrew list whole. A key
the overlay leaves out stays Hebrew.

- **The chat's language** is the visitor's: Hebrew, or English when the chat is opened with `?lang=en` (kept on the
  visitor, so their next visits stay in it). It covers everything the chat says: `chat/*`, `site-modules.json` (our own
  pages), the module bank's words (`pitch/bank/en/<id>.json` over each module: name, chip, again, intro, why, offer,
  ask, cta) and the lines in `tags.json` said instead of a demo. Claude gets it as `chat_language` and writes in it
  (agents/sales.md). knowledge/ and agents/ stay as they are, in one language.
- **The screens' language** is the store's (Hebrew or English, as LETS draws its search and panel; any other language
  gets English), decided once per store (`store.lang`, from its home page's `<html lang>`, else its product names).
  It covers the demo screens' words below, and LETS's own words (the drawer's WORDS, every module's lang/he and
  lang/en).

So an English chat on a Hebrew store talks in English and shows the store's screens in Hebrew, and the other way round.

The screens' words (and site-modules.json, in the chat's language):

| File | What |
|---|---|
| `search-window.json` | The search window demo |
| `search-pdp.json` | The product-page row demo |
| `screens.json` | The answer card, the photo-reading card and the plain search card |
| `tags.json` | The tagging demos: `tags` (the tags Let's gives a product), `colors` (the window's colour filter), `semantic` (a search by meaning). What each says instead of a demo (`needs_model`, `unread`, `none`) is in the chat's language |
| `site-modules.json` | The modules drawn like bylets.com's personal pages: `found` (the searches checked on their store, a verdict per kind), `together` (how we work with a store, what every store gets), `us` (the founders, their photos, the 12 years). Our own page, so in the chat's language |
| `panel/*.json` | The dashboard screens |
| `admin.json` | The admin panel |

## pitch/bank: the demos the agent can show
One file per module: what it shows (`shows`), what the owner controls (`control`), when to use it (`use_when`), what
comes next (`next`), and its words: `intro` (said before it), `why` (said after it, from the facts), `offer` (the
question that offers it), `chip` (its option button). `_flow.json` holds the flow's numbers. `en/<id>.json` holds a
module's words in English (only the words; what it shows and when stays in the one file).

`ask` (optional): a question to the owner the module answers, asked instead of the offer:
`question` (variants), `no` (the button: "לא, תראה לי"), `knew` (the "I know" chip), `answer` (the module's words
when it opens as the answer). Example: panel.insights asks "אתה יודע איזה מוצר הכי הרבה גולשים צפו בו, ולא הוסיפו לסל?"

`skip_when` (optional): where the module is never offered (not in the next step, not in the chips): `demo` (our
demo store), `has_lets` (a store whose search already is Let's), `no_showcases` (the searches checked on the store are
not ready yet). Example: `found`.
