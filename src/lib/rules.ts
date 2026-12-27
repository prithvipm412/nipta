import type { KycType } from "./doc-types";
import type { Facts } from "./facts";

/** Rule numbers from docs/kyc-rules.md. */
export type RuleId = "R3" | "R4" | "R5" | "R6" | "R7" | "R9" | "R11" | "R12";
export type PlanCase = "no_change" | "address_only" | "other_change";
export type Line = { rule: RuleId; en: string; hi: string };
export type Plan = {
  steps: Line[];
  documents: Line[];
  ids: Line[];
  notes: Line[];
  /** R5 gives this tip only for "other change". */
  suggestCopies: boolean;
};

export const PLAN_CASES: { value: PlanCase; en: string; hi: string }[] = [
  { value: "no_change", en: "Nothing has changed", hi: "कुछ नहीं बदला" },
  { value: "address_only", en: "Only my address has changed", hi: "सिर्फ़ मेरा पता बदला है" },
  { value: "other_change", en: "Something else has changed, like my name", hi: "कुछ और बदला है, जैसे मेरा नाम" },
];

/** Only a KYC update depends on what has changed. The other letters each ask for one thing. */
export const needsCase = (docType: KycType) => docType === "rekyc_advance_notice" || docType === "rekyc_reminder";

export const IDS: Line[] = [
  { rule: "R6", en: "Passport", hi: "पासपोर्ट" },
  { rule: "R6", en: "Driving licence", hi: "ड्राइविंग लाइसेंस" },
  { rule: "R6", en: "Aadhaar (proof that you have it)", hi: "आधार (आपके पास आधार होने का प्रमाण)" },
  { rule: "R6", en: "Voter ID", hi: "वोटर ID" },
  { rule: "R6", en: "NREGA job card signed by a State Government officer", hi: "राज्य सरकार के अधिकारी के हस्ताक्षर वाला नरेगा जॉब कार्ड" },
  { rule: "R6", en: "National Population Register letter with your name and address", hi: "राष्ट्रीय जनसंख्या रजिस्टर का पत्र, जिसमें आपका नाम और पता हो" },
];
const ONE_ID: Line = { rule: "R6", en: "One ID from the list below", hi: "नीचे दी गई सूची में से कोई एक पहचान पत्र" };
const pan = (rule: RuleId): Line => ({ rule, en: "PAN card, or Form 60 if you don't have a PAN", hi: "PAN कार्ड, या PAN न हो तो फ़ॉर्म 60" });

export const ADDRESS_CHECK: Line = {
  rule: "R4",
  en: "The bank will then confirm the new address. It may send a letter there, so watch for it.",
  hi: "इसके बाद बैंक नए पते की पुष्टि करेगा। बैंक वहाँ पत्र भेज सकता है, इसलिए ध्यान रखें।",
};

/** For the task screen after "I gave it to the bank". The owner approved every word in both languages on 26 December (Part 12 of docs/hindi-review.md). */
export const NO_REPLY = {
  rule: "R12" as RuleId,
  en: {
    title: "No reply, or not satisfied?",
    bankFirst: "Complain to your bank first. Keep the complaint number, the date and a copy.",
    thenRbi: "If the bank doesn't reply to your complaint within 30 days, or you aren't satisfied with its reply, you can complain to RBI for free at cms.rbi.org.in. Some kinds of complaint have a longer wait.",
    timeLimit: "Complain to RBI within 90 days after that wait ends, or after the bank's last message, whichever is later.",
    lastDate: "Keep to the last date in the bank's letter, even if you complain.",
    source: "Based on RBI's Integrated Ombudsman Scheme, 2026.",
  },
  hi: {
    title: "जवाब नहीं मिला, या जवाब से संतुष्ट नहीं हैं?",
    bankFirst: "पहले अपने बैंक में शिकायत करें। शिकायत नंबर, तारीख़ और शिकायत की कॉपी संभालकर रखें।",
    thenRbi: "अगर बैंक 30 दिन के अंदर आपकी शिकायत का जवाब न दे, या आप उसके जवाब से संतुष्ट न हों, तो आप cms.rbi.org.in पर RBI से मुफ़्त में शिकायत कर सकते हैं। कुछ तरह की शिकायतों में ज़्यादा इंतज़ार करना होता है।",
    timeLimit: "RBI से शिकायत 90 दिन के अंदर करें। ये दिन उस इंतज़ार के ख़त्म होने से या बैंक के आख़िरी संदेश से गिने जाते हैं, जो भी बाद में हो।",
    lastDate: "शिकायत करने पर भी, बैंक के पत्र में लिखी आख़िरी तारीख़ तक अपना काम पूरा करें।",
    source: "RBI की एकीकृत ओम्बड्समैन योजना, 2026 के आधार पर।",
  },
};

