import { daysBetween, normalise, parseDate, parseDeadline } from "./dates";
import { isKycType, type DocType } from "./doc-types";
import type { Extraction, Opinion } from "./extraction";
import type { Visitor } from "./daily-limits";
import { countPhoto, extractFields, readText, secondOpinion } from "./sarvam";
import { safetyLines } from "./safety-line";
import { findScamFlags } from "./scam-check";

/** There is no "safe". The most the app ever says is that it found no warning signs. */
export type ScamResult = "likely" | "not-sure" | "no-signs";

export type Reading = {
  scamResult: ScamResult;
  docType: DocType | null;
  isScam: boolean;
  scamFlags: string[];
  sender: string | null;
  /** YYYY-MM-DD, or null when it isn't known. */
  deadline: string | null;
  daysLeft: number | null;
  needsBetterPhoto: boolean;
  /** The letter's own words for the deadline, to show the user. */
  deadlineWords: string | null;
  /** The letter's own words for what happens if nothing is done. */
  consequence: string | null;
  /** Names after a title such as Mr or श्री, for the user to confirm. They never leave the phone after this. */
  holders: string[];
  /** The letter talks about joint accounts, or may have a second name, so the app asks about a second holder. */
  mentionsJoint: boolean;
  /** Added by the website, so the phone can ask for this letter's explanation to be read aloud. */
  explanationId?: string | null;
};

const MIN_TEXT = 40;
const isWordChar = (c: string | undefined) => c !== undefined && /[\p{L}\p{M}\p{N}]/u.test(c);

/** True only if the words are in the letter as whole words: "1 January" must not match "31 January". */
export function isInLetter(letter: string, evidence: string | null): evidence is string {
  if (!evidence) return false;
  const text = normalise(letter);
  const quote = normalise(evidence);
  if (!quote) return false;
  for (let at = text.indexOf(quote); at !== -1; at = text.indexOf(quote, at + 1)) {
    const startsInsideWord = isWordChar(quote[0]) && isWordChar(text[at - 1]);
    const endsInsideWord = isWordChar(quote.at(-1)) && isWordChar(text[at + quote.length]);
    if (!startsInsideWord && !endsInsideWord) return true;
  }
  return false;
}

/** How many letters differ between two texts. Stops counting once it is more than `most`. */
function slips(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    if (Math.min(...next) > most) return most + 1;
    row = next;
  }
  return row[b.length];
}

/**
 * The letter's own words for a quote, or null when they aren't there. The model sometimes slips while copying: "अपने" for "आपके", or an
 * English h in a Hindi word. This then finds the passage it meant. At most one letter in ten may differ, and every number must be the same.
 */
export function wordsInLetter(letter: string, quote: string | null): string | null {
  if (!quote || isInLetter(letter, quote)) return quote || null;
  const numbers = (text: string) => (text.match(/\d+/g) ?? []).join(" ");
  const wanted = normalise(quote);
  const words = [...letter.matchAll(/\S+/g)];
  const length = wanted.split(" ").length;
  let fewest = Math.floor(wanted.length / 10) + 1;
  let best: string | null = null;
  for (let from = 0; from < words.length; from++) {
    for (const count of [length, length - 1, length + 1]) {
      const last = words[from + count - 1];
      if (count < 1 || !last) continue;
      const passage = letter.slice(words[from].index, last.index + last[0].length);
      const text = normalise(passage);
      if (numbers(text) !== numbers(wanted)) continue;
      const different = slips(wanted, text, fewest - 1);
      if (different < fewest) [fewest, best] = [different, passage];
    }
  }
  return best;
}

/** The same for a quote with a date. A slip must not touch the date, so the quote and the letter have to give the same one. */
function dateInLetter(letter: string, quote: string | null, dateOf: (words: string) => string | null): { words: string; date: string } | null {
  const words = wordsInLetter(letter, quote);
  const date = words && dateOf(words);
  return words && quote && date && date === dateOf(quote) ? { words, date } : null;
}

