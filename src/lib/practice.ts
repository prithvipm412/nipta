import { ID_NAMES, type DraftKind } from "./draft";
import type { Language } from "./facts";
import { fill, findUnapproved, shape } from "./safe-text";

/**
 * The branch visit, practised by voice. The clerk only says these fixed lines, which follow docs/kyc-rules.md,
 * so the AI can't invent a document, fee or date. The AI only decides whether an answer covered the point.
 */
export const MAX_TURNS = 6;

type Words = Record<Language, string>;
export type Question = {
  /** What the clerk asks. */
  ask: Words;
  /** How the clerk asks again when the first answer didn't cover it. */
  again: Words;
  /** What a good answer does. Shown to the user, and given to the AI as the only thing to check. */
  good: Words;
  /** For "You were clear about: ..." */
  said: Words;
  /** The same, when we know which ID the user named. */
  named?: Words;
};

/** What each gap in the wording stands for. {id} is the ID the user named, so it's filled in later. */
const DOCUMENTS: Record<Language, Record<string, string>> = {
  en: { selfDeclaration: "a signed self-declaration letter", ids: oneOf(ID_NAMES.en, "or"), pan: "PAN", form: "Form 60", photo: "a new photograph" },
  hi: { selfDeclaration: "हस्ताक्षर की हुई स्व-घोषणा का पत्र", ids: oneOf(ID_NAMES.hi, "या"), pan: "PAN", form: "फ़ॉर्म 60", photo: "नई फ़ोटो" },
};
function oneOf(names: string[], or: string): string {
  return `${names.slice(0, -1).join(", ")} ${or} ${names.at(-1)}`;
}

/** The only documents docs/kyc-rules.md lists for each case. Feedback can't name, or praise, any other. */
export const CASE_DOCUMENTS: Record<DraftKind, string[]> = {
  no_change: ["selfDeclaration"], // R3
  address_only: ["selfDeclaration"], // R4
  other_change: ["ids", "id", "pan", "form"], // R5, R6
  pan_missing: ["pan", "form"], // R9
  deemed_ovd_followup: ["ids", "id"], // R6
  minor_to_major: ["photo", "ids", "id", "pan", "form"], // R7, with R5 and R6
};

