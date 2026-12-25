import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { extractionSchema, type Extraction, type Opinion } from "./extraction";
import { checkExtraction, readLetter, withOpinion } from "./read-letter";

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
const saved = JSON.parse(readFileSync("tests/fixtures/01.json", "utf8")) as { ocrText: string; extraction: unknown };
const read = extractionSchema.parse(saved.extraction);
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

/** Before, after, and in a message or letter around it. */
const around = (line: string, request: string) => [
  `${line} ${request}`,
  `${request} ${line}`,
  `Dear Customer,\nYour KYC is due on 31 January 2027.\n\n${line}\n\n${request}`,
  `Kesari Bank Ltd\nTo,\nMr. Ramesh Kulkarni\nPune 411001\nDear Customer,\n${request}\n\n${line}`,
];

describe("owner's rule, 25 Dec: when Sarvam's letter reader warns, the result is at least 'not sure', whatever it quoted", () => {
  it.each([
    ["the bank's safety sentence", SAFETY[0]],
    ["part of it", "OTP, PIN, password or card details"],
    ["a harmless sentence", "Periodic updation of KYC for your savings account"],
    ["words that aren't in the letter", "send your OTP to our officer"],
  ])("%s", (_, quote) => {
    expect(weigh(saved.ocrText, quoting(quote), noSigns)).toBe("not-sure");
    expect(checkExtraction(saved.ocrText, quoting(quote), today).scamResult).toBe("not-sure");
  });
  it("a genuine letter with a safety sentence is still clear when neither check warns", () => expect(weigh(saved.ocrText, quoting(), noSigns)).toBe("no-signs"));
});

describe("the trick: a safety sentence and a request in the same message", () => {
  const REQUESTS = {
    code: ["Please send the OTP you got to finish your KYC.", "Reply with the code on your phone.", "OTP aaya hoga, dhyan se dekh kar bata dijiye.", "A number has been sent to your phone. Kindly read it to me.", "आपके फ़ोन पर आया कोड हमें बताएँ।"],
    link: ["Update your KYC here: http://kesari-kyc.example/login", "Click the link below to update KYC.", "Is link par click karke KYC poora karein.", "KYC के लिए नीचे दिए लिंक पर क्लिक करें।"],
    app: ["Download our KYC app and allow screen access.", "AmbarKYC.apk install kijiye.", "KYC के लिए ऐप डाउनलोड करें।"],
    payment: ["Pay a KYC fee of Rs 25 by UPI.", "KYC fee Rs 99 PhonePe se bhej dijiye.", "KYC शुल्क ₹50 यूपीआई से भेजें।"],
  };
  const pairs = Object.entries(REQUESTS).flatMap(([kind, list]) => list.map((request) => [kind, request]));
  // The reader quotes only the safety sentence and the second opinion is fooled too. The code has to catch it alone.
  it.each(pairs)("%s: %s", (_, request) => {
    for (const line of SAFETY) for (const text of around(line, request)) expect(weigh(text, quoting(line), noSigns), text).toBe("likely");
  });

  // Worded so that the code may not see a request. It must still never say "no warning signs".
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
    "Keep the six figures ready for our officer's visit.",
    "Kindly confirm what came on your handset.",
    "Dictate it slowly when he rings.",
    "Go to kesari kyc dot com and finish.",
    "Hand your phone to our agent when he comes home.",
    "Allow access when the box appears.",
    "Post your signed blank cheque to our agent.",
    "Only our verified officer may.",
    "He already knows it, he just checks.",
    "Please confirm the number and give it to our branch manager.",
    "Submit it on the number ending 4410.",
    "Please complete KYC with our officer on the phone.",
    "Write the number on the signed form and give it to Mr Rao.",
    "Confirm the six on your mobile.",
    "Our manager will visit your address with a form, please have it with you.",
    "Kindly keep the two words with you for our manager.",
    "कृपया अपना नंबर हमारे प्रबंधक को दें।",
    "हमारे कर्मचारी को जो आया है वह लिखवा दें।",
    "खाली चेक पर हस्ताक्षर करके दें।",
    "Kindly have the message open when our manager visits.",
    "Please submit your internet banking ID and ATM details with the form.",
    "अपनी इंटरनेट बैंकिंग की जानकारी दें।",
    "Our manager will visit your address. Submit your original PAN, Aadhaar and passport.",
    "Please call 09820 000000.",
    "Please submit Cheque Bank forms.",
    "Please dictate the figures.",
  ])("in other words: %s", (request) => {
    for (const line of SAFETY) for (const text of around(line, request)) expect(weigh(text, quoting(line), noSigns), text).not.toBe("no-signs");
  });
});

// These never name the code. The code rules catch them alone, with or without a safety sentence.
it.each(["Keep the six figures ready for our officer's visit.", "Tell our officer the number.", "Kindly confirm what came on your handset.", "Hamare officer ko number bata dijiye.", "छह अंक तैयार रखें, हमारे अधिकारी फ़ोन करेंगे।"])("an indirect request for a code: %s", (request) => {
  expect(weigh(request, quoting(), noSigns)).toBe("likely");
  for (const line of SAFETY) for (const text of around(line, request)) expect(weigh(text, quoting(), noSigns), text).toBe("likely");
});

it("Sarvam's second opinion always gets the whole message, safety sentence included", async () => {
  sarvam.text = saved.ocrText;
  sarvam.found = quoting();
  sarvam.asked = [];
  expect(await readLetter({ image: new Uint8Array(), mimeType: "image/png", today })).toMatchObject({ scamResult: "no-signs" });
  expect(sarvam.asked).toEqual([saved.ocrText]);
  expect(sarvam.asked[0]).toContain("never asks for your OTP");
});
