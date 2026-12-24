/** What each kind of letter asks for, in fixed words, so the model never writes it. */
export const KYC_TYPES = {
  rekyc_advance_notice: "Update your KYC details with the bank",
  rekyc_reminder: "Update your KYC details with the bank (this is a reminder)",
  pan_missing: "Give the bank your PAN or Form 60",
  deemed_ovd_followup: "Give the bank an ID document that shows your current address",
  minor_to_major: "Update the account because its holder has turned 18",
} as const;

export const KYC_TYPES_HI: Record<keyof typeof KYC_TYPES, string> = {
  rekyc_advance_notice: "बैंक में अपनी KYC जानकारी अपडेट करें",
  rekyc_reminder: "बैंक में अपनी KYC जानकारी अपडेट करें (यह याद दिलाने वाला पत्र है)",
  pan_missing: "बैंक को अपना PAN या फ़ॉर्म 60 दें",
  deemed_ovd_followup: "बैंक को ऐसा पहचान पत्र दें जिसमें आपका मौजूदा पता हो",
  minor_to_major: "खाता अपडेट करें, क्योंकि खाताधारक अब 18 साल के हो गए हैं",
};

export type KycType = keyof typeof KYC_TYPES;

export const DOC_TYPES = [
  "rekyc_advance_notice",
  "rekyc_reminder",
  "pan_missing",
  "deemed_ovd_followup",
  "minor_to_major",
  "scam_message",
  "not_kyc_utility_bill",
  "not_kyc_other",
] as const;

export type DocType = (typeof DOC_TYPES)[number];

export function isKycType(type: string | null): type is KycType {
  return type !== null && type in KYC_TYPES;
}
