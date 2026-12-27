import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { calendarFile } from "../../src/lib/calendar";
import { isKycType, KYC_TYPES } from "../../src/lib/doc-types";
import { APP_LANGUAGES } from "../../src/lib/languages";
import { needsCase, NO_REPLY, PLAN_CASES } from "../../src/lib/rules";
import { followUp, newTaskId, STATUSES, taskSchema, withoutOldAnswer, type Task } from "../../src/lib/tasks";
import { textIn } from "../../src/lib/translate";

/** Step 7: the task list and the calendar file. A wrong date or an invented step here would reach the user days later, with nobody to check it. */
const DAY = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
const task: Task = { id: newTaskId(), sender: "Kesari Bank, Pune", docType: "rekyc_reminder", planCase: "no_change", deadline: "2027-01-31", isJoint: false, status: "todo", language: "en" };

describe("the calendar file", () => {
  it("has the right day and the right reminders, for every last date in two years", () => {
    for (let day = Date.parse("2026-12-26"); day < Date.parse("2028-12-31"); day += DAY) {
      for (const before of [0, 1, 2, 7, 8, 40]) {
        const file = calendarFile({ ...task, deadline: iso(day) }, "en", iso(day - before * DAY), new Date());
        if (before === 0) {
          expect(file, iso(day)).toBeNull();
          continue;
        }
        const text = (file ?? "").replace(/\r\n /g, "");
        expect(text).toContain(`DTSTART;VALUE=DATE:${iso(day).replaceAll("-", "")}\r\n`);
        expect(text).toContain(`DTEND;VALUE=DATE:${iso(day + DAY).replaceAll("-", "")}\r\n`);
        // An all-day event starts at midnight, so count back from there. Each reminder must ring at 9 in the morning, and never in the past.
        const rings = [...text.matchAll(/TRIGGER:-P(?:(\d+)D)?T(\d+)H/g)].map(([, days = "0", hours]) => new Date(day - (+days * 24 + +hours) * 3_600_000).toISOString().slice(0, 16));
        expect(rings, `${iso(day)}, ${before} days before`).toEqual([7, 1].filter((days) => before > days).map((days) => `${iso(day - days * DAY)}T09:00`));
      }
    }
  });
});

/** Nothing a follow-up line may state: it comes from docs/kyc-rules.md or it's plain advice. */
const ALLOWED = ["form 60", "फॉर्म 60", "last date", "आखिरी तारीख", "self-declaration", "bank's letter", "send a letter there", "receipt", "message from the bank"];
const NEVER: [string, RegExp][] = [
  ["a number or date", /\d|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:today|tomorrow|tonight|days?|weeks?|months?|years?|hours?|fortnight)\b|आज |कल |दिन|हफ्त|महीन|साल|घंट/],
  ["a fee", /\b(?:fees?|charges?|penalt\w*|fine|rupees?|rs|pay|paid|payment|cost)\b|₹|शुल्क|फीस|जुर्मान|रुपय|भुगतान|पैसे/],
  ["a consequence", /\b(?:block\w*|frozen|freeze|close[sd]?|stop\w*|restrict\w*|suspend\w*|otherwise|lose|legal)\b|वरना|अन्यथा|बंद |रोक|कार्रवाई|ब्लॉक/],
  ["more time", /\b(?:extra|more) time\b|\bextend\w*|\bno (?:hurry|rush)\b|और समय|जल्दी नहीं/],
  ["another document", /\b(?:cards?|bills?|certificate|passbook|statement|cheque|agreement|licen[cs]e|photocop\w*|letter)\b|कार्ड|बिल|प्रमाण पत्र|पासबुक|चेक|राशन/],
  ["a secret", /\b(?:otp|pin|cvv|password)\b|ओटीपी|पासवर्ड/],
];
function problems(line: string): string[] {
  let rest = line.normalize("NFC").replace(/\u093C/g, "").toLowerCase();
  for (const words of ALLOWED) rest = rest.replaceAll(words, " ");
  return NEVER.filter(([, pattern]) => pattern.test(rest)).map(([name]) => name);
}

describe("the next step", () => {
  const types = Object.keys(KYC_TYPES).filter(isKycType);
  const all = types.flatMap((docType) => (needsCase(docType) ? PLAN_CASES.map(({ value }) => value) : [null]).flatMap((planCase) => STATUSES.flatMap((status) => [true, false].map((isJoint) => ({ docType, planCase, status, isJoint })))));
  it("states no date, fee, consequence, extra time or unknown document", () => {
    expect(all.length).toBeGreaterThan(50);
    for (const one of all) for (const { en, hi } of followUp(one)) for (const line of [en, hi]) expect(problems(line), line).toEqual([]);
  });
  // Found on 25 December: a PAN task said the bank would confirm a new address, because of an answer given before the letter type was corrected.
  it("ignores a leftover answer about changes when the letter asks for something else", () => {
    for (const docType of types.filter((type) => !needsCase(type))) {
      for (const { value } of PLAN_CASES) {
        const left: Task = { ...task, docType, planCase: value };
        expect(withoutOldAnswer(left).planCase, docType).toBeNull();
        for (const status of STATUSES) expect(followUp({ ...left, status }), `${docType}, ${value}, ${status}`).toEqual(followUp({ ...left, planCase: null, status }));
      }
    }
  });
  it.each(["Your account may be blocked.", "You have two more months.", "There is no hurry.", "Take your ration card too.", "Pay the fee at the branch.", "वरना खाता बंद हो जाएगा।", "राशन कार्ड भी ले जाएँ।"])("this test notices: %s", (line) => expect(problems(line)).not.toEqual([]));
});

