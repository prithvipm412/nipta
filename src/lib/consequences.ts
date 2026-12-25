import { normalise } from "./dates";
import { shape } from "./safe-text";

/**
 * Fixed Hindi versions of the sentences banks commonly use for what happens if nothing is done.
 * Owner's rule: only reviewed wording is shown. The owner approved these seven on 25 December 2026. Add a new line
 * with `reviewed: false` until a fluent Hindi reader has approved it. Until then the app quotes the letter's own sentence.
 */
export const HINDI_CONSEQUENCES: { letter: RegExp; hi: string; reviewed: boolean }[] = [
  {
    letter: shape("if [your|the] kyc is not updated by the due date, some transactions in (your|the) account may be restricted"),
    hi: "नियत तारीख़ तक KYC अपडेट न होने पर आपके खाते में कुछ लेन-देन पर रोक लग सकती है।",
    reviewed: true,
  },
  {
    letter: shape("if kyc is not updated for all holders by the due date, transactions may be restricted"),
    hi: "नियत तारीख़ तक सभी खाताधारकों का KYC अपडेट न होने पर लेन-देन पर रोक लग सकती है।",
    reviewed: true,
  },
  {
    letter: shape("not updating kyc in time may lead to limits on transactions in (your|the) account"),
    hi: "समय पर KYC अपडेट न करने पर खाते में लेन-देन सीमित किए जा सकते हैं।",
    reviewed: true,
  },
  {
    letter: shape("accounts without updated kyc may face restrictions on debit transactions after the due date"),
    hi: "जिन खातों का KYC अपडेट नहीं है, उनसे नियत तारीख़ के बाद पैसे निकालने या भेजने पर रोक लग सकती है।",
    reviewed: true,
  },
  {
    letter: shape("please complete the updation by <date> to avoid restrictions on debit transactions in (your|the) account"),
    hi: "खाते से पैसे निकालने या भेजने पर रोक से बचने के लिए KYC समय पर अपडेट करें।",
    reviewed: true,
  },
  {
    letter: shape("after this date, debit transactions in (your|the) account may be stopped until kyc is updated"),
    hi: "इस तारीख़ के बाद, KYC अपडेट होने तक खाते से पैसे निकालना या भेजना रोका जा सकता है।",
    reviewed: true,
  },
  {
    letter: shape("if it is not received, the bank may temporarily stop operations in (your|the) account after giving you an opportunity to be heard"),
    hi: "यह न मिलने पर, बैंक आपको अपनी बात रखने का अवसर देने के बाद खाते का संचालन अस्थायी रूप से रोक सकता है।",
    reviewed: true,
  },
];

/** The reviewed Hindi for a letter's sentence, only when the whole sentence is one we know. */
export function hindiConsequence(sentence: string, list = HINDI_CONSEQUENCES): string | null {
  const text = normalise(sentence)
    .replace(/\d{1,2}(?:[-/.]\d{1,2}[-/.]| [a-z]+ )\d{4}/g, "<date>")
    .replace(/\.$/, "");
  return list.find(({ letter, reviewed }) => reviewed && letter.test(text))?.hi ?? null;
}
