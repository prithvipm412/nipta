import savedDrafts from "../data/saved-drafts.json";
import { formatDate } from "./dates";
import type { Facts, Language } from "./facts";
import type { PlanCase } from "./rules";
import { fill, findUnapproved, shape, type Shapes } from "./safe-text";

/** One kind of letter for each plan in rules.ts. */
export const DRAFT_KINDS = ["no_change", "address_only", "other_change", "pan_missing", "deemed_ovd_followup", "minor_to_major"] as const;
export type DraftKind = (typeof DRAFT_KINDS)[number];

export function draftKind(docType: Facts["docType"], planCase: PlanCase | null): DraftKind | null {
  return docType === "rekyc_advance_notice" || docType === "rekyc_reminder" ? planCase : docType;
}

/** What the user types stays on the phone. Anything left empty becomes a line to fill in by hand. */
export type DraftDetails = {
  name: string;
  last4: string;
  address: string;
  change: string;
  id: number | null;
  pan: "pan" | "form60" | null;
  /** Optional, and only for the grammar of the Hindi letter. */
  writer?: "male" | "female";
};
export const BLANK = "____________________";

/** The IDs in rules.ts (R6), in the same order, worded to fit in a sentence. */
export const ID_NAMES: Record<Language, string[]> = {
  en: ["passport", "driving licence", "Aadhaar", "voter ID", "NREGA job card", "National Population Register letter"],
  hi: ["पासपोर्ट", "ड्राइविंग लाइसेंस", "आधार", "वोटर ID", "नरेगा जॉब कार्ड", "राष्ट्रीय जनसंख्या रजिस्टर का पत्र"],
};

type Wording = { subject: string; needs: ("declaration" | "documents")[] };
const KINDS: Record<Language, Record<DraftKind, Wording>> = {
  en: {
    no_change: { subject: "KYC self-declaration: no change in my details", needs: ["declaration"] },
    address_only: { subject: "KYC self-declaration: change of address", needs: ["declaration"] },
    other_change: { subject: "KYC update: change in my details", needs: ["declaration", "documents"] },
    pan_missing: { subject: "Submission of PAN or Form 60", needs: ["documents"] },
    deemed_ovd_followup: { subject: "Submission of ID with my current address", needs: ["documents"] },
    minor_to_major: { subject: "KYC update: account holder has turned 18", needs: ["declaration", "documents"] },
  },
  hi: {
    no_change: { subject: "KYC स्व-घोषणा: मेरी जानकारी में कोई बदलाव नहीं", needs: ["declaration"] },
    address_only: { subject: "KYC स्व-घोषणा: पते में बदलाव", needs: ["declaration"] },
    other_change: { subject: "KYC अपडेट: मेरी जानकारी में बदलाव", needs: ["declaration", "documents"] },
    pan_missing: { subject: "PAN या फ़ॉर्म 60 जमा करना", needs: ["documents"] },
    deemed_ovd_followup: { subject: "मौजूदा पते वाला पहचान पत्र जमा करना", needs: ["documents"] },
    minor_to_major: { subject: "KYC अपडेट: खाताधारक की उम्र 18 साल हो गई है", needs: ["declaration", "documents"] },
  },
};

const SENTENCES: Record<Language, RegExp[]> = {
  en: [
    "(this letter is|i am writing) in (reply|response) to your letter [about my kyc]",
    "(this letter is|i am writing) in (reply|response) to your letter about my kyc",
    "(this letter is|i am writing) in (reply|response) to your letter",
    "[in response to your letter,|with reference to your letter,] i [hereby] (declare|confirm) that {declaration}",
    "[with this letter,] (i am enclosing|i am submitting|please find enclosed|i enclose) {documents}",
    "(please|kindly) (update your records|update my records|update my account|update the account|update my kyc|take this on record)",
    "(please|kindly) (acknowledge this letter|give me an acknowledgement|send me an acknowledgement)",
    "thank you",
  ].map(shape),
  hi: [
    "यह पत्र [मेरे kyc के बारे में] आपके पत्र के (जवाब|उत्तर) में है",
    // In Hindi the gaps hold the verb too, because it changes with the writer and with the number of documents.
    "[आपके पत्र के जवाब में,|आपके पत्र के उत्तर में,|आपके पत्र के संदर्भ में,] {declaration}",
    "[इस] पत्र के साथ {documents}",
    "कृपया (अपने रिकॉर्ड|बैंक के रिकॉर्ड|मेरा खाता|मेरा kyc|मेरी kyc जानकारी) (अपडेट करें|अपडेट कर दें|अपडेट कर लें)",
    "कृपया [मुझे] इस पत्र की पावती (दें|दे दें)",
    "धन्यवाद",
  ].map(shape),
};

export const draftShapes = (kind: DraftKind, language: Language): Shapes => ({
  sentences: SENTENCES[language],
  required: KINDS[language][kind].needs,
});
export const savedDraftKey = (kind: DraftKind, language: Language) => `${language} ${kind}`;

