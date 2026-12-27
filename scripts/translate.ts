/**
 * Translates the app's fixed English text into the nine new languages, once, with Sarvam Translate. The files in src/data/translations are the result.
 *   npx tsx scripts/translate.ts                                                           shows what it would cost
 *   SARVAM_MODE=live npx tsx --env-file=.env.local scripts/translate.ts ta bn              translates into these languages, or "all"
 * Each piece of text is remembered on this computer (logs/cache), so after a change only the changed ones are paid for. The app never runs this.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { lostFact } from "../src/lib/keeps-facts";
import { TRANSLATED_LANGUAGES, type Translated } from "../src/lib/languages";
import { translateLine } from "../src/lib/sarvam";
import type { SavedLines } from "../src/lib/translate";
import { MACHINE_NOTE } from "../src/app/language-picker";
import { SCAM_RESULT } from "../src/app/scam-result";
import { SCREENS } from "../src/app/screen-text";
import { NO_REPLY } from "../src/lib/rules";
import { englishLines, LEFT_IN_ENGLISH, PUT_TOGETHER, TURNED_DOWN } from "./english-lines";

const UNCHANGED = "Give a self-declaration that your KYC details have not changed.";
const ENOUGH = "That is usually enough.";
const MAY_ASK = "The bank may still ask for new documents, for example if the ones it has have expired.";
const TAKE_ID = "Take your ID and address proof with you, just in case.";
const FINAL_WORD = "The bank's own letter and branch have the final word.";
const BANK_FIRST = "Complain to your bank first.";
const THEN_RBI = "If the bank doesn't reply to your complaint within 30 days, or you aren't satisfied with its reply, you can complain to RBI for free at cms.rbi.org.in.";
const LONGER = "Some kinds of complaint have a longer wait.";

/** Lines that mean the same to the reader share one translation, so it's paid for once. A line can also be put together from two. */
const PIECES: Record<string, string[]> = {
  "Do this by": ["Last date"],
  [NO_REPLY.en.bankFirst]: [BANK_FIRST, "Keep the complaint number, the date and a copy."],
  [NO_REPLY.en.thenRbi]: [THEN_RBI, LONGER],
  [`${UNCHANGED} ${ENOUGH} ${MAY_ASK} ${TAKE_ID}`]: [UNCHANGED, ENOUGH, MAY_ASK, TAKE_ID],
  "One ID from the list below": ["Any one of these IDs"],
  Deadline: ["Last date"],
  "Your task": ["Your pending work"],
  "Your tasks": ["Your pending work"],
  "Use another photo": ["Choose another photo"],
  "Update your KYC details with the bank": ["The bank would like you to update your KYC details."],
  "Update your KYC details with the bank (this is a reminder)": ["The bank would like you to update your KYC details.", "This is a reminder."],
  "Give the bank your PAN or Form 60": ["The bank would like you to give your PAN or Form 60."],
  "Give the bank an ID document that shows your current address": ["The bank would like you to give an ID document that shows your current address."],
  "Update the account because its holder has turned 18": ["The bank would like you to update the account, because its holder has turned 18."],
  "Give your bank the self-declaration that your KYC details have not changed.": [UNCHANGED],
  "Give your bank the self-declaration with your new address.": ["Give a self-declaration with your new address."],
  "Give your bank your PAN, or Form 60 if you don't have a PAN.": ["Give the bank your PAN, at your branch or in another way your letter allows. If you don't have a PAN, fill in and give Form 60 instead."],
  "Give your branch one ID that shows your current address.": ["The bank would like you to give an ID document that shows your current address."],
  "One ID with your current address, from the list below": ["Find one ID from the list below that shows your current address."],
  "Take them to your branch and say what has changed. The bank may ask for something more.": ["Take your documents to your branch and say what has changed.", "The bank may ask for something more."],
  "The account holder should take them to the branch.": ["The account holder should take the documents to the branch."],
  "This is a joint account, so every holder must do this.": ["This is a joint account. Every account holder must do all of this."],
  "We couldn't find a definite last date in this letter. Please ask your branch.": ["We don't know the last date. Ask your branch."],
  "Nipta explains letters. It is not legal or financial advice. The bank's own letter and branch have the final word.": ["Nipta explains letters. It is not legal or financial advice.", FINAL_WORD],
  "These steps follow RBI's KYC rules. Your bank's letter and branch have the final word.": ["These steps follow RBI's KYC rules.", FINAL_WORD],
};

