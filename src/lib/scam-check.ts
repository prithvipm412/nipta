import { normalise } from "./dates";

const SECRET =
  "\\b(?:otp|cvv|mpin|passcodes?|passwords?|pin)\\b(?!\\s*(?:code|:|-|no\\b|\\d))|(?<!pan |aadhaar |id |job |voter )\\bcard (?:numbers?|details)|\\b(?:debit|credit|atm) card|ओटीपी|पिन(?! ?कोड)|पासवर्ड|सीवीवी|कार्ड (?:नंबर|की जानकारी)|(?:डेबिट|क्रेडिट|एटीएम) कार्ड";

/**
 * A bank's own safety advice ("never asks for your OTP, PIN...") names the same things a fraud asks for.
 * Each pattern stops at the first word that isn't part of such advice, so "never asks for OTP but send it now" keeps its second half.
 */
const ADVICE_WORDS =
  "for|your|you|the|any|our|or|and|to|with|by|in|on|over|via|through|from|unknown|suspicious|call|calls|phone|sms|messages?|emails?|links?|whatsapp|otp|pin|mpin|atm|upi|cvv|passwords?|card|debit|credit|bank|details|numbers?|anyone|anybody|even|staff|personal|apps?|apk|click|share|install|download|open";
const SAFETY_ADVICE = [
  new RegExp(`\\b(?:never|not|don['’]t)\\s+(?:ever\\s+)?(?:asks?|request|share|disclose|reveal|give|tell|click|open|install|download)\\b(?:[\\s,/]+(?:${ADVICE_WORDS})\\b)*`, "g"),
  /कभी(?: भी)?(?:(?!भेज|बता|।|[.!?]).){0,150}? (?:नहीं|नही|न) (?:माँग|मांग|पूछ)\S*/g,
  /(?:otp|pin|cvv|ओटीपी|पिन|पासवर्ड)(?:(?!भेज|।|[.!?]).){0,80}? (?:(?:साझा|शेयर) (?:न|ना|मत|नहीं) कर|(?:न|ना|मत) (?:बता|दें|दे))\S*/g,
  /\bkabhi(?: bhi)?(?:(?!bhej|bata|[.!?]).){0,100}? (?:nahi|nahin|na) (?:mang|maang|puch)\S*/g,
];

const THREAT =
  "block|suspen|freez|froz|\\bclos|deactivat|disabl|expir|terminat|last (?:chance|warning|day)|ब्लॉक|बंद|फ्रीज|निलंबित|\\bband\\b|freeze";
const ACT = "\\bupdate|verify|\\bclick|\\bcall\\b|complete|submit|send|अपडेट|क्लिक|भेज";
const HAND_OVER =
  "\\b(?:send|share|give|tell|provide|reply|e-?mail|forward|confirm|submit|whatsapp|bhej\\w*|bata\\w*|de do|dijiye)\\b|भेज|बता|साझा|शेयर|दीजिए";

const has = (pattern: string) => new RegExp(pattern);

/** The message on one line, without phone-screen labels like "Text Message · Today" or the bank's safety advice. */
export function withoutSafetyAdvice(message: string): string {
  let text = normalise(message.replace(/^\s*(?:(?:text message|sms|imessage|whatsapp)\s*\W?\s*)?(?:today|yesterday)?(?:[\s,]*\d{1,2}:\d{2}(?:\s*[ap]m)?)?\s*$/gim, "\n"));
  for (const advice of SAFETY_ADVICE) text = text.replace(advice, " ");
  return text;
}

function hasRiskyLink(text: string): boolean {
  if (/\b(?:click|tap|press)\b[^.!?]{0,30}\blink|\blink\s*(?:पर|par|pe)\s|लिंक पर|क्लिक कर/.test(text)) return true;
  if (/\b(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|is\.gd|rb\.gy)\//.test(text)) return true;
  if (/https?:\/\/[^\s/]+\/[^\s/]/.test(text)) return true;
  // Printed letters carry a plain web address in the header; a fraud's address usually names the job.
  const addresses = text.match(/(?<![@\w.+-])(?:https?:\/\/)?(?:[a-z0-9-]+\.)*[a-z0-9-]+(?:\.[a-z]{2,}|-(?=\s))(?![\w@])/g) ?? [];
  return addresses.some((a) => (a.startsWith("http") || a.includes(".")) && /kyc|verif|update|login|secure/.test(a));
}

function comesFromMobile(message: string): boolean {
  const top = message.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 2);
  return top.some((line) => /^\D{0,20}(?:\+?91[\s-]*)?(?<!\d)[6-9](?:[\s-]?\d){9}(?!\s?\d)/.test(normalise(line)));
}

/** Code-only fraud signs from the RBI cautions (R10). Any one is enough. */
export function findScamFlags(message: string): string[] {
  const text = withoutSafetyAdvice(message);
  const sentences = text.replace(/\b(rs|no|mr|mrs|ms|dr)\./g, "$1").split(/[.!?](?=\s|$)|।/);
  const sentenceHas = (...patterns: string[]) => sentences.some((s) => patterns.every((p) => has(p).test(s)));
  const flags: string[] = [];

  if (hasRiskyLink(text)) flags.push("It asks you to use a link. Banks don't ask you to update KYC through a link in a message.");
  if (sentenceHas(SECRET, HAND_OVER)) flags.push("It asks for an OTP, PIN, password or card details. A real bank never does.");
  if (/\bapk\b/.test(text) || sentenceHas("\\b(?:install|download)|डाउनलोड|इंस्टॉल", "\\bapps?\\b|ऐप|एप|anydesk|teamviewer|quicksupport")) {
    flags.push("It asks you to install an app.");
  }
  if (/(?<!(?:registered|your) e-?mail[^@]{0,40})@(?:gmail|yahoo|ymail|outlook|hotmail|rediffmail)\b/.test(text)) {
    flags.push("It uses a personal email address, not a bank's.");
  }
  if (
    /kyc|केवाईसी/.test(text) &&
    (/\w@(?:upi|ybl|ibl|axl|apl|paytm|ok(?:axis|sbi|hdfcbank|icici))\b/.test(text) ||
      sentenceHas("\\bupi\\b|यूपीआई", "\\bpa(?:y|id|yment)\\b|\\bfees?\\b|charge|शुल्क|भुगतान"))
  ) {
    flags.push("It asks for a payment by UPI. Updating KYC doesn't need one.");
  }
  if (
    sentenceHas("\\b(?:within|in|next)\\s+(?:the next\\s+)?\\d+\\s*(?:hours?|hrs?)\\b|\\d+\\s*(?:घंटे|घंटों|ghante)", `${THREAT}|${ACT}`) ||
    sentenceHas("\\b(?:today|tonight|aaj)\\b|आज", THREAT)
  ) {
    flags.push("It rushes you with a deadline of hours or today.");
  }
  if (comesFromMobile(message)) flags.push("It comes from an ordinary mobile number.");
  return flags;
}
