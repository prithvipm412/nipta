import { normalise } from "./dates";

/** Undoes the spelling tricks frauds use to slip past filters: "O.T.P", "0TP", "name (at) yahoo (dot) com", "kyc-update . in". */
function undisguise(message: string): string {
  return message
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, "")
    .replace(/\b(k[\s._-]{0,2}y[\s._-]{0,2}c|[o0][\s._-]{0,2}t[\s._-]{0,2}p|c[\s._-]{0,2}v[\s._-]{0,2}v|u[\s._-]{0,2}p[\s._-]{0,2}i|a[\s._-]{0,2}p[\s._-]{0,2}k)\b/gi, (word) =>
      word.replace(/[\s._-]/g, "").replace(/^0/, "O"),
    )
    .replace(/\s*[([{]\s*at\s*[)\]}]\s*/gi, "@")
    .replace(/\s*[([{]\s*dot\s*[)\]}]\s*/gi, ".")
    .replace(/\bh(?:xx|tt)ps?\s*:\s*\/\/\s*/gi, "https://")
    .replace(new RegExp(`(\\w)(?: \\. ?| ?\\. )(${TLD})\\b(?=\\s*(?:$|[/a-z\\n]))`, "g"), "$1.$2");
}

const TLD = "com|in|net|org|co|info|online|site|xyz|top|live|app|link|shop|club|bank|example|cc|me|page|ru|ly|io|dev|biz|store|website|click|help|tech|cloud|support|vip|gle";
const NOT_POSTAL = "(?!\\s*(?:code|:|-|no\\b|\\d))";
const SECRET = [
  `\\b(?:otp|cvv|mpin|passcodes?|passwords?|pin${NOT_POSTAL})\\b|\\bone[- ]time (?:password|code)|\\b(?:sms|verification|security|secret|access|confirmation|authori[sz]ation|activation) (?:code|number)|\\b\\w+[- ]digit (?:code|number)|\\b(?:code|numbers?|digits) (?:that )?(?:you (?:just |have )?(?:got|get|received|receive|see)|(?:was |we |i )?(?:just )?(?:sent|came|received|texted))|\\bcode\\b[^.!?]{0,15}\\b(?:aaya|aya|mila|aayega)|\\bcard(?:'s)? (?:expiry|expiration)|\\b16[- ]digit`,
  "(?<!pan |aadhaar |id |job |voter )\\bcard (?:k[aei] )?(?:numbers?|details|photo)",
  "\\b(?:debit|credit|atm) card(?=[^.!?]{0,20}(?:both sides|photo|picture|copy|front))|\\b(?:photos?|pictures?|cop(?:y|ies)) of[^.!?]{0,60}\\b(?:debit|credit|atm) card",
  "\\b(?:number|digits|code)s? (?:on|at|behind|from) (?:the )?(?:back|front|rear|reverse)?(?: side)?(?: ?of)? ?(?:your|the) (?:debit |credit |atm )?card\\b|\\bcard ke (?:peeche|piche)|कार्ड के पीछे|(?:मोबाइल|फोन) पर आया (?:हुआ )?(?:नंबर|कोड|मैसेज)|(?<!पिन )कोड(?=[^।.!?]{0,12}(?:आया|मिला|आएगा))|(?:आया|मिला|आए) (?:हुआ )?कोड|अंकों? का (?:नंबर|कोड)|ओटीपी|पिन(?! ?कोड)|पासवर्ड|सीवीवी|(?<!पैन |आधार )कार्ड (?:का |की |के )?(?:नंबर|जानकारी|फोटो|फ़ोटो|विवरण)",
].join("|");

// Safety advice names the same things a fraud asks for, so it is removed first. Each pattern stops early enough
// that "never asks for your OTP but send it now" keeps its second half.
const STOP = "[.!?;।]|\\b(?:but|instead|however|so|then|kindly|please|only|now|immediately)\\b|,\\s*(?:share|send|give|tell|reply|call|click|use|visit|update|pay)\\b";
const REST = `(?:(?!${STOP}).){0,160}`;
const ADVICE_WORDS =
  "for|your|you|the|any|our|or|and|to|with|by|in|on|over|via|through|from|unknown|suspicious|call|calls|phone|sms|messages?|emails?|links?|whatsapp|otp|pin|mpin|atm|upi|cvv|passwords?|card|debit|credit|bank|details|numbers?|anyone|anybody|even|staff|personal|apps?|apk|click|share|install|download|open|received|claiming|like|anydesk|teamviewer|payments?|money|fees?|charges?|asks?|request|others|person|people|someone|one|customers?|a|an|qr|code|scan|make|kyc|pay|of|updating|updation|down";