const PLANS: Record<PlanCase | "pan_missing" | "deemed_ovd_followup" | "minor_to_major", Omit<Plan, "notes"> & { notes?: Line[] }> = {
  no_change: {
    steps: [
      {
        rule: "R3",
        en: "Choose how to tell the bank: your registered mobile number or email, an ATM, internet or mobile banking, or a signed letter at a branch. Check your letter to see which of these your bank accepts.",
        hi: "तय करें कि बैंक को कैसे बताना है: रजिस्टर्ड मोबाइल नंबर या ईमेल, ATM, इंटरनेट या मोबाइल बैंकिंग, या शाखा में हस्ताक्षर किया हुआ पत्र। आपका बैंक इनमें से क्या मानता है, यह पत्र में देखें।",
      },
      {
        rule: "R3",
        en: "Give a self-declaration that your KYC details have not changed. That is usually enough. The bank may still ask for new documents, for example if the ones it has have expired. Take your ID and address proof with you, just in case.",
        hi: "स्व-घोषणा दें कि आपकी KYC जानकारी नहीं बदली है। आमतौर पर इतना काफ़ी होता है। फिर भी बैंक नए दस्तावेज़ माँग सकता है, जैसे अगर उसके पास मौजूद दस्तावेज़ों की वैधता ख़त्म हो गई हो। एहतियात के लिए अपना पहचान पत्र और पते का प्रमाण साथ ले जाएँ।",
      },
    ],
    documents: [],
    ids: [],
    suggestCopies: false,
  },
  address_only: {
    steps: [
      {
        rule: "R4",
        en: "Choose how to tell the bank: your registered mobile number or email, an ATM, internet or mobile banking, or a signed letter at a branch. Check your letter to see which of these your bank accepts.",
        hi: "तय करें कि बैंक को कैसे बताना है: रजिस्टर्ड मोबाइल नंबर या ईमेल, ATM, इंटरनेट या मोबाइल बैंकिंग, या शाखा में हस्ताक्षर किया हुआ पत्र। आपका बैंक इनमें से क्या मानता है, यह पत्र में देखें।",
      },
      { rule: "R4", en: "Give a self-declaration with your new address.", hi: "अपने नए पते के साथ स्व-घोषणा दें।" },
      { rule: "R4", en: "The bank may also ask for proof of the new address.", hi: "बैंक नए पते का प्रमाण भी माँग सकता है।" },
      ADDRESS_CHECK,
    ],
    documents: [],
    ids: [],
    suggestCopies: false,
  },
  other_change: {
    steps: [
      { rule: "R5", en: "Collect the documents below.", hi: "नीचे दिए गए दस्तावेज़ इकट्ठा करें।" },
      {
        rule: "R5",
        en: "Take them to your branch and say what has changed. The bank may ask for something more.",
        hi: "इन्हें अपनी शाखा में ले जाएँ और बताएँ कि क्या बदला है। बैंक कुछ और भी माँग सकता है।",
      },
    ],
    documents: [ONE_ID, pan("R5")],
    ids: IDS,
    suggestCopies: true,
  },
  pan_missing: {
    steps: [
      {
        rule: "R9",
        en: "Give the bank your PAN, at your branch or in another way your letter allows. If you don't have a PAN, fill in and give Form 60 instead.",
        hi: "बैंक को अपना PAN दें, अपनी शाखा में या पत्र में बताए किसी और तरीक़े से। अगर PAN नहीं है, तो उसकी जगह फ़ॉर्म 60 भरकर दें।",
      },
    ],
    documents: [pan("R9")],
    ids: [],
    notes: [
      {
        rule: "R9",
        en: "The bank must give you a notice and a fair chance to explain before it temporarily stops your account. Don't wait for that. If something is stopping you, tell your branch now.",
        hi: "खाता कुछ समय के लिए रोकने से पहले बैंक को आपको सूचना और अपनी बात रखने का उचित मौका देना होगा। उसका इंतज़ार न करें। कोई दिक्कत हो, तो शाखा को अभी बताएँ।",
      },
    ],
    suggestCopies: false,
  },
  deemed_ovd_followup: {
    steps: [
      { rule: "R6", en: "Find one ID from the list below that shows your current address.", hi: "नीचे दी गई सूची में से ऐसा एक पहचान पत्र ढूँढें जिसमें आपका मौजूदा पता हो।" },
      { rule: "R6", en: "Give it to your branch.", hi: "उसे अपनी शाखा में दें।" },
    ],
    documents: [{ rule: "R6", en: "One ID with your current address, from the list below", hi: "मौजूदा पते वाला एक पहचान पत्र, नीचे दी गई सूची में से" }],
    ids: IDS,
    notes: [
      {
        rule: "R6",
        en: "A utility bill or rent agreement is only a temporary address proof, so it isn't enough this time.",
        hi: "बिजली, पानी, गैस या फ़ोन का बिल या किरायानामा पते का सिर्फ़ अस्थायी प्रमाण है, इसलिए इस बार वह काफ़ी नहीं है।",
      },
    ],
    suggestCopies: false,
  },
  minor_to_major: {
    steps: [
      { rule: "R7", en: "Collect the items below for the account holder who has turned 18.", hi: "खाताधारक की उम्र 18 साल हो गई है, इसलिए उनके लिए नीचे दी गई चीज़ें इकट्ठा करें।" },
      { rule: "R7", en: "The account holder should take them to the branch.", hi: "खाताधारक इन्हें लेकर शाखा जाएँ।" },
    ],
    documents: [
      { rule: "R7", en: "A new photograph", hi: "नई फ़ोटो" },
      ONE_ID,
      pan("R5"),
      { rule: "R7", en: "The account holder's signature, given at the branch", hi: "खाताधारक के हस्ताक्षर, जो शाखा में देने होंगे" },
    ],
    ids: IDS,
    suggestCopies: false,
  },
};

export const JOINT: Line = {
  rule: "R11",
  en: "This is a joint account. Every account holder must do all of this.",
  hi: "यह संयुक्त खाता है। हर खाताधारक को यह सब करना होगा।",
};

/** Fixed steps from the rules. The model never adds to them. Returns null until the user has answered the question. */
export function planFor({ docType, isJoint }: Pick<Facts, "docType" | "isJoint">, planCase: PlanCase | null): Plan | null {
  let key: keyof typeof PLANS;
  if (docType === "rekyc_advance_notice" || docType === "rekyc_reminder") {
    if (!planCase) return null;
    key = planCase;
  } else key = docType;
  const plan = PLANS[key];
  return { ...plan, notes: [...(isJoint ? [JOINT] : []), ...(plan.notes ?? [])] };
}
