import { daysBetween, normalise, parseDate, parseDeadline } from "./dates";
import { isKycType, type DocType } from "./doc-types";
import type { Extraction } from "./extraction";
import { extractFields, readText } from "./sarvam";

export type Reading = {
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

function checkedSender(letter: string, { value, evidence }: Extraction["sender"]): string | null {
  if (!isInLetter(letter, evidence)) return null;
  const wordsOf = (s: string) => normalise(s).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const quoted = new Set(wordsOf(evidence));
  const valueWords = wordsOf(value ?? "");
  if (value && valueWords.length && valueWords.every((w) => quoted.has(w))) return value;
  return evidence.split("\n").map((line) => line.trim()).filter(Boolean).join(", ");
}

/** Turns the model's claims into facts. Anything the letter's own words don't support becomes unknown. */
export function checkExtraction(letter: string, found: Extraction, today: string): Reading {
  const docType = isInLetter(letter, found.docType.evidence) ? found.docType.value : null;

  if (docType === "scam_message" || found.scamFlags.length > 0) {
    return {
      docType: "scam_message",
      isScam: true,
      scamFlags: found.scamFlags.length ? found.scamFlags : ["It reads like a known KYC fraud message"],
      sender: null,
      deadline: null,
      daysLeft: null,
      needsBetterPhoto: false,
      deadlineWords: null,
    };
  }

  const noticeDate = isInLetter(letter, found.noticeDate.evidence) ? parseDate(found.noticeDate.evidence) : null;
  const deadlineWords = isInLetter(letter, found.deadline.evidence) ? found.deadline.evidence : null;
  const deadline = deadlineWords ? parseDeadline(deadlineWords, noticeDate) : null;
  const sender = checkedSender(letter, found.sender);

  return {
    docType,
    isScam: false,
    scamFlags: [],
    sender,
    deadline,
    daysLeft: deadline ? daysBetween(today, deadline) : null,
    needsBetterPhoto: !docType || !sender || (isKycType(docType) && !deadline),
    deadlineWords: deadline ? deadlineWords : null,
  };
}

export async function readLetter(input: { image: Uint8Array; mimeType: string; today: string }): Promise<Reading> {
  const letter = await readText(input.image, input.mimeType);
  if (letter.trim().length < MIN_TEXT) {
    return {
      docType: null,
      isScam: false,
      scamFlags: [],
      sender: null,
      deadline: null,
      daysLeft: null,
      needsBetterPhoto: true,
      deadlineWords: null,
    };
  }
  return checkExtraction(letter, await extractFields(letter), input.today);
}