const NEVER = "\\b(?:never|not|don['’]t)\\s+(?:ever\\s+|to\\s+)?";
const WORDS = `(?:[\\s,/]+(?:${ADVICE_WORDS})\\b)*`;
// Saying that something is NOT used is the opposite of asking for it: "KYC is never done through a link".
// "If KYC is not updated through this link" still counts as a request.
const THING = "(?:web |sms )?(?:links?|urls?|apps?|otps?|codes?|fees?)";
const NOT_IF = "(?<!\\b(?:if|unless|until|in case)\\b[^.!?]{0,60})";
// A new request starts here, so the "not" before it isn't about the link: "KYC is not done yet, please check link".
const NEW_REQUEST = "please|pls|plz|kindly|just|must|should|now|today|immediately|urgently|yet|so|then|but|opened|clicked|visited|tapped|pressed|checked|followed";
const OWN_VERB = "click|open|tap|use|visit|press|follow|check|see|view";
const UNFINISHED = `(?:done|completed?|updated?|verified|finished|submitted)\\s+${THING}\\b`;
const HI_IF = "(?![^।.!?]{0,30}(?:\\s|^)(?:to|toh|warna|varna|तो|वरना)(?=\\s|$))";
const NOT_USED = [
  new RegExp(`${NOT_IF}\\b(?:no|without)\\s+(?:(?:any|an?|such|other|kind|of|need|for|to|use)\\s+){0,3}${THING}\\b(?:\\s*(?:,|/|or|and)\\s*(?:any |an? )?${THING}\\b)*`, "g"),
  new RegExp(
    `${NOT_IF}\\b(?:not|never|cannot|stopped|\\w+n['’]t)\\s+(?:(?:(?<=\\b(?:to|not|never|n['’]t)\\s)(?:${OWN_VERB})|(?!(?:this|the|that|these|below|given|following|our|it|${OWN_VERB}|${NEW_REQUEST})\\b|${UNFINISHED})[\\w-]+)\\s+){0,6}?${THING}\\b(?!\\s*(?::|below\\b|here\\b|given below\\b))(?:\\s*(?:,|/|or|and)\\s*${THING}\\b)*`,
    "g",
  ),
  new RegExp(`${NOT_IF}\\b${THING}\\s+(?:is|are|was|were|will be)\\s+(?:not|never)\\s+(?:ever )?(?:used|sent|needed|required|included|provided|given|necessary|involved|shared|part)\\b`, "g"),
  new RegExp(`(?<!(?:इस|दिए|गए|नीचे|के)\\s)(?:लिंक|ओटीपी|ऐप)(?:(?![।.!?,]|क्लिक|दबा|खोल).){0,40}?(?:नहीं|नही)(?=\\s|[।.!?,]|$)(?!\\s+(?:खोल[ाी]|देखा|दबाया|आया|आई|मिला))${HI_IF}`, "g"),
  new RegExp(`(?<!\\b(?:is|iss|ye|yeh|niche|neeche|diye|gaye)\\s)\\b(?:links?|otp|apps?)\\b(?:(?![.!?,]|click|khol|daba|bata|bhej).){0,40}?\\b(?:nahi|nahin|nhi)\\b(?!\\s+(?:khol[aei]|dekha|dabaya|aa?y[aei]|mil[aei]|kiy[ae])\\b)${HI_IF}`, "g"),
];