const HINDI_INITIALS: Record<string, string> = {
  A: "अआऐ", B: "बभ", C: "कचसछ", D: "दडधढ", E: "एइई", F: "फ", G: "गजघ", H: "ह", I: "इईआ", J: "जझ", K: "कख", L: "ल",
  M: "म", N: "न", O: "ओऑ", P: "पफ", R: "र", S: "सशष", T: "तटथठ", U: "उऊय", V: "व", W: "व", Y: "य", Z: "ज",
};

/** Document AI reads a round logo as text: "KB Kesari Bank Ltd". Drops it only when it's the initials of the name, so "HDFC बैंक" stays whole. */
function withoutLogo(sender: string): string {
  const [logo, ...name] = sender.split(/\s+/);
  if (!/^[A-Z]{2,4}$/.test(logo) || name.length < logo.length) return sender;
  const isLogo = [...logo].every((letter, i) => name[i][0] === letter || HINDI_INITIALS[letter]?.includes(name[i][0]));
  return isLogo ? sender.slice(logo.length).trim() : sender;
}

const TITLE = "(?:Mr|Mrs|Ms|Miss|Dr|Smt|Shri|Sri|Kum|M/s|श्रीमती|श्रीमान|श्री|सुश्री|कुमारी|डॉ)(?:\\.\\s*|\\s+)";
const AND = "(?:and|&|व|और|एवं)";
// Roads and colonies are named after people too: "Dr. Ambedkar Road", "Shri Ram Nagar". Nobody puts Mr or Mrs in an address.
const PLACE_TITLE = /^(?:Dr|Smt|Shri|Sri|Kum|श्रीमती|श्री|डॉ)[\s.]/i;
const PLACE =
  /(?:^|[\s.])(?:road|rd|nagar|marg|colony|street|lane|residency|residence|apartments?|society|chowk|sector|block|flat|house|plot|building|bhavan|bhawan|complex|towers?|enclave|vihar|path|circle|cross|layout|village|gali|mohalla|puram|park|gardens?|market|hospital|school|college|station|branch|bank|रोड|मार्ग|नगर|कॉलोनी|गली|चौक|मोहल्ला|भवन|विहार|सोसाइटी|सोसायटी|अपार्टमेंट|सेक्टर|पथ|बाजार|बाज़ार|अस्पताल|स्कूल|शाखा|बैंक)(?=$|[\s.\d-])/iu;
const isPlace = (line: string) => PLACE_TITLE.test(line) && (PLACE.test(line.split(",")[0]) || /\d{3}/.test(line));

/** The people the letter is addressed to. A guardian or "son of" isn't an account holder. */
export function accountHolders(letter: string): { names: string[]; maybeMore: boolean } {
  const lines = letter.split("\n").map((line) => line.trim().replace(/^(?:to|सेवा में)[\s,:-]+/i, ""));
  const startsWithName = (line: string) => new RegExp(`^(?:${AND}\\s+)?${TITLE}\\p{L}`, "iu").test(line) && !isPlace(line);
  const first = lines.findIndex(startsWithName);
  if (first === -1) return { names: [], maybeMore: false };
  const address = [lines[first]];
  let maybeMore = false;
  for (const line of lines.slice(first + 1)) {
    if (!startsWithName(line)) break;
    // A second name counts only when the letter joins the two. Otherwise the user is asked.
    const joined = new RegExp(`^${AND}\\s`, "iu").test(line) || new RegExp(`(?:[\\s,]${AND}|&)$`, "iu").test(address.at(-1)!) || /\bjoint\b|संयुक्त/i.test(`${address.join(" ")} ${line}`);
    if (!joined) {
      maybeMore = true;
      break;
    }
    address.push(line);
  }
  const names = address
    .join(" & ")
    .replace(/\(.*?\)/g, " ")
    .split(/(?:^|\s)(?:[scwd]\/o|son of|wife of|daughter of|care of|through|guardian|अभिभावक|पुत्र|पुत्री|पत्नी|द्वारा)(?![\p{L}\p{M}])/iu)[0]
    .split(new RegExp(`\\s*(?:&|,|\\s(?:and|व|और|एवं)\\s)\\s*(?=(?:${AND}\\s+)?${TITLE})`, "iu"))
    .map((name) => name.replace(new RegExp(`^${AND}\\s+`, "iu"), "").replace(new RegExp(`(?:[\\s,]+${AND}|[\\s,&])+$`, "iu"), "").replace(/\s+/g, " ").trim())
    .filter((name) => name && !isPlace(name))
    .slice(0, 4);
  return { names, maybeMore };
}

