import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { englishLines, LEFT_IN_ENGLISH, PUT_TOGETHER, scamReasons, TURNED_DOWN } from "../../scripts/english-lines";
import { DUE_DATE } from "../app/due-date";
import { SCAM_RESULT } from "../app/scam-result";
import { SCREENS } from "../app/screen-text";
import savedAudio from "../data/saved-audio.json";
import { todayInIndia } from "./dates";
import { KYC_TYPES, type KycType } from "./doc-types";
import { explain, lastDateInEnglish, spoken, TO_TRANSLATE } from "./explain";
import { CLOSING, type Facts } from "./facts";
import { lostFact } from "./keeps-facts";
import { APP_LANGUAGES, TRANSLATED, TRANSLATED_LANGUAGES, type Translated } from "./languages";
import { readLetter } from "./read-letter";
import { SAVED, translate, translation } from "./translate";

const everyLine = Object.values(englishLines()).flat();

/** Owner's rule, 25 Dec: the same placeholders, numbers, dates and ₹ amounts as the English. Otherwise the line falls back to English. */
describe("a translated line that keeps the facts", () => {
  it.each<[Translated, string, string]>([
    ["bn", "This letter is from {bank}.", "এই চিঠিটি {bank} থেকে এসেছে।"],
    ["ta", "Do this by 31 January 2027.", "31 ஜனவரி 2027க்குள் இதைச் செய்யுங்கள்."],
    ["mr", "Do this by 31 January 2027.", "हे ३१ जानेवारी २०२७ पर्यंत करा."],
    ["te", "Pay ₹1,00,000 by {deadline}.", "{deadline} లోపు ₹100000 చెల్లించండి."],
    ["pa", "Give Form 60.", "ਫਾਰਮ 60 ਦਿਓ।"],
    ["or", "Report it at cybercrime.gov.in or call 1930.", "cybercrime.gov.in ରେ ରିପୋର୍ଟ କରନ୍ତୁ କିମ୍ବା 1930 କୁ କଲ କରନ୍ତୁ।"],
  ])("is used (%s): %s", (language, english, translated) => {
    expect(lostFact(english, translated, language)).toBeNull();
  });
});

describe("a translated line that changes a fact", () => {
  it.each<[string, Translated, string, string]>([
    ["a placeholder", "bn", "This letter is from {bank}.", "এই চিঠিটি {ব্যাংক} থেকে।"],
    ["a placeholder", "bn", "This letter is from {bank}.", "এই চিঠিটি আপনার ব্যাংক থেকে।"],
    ["a placeholder", "bn", "{n} days left", "{n} {n} দিন বাকি"],
    ["a placeholder", "bn", "{n} days left", "{deadline} দিন বাকি"],
    ["a placeholder", "ta", "This letter is from {bank}.", "இந்தக் கடிதம் {bank இலிருந்து"],
    ["a number", "ta", "Give Form 60.", "படிவம் 61 கொடுங்கள்."],
    ["a number", "ta", "Give Form 60.", "படிவம் கொடுங்கள்."],
    ["a number", "ta", "Give the form.", "படிவம் 60 கொடுங்கள்."],
    ["a number", "mr", "Call 1930.", "१९३१ वर कॉल करा."],
    ["a date", "ta", "Do this by 31 January 2027.", "31 மார்ச் 2027க்குள் இதைச் செய்யுங்கள்."],
    ["a date", "ta", "Do this by 31 January 2027.", "13 ஜனவரி 2027க்குள் இதைச் செய்யுங்கள்."],
    ["a date", "ta", "Do this by 31 January 2027.", "31 ஜனவரி 2026க்குள் இதைச் செய்யுங்கள்."],
    ["a date", "bn", "Do this by 01-02-2027.", "02-01-2027 এর মধ্যে করুন।"],
    ["an amount", "te", "Pay ₹500.", "₹5,000 చెల్లించండి."],
    ["an amount", "te", "Pay ₹500.", "500 చెల్లించండి."],
    ["an amount", "te", "Pay Rs 500.", "₹500 చెల్లించండి."],
    ["a web address", "ta", "Report it at cybercrime.gov.in.", "cybercrime.gov.com இல் புகாரளிக்கவும்."],
    ["a web address", "ta", "Report it at cybercrime.gov.in.", "இணையத்தில் புகாரளிக்கவும்."],
    ["its own script", "ta", "Take a photo", "Take a photo"],
    ["its own script", "bn", "NREGA job card", "নरेगा (NREGA) কাজের কার্ড"],
  ])("falls back to English, because it lost %s (%s): %s => %s", (lost, language, english, translated) => {
    expect(lostFact(english, translated, language)).toBe(lost);
    // The app itself checks again, whatever is in the file.
    const line = english + " ".repeat(translated.length);
    SAVED[language][line] = translated;
    expect(translate(line, language)).toBe(line);
    delete SAVED[language][line];
  });
});

