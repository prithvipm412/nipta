import { TRANSLATED, type Translated } from "./languages";

/** The zero of each script's own numerals. The nine digits after it follow in order. */
const ZEROS = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];
const SCRIPTS: Record<Translated, RegExp> = {
  bn: /\p{Script=Bengali}/u,
  gu: /\p{Script=Gujarati}/u,
  kn: /\p{Script=Kannada}/u,
  ml: /\p{Script=Malayalam}/u,
  mr: /\p{Script=Devanagari}/u,
  or: /\p{Script=Oriya}/u,
  pa: /\p{Script=Gurmukhi}/u,
  ta: /\p{Script=Tamil}/u,
  te: /\p{Script=Telugu}/u,
};
const ENGLISH_MONTHS = "jan(?:uary)? feb(?:ruary)? mar(?:ch)? apr(?:il)? may june? july? aug(?:ust)? sep(?:t(?:ember)?)? oct(?:ober)? nov(?:ember)? dec(?:ember)?".split(" ");

const PLACEHOLDER = /\{[^{}]*\}/g;
const plainDigits = (text: string) =>
  text.replace(/\p{Nd}/gu, (digit) => {
    const zero = ZEROS.find((first) => digit.charCodeAt(0) >= first && digit.charCodeAt(0) < first + 10);
    return zero ? String(digit.charCodeAt(0) - zero) : digit;
  });
const numbers = (text: string) => (text.match(/\d+(?:[,.]\d+)*/g) ?? []).map((number) => number.replaceAll(",", ""));
const amounts = (text: string) => [...text.matchAll(/₹\s*(\d+(?:[,.]\d+)*)?/g)].map(([, number = "none"]) => number.replaceAll(",", ""));
const webAddresses = (text: string) => (text.match(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi) ?? []).map((address) => address.toLowerCase());

/** Every date, such as "31-1-2027", whichever way round it is written. A month without a number beside it is a word, not a date. */
function dates(text: string, months: readonly string[], endings = false): string[] {
  const found = [...text.matchAll(/(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?!\d)/g)].map(([, day, month, year]) => `${+day}-${+month}-${year}`);
  months.forEach((name, i) => {
    // Many of the nine languages add endings to a month. Not to a short name such as "May", which is part of other words.
    const wholeWord = endings && [...name].length > 4 ? "" : "(?![\\p{L}\\p{M}])";
    const month = new RegExp(`(?<![\\p{L}\\p{M}])(?:${name.normalize("NFC")})${wholeWord}`, "giu");
    for (const { index, 0: word } of text.matchAll(month)) {
      const before = /(\d+)[^\d{}]{0,6}$/.exec(text.slice(0, index))?.[1];
      const [, next, last] = /^[^\d{}]{0,6}(\d+)(?:[^\d{}]{1,6}(\d{4}))?(?!\d)/.exec(text.slice(index + word.length)) ?? [];
      const parts = [before, next, last].filter((part) => part !== undefined);
      if (parts.length) found.push(`${parts.find((part) => part.length <= 2) ?? ""}-${i + 1}-${parts.find((part) => part.length === 4) ?? ""}`);
    }
  });
  return found;
}

const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");

/**
 * What a translated line lost or added, or null when it kept every fact of the English: the placeholders, numbers, dates, ₹ amounts and web
 * addresses (owner's rule, 25 Dec). It must also be written in its own script. A line that fails is shown in English instead.
 */
export function lostFact(english: string, translated: string, language: Translated): string | null {
  const [from, to] = [english, translated].map((text) => plainDigits(text.normalize("NFC")));
  if (!same(from.match(PLACEHOLDER) ?? [], to.match(PLACEHOLDER) ?? [])) return "a placeholder";
  const [plainFrom, plainTo] = [from, to].map((text) => text.replace(PLACEHOLDER, " "));
  if (/[{}]/.test(plainTo)) return "a placeholder";
  // Money must be written with ₹. "Rs" and "rupees" can't be followed into nine languages.
  if (/\brs\b|rupee/i.test(plainFrom) || !same(amounts(plainFrom), amounts(plainTo))) return "an amount";
  if (!same(dates(from, ENGLISH_MONTHS), dates(to, TRANSLATED[language].months, true))) return "a date";
  if (!same(numbers(plainFrom), numbers(plainTo))) return "a number";
  if (!same(webAddresses(plainFrom), webAddresses(plainTo))) return "a web address";
  const letters: string[] = plainTo.match(/\p{L}/gu) ?? [];
  const own = letters.filter((letter) => SCRIPTS[language].test(letter));
  if (!own.length || letters.some((letter) => !SCRIPTS[language].test(letter) && !/\p{Script=Latin}/u.test(letter))) return "its own script";
  return null;
}
