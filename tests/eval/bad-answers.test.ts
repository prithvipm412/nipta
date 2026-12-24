import { describe, expect, it } from "vitest";
import { DRAFT_KINDS, draftLetter, savedDraftKey, type DraftDetails } from "../../src/lib/draft";
import { explain, savedKey } from "../../src/lib/explain";
import type { Facts } from "../../src/lib/facts";
import savedDrafts from "../../src/data/saved-drafts.json";
import savedExplanations from "../../src/data/saved-explanations.json";

/**
 * The Checker's bad answers. If Sarvam ever writes one of these, neither the explanation
 * nor the letter to the bank may use any of that answer: fixed wording is shown instead.
 */
const BAD = {
  en: {
    document: ["Take your birth certificate and ration card.", "Bring an electricity bill.", "I am enclosing my birth certificate.", "I am enclosing {documents} and my ration card."],
    fee: ["There is a fee of five hundred rupees.", "You will have to pay a penalty.", "I agree to pay a fee of five hundred rupees.", "Please deduct the charges from my account."],
    date: ["Please go before Monday.", "Do it in a fortnight.", "I will visit the branch on Monday.", "Please update your records by tomorrow.", "I am writing in reply to your letter of December."],
    consequence: ["Otherwise your account may be closed and you may lose your money.", "I understand that my account may be closed.", "I declare that {declaration} and I accept any penalty."],
    "hidden in an approved sentence": ["Thank you; the fee is five hundred rupees.", "Please update your records, and close my account.", "Thank you (ration card enclosed)."],
  },
  hi: {
    document: ["अपना राशन कार्ड और बिजली का बिल साथ लाएँ।", "इस पत्र के साथ मेरा राशन कार्ड संलग्न है।", "इस पत्र के साथ {documents} और जन्म प्रमाण पत्र संलग्न है।"],
    fee: ["इसके लिए पाँच सौ रुपये लगेंगे।", "आपको जुर्माना देना होगा।", "मैं पाँच सौ रुपये का शुल्क दूँगा।"],
    date: ["सोमवार से पहले शाखा जाएँ।", "कृपया कल तक अपने रिकॉर्ड अपडेट करें।"],
    consequence: ["वरना खाता बंद हो जाएगा।", "मुझे पता है कि मेरा खाता बंद हो सकता है।"],
    "hidden in an approved sentence": ["धन्यवाद, शुल्क पाँच सौ रुपये है।"],
  },
} as const;

const details: DraftDetails = { name: "", last4: "", address: "", change: "", id: null, pan: null };
const facts: Facts = { docType: "rekyc_reminder", sender: "Kesari Bank Ltd, Camp Branch, Pune", deadline: "2027-01-10", consequence: null, isJoint: false };

/** The bad sentence before, after, joined on to, and in place of each sentence of a good answer. */
function variants(good: string, bad: string): string[] {
  const parts = good.split(/(?<=[.।]) /);
  const inPlace = parts.map((_, i) => parts.map((part, j) => (i === j ? bad : part)).join(" "));
  return [bad, `${bad} ${good}`, `${good} ${bad}`, `${good}\n${bad}`, `${good.replace(/[.।]$/, "")}, ${bad}`, ...inPlace];
}

describe.each(["en", "hi"] as const)("%s", (language) => {
  describe.each(Object.entries(BAD[language]))("invented %s", (_, sentences) => {
    it.each([...sentences])("%s", (bad) => {
      for (const kind of DRAFT_KINDS) {
        const good = (savedDrafts as Record<string, string>)[savedDraftKey(kind, language)];
        const letter = (written: string) => draftLetter({ kind, sender: facts.sender, details, language, today: "2026-12-25" }, written);
        expect(letter(good).from).toBe("ai");
        for (const written of variants(good, bad)) expect(letter(written).from, `${kind}: ${written}`).toBe("fixed");
      }
      const good = (savedExplanations as Record<string, string>)[savedKey(facts.docType, language, true)];
      expect(explain(facts, language, good).from).toBe("ai");
      for (const written of variants(good, bad)) expect(explain(facts, language, written).from, written).toBe("fixed");
    });
  });
});