describe.each(TRANSLATED_LANGUAGES)("the saved %s lines", (language) => {
  it("have every line the app can show, or it is on the list of lines left in English, and no line is out of date", () => {
    expect(Object.keys(SAVED[language]).sort()).toEqual(everyLine.filter((line) => !LEFT_IN_ENGLISH.includes(line)).sort());
  });
  it("keep every placeholder, number, date, amount and web address", () => {
    const wrong = Object.entries(SAVED[language]).flatMap(([english, translated]) => (translated ? [[english, lostFact(english, translated, language)]] : [])).filter(([, lost]) => lost);
    expect(wrong).toEqual([]);
  });
  it("are all there except the ones turned down, which are never a warning, a scam reason or about the last date", () => {
    const { scam, dont, report, notSure, noDeadline, deadline } = SCREENS.en;
    const vital = [scam, dont, report, notSure, noDeadline, deadline, ...scamReasons(), ...Object.values(SCAM_RESULT).map(({ en }) => en), ...Object.values(DUE_DATE.en), CLOSING.en.noDate, TO_TRANSLATE.lastDate];
    expect(vital.filter((line) => !translation(line, language))).toEqual([]);
    const missing = Object.keys(SAVED[language]).filter((line) => !SAVED[language][line]);
    expect(missing.sort()).toEqual([...(TURNED_DOWN[language] ?? [])].sort());
  });
  it("show the lines that were put together from checked sentences exactly as they are", () => {
    for (const [line, sentences] of Object.entries(PUT_TOGETHER[language] ?? {})) expect(translation(line, language)).toBe(sentences.join(" "));
  });
  it("use Unicode's own month names", () => {
    const name = new Intl.DateTimeFormat(`${language}-IN-u-nu-latn`, { month: "long", timeZone: "UTC" });
    expect(TRANSLATED[language].months).toEqual([...Array(12).keys()].map((month) => name.format(Date.UTC(2027, month, 15))));
  });
  it("give an explanation with the bank, the date and nothing cut off", () => {
    for (const docType of Object.keys(KYC_TYPES) as KycType[]) {
      const facts = { sender: "Asha Bank, Lake Road Branch, Pune", docType, deadline: "2027-01-31", consequence: null, isJoint: true };
      const { text, from } = explain(facts, language);
      expect(from).toBe("fixed");
      expect(text).toContain(facts.sender);
      expect(text).toContain(`31 ${TRANSLATED[language].months[0]} 2027`);
      expect(text).not.toMatch(/[{}]/);
      expect(text.length).toBeLessThan(500);
      expect(explain({ ...facts, deadline: null }, language).text).not.toMatch(/\d{4}|[{}]/);
    }
  });
});

it("the voice leaves out the letter's own sentence in the nine languages, and the screen doesn't", () => {
  const facts: Facts = { sender: "Asha Bank", docType: "rekyc_reminder", deadline: "2027-01-31", consequence: "Your account may be restricted.", isJoint: false };
  for (const language of TRANSLATED_LANGUAGES) {
    expect(explain(facts, language).text).toContain(facts.consequence);
    expect(spoken(facts, language)).not.toContain(facts.consequence);
    expect(spoken(facts, language)).toContain("Asha Bank");
  }
  for (const language of ["en", "hi"] as const) expect(spoken(facts, language)).toBe(explain(facts, language).text);
});

it("the sample letter is read aloud from a saved recording in every language", async () => {
  const image = new Uint8Array(readFileSync("public/samples/01-rekyc-advance-en.png"));
  const { sender, docType, deadline, consequence, holders } = await readLetter({ image, mimeType: "image/png", today: todayInIndia() });
  const facts = { sender, docType, deadline, consequence, isJoint: holders.length > 1 } as Facts;
  for (const language of APP_LANGUAGES) {
    const address = (savedAudio as Record<string, string>)[createHash("sha256").update(`${language}|${spoken(facts, language)}`).digest("hex")];
    expect(address).toBe(`/audio/01-explanation-${language}.mp3`);
    expect(statSync(`public${address}`).size).toBeGreaterThan(20_000);
  }
});

it("the English under an explanation has the last date, or says it isn't known", () => {
  expect(lastDateInEnglish("2027-01-31")).toBe("The last date for this is 31 January 2027.");
  expect(lastDateInEnglish(null)).toMatch(/^We couldn't find a definite last date/);
});

it("the list of lines has every reason of the scam check", () => {
  const source = readFileSync("src/lib/scam-check.ts", "utf8");
  expect(scamReasons()).toHaveLength(source.split("flags.push(").length - 1);
  for (const reason of scamReasons()) expect(everyLine).toContain(reason);
});

it("the lines left in English are lines the app shows", () => {
  for (const line of LEFT_IN_ENGLISH) expect(everyLine).toContain(line);
});

it("nothing in the app can translate while somebody is using it", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."));
  const using = files.filter((file) => /translateLine|["'`]\/translate/.test(readFileSync(path.join("src", file), "utf8")));
  expect(using).toEqual([path.join("lib", "sarvam.ts")]);
});