const WEB_ADDRESS = /[\s·•|,–-]*(?:https?:\/\/|www\.)\S+/gi;

function checkedSender(letter: string, { value, evidence: quote }: Extraction["sender"]): string | null {
  const evidence = wordsInLetter(letter, quote)?.replace(WEB_ADDRESS, "");
  if (!evidence?.trim()) return null;
  const wordsOf = (s: string) => normalise(s).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const quoted = new Set(wordsOf(evidence));
  const valueWords = wordsOf(value ?? "");
  if (value && valueWords.length && valueWords.every((w) => quoted.has(w))) return withoutLogo(value);
  return withoutLogo(evidence.split("\n").map((line) => line.trim()).filter(Boolean).join(", "));
}

function scamReading(scamFlags: string[]): Reading {
  return {
    scamResult: "likely",
    docType: "scam_message",
    isScam: true,
    scamFlags,
    sender: null,
    deadline: null,
    daysLeft: null,
    needsBetterPhoto: false,
    deadlineWords: null,
    consequence: null,
    holders: [],
    mentionsJoint: false,
  };
}

/** The model's quotes that really are in the message, word for word. They count even when they look like advice: "tell nobody the OTP except me". */
const exactWords = (letter: string, quotes: string[]) => quotes.filter((quote) => quote.trim().length > 3 && isInLetter(letter, quote)).map((quote) => quote.replace(/\s+/g, " ").trim());

/** The letter reader's warnings. Quoting nothing but the bank's own safety sentence isn't one. The second opinion's quotes are never filtered. */
function readerQuotes(letter: string, found: Extraction): string[] {
  const quotes = exactWords(letter, found.scamFlags);
  const safety = quotes.length ? safetyLines(letter) : [];
  return safety.length ? quotes.filter((quote) => !safety.some((line) => isInLetter(line, quote))) : quotes;
}

function says(quotes: string[]): Reading {
  const different = quotes.filter((quote, i) => !quotes.some((other, j) => (j < i ? other.includes(quote) : j > i && other !== quote && other.includes(quote))));
  return scamReading(different.slice(0, 3).map((quote) => `It says: “${quote}”`));
}

/**
 * Puts the three checks together (owner's rule, 25 Dec).
 * - A warning from the code rules is final.
 * - Sarvam reads the letter and also gives a second opinion. Both must warn, with words that really are in the message, before the app says "likely a scam".
 * - If only one of them warns, or either has no clear answer, the result is "not sure". It is never "no warning signs".
 * - The bank's own safety sentence isn't a warning, unless the rest of the message asks for something. See safety-line.ts.
 */
export function withOpinion(reading: Reading, letter: string, found: Extraction, opinion: Opinion | null): Reading {
  if (reading.scamResult === "likely") return reading;
  const fromReader = readerQuotes(letter, found);
  const readerWarns = fromReader.length > 0 || found.docType.value === "scam_message";
  if (!readerWarns && opinion?.verdict === "no_signs") return reading;
  const quotes = [...fromReader, ...exactWords(letter, opinion?.quotes ?? [])];
  // With no second opinion at all there is nothing to disagree with, so the letter reader's exact words are enough.
  const agreed = opinion ? readerWarns && opinion.verdict === "likely_scam" : fromReader.length > 0;
  return agreed && quotes.length ? says(quotes) : { ...reading, scamResult: "not-sure" };
}

