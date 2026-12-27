import { describe, expect, it } from "vitest";
import { APP_LANGUAGES } from "../../src/lib/languages";
import { planFor } from "../../src/lib/rules";
import { lineIn, SAVED } from "../../src/lib/translate";

/**
 * The step for "Nothing has changed" once promised "That is enough. You don't need new documents." RBI's KYC Directions, para 42(5)(i), say the bank
 * needs fresh documents if its own have expired or don't meet today's standards. These are the owner's words of 26 December.
 */
const EN =
  "Give a self-declaration that your KYC details have not changed. That is usually enough. The bank may still ask for new documents, for example if the ones it has have expired. Take your ID and address proof with you, just in case.";
const HI =
  "स्व-घोषणा दें कि आपकी KYC जानकारी नहीं बदली है। आमतौर पर इतना काफ़ी होता है। फिर भी बैंक नए दस्तावेज़ माँग सकता है, जैसे अगर उसके पास मौजूद दस्तावेज़ों की वैधता ख़त्म हो गई हो। एहतियात के लिए अपना पहचान पत्र और पते का प्रमाण साथ ले जाएँ।";
const same = (text: string) => text.normalize("NFC");

describe("when nothing has changed", () => {
  const steps = (["rekyc_advance_notice", "rekyc_reminder"] as const).flatMap((docType) => [true, false].map((isJoint) => planFor({ docType, isJoint }, "no_change")!.steps));

  it("the steps say exactly what the owner approved, in English and in Hindi", () => {
    for (const lines of steps) {
      expect(lines.map(({ en }) => en)).toContain(EN);
      expect(lines.map(({ hi }) => same(hi))).toContain(same(HI));
    }
  });
  it.each(APP_LANGUAGES)("no step still promises that no documents are needed (%s)", (language) => {
    for (const lines of steps) for (const line of lines) expect(lineIn(line, language)).not.toMatch(/is enough|don't need new|इतना काफ़ी है|ज़रूरत नहीं/);
  });
  it("the old promise is in none of the saved translations", () => {
    for (const [language, lines] of Object.entries(SAVED)) expect(Object.keys(lines).filter((line) => /That is enough|don't need new/.test(line)), language).toEqual([]);
  });
});

/** The owner's words of 27 December. Para 42(3)(iii): the bank may ask for this if its own policy says so. So it is "may", and never on the list of things to bring. */
describe("when only the address has changed", () => {
  const ADDRESS_EN = "The bank may also ask for proof of the new address.";
  const ADDRESS_HI = "बैंक नए पते का प्रमाण भी माँग सकता है।";
  const plans = (["rekyc_advance_notice", "rekyc_reminder"] as const).flatMap((docType) => [true, false].map((isJoint) => planFor({ docType, isJoint }, "address_only")!));

  it.each(APP_LANGUAGES)("the steps say exactly what the owner approved, once (%s)", (language) => {
    const expected = same(language === "hi" ? ADDRESS_HI : ADDRESS_EN);
    for (const { steps } of plans) expect(steps.filter((line) => same(lineIn(line, language)) === expected)).toHaveLength(1);
  });
  it("proof of the new address isn't listed as something the user must bring", () => {
    for (const { documents } of plans) expect(documents).toEqual([]);
  });
});
