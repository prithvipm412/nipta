import { describe, expect, it } from "vitest";
import { DRAFT_KINDS } from "../../src/lib/draft";
import { clerkLines, feedback, nextQuestion, QUESTIONS, SCENES, type QuestionId, type Turn } from "../../src/lib/practice";

/**
 * Everything the pretend clerk and the feedback can say. None of it may state a date, fee or consequence,
 * or name a document that isn't in docs/kyc-rules.md.
 */
const LANGUAGES = ["en", "hi"] as const;
const plain = (text: string) => text.normalize("NFC").replace(/\u093C/g, "").toLowerCase();

/** Documents the rules allow (R3 to R7 and R9), and the bank's own letter. */
const ALLOWED = [
  "self-declaration letter", "self-declaration", "signed letter", "kyc letter", "bank's letter", "passport", "driving licence", "aadhaar", "voter id", "nrega job card", "national population register letter", "form 60", "photograph", "recent photo",
  "स्व-घोषणा का पत्र", "स्व-घोषणा", "हस्ताक्षर किया हुआ पत्र", "kyc का पत्र", "बैंक का पत्र", "पासपोर्ट", "ड्राइविंग लाइसेंस", "आधार", "वोटर id", "नरेगा जॉब कार्ड", "राष्ट्रीय जनसंख्या रजिस्टर का पत्र", "फ़ॉर्म 60", "नई फ़ोटो", "हाल की फ़ोटो",
].map(plain);
const NEVER: [string, RegExp][] = [
  ["a number or date", /\d|\b(?:jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b(?= ?\d)|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:today|tomorrow|tonight|yesterday|days?|weeks?|months?|years?|hours?|fortnight|deadline|last date)\b|आज|कल(?=\s|$)|दिन|हफ्त|महीन|साल|घंट|तारीख|सोमवार|जनवरी|फरवरी|मार्च/],
  ["a fee", /\b(?:fees?|charges?|penalt\w*|fine|rupees?|rs|pay|paid|payment|cost)\b|₹|शुल्क|फीस|जुर्मान|रुप|भुगतान|पैसे/],
  ["a consequence", /\b(?:block\w*|frozen|freeze|close[sd]?|stop\w*|restrict\w*|suspend\w*|otherwise|lose|legal)\b|वरना|अन्यथा|बंद|रोक|कार्रवाई|ब्लॉक/],
  ["another document", /\b(?:cards?|bills?|certificate|passbook|statement|cheque|agreement|receipt|licen[cs]e|proof|photocop\w*|original|letter|declaration)\b|कार्ड|बिल|प्रमाण|पासबुक|चेक|रसीद|किरायानाम|लाइसेंस|पत्र(?=\s|$)|फोटो|राशन/],
  ["a secret", /\b(?:otp|pin|cvv|password)\b|ओटीपी|पासवर्ड/],
];

function problems(line: string): string[] {
  let rest = plain(line).replace(/पहचान पत्र/g, " ");
  for (const name of ALLOWED) rest = rest.replaceAll(name, " ");
  return NEVER.filter(([, pattern]) => pattern.test(rest)).map(([name]) => name);
}

function everyFeedback(): string[] {
  const lines = new Set<string>();
  for (const language of LANGUAGES) {
    for (const kind of DRAFT_KINDS) {
      for (let pattern = 0; pattern < 64; pattern++) {
        const turns: Turn[] = [];
        for (let next; (next = nextQuestion(kind, turns)); ) turns.push({ id: next.id, covered: Boolean((pattern >> turns.length) & 1) });
        feedback(kind, turns, language).forEach((line) => lines.add(line));
      }
    }
  }
  return [...lines];
}

it("the clerk states no date, fee, consequence or unknown document", () => {
  for (const { text } of clerkLines()) expect(problems(text), text).toEqual([]);
});

it("neither do the good answers, whatever language", () => {
  for (const { good, said } of Object.values(QUESTIONS)) for (const language of LANGUAGES) for (const text of [good[language], said[language]]) expect(problems(text), text).toEqual([]);
});

it("neither does the feedback, for every possible set of answers", () => {
  const lines = everyFeedback();
  expect(lines.length).toBeGreaterThan(50);
  for (const line of lines) expect(problems(line), line).toEqual([]);
});

it("asks for documents only when the plan does", () => {
  const documents: QuestionId[] = ["id", "id_address", "pan", "photo"];
  for (const kind of ["no_change", "address_only"] as const) expect(SCENES[kind].filter((id) => documents.includes(id))).toEqual([]);
  expect(SCENES.pan_missing).not.toContain("id");
});

describe("this test notices", () => {
  it.each([
    "Please come back before Monday.", "Your account may be blocked.", "There is a fee of five hundred rupees.", "Have you brought your ration card?", "Do you have an electricity bill?",
    "Bring it within two months.", "क्या आप राशन कार्ड लाए हैं?", "वरना खाता बंद हो जाएगा।", "इसके लिए शुल्क लगेगा।", "सोमवार तक आइए।",
  ])("%s", (line) => expect(problems(line)).not.toEqual([]));
});