/** Turns the model's claims into facts. Anything the letter's own words don't support becomes unknown. */
export function checkExtraction(letter: string, found: Extraction, today: string): Reading {
  const scamFlags = findScamFlags(letter);
  if (scamFlags.length) return scamReading(scamFlags);

  // The model's own warnings are weighed in withOpinion. Here they only stop the app from saying "no warning signs".
  const readerWarns = found.docType.value === "scam_message" || readerQuotes(letter, found).length > 0;
  const docType = !readerWarns && wordsInLetter(letter, found.docType.evidence) ? found.docType.value : null;
  const noticeDate = dateInLetter(letter, found.noticeDate.evidence, parseDate)?.date ?? null;
  const due = dateInLetter(letter, found.deadline.evidence, (words) => parseDeadline(words, noticeDate));
  let deadline = due?.date ?? null;
  // Reminders mention the old due date too. Without the letter's own date we can't tell them apart.
  if (deadline && !noticeDate && deadline < today) deadline = null;
  const sender = checkedSender(letter, found.sender);
  const consequence = wordsInLetter(letter, found.consequence?.evidence ?? null);
  const { names: holders, maybeMore } = accountHolders(letter);

  return {
    scamResult: readerWarns ? "not-sure" : "no-signs",
    docType,
    isScam: false,
    scamFlags: [],
    sender,
    deadline,
    daysLeft: deadline ? daysBetween(today, deadline) : null,
    needsBetterPhoto: !docType || !sender || (isKycType(docType) && !deadline),
    deadlineWords: deadline && due ? due.words : null,
    consequence: consequence && consequence.replace(/\s+/g, " ").trim(),
    holders,
    mentionsJoint: maybeMore || /\bjoint\b|संयुक्त/i.test(letter),
  };
}

const NOTHING_READ: Reading = {
  scamResult: "not-sure",
  docType: null,
  isScam: false,
  scamFlags: [],
  sender: null,
  deadline: null,
  daysLeft: null,
  needsBetterPhoto: true,
  deadlineWords: null,
  consequence: null,
  holders: [],
  mentionsJoint: false,
};

/** Too short to be a letter, but "Sir, six digits aaye?" can still be a fraud. It can be called a scam, never fine. */
export function shortMessage(letter: string, opinion: Opinion | null): Reading {
  const quotes = opinion?.verdict === "likely_scam" ? exactWords(letter, opinion.quotes) : [];
  return quotes.length ? says(quotes) : NOTHING_READ;
}

type Input = { image: Uint8Array; mimeType: string; today: string; visitor?: Visitor };

/** Reads a letter. On the public site it counts one photo, and a reading that fails or finds nothing gives the phone its photo back. */
export async function readLetter(input: Input): Promise<Reading> {
  const giveBack = await countPhoto(input.image, input.visitor);
  try {
    const reading = await read(input);
    if (!reading.isScam && !reading.docType && !reading.sender && !reading.deadline) await giveBack();
    return reading;
  } catch (error) {
    await giveBack();
    throw error;
  }
}

async function read(input: Input): Promise<Reading> {
  const letter = await readText(input.image, input.mimeType);
  const scamFlags = findScamFlags(letter);
  if (scamFlags.length) return scamReading(scamFlags);
  if (letter.trim().length < MIN_TEXT) return shortMessage(letter, /\p{L}/u.test(letter) ? await secondOpinion(letter) : null);
  const [found, opinion] = await Promise.all([extractFields(letter), secondOpinion(letter)]);
  return withOpinion(checkExtraction(letter, found, input.today), letter, found, opinion);
}
