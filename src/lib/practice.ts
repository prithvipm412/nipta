import type { DraftKind } from "./draft";
import type { Language } from "./facts";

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
};

export const QUESTIONS = {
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
    again: { en: "What exactly has changed?", hi: "ठीक-ठीक क्या बदला है?" },
    good: { en: "Say that only your address has changed.", hi: "बताएँ कि सिर्फ़ आपका पता बदला है।" },
    said: { en: "that only your address has changed", hi: "कि सिर्फ़ पता बदला है" },
  },
  other_changed: {
    ask: { en: "Have any of your details changed, like your name or address?", hi: "क्या आपकी कोई जानकारी बदली है, जैसे नाम या पता?" },
    again: { en: "What exactly has changed?", hi: "ठीक-ठीक क्या बदला है?" },
    good: { en: "Say exactly what has changed.", hi: "साफ़ बताएँ कि क्या बदला है।" },
    said: { en: "what has changed", hi: "कि क्या बदला है" },
  },
  declaration: {
    ask: { en: "Do you have a signed self-declaration?", hi: "क्या आपके पास हस्ताक्षर की हुई स्व-घोषणा है?" },
    again: { en: "I need that in writing. Do you have a signed letter?", hi: "मुझे यह लिखकर चाहिए। क्या आपके पास हस्ताक्षर किया हुआ पत्र है?" },
    good: { en: "Say that you have brought a signed self-declaration letter.", hi: "बताएँ कि आप हस्ताक्षर की हुई स्व-घोषणा का पत्र लाए हैं।" },
    said: { en: "that you have the signed letter", hi: "कि हस्ताक्षर किया हुआ पत्र साथ है" },
  },
  id: {
    ask: { en: "Which ID have you brought?", hi: "आप कौन-सा पहचान पत्र लाए हैं?" },
    again: { en: "Please tell me the name of the document.", hi: "कृपया दस्तावेज़ का नाम बताइए।" },
    good: {
      en: "Name the ID you will bring: passport, driving licence, Aadhaar, voter ID, NREGA job card or National Population Register letter.",
      hi: "पहचान पत्र का नाम बताएँ: पासपोर्ट, ड्राइविंग लाइसेंस, आधार, वोटर ID, नरेगा जॉब कार्ड या राष्ट्रीय जनसंख्या रजिस्टर का पत्र।",
    },
    said: { en: "which ID you have", hi: "कौन-सा पहचान पत्र है" },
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
    good: { en: "Say whether you are giving your PAN or Form 60.", hi: "बताएँ कि आप PAN दे रहे हैं या फ़ॉर्म 60।" },
    said: { en: "about PAN or Form 60", hi: "PAN या फ़ॉर्म 60 के बारे में" },
  },
  photo: {
    ask: { en: "Have you brought a new photograph?", hi: "क्या आप नई फ़ोटो लाए हैं?" },
    again: { en: "I need a recent photo. Do you have one with you?", hi: "मुझे हाल की फ़ोटो चाहिए। क्या आपके पास है?" },
    good: { en: "Say that you have brought a new photograph.", hi: "बताएँ कि आप नई फ़ोटो लाए हैं।" },
    said: { en: "that you have a new photograph", hi: "कि नई फ़ोटो साथ है" },
  },
  ask_back: {
    ask: { en: "Do you want to ask me anything?", hi: "क्या आप मुझसे कुछ पूछना चाहते हैं?" },
    again: { en: "Is there anything you want to know before you go?", hi: "जाने से पहले कुछ जानना चाहते हैं?" },
    good: { en: "Ask how you will know that the work is done.", hi: "पूछें कि काम पूरा होने का पता आपको कैसे चलेगा।" },
    said: { en: "how you will know the work is done", hi: "काम पूरा होने का पता कैसे चलेगा" },
  },
} satisfies Record<string, Question>;
export type QuestionId = keyof typeof QUESTIONS;

export const CLOSING: Words = { en: "Thank you. That is all from me.", hi: "धन्यवाद। मेरी तरफ़ से बस इतना ही।" };

export const SCENES: Record<DraftKind, QuestionId[]> = {
  no_change: ["purpose", "nothing_changed", "declaration", "ask_back"],
  address_only: ["purpose", "address_changed", "declaration", "ask_back"],
  other_change: ["purpose", "other_changed", "id", "pan", "ask_back"],
  pan_missing: ["purpose", "pan", "ask_back"],
  deemed_ovd_followup: ["purpose", "id", "id_address", "ask_back"],
  minor_to_major: ["purpose", "photo", "id", "pan", "ask_back"],
};

export type Turn = { id: QuestionId; covered: boolean };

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

/** Two lines: what went well, and one thing to work on. */
export function feedback(kind: DraftKind, turns: Turn[], language: Language): [string, string] {
  const covered = SCENES[kind].filter((id) => turns.some((turn) => turn.id === id && turn.covered));
  const missed = SCENES[kind].find((id) => !covered.includes(id));
  const said = covered.map((id) => QUESTIONS[id].said[language]).join(", ");
  if (language === "hi") {
    return [
      said ? `आपने यह साफ़ बताया: ${said}।` : "आपने पूरा अभ्यास किया। यह अच्छी शुरुआत है।",
      missed ? `अगली बार: ${QUESTIONS[missed].good.hi}` : "कुछ नहीं छूटा। जाते समय बैंक का पत्र साथ ले जाएँ।",
    ];
  }
  return [
    said ? `You were clear about: ${said}.` : "You went through the whole practice. That is a good start.",
    missed ? `Next time: ${QUESTIONS[missed].good.en}` : "You didn't miss anything. Take the bank's letter with you.",
  ];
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
