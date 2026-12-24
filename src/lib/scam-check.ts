import { normalise } from "./dates";

const NOT_POSTAL = "(?!\\s*(?:code|:|-|no\\b|\\d))";
const SECRET = [
  `\\b(?:otp|cvv|mpin|passcodes?|passwords?|pin${NOT_POSTAL})\\b|\\bone[- ]time (?:password|code)|\\bverification code|\\b16[- ]digit`,
  "(?<!pan |aadhaar |id |job |voter )\\bcard (?:k[aei] )?(?:numbers?|details|photo)",
  "\\b(?:debit|credit|atm) card(?=[^.!?]{0,20}(?:both sides|photo|picture|copy|front))|\\b(?:photos?|pictures?|cop(?:y|ies)) of[^.!?]{0,60}\\b(?:debit|credit|atm) card",
  "ओटीपी|पिन(?! ?कोड)|पासवर्ड|सीवीवी|(?<!पैन |आधार )कार्ड (?:का |की |के )?(?:नंबर|जानकारी|फोटो|फ़ोटो|विवरण)",
].join("|");

// Safety advice names the same things a fraud asks for, so it is removed first. Each pattern stops early enough
// that "never asks for your OTP but send it now" keeps its second half.
const STOP = "[.!?;।]|\\b(?:but|instead|however|so|then|kindly|please|only|now|immediately)\\b|,\\s*(?:share|send|give|tell|reply|call|click|use|visit|update|pay)\\b";
const REST = `(?:(?!${STOP}).){0,160}`;
const ADVICE_WORDS =
  "for|your|you|the|any|our|or|and|to|with|by|in|on|over|via|through|from|unknown|suspicious|call|calls|phone|sms|messages?|emails?|links?|whatsapp|otp|pin|mpin|atm|upi|cvv|passwords?|card|debit|credit|bank|details|numbers?|anyone|anybody|even|staff|personal|apps?|apk|click|share|install|download|open|received|claiming|like|anydesk|teamviewer|payments?|money|fees?|charges?|asks?|request|others|person|people|someone|one|customers?|a|an|qr|code|scan|make|kyc|pay|of|updating|updation";
const NEVER = "\\b(?:never|not|don['’]t)\\s+(?:ever\\s+|to\\s+)?";
const WORDS = `(?:[\\s,/]+(?:${ADVICE_WORDS})\\b)*`;
const SAFETY_ADVICE = [
  new RegExp(`${NEVER}(?:call|phone|contact|message|e-?mail|text|sms)\\b${WORDS}\\s+(?:to\\s+)?(?:ask|request)(?:ing)?\\b${WORDS}(?:\\s+send you${WORDS})?`, "g"),
  new RegExp(`${NEVER}(?:respond to|reply to|react to|answer|fall for|believe|trust|entertain)\\b${WORDS}\\s+(?:asking|requesting|claiming|threatening|saying|offering|that|which)${REST}`, "g"),
  new RegExp(`${NEVER}sends?(?:\\s+(?:you|any|out|sms|or|and))*\\s+links?\\b${WORDS}`, "g"),
  new RegExp(`${NEVER}(?:asks?|request|share|disclose|reveal|give|tell|click|open|install|download|scan|make|pay|transfer)\\b${WORDS}`, "g"),
  // Warnings about fraud: "scammers send fake links", "messages saying your account is blocked are fake".
  new RegExp(`\\b(?:scammers?|fraudsters?|cheats|criminals|fake (?:kyc|links?|messages?|calls?|sms|apps?))\\b${REST}`, "g"),
  new RegExp(`\\b(?:messages?|calls?|links?|sms|e-?mails?)\\b(?:(?!${STOP}).){0,100}\\b(?:are|is) (?:fake|fraud|scams?|false)\\b`, "g"),
  new RegExp(`\\b(?:beware|be (?:careful|alert|aware|cautious|wary)|stay alert|avoid)\\b(?:(?!${STOP}).){0,60}\\b(?:who|that|which|asking|claiming|pretending)\\b${REST}`, "g"),
  new RegExp(`\\bignore\\b(?:(?!${STOP}).){0,60}\\b(?:asking|that ask|which ask|requesting|claiming)\\b${REST}`, "g"),
  /कभी(?: भी)?(?:(?!भेज|बता|।|[.!?]).){0,150}? (?:नहीं|नही|न) (?:माँग|मांग|पूछ|कहत|भेजत)\S*/g,
  /(?:otp|pin|cvv|ओटीपी|पिन|पासवर्ड|लिंक|ऐप|link|app)(?:(?!भेज|।|[.!?]).){0,80}? (?:(?:साझा|शेयर|क्लिक|इंस्टॉल|डाउनलोड) (?:न|ना|मत|नहीं) कर|(?:न|ना|मत) (?:बता|दें|दे|खोल))\S*/g,
  /\b(?:otp|pin|cvv|password|link|app)\b(?:(?!bhej|[.!?]).){0,60}? (?:na|mat|nahi|nahin) (?:bata|share|click|de|den|dein|khol|install|download|kar)\w*/g,
  /\bkabhi(?: bhi)?(?:(?!bhej|bata|[.!?]).){0,100}? (?:nahi|nahin|na) (?:mang|maang|puch)\S*/g,
];

