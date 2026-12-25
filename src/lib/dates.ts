import { isTranslated, TRANSLATED, type AppLanguage } from "./languages";

const MONTHS: Record<string, number> = {};
const MONTH_NAMES = [
  "january jan जनवरी",
  "february feb फरवरी",
  "march mar मार्च",
  "april apr अप्रैल",
  "may मई",
  "june jun जून",
  "july jul जुलाई",
  "august aug अगस्त",
  "september sept sep सितंबर सितम्बर",
  "october oct अक्टूबर अक्तूबर",
  "november nov नवंबर नवम्बर",
  "december dec दिसंबर दिसम्बर",
];
MONTH_NAMES.forEach((names, i) => names.split(" ").forEach((n) => (MONTHS[n] = i + 1)));

const UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

/** "45", "fifteen" or "forty-five". Returns 0 when it isn't a number it knows. */
function toCount(words: string): number {
  if (/^\d+$/.test(words)) return +words;
  const [first, second] = words.split(/[ -]/);
  const tens = TENS.indexOf(first);
  if (tens < 2) return second ? 0 : Math.max(0, UNITS.indexOf(first));
  if (!second) return tens * 10;
  const unit = UNITS.indexOf(second);
  return unit >= 1 && unit <= 9 ? tens * 10 + unit : 0;
}

const NUKTA = /\u093C/g;
/** Marks that can't be seen, which phones and OCR put inside words. */
const INVISIBLE = /[\u00AD\u200B-\u200F\u2060\uFEFF]/g;

/** One spelling for comparing text: OCR varies in spacing, case, Hindi nukta dots and digit script. */
export function normalise(text: string): string {
  return text
    .normalize("NFC")
    .replace(NUKTA, "")
    .replace(INVISIBLE, "")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function toIso(y: number, m: number, d: number): string | null {
  const date = new Date(Date.UTC(y, m - 1, d));
  const real = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  return real ? date.toISOString().slice(0, 10) : null;
}

/** The single date written in the text. Null if there is none, several, or an impossible one. */
export function parseDate(text: string): string | null {
  const t = normalise(text);
  const found = new Set<string | null>();
  for (const [, d, m, y] of t.matchAll(/(?<!\d)(\d{1,2})[-./](\d{1,2})[-./](\d{4})(?!\d)/g)) {
    found.add(toIso(+y, +m, +d));
  }
  for (const [, d, m, y] of t.matchAll(/(?<!\d)(\d{1,2})(?:st|nd|rd|th)?[\s\-.,]*([a-z]+|[\u0900-\u097f]+)[\s\-.,]*(\d{4})(?!\d)/g)) {
    if (MONTHS[m]) found.add(toIso(+y, MONTHS[m], +d));
  }
  for (const [, m, d, y] of t.matchAll(/([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})(?!\d)/g)) {
    if (MONTHS[m]) found.add(toIso(+y, MONTHS[m], +d));
  }
  return found.size === 1 ? [...found][0] : null;
}

function add(iso: string, count: number, unit: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (unit === "month") {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + count);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  } else {
    date.setUTCDate(date.getUTCDate() + count * (unit === "week" ? 7 : 1));
  }
  return date.toISOString().slice(0, 10);
}

/** Works out the deadline from the letter's own words. Null means unknown. */
export function parseDeadline(evidence: string, noticeDate: string | null): string | null {
  const t = normalise(evidence);
  const relative = t.match(/within\s+(\d{1,3}|[a-z]+(?:[ -][a-z]+)?)(?:\s*\(\w+\))?\s+(day|week|month)s?\s+(?:of|from)\s+(.+)/);
  let deadline: string | null;
  if (relative) {
    const [, amount, unit, anchor] = relative;
    const count = toCount(amount);
    const from = /^(the )?date of (this|the) (letter|notice)\b/.test(anchor)
      ? noticeDate
      : /^(the )?\d/.test(anchor)
        ? parseDate(anchor)
        : null;
    if (count < 1 || !from) return null;
    deadline = add(from, count, unit);
  } else {
    // A period we can't anchor ("within 30 days of receiving this") must not fall through to a nearby date.
    if (/\b(within|days?|weeks?|months?)\b|दिन(?!ांक)|सप्ताह|महीन|माह/.test(t)) return null;
    deadline = parseDate(t);
  }
  // A "deadline" on or before the letter's own date is an old due date or the letter date itself.
  if (deadline && noticeDate && deadline <= noticeDate) return null;
  return deadline;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function todayInIndia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export function formatDate(iso: string, language: AppLanguage = "en"): string {
  if (isTranslated(language)) {
    const [year, month, day] = iso.split("-").map(Number);
    return `${day} ${TRANSLATED[language].months[month - 1]} ${year}`;
  }
  return new Intl.DateTimeFormat(`${language}-IN-u-nu-latn`, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}