/**
 * Some lines can be misread. "From" came back as "from here", a "letter" as a letter of the alphabet, and "the bank would like you to give your PAN" as
 * "the bank would like to give your PAN". This is sent instead. It means the same. "Please" keeps the polite form of "you".
 */
const CLEARER: Record<string, string> = {
  [MACHINE_NOTE]: "This is a machine translation. No person has checked it yet. The app can read bank letters written in English or Hindi.",
  [SCREENS.en.photoNote]: "When you add a photo, it goes to Sarvam's document reader, which may keep it for up to 45 days. Nipta's website doesn't keep a copy.",
  "Nipta explains letters. It is not legal or financial advice.": "The Nipta app explains the letters that banks send. It is not legal or financial advice.",
  [FINAL_WORD]: "What the bank's own letter and your branch say is final.",
  [THEN_RBI]: "If the bank doesn't reply to your complaint within 30 days, or you aren't satisfied with its reply, you can complain to RBI for free at {X}.",
  [LONGER]: "For some kinds of complaint, the waiting period is longer.",
  [NO_REPLY.en.timeLimit]: "Complain to RBI within 90 days after that waiting period ends, or after the bank's last message, whichever is later.",
  [NO_REPLY.en.lastDate]: "Even if you complain, do the KYC work by the last date in the bank's letter.",
  [ENOUGH]: "This is usually enough.",
  [MAY_ASK]: "The bank may still ask for new documents, for example if the documents you gave earlier have expired.",
  [TAKE_ID]: "Please take your ID and address proof with you as a precaution.",
  "The bank would like you to update your KYC details.": "The bank has asked you to update your KYC details.",
  "The bank would like you to give your PAN or Form 60.": "The bank has asked you to give it your PAN or Form 60.",
  "The bank would like you to give an ID document that shows your current address.": "The bank has asked you to give it an ID document that shows your current address.",
  "The bank would like you to update the account, because its holder has turned 18.": "The bank has asked you to update the account, because its holder has turned 18.",
  "This letter is from {bank}.": "This letter has come from {bank}.",
  "Check another letter": "Check another bank letter",
  "We couldn't read this photo. Please take a new one in good light, with the whole letter in view.": "We couldn't read this photo. Please take a new one in good light, with the whole page in view.",
  "It asks for an OTP, PIN, password or card details. A real bank never does.": "It asks for an OTP, PIN, password or card details. A real bank never asks for these.",
  "It asks for your net banking or ATM login details. A real bank never does.": "It asks for your net banking or ATM login details. A real bank never asks for these.",
  "It uses a personal email address, not a bank's.": "It uses a personal email address, not the bank's email address.",
  "It asks for a payment by UPI. Updating KYC doesn't need one.": "It asks for a payment by UPI. No payment is needed to update KYC.",
  "Not sure. Check with your bank's official number before doing anything.": "Not sure. Before doing anything, call your bank on its official number and ask.",
  "Give the bank your PAN, at your branch or in another way your letter allows. If you don't have a PAN, fill in and give Form 60 instead.":
    "Please give the bank your PAN. You can do this at your branch, or in another way that the letter allows. If you don't have a PAN, fill in and give Form 60 instead.",
  "Aadhaar (proof that you have it)": "Proof of having an Aadhaar number",
  "The account holder's signature, given at the branch": "The account holder must sign at the branch",
  "Read it aloud": "Please listen to this",
  "Save to my tasks": "Please add this to my tasks",
  From: "Sender",
  Back: "Go back",
  Correct: "Yes, this is correct",
  Stop: "Stop the voice",
  "Fix something": "Correct a mistake",
  "Show less": "Show less of the letter",
  "Not known": "Date not known",
  "Good to know": "Useful to know",
  "What to do": "What you need to do",
  "What you need": "Documents you need",
  "Where are you with it?": "How far has this work progressed?",
  "Not done yet": "I have not done it yet",
  "The bank says it's done": "The bank says the work is complete",
  "That didn't work": "That did not succeed",
  "Stop. Likely a scam": "Stop. This is probably a fraud.",
  "Not sure about this one": "We are not sure about this bank letter",
};

