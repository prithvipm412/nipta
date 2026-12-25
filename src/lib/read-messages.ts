import { ADDRESS_LIMITS, PHONE_LIMITS } from "./daily-limits";
import type { ProblemCode } from "./errors";

/** What the person is told when a photo can't be read. */
export const READ_PROBLEMS: Record<ProblemCode, string> = {
  "no-saved-answer": "Nipta can only read the sample letter for now. Reading your own photos is coming soon. Please try the sample letter.",
  budget: "Nipta has reached its reading limit for now. Please try the sample letter.",
  "daily-limit": "Nipta has read as many letters as it can today. Please try the sample letter now, and come back tomorrow with your own.",
  "phone-limit": `This phone has used its ${PHONE_LIMITS.photos} letter readings for today. Please try the sample letter now, and come back tomorrow with your own.`,
  "address-limit": `The phones on this internet connection have used their ${ADDRESS_LIMITS.photos} letter readings for today. Please try the sample letter now, and come back tomorrow with your own.`,
  "no-key": "Letter reading isn't set up yet. Please try the sample letter.",
  slow: "Reading is taking longer than usual. Your photo is still here. Please try again.",
  sarvam: "We couldn't read the letter just now. Your photo is still here. Please try again.",
  unreadable: "We couldn't read this photo. Please take a new one in good light, with the whole letter in view.",
};
export const PHOTO_REFUSALS = {
  none: "Please choose a photo of your letter.",
  tooLarge: "That photo is too large. Please take a new one.",
  notPhoto: "Please use a photo (JPG or PNG).",
};