const SAFETY_ADVICE = [
  new RegExp(`${NEVER}(?:call|phone|contact|message|e-?mail|text|sms)\\b${WORDS}\\s+(?:to\\s+)?(?:ask|request)(?:ing)?\\b${WORDS}(?:\\s+send you${WORDS})?`, "g"),
  new RegExp(`${NEVER}(?:respond to|reply to|react to|answer|fall for|believe|trust|entertain)\\b${WORDS}\\s+(?:asking|requesting|claiming|threatening|saying|offering|that|which)${REST}`, "g"),
  new RegExp(`${NEVER}sends?(?:\\s+(?:you|any|out|sms|or|and))*\\s+links?\\b${WORDS}`, "g"),
  new RegExp(`${NEVER}(?:asks?|request|share|disclose|reveal|give|tell|click|open|install|download|scan|make|pay|transfer|write|save|store|note)\\b${WORDS}`, "g"),
  // Warnings about fraud: "scammers send fake links", "messages saying your account is blocked are fake".
  new RegExp(`\\b(?:scammers?|fraudsters?|cheats|criminals|fake (?:kyc|links?|messages?|calls?|sms|apps?))\\b${REST}`, "g"),
  new RegExp(`\\b(?:messages?|calls?|links?|sms|e-?mails?)\\b(?:(?!${STOP}).){0,100}\\b(?:are|is) (?:fake|fraud|scams?|false)\\b`, "g"),
  new RegExp(`\\b(?:beware|be (?:careful|alert|aware|cautious|wary)|stay alert|avoid)\\b(?:(?!${STOP}).){0,60}\\b(?:who|that|which|asking|claiming|pretending)\\b${REST}`, "g"),
  new RegExp(`\\bignore\\b(?:(?!${STOP}).){0,60}\\b(?:asking|that ask|which ask|requesting|claiming)\\b${REST}`, "g"),
  new RegExp(`\\b(?:someone|anyone|people|callers?|they) (?:may|might|can|could|will) (?:call|say|claim|pretend|message|ask|text)\\b${REST}`, "g"),
  /कभी(?: भी)?(?:(?!भेज|बता|।|[.!?]).){0,150}? (?:नहीं|नही|न) (?:माँग|मांग|पूछ|कहत|भेजत)\S*/g,
  /(?:otp|pin|cvv|ओटीपी|पिन|पासवर्ड|लिंक|ऐप|link|app)(?:(?!भेज|।|[.!?]).){0,80}? (?:(?:साझा|शेयर|क्लिक|इंस्टॉल|डाउनलोड) (?:न|ना|मत|नहीं) कर|(?:न|ना|मत) (?:बता|दें|दे|खोल))\S*/g,
  /\b(?:otp|pin|cvv|password|link|app)\b(?:(?!bhej|[.!?]).){0,60}? (?:na|mat|nahi|nahin) (?!khol[ai]\b)(?:bata|share|click|de|den|dein|khol|install|download|kar)\w*/g,
  /\bkabhi(?: bhi)?(?:(?!bhej|bata|[.!?]).){0,100}? (?:nahi|nahin|na) (?:mang|maang|puch)\S*/g,
  new RegExp(`${NOT_IF}${NEVER}(?:update|complete|verify|finish|submit|do)\\b[^.!?,]{0,40}\\b(?:over|by|through|via|on|using|from) (?:the |a |an |any |such )?links?\\b(?! (?:below|here))`, "g"),
  /\bno (?:kyc|updates?|updation|request|process|work)\b[^.!?]{0,30}\b(?:over|by|through|via|on|using) (?:an? |any )?(?:links?|apps?|otp)\b(?! (?:below|here))/g,
  /\bif you (?:have not|haven['’]t|did not|didn['’]t)\b[^.!?,]*?\b(?:any|a|an unknown) (?:\w+ )?links?\b/g,
  ...NOT_USED,
];

const THREAT =
  "block|\\bon hold\\b|\\b(?:account|card) hold\\b|\\bseiz|\\block(?:ed|ing)?\\b|\\bnot work|\\binactive\\b|suspen|freez|froz|\\bclos(?:es?|ed|ure|ing)\\b|deactivat|disabl|expir|terminat|cancel|\\blapse|\\bstops?\\b|\\blose\\b|last (?:chance|warning)|ब्लॉक|बंद|फ्रीज|निलंबित|\\bband\\b";
