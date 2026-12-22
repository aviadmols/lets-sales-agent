import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIR = path.join(root, "data");
const FILE = path.join(DIR, "db.json");

const DEFAULT_ANGLES = [
  {
    id: "zero_hit",
    name: "אפס תוצאות על מוצר שקיים",
    instruction:
      "פתח בעובדה היבשה: חיפשתי אצלכם את השאילתה וקיבלתי אפס תוצאות, למרות שהמוצר קיים בחנות. ציין שם של מוצר אחד שהיה צריך להופיע.",
  },
  {
    id: "customer_voice",
    name: "מנקודת המבט של הלקוח",
    instruction:
      "פתח מהצד של הקונה: מי שמקליד את השאילתה באתר רואה שאין תוצאות ומסיק שאתם לא מוכרים את זה, למרות שהמוצר נמצא אצלכם.",
  },
  {
    id: "try_it",
    name: "נסו בעצמכם",
    instruction:
      "אמור מה הקלדת ומה חזר, ומיד אחר כך הזמן אותם לבדיקה של עשר שניות: הקלידו את אותה שאילתה בחיפוש באתר שלכם ותראו בעצמכם. אחר כך אמור מה היה צריך להופיע.",
  },
  {
    id: "question_first",
    name: "שאלה סקרנית",
    active: false, // סותרת את כלל הפתיחה (קביעה, לא שאלה); אפשר להפעיל בלשונית הלמידה
    instruction:
      "פתח בשאלה קצרה ועניינית שמבוססת על הממצא (למשל: ידעתם שחיפוש של השאילתה אצלכם מחזיר אפס תוצאות?), ואז פרט במשפט אחד.",
  },
  {
    id: "count_gap",
    name: "פער בין הקטלוג לחיפוש",
    instruction:
      "פתח בפער: יש אצלכם מוצרים מהסוג הזה, אבל החיפוש של השאילתה לא מראה אותם. השתמש רק במספרים שמופיעים בנתונים.",
  },
];

const DEFAULTS = {
  stores: [],
  angles: DEFAULT_ANGLES.map((a) => ({ active: true, ...a })),
  lessons: [],
  contacted: [],
  settings: {
    senderName: "אביעד",
    company: "LETS",
    descriptor: "אנחנו מפתחים חיפוש לחנויות אונליין בעברית",
    signature: "אביעד\nLETS · lets.co.il",
    address: "",
    productDescription: "",
  },
};

let db;

export function load() {
  if (db) return db;
  fs.mkdirSync(DIR, { recursive: true });
  let saved = {};
  if (fs.existsSync(FILE)) saved = JSON.parse(fs.readFileSync(FILE, "utf8"));
  db = { ...structuredClone(DEFAULTS), ...saved };
  db.settings = { ...DEFAULTS.settings, ...(saved.settings || {}) };
  return db;
}

export function save() {
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, FILE);
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
