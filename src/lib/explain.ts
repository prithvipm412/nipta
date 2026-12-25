import savedTexts from "../data/saved-explanations.json";
import type { KycType } from "./doc-types";
import { closingSentences, explanationValues, plainExplanation, type Facts, type Language } from "./facts";
import { fill, findUnapproved, shape, type Shapes } from "./safe-text";

const SENTENCES: Record<Language, RegExp[]> = {
  en: [
    "(hello|namaste)",
    "[namaste,] here is what (this|your|the) letter (says|means)",
    "[namaste,] (this|the|your) letter (is|comes|has come|came) from {bank}",
    "[namaste,] {bank} has (sent you this letter|written to you|written you this letter|sent you a letter)",
    "(the bank|your bank) has (sent you this letter|written to you)",
    "[in it,] (the bank|your bank|it) (is asking|asks|wants|has asked|would like|requests) you to {request}",
    "(they|they are) (ask|asking|want|would like) you to {request}",
    "{bank} (is asking|asks|wants|has asked|would like) you to {request}",
    "please {request}",
    "(the|your) last date [for this|to do this|for doing this] is {deadline}",
    "the last date (for this|to do this|for doing this) is {deadline}",
    "[so,] [please|kindly|you need to|you should|please try to] (do|complete|finish) this (by|on or before) {deadline}",
    "please get this done (by|on or before) {deadline}",
  ].map(shape),
  hi: [
    "(नमस्ते|नमस्कार)",
    "यह (पत्र|चिट्ठी) [आपको|आपके लिए] {bank} (से|की ओर से|की तरफ से) (आया है|आई है|भेजा गया है|भेजी गई है)",
    "[आपको] यह (पत्र|चिट्ठी) {bank} ने (भेजा है|भेजी है)",
    "{bank} ने [आपको] यह (पत्र|चिट्ठी) (भेजा है|भेजी है|लिखा है|लिखी है)",
    "[इसमें|इस पत्र में] (बैंक|आपका बैंक|{bank}) (चाहता है|चाहते हैं) कि आप {request}",
    "[इसमें] बैंक ने [आपसे] (कहा है|अनुरोध किया है) कि आप {request}",
    "कृपया [आप] {request}",
    "(इसकी|इसके लिए|इस काम की|इस काम के लिए|यह काम करने की|ऐसा करने की|इसे करने की) (आखिरी|अंतिम) (तारीख़|तिथि) {deadline} है",
    "[कृपया] [आप] (यह काम|इसे|यह) {deadline} तक [पूरा] (कर लें|करें|कर दें|कर लीजिए|कर दीजिए)",
  ].map(shape),
};

export const explanationShapes = (language: Language, hasDeadline: boolean): Shapes => ({
  sentences: SENTENCES[language],
  required: hasDeadline ? ["bank", "request", "deadline"] : ["bank", "request"],
});

export const savedKey = (docType: KycType, language: Language, hasDeadline: boolean) =>
  `${language} ${docType} ${hasDeadline ? "with date" : "no date"}`;

/** The AI's sentences with the confirmed facts filled in, or fixed wording if any sentence isn't approved. */
export function explain(facts: Facts, language: Language, written?: string): { text: string; from: "ai" | "fixed" } {
  const hasDeadline = facts.deadline !== null;
  const text = written ?? (savedTexts as Record<string, string>)[savedKey(facts.docType, language, hasDeadline)];
  if (!text || findUnapproved(text, explanationShapes(language, hasDeadline))) {
    return { text: plainExplanation(facts, language), from: "fixed" };
  }
  const filled = fill(text, explanationValues(facts, language));
  return { text: [filled, closingSentences(facts, language)].filter(Boolean).join(" "), from: "ai" };
}