const ACT =
  "\\b(?:update|verify|complete|submit|renew|confirm|send|click|call|pay|reply|respond|act|visit|must|finish|needs?|required?|done|renewal|hurry)(?:d|ed)?\\b|\\b(?:hona|hoga|zaroori|jaruri|turant)\\b|ज़रूरी|ज़रूरी|तुरंत|\\b(?:last|final) (?:date|day)\\b|\\bdeadline\\b|\\bdue today\\b|\\bkar(?:en|ein|o|e|iye|na|wa\\w*)\\b|\\b[kl]ijiye\\b|अपडेट|क्लिक|भेज|पूरा|जमा|करें";
const BANK_WILL_DO = "(?<!\\byou )\\b(?:will|shall)\\s+(?!be (?:required|asked|charged)|have\\b|need\\b)|\\byou will (?:receive|get)\\b";
const ABOUT_ACCOUNT = "kyc|केवाईसी|account|\\bcards?\\b|कार्ड|सेवा|service|banking|document|verif|access|khata|खात|दस्तावेज़|दस्तावेज";
const COUNT = "(?:\\d+|an?|few|one|two|three|four|five|six|eight|ten|twelve|twenty[ -]?four|forty[ -]?eight)";
const HOURS = `\\b(?:within|in|next|only|just)\\s+(?:the next\\s+|the\\s+)?(?:${COUNT}\\s*)?(?:hours?|hrs?|minutes?|mins?)\\b|${COUNT}\\s*(?:hours?|hrs?|minutes?|mins?) (?:left|remaining)|\\b(?:half an? hour|(?:in|within) (?:an|one|1|the) (?:hour|hr))\\b|(?:\\d+|एक|दो|कुछ|ek|do)\\s*(?:घंट|मिनट|ghant|minute|min\\b)`;

// "By 6 pm" and "before this evening" only count next to a threat. Branches also give closing times.
const SAME_DAY = "\\b(?:by|before|till|until|at|after)\\s+(?:this |today )?(?:\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm|o['’]?clock)|evening|noon|afternoon|(?:the )?end of (?:the )?day|eod|close of day)\\b|\\bthis (?:evening|afternoon)\\b|\\b(?:sham|shaam) tak\\b|शाम तक";

const LINK = `(?:https?://|www\\.)[^\\s]+|(?<![@\\w.+-])(?:[a-z0-9-]+\\.)+(?:${TLD})(?![\\w@])(?:/\\S*)?`;
const MOBILE = "(?<!\\d)(?:\\+?91[\\s)-]*)?[6-9](?:[\\s-]?\\d){9}(?!\\s?\\d)";

const has = (pattern: string) => new RegExp(pattern);

/** The message on one line, without phone-screen labels like "Text Message · Today" or the bank's safety advice. */
export function withoutSafetyAdvice(message: string): string {
  let text = normalise(
    message.replace(/^\s*(?:(?:text message|sms|imessage|whatsapp)\s*\W?\s*)?(?:today|yesterday)?(?:[\s,]*\d{1,2}:\d{2}(?:\s*[ap]m)?)?\s*$/gim, "\n"),
  );
  // A message that really delivers a code says how long it lasts. That isn't a threat.
  if (/\b\d{4,8} is (?:your|the)\b[^.!?]{0,40}\b(?:otp|code)\b|\b(?:otp|code)\b[^.!?]{0,40}\bis \d{4,8}\b/.test(text)) {
    text = text.replace(/\b(?:valid|expires?|will expire)\b[^.!?]{0,15}\d+ ?(?:min|minutes?|mins|hours?)\b/g, " ");
  }
  // The official places to report fraud.
  text = text.replace(/(?<![\w.-])(?:https?:\/\/)?(?:www\.)?(?:cybercrime\.gov\.in|(?:sachet\.|cms\.)?rbi\.org\.in)(?![\w-]|\.\w)/g, " ");
  for (const advice of SAFETY_ADVICE) text = text.replace(advice, " ");
  return text;
}