// What the clerk says is recorded, so it's written out in full. Everything else names documents only through the gaps above.
const WORDING = {
  purpose: {
    ask: { en: "Good morning. How can I help you?", hi: "नमस्ते। मैं आपकी क्या मदद कर सकती हूँ?" },
    again: { en: "I see. What is it about?", hi: "अच्छा। यह किस बारे में है?" },
    good: { en: "Say that the bank sent you a KYC letter and you have come about it.", hi: "बताएँ कि बैंक से KYC का पत्र आया है और आप उसी के लिए आए हैं।" },
    said: { en: "why you came", hi: "आने की वजह" },
  },
  nothing_changed: {
    ask: { en: "Have any of your details changed, like your name or address?", hi: "क्या आपकी कोई जानकारी बदली है, जैसे नाम या पता?" },
    again: { en: "So, is everything the same as before?", hi: "तो क्या सब कुछ पहले जैसा ही है?" },
    good: { en: "Say that nothing has changed.", hi: "बताएँ कि कुछ नहीं बदला है।" },
    said: { en: "that nothing has changed", hi: "कि कुछ नहीं बदला" },
  },
  address_changed: {
    ask: { en: "Have any of your details changed, like your name or address?", hi: "क्या आपकी कोई जानकारी बदली है, जैसे नाम या पता?" },
    again: { en: "What exactly has changed?", hi: "असल में क्या बदला है?" },
    good: { en: "Say that only your address has changed.", hi: "बताएँ कि सिर्फ़ आपका पता बदला है।" },
    said: { en: "that only your address has changed", hi: "कि सिर्फ़ पता बदला है" },
  },
  other_changed: {
    ask: { en: "Have any of your details changed, like your name or address?", hi: "क्या आपकी कोई जानकारी बदली है, जैसे नाम या पता?" },
    again: { en: "What exactly has changed?", hi: "असल में क्या बदला है?" },
    good: { en: "Say exactly what has changed.", hi: "साफ़ बताएँ कि क्या बदला है।" },
    said: { en: "what has changed", hi: "कि क्या बदला है" },
  },
  declaration: {
    ask: { en: "Do you have a signed self-declaration?", hi: "क्या आपके पास हस्ताक्षर की हुई स्व-घोषणा है?" },
    again: { en: "I need that in writing. Do you have a signed letter?", hi: "मुझे यह लिखकर चाहिए। क्या आपके पास हस्ताक्षर किया हुआ पत्र है?" },
    good: { en: "Say that you have brought {selfDeclaration}.", hi: "बताएँ कि आप {selfDeclaration} लाए हैं।" },
    said: { en: "that you have {selfDeclaration}", hi: "कि {selfDeclaration} साथ है" },
  },
  id: {
    ask: { en: "Which ID have you brought?", hi: "आप कौन-सा पहचान पत्र लाए हैं?" },
    again: { en: "Please tell me the name of the document.", hi: "कृपया दस्तावेज़ का नाम बताइए।" },
    good: { en: "Name the ID you will bring: {ids}.", hi: "पहचान पत्र का नाम बताएँ: {ids}।" },
    said: { en: "which ID you have", hi: "कौन-सा पहचान पत्र है" },
    named: { en: "that you have your {id}", hi: "कि {id} साथ है" },
  },
  id_address: {
    ask: { en: "Does your ID show your current address?", hi: "क्या आपके पहचान पत्र में मौजूदा पता है?" },
    again: { en: "Which ID is it, and is the address on it current?", hi: "कौन-सा पहचान पत्र है, और क्या उस पर पता मौजूदा है?" },
    good: { en: "Say that your ID shows your current address.", hi: "बताएँ कि आपके पहचान पत्र में मौजूदा पता है।" },
    said: { en: "that your ID shows your current address", hi: "कि पहचान पत्र में मौजूदा पता है" },
  },
  pan: {
    ask: { en: "Do you have your PAN, or Form 60?", hi: "क्या आपके पास PAN है, या फ़ॉर्म 60?" },
    again: { en: "Which one will you give, PAN or Form 60?", hi: "आप क्या देंगे, PAN या फ़ॉर्म 60?" },
    good: { en: "Say whether you are giving your {pan} or {form}.", hi: "बताएँ कि आप {pan} दे रहे हैं या {form}।" },
    said: { en: "about {pan} or {form}", hi: "{pan} या {form} के बारे में" },
  },
  photo: {
    ask: { en: "Have you brought a new photograph?", hi: "क्या आप नई फ़ोटो लाए हैं?" },
    again: { en: "I need a recent photo. Do you have one with you?", hi: "मुझे हाल की फ़ोटो चाहिए। क्या आपके पास है?" },
    good: { en: "Say that you have brought {photo}.", hi: "बताएँ कि आप {photo} लाए हैं।" },
    said: { en: "that you have {photo}", hi: "कि {photo} साथ है" },
  },
  ask_back: {
    ask: { en: "Do you want to ask me anything?", hi: "क्या आप मुझसे कुछ पूछना चाहते हैं?" },
    again: { en: "Is there anything you want to know before you go?", hi: "जाने से पहले कुछ जानना चाहते हैं?" },
    good: { en: "Ask how you will know that the work is done.", hi: "पूछें कि काम पूरा होने का पता आपको कैसे चलेगा।" },
    said: { en: "how you will know the work is done", hi: "काम पूरा होने का पता कैसे चलेगा" },
  },
} satisfies Record<string, Question>;
export type QuestionId = keyof typeof WORDING;

const inFull = ({ en, hi }: Words): Words => ({ en: fill(en, DOCUMENTS.en), hi: fill(hi, DOCUMENTS.hi) });
/** The questions with the documents written in, for the screen and for Sarvam's AI. */
export const QUESTIONS = Object.fromEntries(
  Object.entries(WORDING).map(([id, question]) => [id, { ...question, good: inFull(question.good), said: inFull(question.said) }]),
) as Record<QuestionId, Question>;

export const CLOSING: Words = { en: "Thank you. That is all from me.", hi: "धन्यवाद। मेरी तरफ़ से बस इतना ही।" };