function values(kind: DraftKind, details: DraftDetails, language: Language): Record<string, string> {
  const line = (text: string) => text.replace(/\s+/g, " ").trim().replace(/[.।]+$/, "") || BLANK;
  const id = details.id === null ? BLANK : ID_NAMES[language][details.id];
  if (language === "hi") {
    const pan = details.pan === "pan" ? "मेरे PAN कार्ड की कॉपी" : details.pan === "form60" ? "फ़ॉर्म 60 (मेरे पास PAN नहीं है)" : `मेरे PAN कार्ड की कॉपी या फ़ॉर्म 60 (${BLANK})`;
    const declare = details.writer ? { male: "मैं घोषणा करता हूँ कि", female: "मैं घोषणा करती हूँ कि" }[details.writer] : "मेरी घोषणा है कि";
    const idCopy = `मेरे पहचान पत्र (${id}) की कॉपी`;
    return {
      declaration: `${declare} ${{
        no_change: "मेरी KYC जानकारी में कोई बदलाव नहीं हुआ है",
        address_only: `मेरा पता बदल गया है और मेरा नया पता यह है: ${line(details.address)}`,
        other_change: `मेरी KYC जानकारी में यह बदलाव हुआ है: ${line(details.change)}`,
        minor_to_major: "मेरी उम्र अब 18 साल हो गई है",
        pan_missing: "",
        deemed_ovd_followup: "",
      }[kind]}`,
      documents: {
        no_change: "",
        address_only: "",
        other_change: `${idCopy} और ${pan} संलग्न हैं`,
        minor_to_major: `मेरी नई फ़ोटो, ${idCopy} और ${pan} संलग्न हैं`,
        pan_missing: `${pan} संलग्न है`,
        deemed_ovd_followup: `मौजूदा पते वाले ${idCopy} संलग्न है`,
      }[kind],
    };
  }
  const pan = details.pan === "pan" ? "a copy of my PAN card" : details.pan === "form60" ? "Form 60, as I do not have a PAN" : `a copy of my PAN card or Form 60 (${BLANK})`;
  return {
    declaration: {
      no_change: "there is no change in my KYC details",
      address_only: `my address has changed and my new address is: ${line(details.address)}`,
      other_change: `my KYC details have changed as follows: ${line(details.change)}`,
      minor_to_major: "I have turned 18",
      pan_missing: "",
      deemed_ovd_followup: "",
    }[kind],
    documents: { minor_to_major: `my new photograph, a copy of my ID (${id}) and ${pan}`, pan_missing: pan, deemed_ovd_followup: `a copy of my ID that shows my current address (${id})` }[kind as string] ?? `a copy of my ID (${id}) and ${pan}`,
  };
}

function plainBody(kind: DraftKind, language: Language): string {
  const { needs } = KINDS[language][kind];
  return language === "hi"
    ? `यह पत्र आपके पत्र के जवाब में है।${needs.includes("declaration") ? " {declaration}।" : ""}${needs.includes("documents") ? " इस पत्र के साथ {documents}।" : ""} कृपया अपने रिकॉर्ड अपडेट करें।`
    : `I am writing in reply to your letter.${needs.includes("declaration") ? " I declare that {declaration}." : ""}${needs.includes("documents") ? " I am enclosing {documents}." : ""} Please update your records.`;
}

/** The letter to the bank. The AI's sentences are used only if every one is approved, the same check as the explanation. */
export function draftLetter(
  { kind, sender, details, language, today }: { kind: DraftKind; sender: string; details: DraftDetails; language: Language; today: string },
  written: string | undefined = (savedDrafts as Record<string, string>)[savedDraftKey(kind, language)],
): { text: string; from: "ai" | "fixed" } {
  const approved = !!written && !findUnapproved(written, draftShapes(kind, language));
  const body = fill(approved ? written : plainBody(kind, language), values(kind, details, language));
  const last4 = /^\d{4}$/.test(details.last4) ? `XXXX ${details.last4}` : BLANK;
  const name = details.name.replace(/\s+/g, " ").trim() || BLANK;
  const { subject } = KINDS[language][kind];
  const text =
    language === "hi"
      ? `सेवा में,\nशाखा प्रबंधक\n${sender}\n\nतारीख़: ${formatDate(today, "hi")}\n\nविषय: ${subject}\nखाता: ${last4}\n\nमहोदय/महोदया,\n\n${body}\n\n${details.writer === "female" ? "भवदीया" : "भवदीय"},\n\nहस्ताक्षर: ${BLANK}\nनाम: ${name}`
      : `To,\nThe Branch Manager\n${sender}\n\nDate: ${formatDate(today)}\n\nSubject: ${subject}\nAccount: ${last4}\n\nDear Sir or Madam,\n\n${body}\n\nYours faithfully,\n\nSignature: ${BLANK}\nName: ${name}`;
  return { text, from: approved ? "ai" : "fixed" };
}
