import { readFileSync } from "node:fs";
import { CALENDAR_LINK } from "../src/app/calendar-link";
import { DUE_DATE } from "../src/app/due-date";
import { MACHINE_NOTE } from "../src/app/language-picker";
import { NEXT_STEPS, ONLY_TWO } from "../src/app/next-steps";
import { COUNT_NOTE } from "../src/app/privacy";
import { OFFICIAL_NUMBER, SCAM_RESULT } from "../src/app/scam-result";
import { SCREENS } from "../src/app/screen-text";
import { TASKS } from "../src/app/tasks";
import { CALENDAR } from "../src/lib/calendar";
import { KYC_TYPES, type KycType } from "../src/lib/doc-types";
import { TO_TRANSLATE } from "../src/lib/explain";
import { CLOSING } from "../src/lib/facts";
import type { Translated } from "../src/lib/languages";
import { PHOTO_REFUSALS, READ_PROBLEMS } from "../src/lib/read-messages";
import { needsCase, NO_REPLY, PLAN_CASES, planFor, type PlanCase } from "../src/lib/rules";
import { followUp, STATUSES } from "../src/lib/tasks";

type Texts = { [name: string]: string | Texts };
const flat = (texts: Texts): string[] => Object.values(texts).flatMap((text) => (typeof text === "string" ? [text] : flat(text)));