/**
 * What came back wrong in one language, found by reading every line: "no person" as "no woman", "your PAN" as "their PAN", "any link" as "a group of
 * links", "the letter of another bank". This is sent there instead. Punjabi spelled the web address in its own letters, so there {X} stands for it.
 */
const CHECKED_BY_NOBODY = "This is a machine translation. Nobody has checked it yet. The app can read bank letters written in English or Hindi.";
const HURRIES = "It hurries you by giving you only a few hours, or only today.";
/** A scam warning may not get weaker. "Likely" came back as "may be" and "never" as "not", so these firmer words are sent (owner's decision, 26 Dec). */
const LIKELY = SCAM_RESULT.likely.en;
const HIGH = "There is a high chance that this is a fraud.";
const VERY_HIGH = "The chance that this is a fraud is very high.";
const OFFICIAL = "Contact your bank only through its official number or branch, never through this message.";
/** These lost the "for example", so it sounded as if the bank asks only when a document has expired. In two sentences it stays. */
const FOR_EXAMPLE = "The bank may still ask for new documents. For example, the documents you gave earlier may have expired.";
/** Malayalam took {X} for a phone number. */
const ON_WEBSITE = "If the bank doesn't reply to your complaint within 30 days, or you aren't satisfied with its reply, you can complain to RBI for free on the website {X}.";
/** Tamil tied the 90 days only to the end of the wait. In this order, four other languages had them count from the later of the two. */
const LATER_FIRST = "After that waiting period ends, or after the bank's last message, whichever is later, complain to RBI within 90 days.";
/** The same for Malayalam, in fewer letters, because only 26 paise were left. */
const LATER_FIRST_SHORT = "After that wait ends, or after the bank's last message, whichever is later, complain to RBI within 90 days.";
const REWORDED: Partial<Record<Translated, Record<string, string>>> = {
  gu: { [SCREENS.en.scam]: `Stop. ${HIGH}` },
  kn: {
    [MAY_ASK]: FOR_EXAMPLE,
    [LIKELY]: `${VERY_HIGH} ${OFFICIAL}`,
    "It rushes you with a deadline of hours or today.": HURRIES,
    "You may also need the originals and one copy that you have signed. Check with your branch.": "The originals may also be needed, and one copy signed by you. Check with your branch.",
  },
  ml: {
    [MAY_ASK]: FOR_EXAMPLE,
    [THEN_RBI]: ON_WEBSITE,
    [NO_REPLY.en.timeLimit]: LATER_FIRST_SHORT,
    [SCREENS.en.scam]: `Stop. ${VERY_HIGH}`,
    [LIKELY]: `${VERY_HIGH} ${OFFICIAL}`,
    [MACHINE_NOTE]: CHECKED_BY_NOBODY,
    [SCREENS.en.dont]: "Do not click on any link at all. Do not share an OTP, PIN or card number. Do not install anything.",
  },
  mr: { "Check another letter": "Check one more bank letter" },
  or: {
    [MACHINE_NOTE]: CHECKED_BY_NOBODY,
    "The bank would like you to give your PAN or Form 60.": "The bank has asked you to give your own PAN or Form 60 to the bank.",
    "Is this right?": "Is all of this correct?",
  },
  pa: {
    [SCREENS.en.scam]: `Stop. ${VERY_HIGH}`,
    "It rushes you with a deadline of hours or today.": HURRIES,
    "Check another letter": "Check one more bank letter",
    [SCREENS.en.report]: "Report it at {X} or call 1930.",
  },
  // "Stop" alone came back as an order to a child.
  ta: { [SCREENS.en.scam]: `Please stop. ${HIGH}`, [LIKELY]: `${HIGH} ${OFFICIAL}`, [MAY_ASK]: FOR_EXAMPLE, [NO_REPLY.en.timeLimit]: LATER_FIRST },
  // "As a precaution" came back as "carefully", which is still right to do. "In case the bank asks for them" came back as "if the bank asks", so it isn't used.
  te: { [SCREENS.en.scam]: `Please stop. ${HIGH}`, [LIKELY]: `${HIGH} ${OFFICIAL}` },
};

