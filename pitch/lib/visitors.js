// An EXAMPLE of the visitors report, built from the store's real products. The visitors are not real:
// the card says so. It shows what the dashboard looks like, with follow-ups worth sending.

const CITIES = ["תל אביב", "חיפה", "ירושלים", "ראשון לציון", "באר שבע", "רמת גן", "נתניה", "חולון"];
const DEVICES = ["נייד", "נייד", "נייד", "מחשב"];

function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const brief = (p) => ({ id: p.id, title: p.title, image: p.image, price: p.price, url: p.url });

export function exampleVisitors(store, showcases = []) {
  const withImage = store.products.filter((p) => p.image);
  if (withImage.length < 4) return null;
  const rnd = seeded(store.domain);
  const take = () => withImage[Math.floor(rnd() * withImage.length)];
  const sameType = (p) => withImage.filter((q) => q.id !== p.id && q.type && q.type === p.type);
  const city = () => CITIES[Math.floor(rnd() * CITIES.length)];
  const device = () => DEVICES[Math.floor(rnd() * DEVICES.length)];

  const a = take();
  const aAlt = sameType(a)[0] || take();
  const b1 = take();
  const b2 = take();
  const c = take();
  const failed = showcases[0];

  const visitors = [
    {
      who: `גולש/ת מ${city()}`,
      device: device(),
      minutes: 3 + Math.floor(rnd() * 6),
      saw: [brief(a), brief(a), brief(aAlt)],
      did: "צפה במוצר פעמיים ויצא",
      followUp: `תזכורת עם המוצר, ולצידו "${aAlt.title}"`,
    },
    {
      who: `גולש/ת מ${city()}`,
      device: device(),
      minutes: 2 + Math.floor(rnd() * 4),
      saw: [brief(b1), brief(b2)],
      did: failed ? `חיפש "${failed.query}" ולא מצא` : "עבר בין כמה קטגוריות ויצא",
      followUp: failed ? `Let's מחבר את "${failed.query}" למוצרים שלכם, ואפשר לשלוח לו את המוצר הזה` : "הצעה עם המוצר שצפה בו הכי הרבה זמן",
    },
    {
      who: `גולש/ת מ${city()}`,
      device: device(),
      minutes: 5 + Math.floor(rnd() * 8),
      saw: [brief(c)],
      did: "הוסיף לסל ולא סיים הזמנה",
      followUp: "תזכורת אחרי 24 שעות עם המוצר",
    },
  ];
  return { example: true, visitors };
}