/** "Check the link sent to you", "our link must be opened", "you haven't opened the link yet". */
function pushesLink(text: string): boolean {
  const link = "(?<!\\b(?:any|a|an|no|such|every|each|unknown|suspicious|fake|strange) )\\b(?:links?|url)\\b";
  const near = "(?:(?!\\b(?:not|never|any|if)\\b|n['’]t)[^.!?])";
  const open = "(?:open|click|use|tap|visit|check|follow|press|see|view|complete|finish)";
  return has(
    [
      `\\b(?:check|see|view|complete|finish|refer to|go to)\\s+(?:(?:it|the|this|that|our|your|kyc|sms|from|with|in|at)\\s+){0,4}${link}`,
      `(?<!\\b(?:not|never|to)\\s|n['’]t\\s)\\b(?:verify|update|complete|finish|submit|fill|do)\\b${near}{0,40}\\b(?:from|through|on|via|at|with|using|by)\\s+(?:the|our|your|this|that)\\s+(?:\\w+\\s+)?links?\\b`,
      `${link}${near}{0,40}\\b(?:must|should|has to|have to|needs? to)\\s+(?:be\\s+)?${open}`,
      `${link}\\s+(?:(?:that|which|we|i|was|is|has|have|been|just)\\s+){0,3}(?:sent|shared|given|provided|texted|mailed)\\b${near}{0,60}\\b${open}`,
      // Hinglish and Hindi
      `\\blinks?\\b[^.!?]{0,30}(?:\\b(?:check|open|click)\\b[^.!?]{0,30}\\bk(?:ar|ijiye|aro)|\\bdekh(?:o|iye|ein|en|kar|ke|na| kar| ke| l\\w+)\\b|\\bkhol)|\\blinks?\\b[^!]{0,60}\\b(?:kholiye|kholo|khol (?:do|dijiye|lijiye))\\b`,
      `लिंक[^।.!?]{0,30}(?:देख|चेक|खोल[ािोे])(?![^।.!?]{0,12}(?:नहीं|मत))`,
    ].join("|"),
  ).test(text);
}