/** Tamil kept the "never" only in a sentence of its own. */
const REAL_BANK = "A real bank will never ask you for these details.";
/** These tied the 90 days only to the end of the wait, or lost "whichever is later". This says it once more, on its own. It has no number, so the check for lost numbers still works. */
const FROM_THE_LATER = [NO_REPLY.en.timeLimit, "Count these days from the later of the two dates."];
const PIECES_IN: Partial<Record<Translated, Record<string, string[]>>> = {
  bn: { [NO_REPLY.en.timeLimit]: FROM_THE_LATER },
  mr: { [NO_REPLY.en.timeLimit]: FROM_THE_LATER },
  or: { [NO_REPLY.en.timeLimit]: FROM_THE_LATER },
  ta: {
    "It asks for an OTP, PIN, password or card details. A real bank never does.": ["It asks for an OTP, PIN, password or card details.", REAL_BANK],
    "It asks for your net banking or ATM login details. A real bank never does.": ["It asks for your net banking or ATM login details.", REAL_BANK],
  },
};

/** The words for {bank} and the like would be translated too, so they are sent as {X}, and so is a web address that could be spelled in other letters. {n} and {deadline} come back whole. */
const STAND_IN = "{X}";
const NAMED = /\{(?!n\}|deadline\})[^{}]*\}|\b(?:cybercrime\.gov|cms\.rbi\.org)\.in\b/;
const sent = (piece: string, language: Translated) =>
  REWORDED[language]?.[piece] ?? (CLEARER[piece] ?? piece).replace(/\{(?!n\}|deadline\})[^{}]*\}/, STAND_IN);

/**
 * Puts the names back. Tamil spelled RBI as a word that means nothing, so there it gets the name that the other Tamil lines have, "Reserve Bank".
 * Tidies only punctuation: a "|" for a "।", spaces inside quotation marks, and a full stop on a label that has none.
 */
function received(piece: string, translated: string): string {
  const tidy = translated
    .trim()
    .replaceAll("ரிபி", "ரிசர்வ் வங்கி")
    .replace(/\s*\|/g, "।")
    .replace(/["“]\s*\{X\}\s*["”]/, `“${STAND_IN}”`);
  return (/[.!?…:]$/.test(piece) ? tidy : tidy.replace(/[.।]$/, "")).replace(STAND_IN, NAMED.exec(piece)?.[0] ?? STAND_IN);
}

const places = Object.values(englishLines()).map((lines) => lines.filter((line) => !LEFT_IN_ENGLISH.includes(line)));
const lines = places.flat();
const piecesOf = (line: string, language: Translated) => PIECES_IN[language]?.[line] ?? PIECES[line] ?? [line];
const turnedDown = (line: string, language: Translated) => TURNED_DOWN[language]?.includes(line) ?? false;
/** Turned down or already put together, so there is nothing to pay for. */
const settled = (line: string, language: Translated) => turnedDown(line, language) || PUT_TOGETHER[language]?.[line] !== undefined;