export const SCENES: Record<DraftKind, QuestionId[]> = {
  no_change: ["purpose", "nothing_changed", "declaration", "ask_back"],
  address_only: ["purpose", "address_changed", "declaration", "ask_back"],
  other_change: ["purpose", "other_changed", "id", "pan", "ask_back"],
  pan_missing: ["purpose", "pan", "ask_back"],
  deemed_ovd_followup: ["purpose", "id", "id_address", "ask_back"],
  minor_to_major: ["purpose", "photo", "id", "pan", "ask_back"],
};

/** `named` is the accepted ID the user named, by its place in ID_NAMES. */
export type Turn = { id: QuestionId; covered: boolean; named?: number };

/** What the clerk says next, or null when the practice is over. Never more than six turns. */
export function nextQuestion(kind: DraftKind, turns: Turn[]): { id: QuestionId; again: boolean } | null {
  if (turns.length >= MAX_TURNS) return null;
  const scene = SCENES[kind];
  const last = turns.at(-1);
  if (!last) return { id: scene[0], again: false };
  const left = scene.slice(scene.indexOf(last.id) + 1);
  const askedOnce = turns.filter((turn) => turn.id === last.id).length === 1;
  // Ask again only if there is still room for every other question.
  if (!last.covered && askedOnce && MAX_TURNS - turns.length > left.length) return { id: last.id, again: true };
  return left.length ? { id: left[0], again: false } : null;
}

/**
 * The same check as the explanation: approved sentences, and documents only through gaps. Here a gap is approved only if
 * the rules list that document for this case.
 */
export function feedbackShapes(kind: DraftKind, language: Language) {
  const wording: Question[] = Object.values(WORDING);
  const sentences = wording.flatMap(({ good, said, named }) => [good, said, ...(named ? [named] : [])]).map((words) => shape(words[language].replace(/[.।]$/, "")));
  return { sentences, required: [], optional: CASE_DOCUMENTS[kind] };
}

/** Two lines: what went well, and one thing to work on. */
export function feedback(kind: DraftKind, turns: Turn[], language: Language): [string, string] {
  const shapes = feedbackShapes(kind, language);
  const approved = (text: string) => findUnapproved(text, shapes) === null;
  const scene = SCENES[kind].filter((id) => approved(WORDING[id].good[language]) && approved(WORDING[id].said[language]));

  const good = (id: QuestionId) => turns.find((turn) => turn.id === id && turn.covered);
  // "Your ID shows your address" is only worth praising if it's an ID the bank accepts.
  const covered = scene.filter((id) => good(id) && (id !== "id_address" || good("id")));
  const said = covered
    .map((id) => {
      const { said, named }: Question = WORDING[id];
      const which = ID_NAMES[language][good(id)?.named ?? -1];
      return named && which && approved(named[language]) ? fill(named[language], { id: which }) : fill(said[language], DOCUMENTS[language]);
    })
    .join(", ");
  const missed = scene.find((id) => !covered.includes(id));
  const advice = missed && fill(WORDING[missed].good[language], DOCUMENTS[language]);

  if (language === "hi") {
    return [said ? `आपने ये बातें साफ़ बताईं: ${said}।` : "आपने पूरा अभ्यास किया। यह अच्छी शुरुआत है।", advice ? `अगली बार: ${advice}` : "कुछ नहीं छूटा।"];
  }
  return [said ? `You were clear about: ${said}.` : "You went through the whole practice. That is a good start.", advice ? `Next time: ${advice}` : "You didn't miss anything."];
}

/** Every line the clerk can say, with the name of its saved clip in public/audio/clerk. */
export function clerkLines(): { clip: string; language: Language; text: string }[] {
  return (["en", "hi"] as const).flatMap((language) => [
    ...(Object.keys(QUESTIONS) as QuestionId[]).flatMap((id) => [
      { clip: clipName(id, false, language), language, text: QUESTIONS[id].ask[language] },
      { clip: clipName(id, true, language), language, text: QUESTIONS[id].again[language] },
    ]),
    { clip: `closing-${language}`, language, text: CLOSING[language] },
  ]);
}

/** The three "what changed" questions sound the same, so they share a clip. */
export function clipName(id: QuestionId, again: boolean, language: Language): string {
  const sound = !again && (id === "address_changed" || id === "other_changed") ? "nothing_changed" : again && id === "other_changed" ? "address_changed" : id;
  return `${sound}${again ? "-again" : ""}-${language}`;
}