function hasRiskyLink(text: string, sentences: string[], everything: string): boolean {
  // Removing the bank's "don't click the link" also removes "you did not click the link", so look for that in the whole message.
  const complaint = "(?<!\\b(?:if|unless|in case) )\\byou(?:['’]ve| have| did| had| still have| still)?\\s?(?:not|n['’]t)\\s+(?:yet\\s+)?(?:open|click|use|tap|visit|check|follow|press)\\w*\\s+(?:on\\s+)?(?:the|our|this|that|your)\\s+(?:\\w+\\s+)?links?\\b";
  if (pushesLink(text) || has(complaint).test(everything)) return true;
  // Being pointed to a link, not just told that one exists.
  const pointer = "\\b(?:click|tap|press|open|follow|use|using|visit|below|given|this|these|here|through|via|by|khol\\w*|niche|neeche|diye|is|isi|ye|yeh)\\b|खोल|दबा|नीचे|दिए|इस|यह";
  if (has(`(?:${pointer})[^.!?]{0,25}(?:\\blinks?\\b|लिंक)|(?:\\blinks?\\b|लिंक)[^.!?]{0,15}(?:${pointer}|\\b(?:par|pe|se|ko)\\b|पर|से)`).test(text)) return true;
  if (/\b(?:click|tap|press)\w* (?:here|below)\b|\b(?:yahan|yaha|niche|neeche)\b[^.!?]{0,20}\b(?:click|tap)|क्लिक कर/.test(text)) return true;
  if (/\blinks?\b[^.!?]{0,40}[.!?]\s+(?:please |kindly |just )?(?:open|click|tap|press|use|follow) (?:it|that|this|on)\b/.test(text)) return true;
  if (/\b(?:press|click|tap|use|hit)\b[^.!?]{0,15}\b(?:button|link|url|blue text|blue line|highlighted text)\b/.test(text)) return true;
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

/** Spoken Hinglish: "jo code aaya hai woh bol do", "OTP aaya kya? Jaldi bolo", "password kya hai aapka?" */
function asksInHinglish(text: string): boolean {
  // A form that asks for your own phone or account number isn't asking for a code.
  const code = "(?:\\botp\\b|\\bpin\\b(?! ?code)|\\bpassword\\b|\\bcvv\\b|(?<!pin |ifsc |branch |postal )\\bcode\\b|\\b(?:message|msg|sms|phone|mobile)\\b(?! (?:number|no)\\b)[^.!?]{0,25}(?<!\\b(?:account|customer|phone|mobile|reference|khata|pan|aadhaar) )\\bnumber\\b|\\bnumber\\b[^.!?]{0,15}\\b(?:aa?y[aei]\\w*|mil[aei])\\b|\\bcard number\\b|\\b(?:teen|char|chaar|chhe|che|\\d) (?:ank|digit|number)\\b)";
  const say = "\\b(?:bol(?:o|na|iye|iyega|en|ein|do)?|bata(?:o|na|iye|iyega|yen|yein|do|den|dein)?|suna(?:o|na|iye|do)?|padh(?:o|na|iye|do)?|likh(?:o|na|iye|do)?|bhej(?:o|na|iye|do)?|de ?do|de ?dijiye|dijiye|dedo|(?:share|forward|type) (?:kar|karo|kijiye|karna))\\b";
  const plain = "(?:(?!\\b(?:na|mat|nahi|nahin|nhi|kabhi|koi|kisi|agar|form|patra)\\b).)";
  return has(`${code}${plain}{0,60}?${say}(?! (?:mat|nahi)\\b)|${say}${plain}{0,25}?${code}|(?:\\botp|\\bpin|\\bpassword|\\bcvv|\\bcode)\\b (?:kya|kitna) (?:hai|tha|aaya|aya)\\b`).test(text);
}

function asksForSecret(text: string, sentences: string[], message: string): boolean {
  // "Never share your OTP with anyone except our officer" is a request dressed up as advice.
  const everything = normalise(message);
  // "The OTP will come again, tell me as soon as it does." The request may be a sentence away from the code.
  const arrival = "(?:\\b(?:aate|milte|aane|milne)\\b[^.!?]{0,12}\\b(?:bata|bol|suna|padh|bhej|likh)|(?:आते|मिलते) ही[^।.!?]{0,20}(?:बता|बोल|सुना|पढ|भेज|लिख)|\\b(?:tell|give|read|send|text|forward)\\b(?: it| that)?(?: to)? (?:me|us)\\b[^.!?]{0,20}\\b(?:as soon as|when|once|the moment|right after)\\b)";
  if (has(`(?:${SECRET}|(?<!pin |ifsc |branch |postal )\\bcode\\b).{0,80}?${arrival}`).test(text)) return true;
  if (has(`(?:${SECRET})[^.!?]{0,60}\\b(?:except|other than|apart from|only (?:to|with))\\b|(?:${SECRET})[^।.!?]{0,60}(?:के अलावा|को छोड़कर|\\bke alawa\\b)`).test(everything)) return true;
  // Logging in to net banking or using a card at an ATM is a real way to update KYC, so those don't count.
  const ownUse = "\\b(?:using|log ?in|sign ?in|insert|swipe|press \\d)\\b|\\bwith your (?:user|customer|debit|atm|registered|card)";
  const give = "(?:hand over|send|share|give|tell|provide|e-?mail|forward|confirm|submit|whatsapp|attach|upload)";
  const asked = has(
    `\\b(?:${give}|(?:reply|respond)(?: with)?|enter|type|text|need|require|fill|put|write|mention|key in|speak(?: out)?|say|read(?: me| us| out)?)(?:s|ing)?\\b(?:(?!${ownUse}).){0,90}?(?:${SECRET})`,
  );
  const handedOver = has(
    `(?:${SECRET})[^.!?]{0,45}?(?:\\b${give} (?:it|them|us|me|him|her|to)\\b|\\bready\\b|\\b(?:bhej|bata)|\\b(?:dena|dijiye|de do|chahiye|share k)|(?<!\\bnot )\\b(?:required|needed)\\b|\\bmust be (?:shared|sent|provided)|भेज|बता|बोलिए|बोलो|सुना|पढ\u093c?(?:कर|\\s?के)|दें|दीजिए|देना|चाहिए|साझा|शेयर|डालें|दर्ज कर)`,
  );
  const giveIt = has(
    `(?:${SECRET})[^.!?।]*[.!?।]\\s(?:[^.!?।]*[^.!?।\\w])?(?<!(?:not|never|n['’]t|to) )(?:(?:${give}|type|enter) (?:it|that|this|them)\\b|(?:woh|wo|use)\\b[^.!?]{0,20}\\b(?:bhej|bata|de)|(?:वह|उसे|वो)[^।.!?]{0,20}(?:भेज|बता|दें))`,
  );
  if (giveIt.test(everything)) return true;
  if (has(`\\bwhat(?:'s| is| was) (?:the |your )(?:${SECRET})`).test(everything)) return true;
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
    if (has(SAME_DAY).test(s) && threat && !/\b(?:branch|office|counter|lobby)\b|शाखा/.test(s)) return true;
    if (/\btonight\b|\bmidnight\b|\baaj (?:hi|raat|shaam)\b|आज (?:ही|रात|शाम)/.test(s) && (threat || act || (aboutAccount && !/\bmaintenance\b|\bupgrad|\bunavailable\b|रखरखाव/.test(s)))) return true;

    const today = /(?<!\bas (?:of|on) )(?<!\b(?:was|were|is|been) \w{2,12} )\btoday\b|\baaj\b|आज/.test(s);
    const onlyStatus = /आज (?:की तारीख )?तक[^।.!?]*(?:नहीं हुआ|लंबित)/.test(s) || /\balready\b|\bholiday\b|\bworking day|\btimings?\b/.test(s);
const branchHours = /\b(?:branch|office|counter)\b|शाखा/.test(s);
    return today && !onlyStatus && ((threat && !branchHours) || (act && aboutAccount));
  });
}

