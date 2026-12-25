import { z } from "zod";
import { hindiConsequence } from "./consequences";
import { formatDate, normalise } from "./dates";
import { KYC_TYPES, type KycType } from "./doc-types";
import { fill } from "./safe-text";

/** The two languages a person has checked. The nine machine-translated ones are in languages.ts. */
export type Language = "en" | "hi";

const kycTypes = Object.keys(KYC_TYPES) as [KycType, ...KycType[]];

/** Facts the code has checked and the user has confirmed. The model sees nothing else. */
export const factsSchema = z.object({
  docType: z.enum(kycTypes),
  sender: z.string().trim().min(1).max(200),
  deadline: z.iso.date().nullable(),
  consequence: z.string().max(500).nullable(),
  isJoint: z.boolean(),
});
export type Facts = z.infer<typeof factsSchema>;

/** What the bank asks for, to follow "asks you to". */
export const REQUEST: Record<Language, Record<KycType, string>> = {
  en: {
    rekyc_advance_notice: "update your KYC details",
    rekyc_reminder: "update your KYC details",
    pan_missing: "give your PAN or Form 60",
    deemed_ovd_followup: "give an ID document that shows your current address",
    minor_to_major: "update the account, because its holder has turned 18",
  },
  hi: {
    rekyc_advance_notice: "अपनी KYC जानकारी अपडेट करें",
    rekyc_reminder: "अपनी KYC जानकारी अपडेट करें",
    pan_missing: "अपना PAN या फ़ॉर्म 60 दें",
    deemed_ovd_followup: "ऐसा पहचान पत्र दें जिसमें आपका मौजूदा पता हो",
    minor_to_major: "खाता अपडेट करें, क्योंकि खाताधारक की उम्र 18 साल हो गई है",
  },
};

/** What the approved placeholders stand for. Everything here is confirmed by the user or fixed by the rules. */
export const explanationValues = ({ docType, sender, deadline }: Facts, language: Language): Record<string, string> => ({
  bank: sender,
  request: REQUEST[language][docType],
  ...(deadline ? { deadline: formatDate(deadline, language) } : {}),
});

const RESULT = /\b(?:may|might|will|can|could|shall|to avoid)\b|सकत|जाएग|होग/;
const ANY_DATE_OR_NUMBER =
  /\d|₹|\b(?:jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|tember|ober|ember)?\b|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:today|tomorrow|tonight|day|days|weeks?|months?|years?|hours?|fortnight|rupees?|rs)\b|जनवरी|फरवरी|मार्च|अप्रैल|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|आज|कल |दिन|हफ्त|महीन|साल|वर्ष|घंट|रुप/;
const CONTACT = /@|https?:|www\.|\b[\w-]+\.(?:com|in|org|net|example)\b/;

/**
 * The letter's own sentence about what happens if nothing is done, or null when it isn't safe to repeat.
 * It may not carry a date the user has since corrected, a misread phone number, or the name of another bank.
 */
export function safeConsequence({ consequence, deadline }: Pick<Facts, "consequence" | "deadline">): string | null {
  if (!consequence) return null;
  let rest = normalise(consequence);
  if (!RESULT.test(rest) || CONTACT.test(rest)) return null;
  if (deadline) {
    const [y, m, d] = deadline.split("-");
    const sameDate = [formatDate(deadline), formatDate(deadline, "hi"), `${d}-${m}-${y}`, `${d}/${m}/${y}`, `${d}.${m}.${y}`];
    for (const date of sameDate) rest = rest.replace(new RegExp(`(?<!\\d)${normalise(date).replaceAll(".", "\\.")}(?!\\d)`, "g"), " ");
  }
  return ANY_DATE_OR_NUMBER.test(rest) ? null : consequence;
}

export const CLOSING = {
  en: {
    noDate: "We couldn't find a definite last date in this letter. Please ask your branch.",
    letterSays: "The letter says: “{words}”",
    joint: "This is a joint account, so every holder must do this.",
  },
  hi: {
    noDate: "हमें इस पत्र में पक्की आख़िरी तारीख़ नहीं मिली। अपनी शाखा से पूछ लें।",
    letterSays: "पत्र में लिखा है: “{words}”",
    joint: "यह संयुक्त खाता है, इसलिए हर खाताधारक को यह काम करना होगा।",
  },
};

/** Sentences that always come from code, never from the AI. */
export function closingSentences(facts: Facts, language: Language): string {
  const t = CLOSING[language];
  const consequence = safeConsequence(facts);
  const hindi = language === "hi" && consequence ? hindiConsequence(consequence) : null;
  const lines = [
    !facts.deadline && t.noDate,
    consequence && (hindi ? `पत्र के अनुसार, ${hindi}` : fill(t.letterSays, { words: consequence })),
    facts.isJoint && t.joint,
  ];
  return lines.filter(Boolean).join(" ");
}

/** Fixed wording, used whenever the AI's sentences aren't approved. */
export function plainExplanation(facts: Facts, language: Language): string {
  const text =
    language === "hi"
      ? `यह पत्र {bank} से आया है। बैंक चाहता है कि आप {request}।${facts.deadline ? " इसकी आख़िरी तारीख़ {deadline} है।" : ""}`
      : `This letter is from {bank}. The bank asks you to {request}.${facts.deadline ? " The last date is {deadline}." : ""}`;
  return [fill(text, explanationValues(facts, language)), closingSentences(facts, language)].filter(Boolean).join(" ");
}
