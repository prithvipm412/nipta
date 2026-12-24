import { describe, expect, it } from "vitest";
import { checkAnswer } from "./check-answer";
import { ID_NAMES } from "./draft";
import type { QuestionId } from "./practice";

/** The worst case: the AI accepts the whole answer, whatever it says. Code must still refuse the wrong document. */
const accepted = (id: QuestionId, answer: string) => checkAnswer(id, answer, answer);

describe("an ID the bank won't accept never counts, even if the AI says it does", () => {
  it.each([
    "I have brought my ration card", "my electricity bill", "मैं राशन कार्ड लाया हूँ", "बिजली का बिल", "bijli ka bill laya hoon", "My college ID card", "office ID",
    "PAN card", "मेरा पैन कार्ड", "my birth certificate", "passport size photo", "पासपोर्ट साइज़ फ़ोटो", "bank passbook", "rent agreement", "किरायानामा", "learner's licence",
    "Aadhaar enrolment slip", "an ID", "मेरा पहचान पत्र",
  ])("%s", (answer) => expect(accepted("id", answer)).toEqual({ covered: false }));

  it.each([
    "I don't have my Aadhaar, only a ration card", "आधार नहीं है, राशन कार्ड है", "Aadhaar ki jagah ration card", "I brought a ration card instead of my Aadhaar",
    "I forgot my passport", "I left my passport at home", "मेरा आधार घर पर है", "आधार भूल गया",
  ])("an ID they haven't got: %s", (answer) => expect(accepted("id", answer)).toEqual({ covered: false }));

  it("looks at the whole answer, not only the words the AI picked", () => {
    expect(checkAnswer("id", "my Aadhaar", "I forgot my Aadhaar")).toEqual({ covered: false });
    expect(checkAnswer("id", "my ration card", "I have my ration card. My wife has a passport.")).toEqual({ covered: false });
    expect(checkAnswer("id_address", "it has my current address", "It's my ration card, it has my current address")).toEqual({ covered: false });
    expect(checkAnswer("pan", "PAN", "मेरे पास PAN नहीं है")).toEqual({ covered: false });
  });
});

describe("the six IDs in the rules count, however they're said", () => {
  it.each((["en", "hi"] as const).flatMap((language) => ID_NAMES[language].map((name, i) => [name, i] as const)))("%s", (name, i) => {
    expect(accepted("id", name)).toEqual({ covered: true, named: i });
  });
  it.each([
    ["मेरे पास आधार कार्ड है।", 2], ["Adhar card", 2], ["Voter card laya hoon", 3], ["वोटर आई.डी.", 3], ["मतदाता पहचान पत्र", 3], ["I've got my driving license", 1], ["my D.L.", 1],
    ["मनरेगा जॉब कार्ड", 4], ["Aadhaar and my ration card", 2], ["No, I have my passport", 0], ["पासपोर्ट नहीं है, आधार लाया हूँ", 2],
    ["I don't have a passport so I brought my voter ID", 3], ["My passport, because I do not have an Aadhaar", 0],
  ])("%s", (answer, i) => expect(accepted("id", answer)).toEqual({ covered: true, named: i }));
});

describe("PAN or Form 60", () => {
  it.each(["PAN नहीं है, फ़ॉर्म 60 दूँगा", "I don't have a PAN so I filled Form 60", "PAN card", "पैन कार्ड", "फॉर्म साठ"])("counts: %s", (answer) => expect(accepted("pan", answer).covered).toBe(true));
  it.each(["my ration card", "Aadhaar card", "Yes, here it is", "दोनों नहीं हैं", "I have neither PAN nor Form 60", "Form 16"])("doesn't count: %s", (answer) => expect(accepted("pan", answer).covered).toBe(false));
});

describe("questions where a plain yes is enough", () => {
  it.each<[QuestionId, string]>([
    ["declaration", "Yes, here it is"], ["declaration", "हाँ जी, मैं साइन किया हुआ लेटर लाया हूँ।"], ["photo", "जी हाँ, लाई हूँ"], ["photo", "passport size photos"],
    ["id_address", "Yes, it has my new address"], ["id_address", "आधार पर मौजूदा पता है"],
  ])("%s: %s", (id, answer) => expect(accepted(id, answer).covered).toBe(true));
  it.each<[QuestionId, string]>([
    ["declaration", "I have my ration card"], ["photo", "राशन कार्ड"], ["id_address", "Yes, my ration card has my current address"], ["id_address", "हाँ, बिजली के बिल पर है"],
  ])("but not for another document: %s: %s", (id, answer) => expect(accepted(id, answer).covered).toBe(false));
});

it("never overrules the AI when it says no", () => {
  expect(checkAnswer("id", null, "I have my passport")).toEqual({ covered: false });
  expect(checkAnswer("purpose", null, "KYC")).toEqual({ covered: false });
});