/**
 * R12, on the task screen after "I gave it to the bank". These lines hold time limits on purpose, so they aren't part of followUp() above.
 * The words are the owner's of 26 December. I checked every fact on RBI's own page that day: https://www.rbi.org.in/Scripts/FAQDisplay.aspx?Id=153 (questions 9, 16, 17 and 21).
 */
describe("what to do if the bank doesn't reply", () => {
  const LINES = {
    title: "No reply, or not satisfied?",
    bankFirst: "Complain to your bank first. Keep the complaint number, the date and a copy.",
    thenRbi: "If the bank doesn't reply to your complaint within 30 days, or you aren't satisfied with its reply, you can complain to RBI for free at cms.rbi.org.in. Some kinds of complaint have a longer wait.",
    timeLimit: "Complain to RBI within 90 days after that wait ends, or after the bank's last message, whichever is later.",
    lastDate: "Keep to the last date in the bank's letter, even if you complain.",
    source: "Based on RBI's Integrated Ombudsman Scheme, 2026.",
  };
  const HINDI: typeof LINES = {
    title: "जवाब नहीं मिला, या जवाब से संतुष्ट नहीं हैं?",
    bankFirst: "पहले अपने बैंक में शिकायत करें। शिकायत नंबर, तारीख़ और शिकायत की कॉपी संभालकर रखें।",
    thenRbi: "अगर बैंक 30 दिन के अंदर आपकी शिकायत का जवाब न दे, या आप उसके जवाब से संतुष्ट न हों, तो आप cms.rbi.org.in पर RBI से मुफ़्त में शिकायत कर सकते हैं। कुछ तरह की शिकायतों में ज़्यादा इंतज़ार करना होता है।",
    timeLimit: "RBI से शिकायत 90 दिन के अंदर करें। ये दिन उस इंतज़ार के ख़त्म होने से या बैंक के आख़िरी संदेश से गिने जाते हैं, जो भी बाद में हो।",
    lastDate: "शिकायत करने पर भी, बैंक के पत्र में लिखी आख़िरी तारीख़ तक अपना काम पूरा करें।",
    source: "RBI की एकीकृत ओम्बड्समैन योजना, 2026 के आधार पर।",
  };
  const FACTS: Record<keyof typeof LINES, string[]> = { title: [], bankFirst: [], thenRbi: ["30", "cms.rbi.org.in"], timeLimit: ["90"], lastDate: [], source: ["2026"] };
  const facts = (line: string) => line.match(/\d+|[a-z]+(?:\.[a-z]+)+/gi) ?? [];

  it("the English and the Hindi are exactly what the owner approved", () => {
    expect(NO_REPLY.en).toEqual(LINES);
    expect(NO_REPLY.hi).toEqual(HINDI);
  });
  it.each(APP_LANGUAGES)("each number and the web address stand in the right line, and nothing else does (%s)", (language) => {
    const lines = textIn(NO_REPLY, language);
    for (const [name, expected] of Object.entries(FACTS)) expect(facts(lines[name as keyof typeof LINES]).filter((fact) => fact !== "KYC" && fact !== "RBI").sort(), name).toEqual([...expected].sort());
  });
  /** "Whichever is later", as I read it on 27 December. Without it, somebody could count the 90 days from the wrong day and lose their complaint. */
  const LATER = { en: "whichever is later", hi: "जो भी बाद में हो", bn: "পরের তারিখ থেকে গণনা", gu: "જે પણ પછીથી હોય, તે પછી 90", kn: "ಯಾವುದು ತಡವೋ ಆ ದಿನಾಂಕದ ನಂತರ 90", ml: "ഏതാണോ പിന്നീട് വരുന്നത്", mr: "नंतरच्या तारखेपासून", or: "ଯେଉଁ ତାରିଖଟି ପରବର୍ତ୍ତୀ, ସେହି ତାରିଖରୁ", pa: "ਜੋ ਵੀ ਬਾਅਦ ਵਿੱਚ ਹੋਵੇ", te: "ఏది ఆలస్యమైతే అది" };
  it.each(APP_LANGUAGES)("the 90 days count from the later of the two dates (%s)", (language) => {
    // Tamil shows the English: Sarvam's word for "later" there isn't one we could confirm.
    const { timeLimit } = textIn(NO_REPLY, language);
    expect(timeLimit.normalize("NFC")).toContain((language === "ta" ? LATER.en : LATER[language]).normalize("NFC"));
  });
});

describe("privacy", () => {
  it("a task keeps only these eight things", () => {
    expect(Object.keys(taskSchema.shape).sort()).toEqual(["deadline", "docType", "id", "isJoint", "language", "planCase", "sender", "status"]);
  });
  it("nothing that saves, lists or exports a task, or keeps the language, can talk to a server", () => {
    for (const file of ["src/app/task-store.ts", "src/app/use-tasks.ts", "src/app/use-language.ts", "src/app/tasks.tsx", "src/app/calendar-link.tsx", "src/app/due-date.tsx", "src/lib/tasks.ts", "src/lib/calendar.ts"]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|EventSource|https?:\/\/|\/api\/|phoneHeader|use server/);
    }
  });
});
