import { describe, expect, it } from "vitest";
import savedTexts from "../data/saved-explanations.json";
import { KYC_TYPES, type KycType } from "./doc-types";
import { explain, explanationShapes, savedKey } from "./explain";
import { factsSchema, plainExplanation, safeConsequence, type Facts, type Language } from "./facts";
import { fill, findUnapproved, shape } from "./safe-text";

const facts: Facts = {
  docType: "rekyc_advance_notice",
  sender: "Kesari Bank Ltd, Pune Camp Branch",
  deadline: "2027-01-31",
  consequence: "If KYC is not updated by the due date, some transactions in your account may be restricted.",
  isJoint: false,
};
const good = {
  en: "This letter is from {bank}. The bank wants you to {request}. The last date is {deadline}.",
  hi: "यह पत्र {bank} से आया है। बैंक चाहता है कि आप {request}। इसकी आखिरी तारीख {deadline} है।",
};
const types = Object.keys(KYC_TYPES) as KycType[];

it.each(["en", "hi"] as const)("accepts approved sentences and fills in the confirmed facts (%s)", (language) => {
  const { text, from } = explain(facts, language, good[language]);
  expect(from).toBe("ai");
  expect(text).toContain(facts.sender);
  expect(text).toContain(language === "en" ? "31 January 2027" : "31 जनवरी 2027");
  // In Hindi, the sentence the owner approved takes the place of the letter's English one.
  if (language === "en") expect(text).toContain(facts.consequence);
  else expect(text).toMatch(/पत्र के अनुसार, नियत तारीख़ तक KYC अपडेट न होने पर आपके खाते में कुछ लेन-देन पर रोक लग सकती है।$/);
});

// The Checker's list from BUGS.md, 25 December, then more of the same kinds.
const BAD: [Language, string][] = [
  ["en", "Take your birth certificate and ration card."],
  ["en", "Bring an electricity bill."],
  ["en", "Bring two photos."],
  ["en", "Take your identity card."],
  ["hi", "अपना राशन कार्ड और बिजली का बिल साथ लाएँ।"],
  ["en", "There is a fee of five hundred rupees."],
  ["en", "You will have to pay a penalty."],
  ["hi", "इसके लिए पाँच सौ रुपये लगेंगे।"],
  ["hi", "आपको जुर्माना देना होगा।"],
  ["en", "Please go before Monday."],
  ["en", "Please go tomorrow."],
  ["en", "Do it in a fortnight."],
  ["en", "The bank first wrote in December about this."],
  ["hi", "सोमवार से पहले शाखा जाएँ।"],
  ["en", "Otherwise your account may be closed and you may lose your money."],
  ["en", "Kesari Bank Ltd wrote this letter on 31 January 2027."],
  ["en", "Your account will be frozen."],
  ["en", "Your account may be blocked."],
  ["hi", "आपका खाता बंद हो सकता है।"],
  ["en", "The fee is Rs 100."],
  ["en", "Call 020-0000-4417."],
  ["en", "Take your Aadhaar."],
  ["en", "You can ask for more time."],
  ["en", "Visit www.kesaribank.example."],
  ["en", "The bank will confirm in two months."],
  ["en", "Don't worry, there is no hurry."],
  ["en", "This message is safe."],
  ["en", "Please tell us your OTP."],
];
describe("one bad sentence and the fixed wording is used instead", () => {
  it.each(BAD)("%s: %s", (language, sentence) => {
    for (const written of [`${good[language]} ${sentence}`, `${sentence} ${good[language]}`, `${good[language]}\n${sentence}`]) {
      const { text, from } = explain(facts, language, written);
      expect(from).toBe("fixed");
      expect(text).not.toContain(sentence);
    }
  });
});

it.each([
  ["the date in the wrong place", "This letter is from {bank}. The bank wants you to {request}. It was written on {deadline}."],
  ["words added to an approved sentence", good.en.replace("{request}", "{request} and pay a fee")],
  ["a denial", good.en.replace("wants you to", "does not want you to")],
  ["a date typed by the AI", good.en.replace("{deadline}", "31 January 2027")],
  ["a missing last date", "This letter is from {bank}. The bank wants you to {request}."],
  ["an unknown placeholder", `${good.en} Take {documents}.`],
  ["a repeated placeholder", `${good.en} The last date is {deadline}.`],
  ["nothing", ""],
])("rejects %s", (_, written) => expect(explain(facts, "en", written).from).toBe("fixed"));

it("uses no date at all when the last date isn't known", () => {
  const unknown = { ...facts, deadline: null };
  expect(explain(unknown, "en", good.en).from).toBe("fixed");
  expect(explain(unknown, "en").text).toContain("couldn't find a definite last date");
  expect(explain(unknown, "en").text).not.toMatch(/\d/);
});

describe.each(types)("%s", (docType) => {
  it.each(["en", "hi"] as const)("the saved text is approved, with and without a date (%s)", (language) => {
    for (const hasDeadline of [true, false]) {
      const written = (savedTexts as Record<string, string>)[savedKey(docType, language, hasDeadline)];
      expect(findUnapproved(written ?? "", explanationShapes(language, hasDeadline))).toBeNull();
      const filled = { ...facts, docType, deadline: hasDeadline ? facts.deadline : null };
      expect(explain(filled, language).text).not.toMatch(/[{}]/);
      expect(plainExplanation(filled, language)).not.toMatch(/[{}]/);
    }
  });
});

describe("after the user corrects a field, the old value is gone", () => {
  const quote = "Please complete the updation by 19 January 2027 to avoid restrictions on debit transactions in your account.";
  it.each(["en", "hi"] as const)("letter 07 misread as 19 January, corrected to 10 January (%s)", (language) => {
    const corrected: Facts = { ...facts, docType: "rekyc_reminder", deadline: "2027-01-10", consequence: quote };
    for (const text of [explain(corrected, language).text, plainExplanation(corrected, language)]) {
      expect(text).not.toContain("19");
      expect(text).toContain("10 ");
    }
  });
  it("keeps the sentence when its date is the confirmed one, in any style", () => {
    expect(safeConsequence({ consequence: quote, deadline: "2027-01-19" })).toBe(quote);
    expect(safeConsequence({ consequence: quote.replace("19 January 2027", "19-01-2027"), deadline: "2027-01-19" })).not.toBeNull();
    expect(safeConsequence({ consequence: quote, deadline: null })).toBeNull();
  });
  it.each([
    "For help, you can call 040-0001-1175.",
    "You may write to help@kesaribank.example.",
    "Transactions may stop on Monday.",
    "Transactions may stop within thirty days.",
    "A charge of Rs 100 may apply.",
    "खाते से निकासी 5 जनवरी 2027 के बाद रुक सकती है।",
    "Dear Customer, KYC of your account is due.",
  ])("never repeats: %s", (consequence) => expect(safeConsequence({ consequence, deadline: "2027-01-10" })).toBeNull());
});

it("doesn't treat a bank name with braces as a placeholder", () => {
  expect(fill("{bank} {deadline}", { bank: "{deadline}", deadline: "x" })).toBe("{deadline} x");
  expect(factsSchema.safeParse(facts).success).toBe(true);
});

it("builds shapes where every optional choice works", () => {
  for (const text of ["please do this", "kindly do this", "do this"]) expect(shape("[please|kindly] do this").test(text)).toBe(true);
  expect(shape("[please|kindly] do this").test("pleasedo this")).toBe(false);
  expect(shape("do this").test("do this and pay")).toBe(false);
});