const CONTACT_VERB = "\\b(?:call|dial|ring|phone|contact|whatsapp|sms|message|text|send|mail|reach|speak|talk|bhej\\w*|baat)\\b|कॉल|फोन|संपर्क|व्हाट्सएप|व्हाट्सऐप|भेज|मैसेज";
const HELPLINE = "(?:helpline|help ?desk|customer care|(?:kyc|bank) (?:officer|manager|executive|agent|incharge|department|dept|team|desk|cell))";

function comesFromMobile(message: string): boolean {
  const lines = message.split("\n").map((line) => normalise(line)).filter(Boolean).slice(0, 5);
  const addressee = lines.findIndex((line) => /^(?:to|dear|सेवा में)\b/.test(line));
  const top = addressee === -1 ? lines : lines.slice(0, addressee);
  return top.some((line, i) => has(`^\\W*${MOBILE}\\W*$`).test(line) || (i < 2 && has(`^(?:(?:message |sms |call )?from|sender)?\\W*${MOBILE}`).test(line)));
}

/** Code-only fraud signs from the RBI cautions (R10). Any one is enough. */
export function findScamFlags(original: string): string[] {
  const message = undisguise(original);
  const text = withoutSafetyAdvice(message);
  const sentences = text.replace(/\b(rs|no|mr|mrs|ms|dr)\./g, "$1").split(/[.!?](?=\s|$)|।/);
  const sentenceHas = (...patterns: string[]) => sentences.some((s) => patterns.every((p) => has(p).test(s)));
  const flags: string[] = [];

  if (hasRiskyLink(text, sentences, normalise(message))) flags.push("It asks you to use a link. Banks don't ask you to update KYC through a link in a message.");
  if (asksForSecret(text, sentences, message) || asksInHinglish(text)) flags.push("It asks for an OTP, PIN, password or card details. A real bank never does.");
  if (
    /\bapk\b|_apk\b|any ?desk|team ?viewer|quick ?support|screen[- ]?shar|\bshar(?:e|ing) (?:your |the )?(?:mobile |phone )?screen\b|\b(?:send|sending|sent) (?:you )?(?:a|an|our|the|one) (?:small |new |support |kyc )?app\b|\b(?:allow|give|grant|accept) (?:all |the |app )?permissions?\b|\b(?:screen|remote) (?:access|control)|\bcontrol (?:of )?(?:your |the )?(?:screen|phone|mobile|device)\b|\baccess (?:to|of) (?:your |the )?(?:screen|phone|mobile|device)|\b(?:file|application|app) (?:sent|shared|given|received) (?:to you )?(?:on|by|over|in|via) (?:whatsapp|sms|telegram)/.test(text) ||
    sentenceHas("\\b(?:install|download)|\\bdal(?:e|en|ein|o|iye)\\b|डाउनलोड|इंस्टॉल|डालें", "(?:इंस्टॉल|install)[^.!?]*|\\bapps?\\b|(?<!from the |form )\\bapplication\\b(?! (?:form|section|number|status|page))|\\bsoftware\\b|\\bplay ?store\\b|ऐप|एप")
  ) {
    flags.push("It asks you to install an app.");
  }
  if (/(?<!(?:registered|your) e-?mail(?: id| address)?(?: is|:)? \(?[\w.+-]*)\s?@\s?(?:gmail|yahoo|ymail|outlook|hotmail|rediffmail)\b/.test(text)) {
    flags.push("It uses a personal email address, not a bank's.");
  }
  if (
    /kyc|केवाईसी/.test(text) &&
    // Frauds call a payment a "collect request" or hide it behind a code to scan.
    (/\b(?:collect|payment|money|upi) request\b|\b(?:accept|approve) (?:it|the request|this request|the notification)\b|\bscan\b[^.!?]{0,40}\b(?:pay|code|qr)\b/.test(text) ||
    // A UPI ID looks like an email address with no dot after the @.
     /(?<![\w.])[\w.+-]+@[a-z][a-z0-9]+(?![a-z0-9]|\s?\.\s?[a-z])/.test(text) ||
      // "A KYC deposit of Rs 20 is needed. Pay through Google Pay."
      (/\bkyc (?:fees?|charges?|deposit|penalty|fine|amount)\b|केवाईसी शुल्क/.test(text) &&
        sentences.some((s) => /^\W*(?:please |kindly )?(?:pay|send|transfer|deposit)\b[^!?]*(?:\bupi\b|\bphone ?pe\b|\bg(?:oogle )?pay\b|\bpaytm\b|\bqr\b)/.test(s))) ||
      sentences.some(
        (s) =>
          /\bupi\b|यूपीआई|\bphone ?pe\b|\bg(?:oogle )?pay\b|\bpaytm\b|\bqr\b/.test(s) &&
          /\bpa(?:y|id|yable|yment)\b|\btransfer|\bsend|\bfees?\b|charge|\brs\b|\brupa?y|\brupees?\b|₹|रुप|शुल्क|भुगतान/.test(s) &&
          !/\blimit\b/.test(s) &&
          /kyc|verif|activat|केवाईसी|\bfees?\b|charge|\brs\b|\brupa?y|\brupees?\b|₹|रुप|शुल्क/.test(s) &&
          !/शुल्क नहीं|नहीं लेत/.test(s),
      ))
  ) {
    flags.push("It asks for a payment by UPI. Updating KYC doesn't need one.");
  }
  if (rushes(sentences)) flags.push("It rushes you with a deadline of hours or today.");
  if (comesFromMobile(message)) flags.push("It comes from an ordinary mobile number.");
  else if (
    /\bwa\.me\/|\bapi\.whatsapp\.com|\bt\.me\//.test(text) ||
    // Any mobile number we're told to contact, unless it's the customer's own.
    (/kyc|केवाईसी/.test(text) &&
      sentences.some((s) => has(MOBILE).test(s) && has(CONTACT_VERB).test(s) && !/\b(?:registered|your) (?:mobile|phone|contact)\b|\bmob(?:ile)?(?: no)?\s*[:.-]|रजिस्टर्ड|पंजीकृत/.test(s))) ||
    sentenceHas(`\\bmissed call\\b[^.!?]{0,30}${MOBILE}|${MOBILE}[^.!?]{0,20}\\bmissed call\\b`) ||
    sentenceHas(`${HELPLINE}[^.!?]{0,20}${MOBILE}|${MOBILE}[^.!?]{0,20}${HELPLINE}`) ||
    sentenceHas(`\\b(?:call|dial|ring|phone|whatsapp|contact|sms|message|text)\\b[^!?]{0,50}${MOBILE}|${MOBILE}[^.!?]{0,15}\\b(?:call|whatsapp)\\b`, `${THREAT}|\\b(?:now|immediately|urgent\\w*|turant)\\b|तुरंत|photo|aadhaar`)
  ) {
    flags.push("It pushes you to contact an ordinary mobile number.");
  }
  return flags;
}