const THREAT =
  "block|suspen|freez|froz|\\bclos(?:e|ed|ure|ing)\\b|deactivat|disabl|expir|terminat|cancel|\\blapse|\\bstops?\\b|\\blose\\b|last (?:chance|warning)|ब्लॉक|बंद|फ्रीज|निलंबित|\\bband\\b";
const ACT =
  "\\b(?:update|verify|complete|submit|renew|confirm|send|click|call|pay|reply|respond|act|visit|must|finish|needs?|required?|done|renewal|hurry)(?:d|ed)?\\b|\\b(?:hona|hoga|zaroori|jaruri|turant)\\b|ज़रूरी|ज़रूरी|तुरंत|\\b(?:last|final) (?:date|day)\\b|\\bdeadline\\b|\\bdue today\\b|\\bkar(?:en|ein|o|e|iye|na|wa\\w*)\\b|\\b[kl]ijiye\\b|अपडेट|क्लिक|भेज|पूरा|जमा|करें";
const BANK_WILL_DO = "(?<!\\byou )\\b(?:will|shall)\\s+(?!be (?:required|asked|charged)|have\\b|need\\b)|\\byou will (?:receive|get)\\b";
const ABOUT_ACCOUNT = "kyc|केवाईसी|account|\\bcards?\\b|कार्ड|सेवा|service|banking|document|verif|access|khata|खात|दस्तावेज़|दस्तावेज";
const COUNT = "(?:\\d+|an?|few|one|two|three|four|five|six|eight|ten|twelve|twenty[ -]?four|forty[ -]?eight)";
const HOURS = `\\b(?:within|in|next|only|just)\\s+(?:the next\\s+|the\\s+)?(?:${COUNT}\\s*)?(?:hours?|hrs?|minutes?|mins?)\\b|${COUNT}\\s*(?:hours?|hrs?|minutes?|mins?) (?:left|remaining)|(?:\\d+|एक|दो|कुछ|ek|do)\\s*(?:घंट|मिनट|ghant)`;

const LINK = "(?:https?://|www\\.)[^\\s]+|(?<![@\\w.+-])(?:[a-z0-9-]+\\.)+(?:com|in|net|org|co|info|online|site|xyz|top|live|app|link|shop|club|bank|example)(?![\\w@])(?:/\\S*)?";
const MOBILE = "(?<!\\d)(?:\\+?91[\\s)-]*)?[6-9](?:[\\s-]?\\d){9}(?!\\s?\\d)";

const has = (pattern: string) => new RegExp(pattern);

/** The message on one line, without phone-screen labels like "Text Message · Today" or the bank's safety advice. */
export function withoutSafetyAdvice(message: string): string {
  let text = normalise(
    message.replace(/^\s*(?:(?:text message|sms|imessage|whatsapp)\s*\W?\s*)?(?:today|yesterday)?(?:[\s,]*\d{1,2}:\d{2}(?:\s*[ap]m)?)?\s*$/gim, "\n"),
  );
  for (const advice of SAFETY_ADVICE) text = text.replace(advice, " ");
  return text;
}

