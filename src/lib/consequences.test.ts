import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { HINDI_CONSEQUENCES, hindiConsequence } from "./consequences";

const approved = HINDI_CONSEQUENCES.map((line) => ({ ...line, reviewed: true }));

it("never shows wording nobody has reviewed", () => {
  const waiting = HINDI_CONSEQUENCES.map((line) => ({ ...line, reviewed: false }));
  expect(hindiConsequence("If KYC is not updated by the due date, some transactions in your account may be restricted.", waiting)).toBeNull();
});

it("knows the sentence in every English test letter that has one", () => {
  for (let i = 1; i <= 25; i++) {
    const { extraction } = JSON.parse(readFileSync(`tests/fixtures/${String(i).padStart(2, "0")}.json`, "utf8"));
    const sentence: string | null = extraction.consequence?.evidence ?? null;
    if (sentence && /^[\x20-\x7E]+$/.test(sentence)) expect(hindiConsequence(sentence, approved), sentence).toMatch(/सकत|बचने/);
  }
});

it.each([
  "If KYC is not updated by the due date, your account may be closed.",
  "If KYC is not updated by the due date, some transactions in your account may be restricted and a fee may apply.",
  "Some transactions in your account may be restricted.",
])("doesn't guess for a sentence it doesn't know: %s", (sentence) => expect(hindiConsequence(sentence, approved)).toBeNull());

it("adds no number, date or amount of its own", () => {
  for (const { hi } of HINDI_CONSEQUENCES) expect(hi).not.toMatch(/\d|₹|रुप/);
});
