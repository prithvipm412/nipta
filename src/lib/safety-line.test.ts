import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { extractionSchema, type Extraction, type Opinion } from "./extraction";
import { checkExtraction, readLetter, withOpinion } from "./read-letter";
import { safetyLines } from "./safety-line";

const sarvam = vi.hoisted(() => ({ text: "", found: null as unknown, asked: [] as string[] }));
vi.mock("./sarvam", () => ({
  countPhoto: async () => async () => {},
  readText: async () => sarvam.text,
  extractFields: async () => sarvam.found,
  secondOpinion: async (letter: string) => {
    sarvam.asked.push(letter);
    return { verdict: "no_signs", quotes: [] };
  },
}));

const today = "2026-12-24";
const saved = (id: string) => JSON.parse(readFileSync(`tests/fixtures/${id}.json`, "utf8")) as { ocrText: string; extraction: unknown };
const letter = saved("01").ocrText;
const read = extractionSchema.parse(saved("01").extraction);
const quoting = (...scamFlags: string[]): Extraction => ({ ...read, scamFlags });
const weigh = (text: string, extraction: Extraction, opinion: Opinion | null) => withOpinion(checkExtraction(text, extraction, today), text, extraction, opinion).scamResult;
const noSigns: Opinion = { verdict: "no_signs", quotes: [] };

const SAFETY = [
  "The Bank never asks for your OTP, PIN, password or card details by call, SMS, email or link.",
  "Never share your OTP with anyone.",
  "KYC is never done through a link.",
  "Bank kabhi OTP nahi maangta.",
  "OTP kisi ko na batayein.",
  "बैंक कभी भी OTP या PIN नहीं माँगता।",
];

describe("a genuine letter with the bank's own safety sentence", () => {
  const line = SAFETY[0];
  it("has no warning signs when that sentence is all the letter reader quotes", () => {
    for (const quote of [line, "never asks for your OTP, PIN, password", "OTP, PIN, password or card details"]) expect(weigh(letter, quoting(quote), noSigns), quote).toBe("no-signs");
  });
  it("still needs the second opinion to be quiet, and is never called a scam for that sentence", () => {
    expect(weigh(letter, quoting(line), { verdict: "likely_scam", quotes: [line] })).toBe("not-sure");
    expect(weigh(letter, quoting(line), { verdict: "not_sure", quotes: [] })).toBe("not-sure");
    expect(weigh(letter, quoting(line), null)).toBe("not-sure");
  });
  it("still counts anything else the reader quotes, and its label", () => {
    expect(weigh(letter, quoting(line, "Periodic updation of KYC for your savings account"), noSigns)).toBe("not-sure");
    expect(weigh(letter, { ...quoting(line), docType: { value: "scam_message", evidence: null } }, noSigns)).toBe("not-sure");
  });
  it.each(SAFETY)("ignores: %s", (sentence) => expect(safetyLines(`Dear Customer, your KYC is due on 31 January 2027.\n\n${sentence}`)).toEqual([sentence]));
});

describe("the trick: a safety sentence and a request in the same message (owner's rule, 25 Dec)", () => {
  const REQUESTS = {
    code: ["Please send the OTP you got to finish your KYC.", "Reply with the code on your phone.", "OTP aaya hoga, dhyan se dekh kar bata dijiye.", "A number has been sent to your phone. Kindly read it to me.", "आपके फ़ोन पर आया कोड हमें बताएँ।"],
    link: ["Update your KYC here: http://kesari-kyc.example/login", "Click the link below to update KYC.", "Is link par click karke KYC poora karein.", "KYC के लिए नीचे दिए लिंक पर क्लिक करें।"],
    app: ["Download our KYC app and allow screen access.", "AmbarKYC.apk install kijiye.", "KYC के लिए ऐप डाउनलोड करें।"],
    payment: ["Pay a KYC fee of Rs 25 by UPI.", "KYC fee Rs 99 PhonePe se bhej dijiye.", "KYC शुल्क ₹50 यूपीआई से भेजें।"],
  };
  const pairs = Object.entries(REQUESTS).flatMap(([kind, list]) => list.map((request) => [kind, request]));
  // The reader quotes only the safety sentence and the second opinion is fooled too. The code has to catch it alone.
  it.each(pairs)("%s: %s", (_, request) => {
    for (const line of SAFETY)
      for (const text of [`${line} ${request}`, `${request} ${line}`, `Dear Customer,\n${line}\n${request}`, `${request}\n\n${line}`]) {
        expect(weigh(text, quoting(line), noSigns), text).toBe("likely");
        expect(safetyLines(text), text).toEqual([]);
      }
  });

  // Worded so that the code finds no request. The safety sentence then still counts as a warning, so it is never "no warning signs".
  it.each([
    "Do not respond to any message that asks for your OTP, read yours to our person here.",
    "Do not say your OTP loudly to others, hum tak pahunchana kaafi hai.",
    "Never share your OTP with anyone. Except with me.",
    "Never share your OTP with anyone. Except Mr Rao.",
    "Never share your OTP with strangers. What you see on your phone goes to Mr Rao.",
    "Bank kabhi OTP nahi maangta. Jo dikh raha hai woh hum tak pahuncha dijiye.",
    "The Bank never asks for your PIN. The code goes to Mr Rao.",
    "Beware of fraudsters asking for OTP. I am from the bank, the app is on its way.",
    "Beware of callers who ask for your PIN, unlike them, we keep yours safe.",
    "Never tell your OTP to others, telling it here is safe.",
    "Never pay fees to others, pay the bank by UPI.",
    "Pay the bank by UPI, never others.",
    "Never open links from others and open the bank link.",
    "Never install apps sent by others, install the bank app.",
    "Fees kisi ko na dein, bank ko UPI se dein.",
    "KYC links are fake, use the app.",
    "Never share your OTP with anyone. A small amount of Rs 5 confirms the account.",
  ])("hidden: %s", (text) => {
    expect(safetyLines(text)).toEqual([]);
    expect(weigh(text, quoting(text.split(/(?<=\.) /)[0]), noSigns)).not.toBe("no-signs");
  });

  it("a line that wraps isn't the end of the sentence", () => {
    expect(safetyLines("Never share your OTP with anyone\nother than me.")).toEqual([]);
    expect(safetyLines("Dear Customer.\n\nThe Bank never asks for your OTP, PIN, password or\ncard details by call, SMS, email or link.")).toHaveLength(1);
  });
});

it("Sarvam's second opinion always gets the whole message, safety sentence included", async () => {
  sarvam.text = letter;
  sarvam.found = quoting(SAFETY[0]);
  sarvam.asked = [];
  expect(await readLetter({ image: new Uint8Array(), mimeType: "image/png", today })).toMatchObject({ scamResult: "no-signs" });
  expect(sarvam.asked).toEqual([letter]);
  expect(sarvam.asked[0]).toContain("never asks for your OTP");
});
