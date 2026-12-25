import { fill } from "@/lib/safe-text";
import type { AppLanguage } from "@/lib/languages";
import { textIn, translate } from "@/lib/translate";

/**
 * The English of the screens up to "Is this right?". They have no reviewed Hindi yet, apart from the privacy note and the scam result.
 * The nine translated languages are found by these lines, so a line that changes shows in English until it is translated again.
 */
export const SCREENS = {
  intro: "Got a KYC letter from your bank? Take a photo of the whole letter, and check what it asks and by when.",
  takePhoto: "Take a photo",
  choosePhoto: "Choose a photo",
  sample: "Try a sample letter",
  goBack: "Go back to your letter",
  tasks: "Your tasks",
  photoNote: "Your photo is sent to Sarvam's document reader, which may keep it for up to 45 days. Nipta's website doesn't keep a copy.",
  disclaimer: "Nipta explains letters. It is not legal or financial advice. The bank's own letter and branch have the final word.",

  reading: "Reading your letter…",
  wait: "This can take up to a minute. Please keep this page open.",

  clearer: "Can you take a clearer photo?",
  problem: {
    small: "This picture is too small to read safely.",
    dark: "This photo is too dark to read safely.",
    blurry: "This photo looks blurry, so we might misread a date.",
  },
  layFlat: "Lay the letter flat in good light, and keep the whole page in view.",
  useAnyway: "Use this photo anyway",

  failed: "That didn't work",
  tryAgain: "Try again",
  anotherPhoto: "Choose another photo",
  noInternet: "We couldn't reach Nipta. Check your internet and try again. Your photo is still here.",
  badFile: "We couldn't open that file. Please choose a photo (JPG or PNG).",
  noSample: "We couldn't load the sample letter. Check your internet and try again.",

  scam: "Stop. Likely a scam",
  itSays: "It says: “{quote}”",
  dont: "Don't click any link, don't share an OTP, PIN or card number, and don't install anything.",
  report: "Report it at cybercrime.gov.in or call 1930.",
  checkAnother: "Check another letter",
  notSure: "Not sure about this one",
  fromThem: "I called my bank's official number, and it's from them",
  notKyc: "This doesn't look like a bank KYC letter",
  onlyKyc: "Nipta only helps with bank KYC letters.",

  isRight: "Is this right?",
  yourLetter: "Your letter",
  showAll: "Show the whole letter",
  showLess: "Show less",
  notAll: "We couldn't read everything.",
  noDeadline: "We couldn't find a deadline we're sure of in this photo.",
  fillIn: "Take a photo of the whole letter, or fill in what's missing from the letter yourself.",
  from: "From",
  bankAndBranch: "Bank and branch",
  deadline: "Deadline",
  deadlineField: "Deadline (leave empty if you can't see one)",
  asks: "What the letter asks",
  chooseOne: "Choose one",
  holdersField: "Account holders, one name on each line",
  holders: "Account holders (joint account)",
  holder: "Account holder",
  dayAgo: "1 day ago",
  daysAgo: "{n} days ago",
  changedDate: "You changed this date.",
  letterSays: "The letter says: “{words}”",
  ifNothing: "If nothing is done, the letter says",
  maybeJoint: {
    editing: "This could be a joint account. If yours has another holder, add their name above.",
    reading: "This could be a joint account. If yours has another holder, tap “{button}” and add their name.",
  },
  useDetails: "Use these details",
  correct: "Correct",
  fix: "Fix something",
  retake: "Use another photo",
};

export const screensIn = (language: AppLanguage) => textIn({ en: SCREENS, hi: SCREENS }, language);

/** A reason from the scam check. It arrives in English, sometimes with a quote from the message, which stays as it is. */
export function reasonIn(reason: string, language: AppLanguage): string {
  const quote = /^It says: “([\s\S]*)”$/.exec(reason)?.[1];
  return quote === undefined ? translate(reason, language) : fill(translate(SCREENS.itSays, language), { quote });
}
