import { z } from "zod";
import { KYC_TYPES } from "./doc-types";
import { factsSchema, REQUEST, type Facts } from "./facts";
import { APP_LANGUAGES, isTranslated, type AppLanguage } from "./languages";
import { ADDRESS_CHECK, JOINT, needsCase, type RuleId } from "./rules";
import { translate } from "./translate";

export const STATUSES = ["todo", "given", "asked", "done"] as const;
export type Status = (typeof STATUSES)[number];

/**
 * One letter to follow up. This is all that is kept, and only in the phone's browser: never the photo, the letter's words,
 * the account holder's name, or anything typed or said.
 */
export const taskSchema = factsSchema.pick({ sender: true, docType: true, deadline: true, isJoint: true }).extend({
  id: z.string().regex(/^[0-9a-f]{32}$/),
  planCase: z.enum(["no_change", "address_only", "other_change"]).nullable(),
  status: z.enum(STATUSES),
  language: z.enum(APP_LANGUAGES),
});
export type Task = z.infer<typeof taskSchema>;

export const newTaskId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

/** The answer to "has anything changed" belongs only to a KYC update. It goes when the letter turns out to ask for something else. */
export const withoutOldAnswer = (task: Task): Task => (needsCase(task.docType) ? task : { ...task, planCase: null });

/** What the task is, such as "Update your KYC details". */
export function taskName({ docType }: Pick<Task, "docType">, language: AppLanguage): string {
  if (isTranslated(language)) return translate(KYC_TYPES[docType], language);
  const request = REQUEST[language][docType];
  return request[0].toUpperCase() + request.slice(1);
}

/** The same letter photographed again belongs to the same task. */
export const sameLetter = (tasks: Task[], { sender, docType, deadline }: Pick<Facts, "sender" | "docType" | "deadline">) =>
  tasks.find((task) => task.status !== "done" && task.sender === sender && task.docType === docType && task.deadline === deadline);

/** Open tasks first, the nearest last date at the top. */
export const inOrder = (tasks: Task[]) =>
  [...tasks].sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));

/** A step from docs/kyc-rules.md carries its rule. The rest is plain advice that states no rule. */
type FollowUp = { rule?: RuleId; en: string; hi: string };

const TO_DO: Record<NonNullable<Task["planCase"]> | "pan_missing" | "deemed_ovd_followup" | "minor_to_major", FollowUp> = {
  no_change: { rule: "R3", en: "Give your bank the self-declaration that your KYC details have not changed.", hi: "बैंक को यह स्व-घोषणा दें कि आपकी KYC जानकारी नहीं बदली है।" },
  address_only: { rule: "R4", en: "Give your bank the self-declaration with your new address.", hi: "बैंक को अपने नए पते वाली स्व-घोषणा दें।" },
  other_change: { rule: "R5", en: "Take your documents to your branch and say what has changed.", hi: "अपने दस्तावेज़ शाखा में ले जाएँ और बताएँ कि क्या बदला है।" },
  pan_missing: { rule: "R9", en: "Give your bank your PAN, or Form 60 if you don't have a PAN.", hi: "बैंक को अपना PAN दें, या PAN न हो तो फ़ॉर्म 60 दें।" },
  deemed_ovd_followup: { rule: "R6", en: "Give your branch one ID that shows your current address.", hi: "अपनी शाखा में ऐसा एक पहचान पत्र दें जिसमें आपका मौजूदा पता हो।" },
  minor_to_major: { rule: "R7", en: "The account holder should take the documents to the branch.", hi: "खाताधारक दस्तावेज़ लेकर शाखा जाएँ।" },
};
const CHOOSE: FollowUp = { en: "See the steps and choose what has changed.", hi: "कदम देखें और चुनें कि क्या बदला है।" };
const GIVEN: FollowUp = {
  en: "Ask your branch if this is now complete. If they gave you a receipt, keep it.",
  hi: "अपनी शाखा से पूछें कि क्या यह काम पूरा हो गया है। रसीद मिली हो, तो उसे संभालकर रखें।",
};
const ASKED: FollowUp[] = [
  { en: "Ask your branch what else they need, and by when. If the last date is different now, change it here.", hi: "अपनी शाखा से पूछ लें कि और क्या देना है और कब तक। अगर आख़िरी तारीख़ बदल गई है, तो उसे यहाँ बदलें।" },
  { en: "Give it only at your branch, or in a way the bank's letter lists.", hi: "इसे सिर्फ़ अपनी शाखा में दें, या बैंक के पत्र में बताए तरीक़े से।" },
];
const DONE: FollowUp = { en: "This is finished. Keep any receipt or message from the bank.", hi: "यह काम पूरा हो गया। बैंक की रसीद या संदेश हो, तो संभालकर रखें।" };

/** What to do next, from what the user says has happened. Fixed lines: nothing here is written by the AI. */
export function followUp({ docType, planCase, status, isJoint }: Pick<Task, "docType" | "planCase" | "status" | "isJoint">): FollowUp[] {
  if (status === "done") return [DONE];
  const joint = isJoint ? [JOINT] : [];
  if (status === "asked") return [...ASKED, ...joint];
  const kind = docType === "rekyc_advance_notice" || docType === "rekyc_reminder" ? planCase : docType;
  if (status === "given") return [GIVEN, ...(kind === "address_only" ? [ADDRESS_CHECK] : []), ...joint];
  return [kind ? TO_DO[kind] : CHOOSE, ...joint];
}
