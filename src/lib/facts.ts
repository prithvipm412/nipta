import { z } from "zod";
import { formatDate } from "./dates";
import { KYC_TYPES, KYC_TYPES_HI, type KycType } from "./doc-types";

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

export function plainExplanation(facts: Facts, language: Language): string {
  const { docType, sender, deadline, consequence, isJoint } = facts;
  if (language === "hi") {
    return [
      `यह पत्र ${sender} से आया है।`,
      `बैंक आपसे यह चाहता है: ${KYC_TYPES_HI[docType]}।`,
      deadline ? `इसकी आख़िरी तारीख ${formatDate(deadline, "hi")} है।` : "हमें इस पत्र में पक्की आख़िरी तारीख नहीं मिली। अपनी शाखा से पूछ लें।",
      consequence && `पत्र में लिखा है: “${consequence}”`,
      isJoint && "यह संयुक्त खाता है, इसलिए हर खाताधारक को यह काम करना होगा।",
    ].filter(Boolean).join(" ");
  }
  return [
    `This letter is from ${sender}.`,
    `The bank asks you to do this: ${KYC_TYPES[docType]}.`,
    deadline ? `The last date is ${formatDate(deadline)}.` : "We couldn't find a definite last date in this letter. Please ask your branch.",
    consequence && `The letter says: “${consequence}”`,
    isJoint && "This is a joint account, so every holder must do this.",
  ].filter(Boolean).join(" ");
}