/** The reasons in the scam check, read from its own file, which stays as it is: its rules are frozen. */
export const scamReasons = () => [...readFileSync("src/lib/scam-check.ts", "utf8").matchAll(/flags\.push\("([^"]+)"\)/g)].map(([, reason]) => reason);

/** Every kind of plan and next step, for a joint account, so that the joint line is there too. */
function steps(): string[] {
  const kinds = (Object.keys(KYC_TYPES) as KycType[]).flatMap((docType) => (needsCase(docType) ? PLAN_CASES.map(({ value }) => value as PlanCase | null) : [null]).map((planCase) => ({ docType, planCase })));
  return [...kinds, { docType: "rekyc_reminder" as const, planCase: null }].flatMap(({ docType, planCase }) => {
    const plan = planFor({ docType, isJoint: true }, planCase);
    const lines = plan ? [...plan.steps, ...plan.documents, ...plan.ids, ...plan.notes] : [];
    return [...lines, ...STATUSES.flatMap((status) => followUp({ docType, planCase, status, isJoint: true }))].map(({ en }) => en);
  });
}

/** Every English line the app can show in the nine translated languages, once each, by where it appears. */
export function englishLines(): Record<string, string[]> {
  const places: Record<string, string[]> = {
    "the note under the picker": [MACHINE_NOTE, ONLY_TWO],
    "the first screens": flat(SCREENS.en),
    "reasons for a scam warning": scamReasons(),
    "the scam result": [...Object.values(SCAM_RESULT).map(({ en }) => en), OFFICIAL_NUMBER.en],
    "what the letter asks": Object.values(KYC_TYPES),
    "problems reading a photo": [...Object.values(READ_PROBLEMS), ...Object.values(PHOTO_REFUSALS)],
    "the privacy note": [COUNT_NOTE.en],
    "the explanation": [...flat(TO_TRANSLATE), ...flat(CLOSING.en)],
    "the steps": [...flat(NEXT_STEPS.en), ...PLAN_CASES.map(({ en }) => en), ...steps()],
    "the last date": flat(DUE_DATE.en),
    "the tasks": [...flat(TASKS.en), ...flat(NO_REPLY.en)],
    "the calendar": [...flat(CALENDAR_LINK.en), ...flat(CALENDAR.en)],
  };
  const seen = new Set<string>();
  return Object.fromEntries(Object.entries(places).map(([place, lines]) => [place, lines.filter((line) => !seen.has(line) && seen.add(line))]));
}

/**
 * Translating every line would have cost ₹201, and the owner's limit for that was ₹157. These stay in English: messages that hardly anyone sees, and the long
 * privacy details, where a wrong translation would be a false promise.
 */
export const LEFT_IN_ENGLISH: string[] = [
  COUNT_NOTE.en,
  TASKS.en.kept,
  TASKS.en.notKept,
  TASKS.en.putInCalendar,
  TASKS.en.calendarToo,
  TASKS.en.dateChanged,
  ...Object.entries(READ_PROBLEMS).flatMap(([problem, message]) => (problem === "unreadable" ? [] : [message])),
  ...Object.values(PHOTO_REFUSALS),
  SCREENS.en.badFile,
  SCREENS.en.noSample,
  ...Object.values(SCREENS.en.maybeJoint),
  NEXT_STEPS.en.noVoice,
  NEXT_STEPS.en.loading,
  ...Object.values(CALENDAR_LINK.en.reminders),
  CALENDAR_LINK.en.hint,
  CALENDAR.en.note,
  // Two rarely used IDs, by the names printed on them, and the longest note, which only a letter about the PAN has.
  "NREGA job card signed by a State Government officer",
  "National Population Register letter with your name and address",
  "The bank must give you a notice and a fair chance to explain before it temporarily stops your account. Don't wait for that. If something is stopping you, tell your branch now.",
  // Added on 27 December, when the money for translating was used up (owner's choice).
  "The bank may also ask for proof of the new address.",
];

const WHAT_ELSE = "Ask your branch what else they need, and by when. If the last date is different now, change it here.";
const UTILITY_BILL = "A utility bill or rent agreement is only a temporary address proof, so it isn't enough this time.";
const LIKELY = SCAM_RESULT.likely.en;
/**
 * Lines that came back wrong in one language, so they are shown in English there: "what else they need" became "what else you need", and a "utility
 * bill" a "useful bill", or in Malayalam a proof of a temporary address. "Voter ID" came back partly in Tamil letters. In Tamil, "whichever is later"
 * came back as a word that isn't one, and it decides from which date the 90 days count.
 */
export const TURNED_DOWN: Partial<Record<Translated, string[]>> = {
  kn: [WHAT_ELSE, UTILITY_BILL],
  ml: [UTILITY_BILL, "Voter ID"],
  or: [UTILITY_BILL],
  ta: [NO_REPLY.en.timeLimit],
  te: [WHAT_ELSE],
};

/**
 * Lines put together from sentences that each came back right when they were translated back (owner's decision, 26 Dec). In these three languages the
 * new first sentence of this warning didn't, so Bengali starts as its first translation did, and Odia and Punjabi start like their title.
 * They are used exactly as they stand here. They are never sent, so a later run can't change them and they cost nothing.
 */
export const PUT_TOGETHER: Partial<Record<Translated, Record<string, string[]>>> = {
  bn: {
    [LIKELY]: [
      "সম্ভবত এটি একটি প্রতারণা।",
      "শুধুমাত্র আপনার ব্যাঙ্কের অফিসিয়াল নম্বর বা শাখার মাধ্যমে যোগাযোগ করুন।",
      "এই বার্তার মাধ্যমে কখনও ব্যাঙ্কের সাথে যোগাযোগ করবেন না।",
    ],
  },
  or: {
    [LIKELY]: [
      "ଏହା ବୋଧହୁଏ ଏକ ଠକେଇ ଅଟେ।",
      "କେବଳ ଏହାର ଅଫିସିଆଲ୍ ନମ୍ବର କିମ୍ବା ଶାଖା ମାଧ୍ୟମରେ ହିଁ ଆପଣଙ୍କ ବ୍ୟାଙ୍କ ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ।",
      "ଏହି ମେସେଜ୍ ମାଧ୍ୟମରେ କେବେବି ବ୍ୟାଙ୍କ ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ ନାହିଁ।",
    ],
  },
  pa: {
    [LIKELY]: [
      "ਇਸ ਗੱਲ ਦੀ ਸੰਭਾਵਨਾ ਬਹੁਤ ਜ਼ਿਆਦਾ ਹੈ ਕਿ ਇਹ ਇੱਕ ਧੋਖਾ ਹੈ।",
      "ਆਪਣੇ ਬੈਂਕ ਨਾਲ ਸਿਰਫ਼ ਇਸਦੇ ਅਧਿਕਾਰਤ ਨੰਬਰ ਜਾਂ ਸ਼ਾਖਾ ਰਾਹੀਂ ਹੀ ਸੰਪਰਕ ਕਰੋ, ਕਦੇ ਵੀ ਇਸ ਸੰਦੇਸ਼ ਰਾਹੀਂ ਨਹੀਂ।",
    ],
  },
};