function hasRiskyLink(text: string, sentences: string[]): boolean {
  // Being pointed to a link, not just told that one exists.
  const pointer = "\\b(?:click|tap|press|open|follow|use|using|visit|below|given|this|these|here|through|via|by|khol\\w*|niche|neeche|diye|is|isi|ye|yeh)\\b|खोल|दबा|नीचे|दिए|इस|यह";
  if (has(`(?:${pointer})[^.!?]{0,25}(?:\\blinks?\\b|लिंक)|(?:\\blinks?\\b|लिंक)[^.!?]{0,15}(?:${pointer}|\\b(?:par|pe|se|ko)\\b|पर|से)`).test(text)) return true;
  if (/\b(?:click|tap|press)\w* (?:here|below)\b|\b(?:yahan|yaha|niche|neeche)\b[^.!?]{0,20}\b(?:click|tap)|क्लिक कर/.test(text)) return true;
  if (/\b(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|is\.gd|rb\.gy)\//.test(text)) return true;
  if (/https?:\/\/[^\s/]+\/[^\s/]/.test(text)) return true;
  // Printed letters carry a plain web address in the header. It's a risk when its name or the sentence is about updating.
  if ((text.match(new RegExp(LINK, "g")) ?? []).some((address) => /kyc|verif|update|login|secure/.test(address))) return true;
  const told = has(
    `(?:\\b(?:update|verify|complete|renew|submit|re-?activate|unblock|confirm|finish|fill|upload)\\b|अपडेट|भरें|सत्यापित)[^!?]{0,80}?(?:${LINK})`,
  );
  const visit = has(`(?:\\b(?:visit|open|go to|browse|restore|access|log ?(?:on|in) (?:to|at))\\b[^!?]{0,30}?(?:${LINK})|(?:${LINK})[^!?]{0,15}(?:\\b(?:par|pe) ja|पर जा)|(?:\\b(?:par|pe) ja|पर जा)[^!?]{0,20}(?:${LINK}))`);
  // "At any branch or through www.bank.example" gives a safe way too, unlike a bare http link.
  const offersBranch = (s: string) => /\b(?:any|your|nearest|home) branch\b|शाखा/.test(s) && !s.includes("http");
  return sentences.some((s) => (told.test(s) && !offersBranch(s)) || (visit.test(s) && !/\b(?:for|more|further) (?:the |more )?(?:details|information|list)\b|\bour (?:official )?website\b|\bknow more\b|जानकारी के लिए|हमारी वेबसाइट/.test(s)));
}

function asksForSecret(sentences: string[], message: string): boolean {
  // "Never share your OTP with anyone except our officer" is a request dressed up as advice.
  const everything = normalise(message);
  if (has(`(?:${SECRET})[^.!?]{0,60}\\b(?:except|other than|apart from|only (?:to|with))\\b|(?:${SECRET})[^।.!?]{0,60}(?:के अलावा|को छोड़कर|\\bke alawa\\b)`).test(everything)) return true;
  // Logging in to net banking or using a card at an ATM is a real way to update KYC, so those don't count.
  const ownUse = "\\b(?:using|log ?in|sign ?in|insert|swipe)\\b|\\bwith your (?:user|customer|debit|atm|registered|card)";
  const give = "(?:send|share|give|tell|provide|e-?mail|forward|confirm|submit|whatsapp|attach|upload)";
  const asked = has(
    `\\b(?:${give}|(?:reply|respond)(?: with)?|enter|type|text|need|require|fill|put|write|mention|key in|read(?: me| us| out)?)(?:s|ing)?\\b(?:(?!${ownUse}).){0,90}?(?:${SECRET})`,
  );
  const handedOver = has(
    `(?:${SECRET})[^.!?]{0,45}?(?:\\b${give} (?:it|them|us|me|him|her|to)\\b|\\bready\\b|\\b(?:bhej|bata)|\\b(?:dena|dijiye|de do|chahiye|share k)|\\b(?:is|are) (?:required|needed)|\\bmust be (?:shared|sent|provided)|भेज|बता|दें|दीजिए|देना|चाहिए|साझा|शेयर|डालें|दर्ज कर)`,
  );
  const giveIt = has(
    `(?:${SECRET})[^.!?।]*[.!?।]\\s(?:[^.!?।]*[^.!?।\\w])?(?<!(?:not|never|n['’]t|to) )(?:(?:${give}|type|enter) (?:it|that|this|them)\\b|(?:woh|wo|use)\\b[^.!?]{0,20}\\b(?:bhej|bata|de)|(?:वह|उसे|वो)[^।.!?]{0,20}(?:भेज|बता|दें))`,
  );
  if (giveIt.test(everything)) return true;
  const inOwnBanking = /\blog ?in to (?:\w+ ){0,3}(?:net|internet|mobile) ?banking/.test(everything);
  const wantsCard = /(?<!not |will )\b(?:give|share|send|e-?mail|hand over|need|show|keep)\b[^.!?]{0,40}\b(?:debit|credit|atm) card/;
  return sentences.some(
    (s) =>
      wantsCard.test(s) ||
      (asked.test(s) && !(/\benter(?:ing)?\b/.test(s) && !/\bcard (?:number|details)|\bcvv\b/.test(s) && inOwnBanking) &&
        !(/\benter(?:ing)?\b/.test(s) && /\batm\b(?! (?:pin|card))/.test(s))) ||
      handedOver.test(s),
  );
}

function rushes(sentences: string[]): boolean {
  return sentences.some((s) => {
    const threat = has(THREAT).test(s);
    const act = has(ACT).test(s);
    const aboutAccount = has(ABOUT_ACCOUNT).test(s);
    if (has(HOURS).test(s) && (threat || (act && !has(BANK_WILL_DO).test(s)))) return true;
    if (/\btonight\b|\bmidnight\b|\baaj (?:hi|raat|shaam)\b|आज (?:ही|रात|शाम)/.test(s) && (threat || act || aboutAccount)) return true;

    const today = /(?<!\bas (?:of|on) )(?<!\b(?:was|were|is|been) \w{2,12} )\btoday\b|\baaj\b|आज/.test(s);
    const onlyStatus = /आज (?:की तारीख )?तक[^।.!?]*(?:नहीं हुआ|लंबित)/.test(s) || /\balready\b|\bholiday\b|\bworking day|\btimings?\b/.test(s);
const branchHours = /\b(?:branch|office|counter)\b|शाखा/.test(s);
    return today && !onlyStatus && ((threat && !branchHours) || (act && aboutAccount));
  });
}

const HELPLINE = "(?:helpline|help ?desk|customer care|kyc (?:officer|department|dept|team|cell))";

function comesFromMobile(message: string): boolean {
  const lines = message.split("\n").map((line) => normalise(line)).filter(Boolean).slice(0, 5);
  const addressee = lines.findIndex((line) => /^(?:to|dear|सेवा में)\b/.test(line));
  const top = addressee === -1 ? lines : lines.slice(0, addressee);
  return top.some((line, i) => has(`^\\W*${MOBILE}\\W*$`).test(line) || (i < 2 && has(`^(?:(?:message |sms |call )?from|sender)?\\W*${MOBILE}`).test(line)));
}

/** Code-only fraud signs from the RBI cautions (R10). Any one is enough. */
export function findScamFlags(message: string): string[] {
  const text = withoutSafetyAdvice(message);
  const sentences = text.replace(/\b(rs|no|mr|mrs|ms|dr)\./g, "$1").split(/[.!?](?=\s|$)|।/);
  const sentenceHas = (...patterns: string[]) => sentences.some((s) => patterns.every((p) => has(p).test(s)));
  const flags: string[] = [];

  if (hasRiskyLink(text, sentences)) flags.push("It asks you to use a link. Banks don't ask you to update KYC through a link in a message.");
  if (asksForSecret(sentences, message)) flags.push("It asks for an OTP, PIN, password or card details. A real bank never does.");
  if (
    /\bapk\b|_apk\b|any ?desk|team ?viewer|quick ?support|screen shar/.test(text) ||
    sentenceHas("\\b(?:install|download)|\\bdal(?:e|en|ein|o|iye)\\b|डाउनलोड|इंस्टॉल|डालें", "\\bapps?\\b|ऐप|एप")
  ) {
    flags.push("It asks you to install an app.");
  }
  if (/(?<!(?:registered|your) e-?mail(?: id| address)?(?: is|:)? \(?[\w.+-]*)\s?@\s?(?:gmail|yahoo|ymail|outlook|hotmail|rediffmail)\b/.test(text)) {
    flags.push("It uses a personal email address, not a bank's.");
  }
  if (
    /kyc|केवाईसी/.test(text) &&
    // A UPI ID looks like an email address with no dot after the @.
    (/(?<![\w.])[\w.+-]+@[a-z][a-z0-9]+(?![a-z0-9]|\s?\.\s?[a-z])/.test(text) ||
      sentences.some(
        (s) =>
          /\bupi\b|यूपीआई|\bphone ?pe\b|\bg(?:oogle )?pay\b|\bpaytm\b|\bqr\b/.test(s) &&
          /\bpa(?:y|id|yable|yment)\b|\btransfer|\bsend|\bfees?\b|charge|\brs\b|\brupa?y|\brupees?\b|₹|रुप|शुल्क|भुगतान/.test(s) &&
          /kyc|verif|activat|केवाईसी|\bfees?\b|charge|\brs\b|\brupa?y|\brupees?\b|₹|रुप|शुल्क/.test(s) &&
          !/शुल्क नहीं|नहीं लेत/.test(s),
      ))
  ) {
    flags.push("It asks for a payment by UPI. Updating KYC doesn't need one.");
  }
  if (rushes(sentences)) flags.push("It rushes you with a deadline of hours or today.");
  if (comesFromMobile(message)) flags.push("It comes from an ordinary mobile number.");
  else if (
    sentenceHas(`${HELPLINE}[^.!?]{0,20}${MOBILE}|${MOBILE}[^.!?]{0,20}${HELPLINE}`) ||
    sentenceHas(`\\b(?:call|whatsapp|contact|sms)\\b[^!?]{0,30}${MOBILE}|${MOBILE}[^.!?]{0,15}\\b(?:call|whatsapp)\\b`, `${THREAT}|\\b(?:now|immediately|urgent\\w*|turant)\\b|तुरंत|photo|aadhaar`)
  ) {
    flags.push("It pushes you to contact an ordinary mobile number.");
  }
  return flags;
}