/** Lines from the same screen travel together, which tells the translator what they are about and needs far fewer requests. */
function groups(language: Translated, known: Record<string, string>): string[][] {
  const seen = new Set<string>();
  return places.flatMap((place) => {
    const made: string[][] = [];
    for (const piece of place.filter((line) => !settled(line, language)).flatMap((line) => piecesOf(line, language))) {
      const text = sent(piece, language);
      if (seen.has(text) || known[text]) continue;
      seen.add(text);
      const last = made.at(-1);
      if (last && last.length < 10 && last.join("\n").length + piece.length < 900) last.push(piece);
      else made.push([piece]);
    }
    return made;
  });
}

/** Sarvam allows 60 requests a minute for the whole account. */
const PAUSE = 1_100;
let next = 0;
async function turn() {
  const start = Math.max(Date.now(), next);
  next = start + PAUSE;
  await new Promise((resolve) => setTimeout(resolve, start - Date.now()));
}

/** Null for a piece that lost a fact, even when it was sent alone. */
async function translateGroup(group: string[], language: Translated): Promise<(string | null)[]> {
  const good = (piece: string, translated: string) => !lostFact(piece, received(piece, translated), language);
  const back = (await translateLine(group.map((piece) => sent(piece, language)).join("\n"), language, turn)).split("\n").map((line) => line.trim()).filter(Boolean);
  // A line can only be matched to its English if each came back on its own line. Otherwise, or if a fact is lost, it goes alone.
  return Promise.all(
    group.map(async (piece, i) => {
      if (back.length === group.length && good(piece, back[i])) return back[i];
      if (group.length === 1) return null;
      const alone = (await translateLine(sent(piece, language), language, turn)).trim();
      return good(piece, alone) ? alone : null;
    }),
  );
}

const memory = (language: Translated) => `logs/cache/pieces-${language}.json`;
/** What was sent in this language, and what came back. */
function remembered(language: Translated): Record<string, string> {
  const known: Record<string, string> = existsSync(memory(language)) ? JSON.parse(readFileSync(memory(language), "utf8")) : {};
  // Until 26 December this step was one line with an ending that promised too much. Its first sentence is still right, so it isn't paid for twice.
  const [first] = (known[`${UNCHANGED} That is enough. You don't need new documents.`] ?? "").split(/(?<=[.।])\s/);
  if (first) known[UNCHANGED] ??= first;
  return known;
}

async function translateInto(language: Translated) {
  const known = remembered(language);
  await Promise.all(
    groups(language, known).map(async (group) =>
      (await translateGroup(group, language)).forEach((translated, i) => {
        if (translated) known[sent(group[i], language)] = translated;
        else console.log(`${language}: lost a fact, so it stays in English: ${group[i]}`);
      }),
    ),
  );
  writeFileSync(memory(language), JSON.stringify(known, null, 1));
  const saved: SavedLines = {};
  for (const line of lines) {
    const parts = PUT_TOGETHER[language]?.[line] ?? piecesOf(line, language).map((piece) => known[sent(piece, language)] && received(piece, known[sent(piece, language)]));
    const translated = parts.join(" ");
    saved[line] = parts.every(Boolean) && !lostFact(line, translated, language) && !turnedDown(line, language) ? translated : null;
  }
  writeFileSync(`src/data/translations/${language}.json`, JSON.stringify(saved, null, 2) + "\n");
  console.log(`${language}: ${Object.values(saved).filter(Boolean).length} of ${lines.length} lines`);
}

/** What hasn't been paid for yet, in rupees with tax. */
const toPay = (language: Translated) => groups(language, remembered(language)).reduce((sum, group) => sum + group.map((piece) => sent(piece, language)).join("\n").length, 0) * 0.00236;

async function main() {
  for (const language of TRANSLATED_LANGUAGES) console.log(`${language}: ₹${toPay(language).toFixed(2)} to pay for ${lines.length} lines`);
  const wanted = process.argv.slice(2);
  await Promise.all(TRANSLATED_LANGUAGES.filter((language) => wanted.includes(language) || wanted[0] === "all").map(translateInto));
}
void main();
