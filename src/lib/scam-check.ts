import { asksIndirectly, COUNTED_DIGITS, maybeOnPaper, SECRET, wantsTheCode } from "./asks-for-code";
import { asksForLogin } from "./asks-for-login";
import { normalise } from "./dates";
import { handsOverLink } from "./hands-over-link";

/** Undoes the spelling tricks frauds use to slip past filters: "O.T.P", "0TP", "name (at) yahoo (dot) com", "kyc-update . in". */
function undisguise(message: string): string {
  return message
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, "")
    .replace(/\b(k[\s._-]{0,2}y[\s._-]{0,2}c|[o0][\s._-]{0,2}t[\s._-]{0,2}p|c[\s._-]{0,2}v[\s._-]{0,2}v|u[\s._-]{0,2}p[\s._-]{0,2}i|a[\s._-]{0,2}p[\s._-]{0,2}k)\b/gi, (word) =>
      word.replace(/[\s._-]/g, "").replace(/^0/, "O"),
    )
    // An envelope with a PIN in it isn't a PIN.
    .replace(/\bpin (?:mailer|envelope|letter|cover|slip|ka lifaf\w*)\b|पिन (?:का |वाला )?(?:लिफ़ाफ़\S*|लिफाफ\S*|मेलर)/gi, "envelope")
    // "Don't worry" and "don't hesitate to" don't refuse anything.
    .replace(/\b(?:do not|don['’]?t|no need to|need not|never) (?:be (?:afraid|scared|shy|worried|nervous|late)|worry|hesitate|panic|fear|delay|wait|forget|mind)\b(?: (?:to|about|in|of|for)\b)?/gi, " ")
    .replace(/\s*[([{]\s*at\s*[)\]}]\s*/gi, "@")
    .replace(/\s*[([{]\s*dot\s*[)\]}]\s*/gi, ".")
    .replace(/\bh(?:xx|tt)ps?\s*:\s*\/\/\s*/gi, "https://")
    .replace(new RegExp(`(\\w)(?: \\. ?| ?\\. )(${TLD})\\b(?=\\s*(?:$|[/a-z\\n]))`, "g"), "$1.$2");
}

const TLD = "com|in|net|org|co|info|online|site|xyz|top|live|app|link|shop|club|bank|example|cc|me|page|ru|ly|io|dev|biz|store|website|click|help|tech|cloud|support|vip|gle";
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
// "PAN not matched, verify through link": the "not" is about the PAN. A comma only carries it on in a list, as in "not by SMS, link or phone".
const CHANNEL = "(?:phone|calls?|sms|texts?|messages?|e-?mails?|whatsapp|telegram|post|qr codes?|apps?|links?|websites?|social media)";
const IN_A_LIST = `(?<=\\b${CHANNEL}),(?=\\s+(?:(?:or|nor|and|not|by|via|through|on|over|with|in|any|an?|such|even|fake|unknown)\\s+)*${CHANNEL}\\b)`;
const LISTED = `(?:(?:or|nor|and|not|by|via|through|on|over|with|in|any|an?|such|even|fake|unknown)\\s+){0,3}${CHANNEL}(?:${IN_A_LIST})?\\s+(?=(?:(?:or|nor|and|not|by|via|through|on|over|with|in|any|an?|such|even|fake|unknown)\\s+){0,3}${CHANNEL}\\b)`;
const NEW_VERB = "verify|update|complete|finish|submit|do|upload|confirm|correct|activate|re-?activate|retry|resubmit|renew|go|fill|get";
const NEW_INSTRUCTION = `(?<=\\b(?:\\w+ed|done|active|valid|complete|found|ok|matching|work)\\s)(?:${NEW_VERB})\\b`;
const UNFINISHED = `(?:done|completed?|updated?|verified|finished|submitted),?\\s+(?:(?:your|the|my)\\s+)?(?:kyc\\s+|details\\s+)?${THING}\\b`;
const HI_IF = "(?![^।.!?]{0,30}(?:\\s|^)(?:to|toh|warna|varna|तो|वरना)(?=\\s|$))";
const NOT_USED = [
  new RegExp(`${NOT_IF}\\b(?:no|without)\\s+(?:(?:any|an?|such|other|kind|of|need|for|to|use)\\s+){0,3}${THING}\\b(?:\\s*(?:,|/|or|and)\\s*(?:any |an? )?${THING}\\b)*`, "g"),
  new RegExp(
    `${NOT_IF}\\b(?:not|never|cannot|stopped|\\w+n['’]t)\\s+(?:${LISTED}|(?:(?<=\\b(?:to|not|never|n['’]t)\\s)(?:${OWN_VERB})|(?!(?:this|the|that|these|below|given|following|our|it|${OWN_VERB}|${NEW_REQUEST})\\b|${NEW_INSTRUCTION}|${UNFINISHED})[\\w-]+)(?:${IN_A_LIST})?\\s+){0,6}?(?:(?:or|nor|and|by|via|through|on|any|an?)\\s+){0,3}${THING}\\b(?!\\s*(?::|below\\b|here\\b|given below\\b))(?:\\s*(?:,|/|or|and)\\s*${THING}\\b)*`,
    "g",
  ),
  new RegExp(`${NOT_IF}\\b${THING}\\s+(?:is|are|was|were|will be)\\s+(?:not|never)\\s+(?:ever )?(?:used|sent|needed|required|included|provided|given|necessary|involved|shared|part|possible|allowed|permitted|accepted|available|valid|safe|genuine|official|offered|supported)\\b`, "g"),
  new RegExp(`(?<!(?:इस|दिए|गए|नीचे|के)\\s)(?:लिंक|ओटीपी|ऐप)(?:(?![।.!?,]|क्लिक|दबा|खोल).){0,40}?(?:नहीं|नही)(?=\\s|[।.!?,]|$)(?!\\s+(?:खोल[ाी]|देखा|दबाया|आया|आई|मिला))${HI_IF}`, "g"),
  new RegExp(`(?<!\\b(?:is|iss|ye|yeh|niche|neeche|diye|gaye)\\s)\\b(?:links?|otp|apps?)\\b(?:(?![.!?,]|click|khol|daba|bata|bhej).){0,40}?\\b(?:nahi|nahin|nhi)\\b(?!\\s+(?:khol[aei]|dekha|dabaya|aa?y[aei]|mil[aei]|kiy[ae])\\b)${HI_IF}`, "g"),
];

const SAFETY_ADVICE = [
  // "Don't reply, call back, or open the link."
  new RegExp(`\\b(?:do not|don['’]?t|never|(?:should|must)(?: not|n['’]t))\\s+(?:(?:ever|reply|respond|answer|react|call|phone|message|text|write|click|tap|open|use|scan|install|download|forward|share|back|to|on|it|them|or|nor|any|the|calls?|messages?|sms)[\\s,/]+){1,10}?(?:or|nor)\\s+(?:${OWN_VERB})\\s+(?:on\\s+|in\\s+)?(?:any|the|a|that|this|such|its|their)?\\s*links?\\b(?!\\s*(?:below|here|:))`, "g"),
  // "Not by phone, not by link: only at the branch."
  /\bnot (?:by|through|via|on|over|with) (?:any |an? )?links?\b(?!\s*:\s*(?:http|www|[a-z0-9-]+\.[a-z]))/g,
  // "Enter your date of birth as password" opens a file the bank sent.
  /\bas (?:the |your )?password\b/g,
  // "If someone has asked for your OTP", "if you have already told it", "if it is late": what follows is about that, not about the code.
  /[^.!?,;]*\b(?:pooch|puch|maang|mang|(?:bata|de|kar) (?:diya|di|chuk)|der|badal|badl|bhool|bhul|kho (?:ga|ja)|gum|khul|phat|lock|galat|dikkat|problem|samasya|shak|pareshani|fraud)\w*(?: \w+){0,2}? (?:ho|hai|hain|jaye|gaya|gayi|kare|kiya) toh?\b/g,
  /[^।.!?,;]*(?:पूछ|माँग|मांग|(?:बता|दे|कर) (?:दिया|दी|चुक)|देर|बदल|भूल|खो (?:ग|ज)|गुम|खुल|फट|लॉक|गलत|दिक्कत|समस्या|शक|परेशानी|धोख)\S*(?: \S+){0,2}? (?:हो|है|हैं|जाए|गया|गई|करे|किया) तो(?=\s)/g,
  // "Tell your PIN to no one."
  /\b(?:share|tell|give|disclose|reveal|send|show)\b[^.!?,;]{0,40}\b(?:nobody|no ?one)\b(?! (?:else )?(?:but|except|other|apart))(?: else)?/g,
  // "Bank staff will not ask you to tell them your OTP."
  new RegExp(`${NEVER}(?:ask|asks|asking|request|require|want|expect)(?:s|ed)? (?:you|customers?|anyone|anybody|people|them) (?:to|for)\\b${REST}`, "g"),
  // "Nobody at the bank needs your OTP."
  new RegExp(`\\b(?:nobody|no ?one|none|no (?:bank |branch )?(?:staff|officer|official|employee))\\b(?:(?!${STOP}).){0,40}?\\b(?:needs?|requires?|asks?|wants?)\\b${REST}`, "g"),
  // "If anyone asks for your OTP, tell us." "If you have shared your PIN, tell us."
  /\b(?:if|when|whenever) (?:any ?(?:one|body)|some ?(?:one|body)|an? (?:caller|stranger|person)|callers?|people)\b[^,.!?;]*?\b(?:asks?|asking|wants?|demands?|requests?)\b[^,.!?;]*/g,
  /\bif you(?:['’]ve| have| had| ever| already| accidentally| mistakenly| by mistake){0,3} (?:shared|told|given|gave|disclosed|revealed|sent|entered)\b[^,.!?;]*/g,
  /(?:\b(?:agar|yadi) )?\bkoi\b[^.!?,]{0,40}\b(?:maang|mang|puch|pooch)\w*(?: hai| ho)?(?: toh?\b)?/g,
  /\b(?:agar|yadi) aapne\b[^.!?,]{0,40}\b(?:bata|de|kar|bhej) (?:diya|di|diye)\b(?: hai| ho)?(?: toh?\b)?/g,
  /(?:(?:अगर|यदि) )?कोई(?=\s)[^।.!?,]{0,40}(?:माँग|मांग|पूछ)\S*(?: है| हो)?(?: तो(?=\s))?/g,
  /(?:अगर|यदि) आपने(?=\s)[^।.!?,]{0,40}(?:बता|दे|कर|भेज) (?:दिया|दी|दिए)(?: है| हो)?(?: तो(?=\s))?/g,
  new RegExp(`${NEVER}(?:call|phone|contact|message|e-?mail|text|sms)\\b${WORDS}\\s+(?:to\\s+)?(?:ask|request)(?:ing)?\\b${WORDS}(?:\\s+send you${WORDS})?`, "g"),
  new RegExp(`${NEVER}(?:respond to|reply to|react to|answer|fall for|believe|trust|entertain)\\b${WORDS}\\s+(?:asking|requesting|claiming|threatening|saying|offering|that|which)${REST}`, "g"),
  new RegExp(`${NEVER}sends?(?:\\s+(?:you|any|out|sms|or|and))*\\s+links?\\b${WORDS}`, "g"),
  new RegExp(`${NEVER}(?:asks?|request|share|disclose|reveal|give|tell|click|open|install|download|scan|make|pay|transfer|write|save|store|note)\\b${WORDS}`, "g"),
  // "Links sent by fraudsters", "if a link is sent to you, it should not be opened".
  new RegExp(`\\blinks?\\b[^.!?]{0,30}\\b(?:by|from) (?:fraudsters?|scammers?|cheats?|criminals?|strangers?|unknown (?:people|persons?|numbers?|senders?))\\b${REST}`, "g"),
  new RegExp(`\\blinks?\\b(?:(?!${STOP}).){0,80}?\\b(?:(?:should|must|may|can|need)(?: not| never|n['’]t)(?: ever)? be|(?:is|are) (?:not|never) to be) (?:opened|clicked|used|trusted|followed|tapped|visited|pressed|answered|believed|shared|forwarded)\\b(?: on)?`, "g"),
  // Warnings about fraud: "scammers send fake links", "messages saying your account is blocked are fake".
  new RegExp(`\\b(?:scammers?|fraudsters?|cheats|criminals|fake (?:kyc|links?|messages?|calls?|sms|apps?))\\b${REST}`, "g"),
  new RegExp(`\\b(?:messages?|calls?|links?|sms|e-?mails?)\\b(?:(?!${STOP}).){0,100}\\b(?:are|is) (?:(?:always|all|usually|often|mostly|just|only|an?) ){0,2}(?:fakes?|frauds?|scams?|false)\\b`, "g"),
  new RegExp(`\\b(?:beware|be (?:careful|alert|aware|cautious|wary)|stay alert|avoid)\\b(?:(?!${STOP}).){0,60}\\b(?:who|that|which|asking|claiming|pretending)\\b${REST}`, "g"),
  new RegExp(`\\bignore\\b(?:(?!${STOP}).){0,60}\\b(?:asking|that ask|which ask|requesting|claiming)\\b${REST}`, "g"),
  new RegExp(`\\b(?:someone|anyone|people|callers?|they) (?:may|might|can|could|will) (?:call|say|claim|pretend|message|ask|text)\\b${REST}`, "g"),
  /कभी(?: भी)?(?:(?!भेज|बता|।|[.!?]).){0,150}? (?:नहीं|नही|न) (?:माँग|मांग|पूछ|कहत|भेजत)[^\s.!?।,]*/g,
  /(?:otp|pin|cvv|ओटीपी|पिन|पासवर्ड|लिंक|ऐप|link|app)(?:(?!भेज|।|[.!?]).){0,80}? (?:(?:साझा|शेयर|फॉरवर्ड|क्लिक|इंस्टॉल|डाउनलोड|भरोसा|विश्वास|यकीन|इस्तेमाल|उपयोग|प्रयोग) (?:न|ना|मत|नहीं) कर|(?:न|ना|मत) (?:बता|दें|दे|खोल))[^\s.!?।,]*/g,
  /\b(?:otp|pin|cvv|password|link|app)\b(?:(?!bhej|[.!?]).){0,60}? (?:na|mat|nahi|nahin) (?!khol[ai]\b)(?:bata|share|click|de|den|dein|khol|install|download|kar)\w*(?! (?:to|toh)\b)(?!\w)/g,
  /\bkabhi(?: bhi)?(?:(?!bhej|bata|[.!?]).){0,100}? (?:nahi|nahin|na) (?:mang|maang|puch|pooch)[^\s.!?,]*/g,
  new RegExp(`${NOT_IF}${NEVER}(?:update|complete|verify|finish|submit|do)\\b[^.!?,]{0,40}\\b(?:over|by|through|via|on|using|from) (?:the |a |an |any |such )?links?\\b(?! (?:below|here))`, "g"),
  /\bif you(?:['’]ve| have| had| ever| already| accidentally| mistakenly){1,3} (?:opened|clicked|used|tapped|followed|visited|pressed)(?: on)? (?:an?|any|such(?: an?)?|these|those) (?:\w+ )?links?\b[^,.!?;]*/g,
  /\bif you (?:open|click|tap|use|follow|press|visit)\w*(?: on)? (?:(?:an?|any|such|these|those) )?(?:such |unknown |fake |suspicious |unsafe |wrong |strange )?(?:links|(?<=(?:any|such|unknown|fake|suspicious|unsafe|wrong|strange) )link)\b[^.!?]*/g,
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
  const link = "(?<!\\b(?:any|a|an|no|such|every|each|unknown|suspicious|fake|strange) |\\b(?:pan|aadhaar|aadhar)[ -])\\b(?:links?|url)\\b";
  const near = "(?:(?!\\b(?:not|never|any|if)\\b|n['’]t)[^.!?])";
  const open = "(?:open|click|use|tap|visit|check|follow|press|see|view|complete|finish)";
  const kycVerb = "(?:verif(?:y|ied)|updated?|completed?|finish(?:ed)?|submit(?:ted)?|fill(?:ed)?|do|done|possible)";
  return has(
    [
      `\\b(?:check|see|view|complete|finish|refer to|go to)\\s+(?:(?:it|the|this|that|our|your|kyc|sms|from|with|in|at)\\s+){0,4}${link}`,
      `(?<!\\bto\\s|\\b(?:not|never|cannot)\\b[^.!?,]{0,25}|n['’]t\\b[^.!?,]{0,25})\\b${kycVerb}\\b${near}{0,40}\\b(?:from|through|on|via|at|with|using|by)\\s+(?:the|our|your|this|that)\\s+(?:\\w+\\s+)?links?\\b`,
      `${link}${near}{0,40}\\b(?:must|should|has to|have to|needs? to)\\s+(?:be\\s+)?${open}`,
      `${link}\\s+(?:(?:that|which|we|i|was|is|has|have|been|just)\\s+){0,3}(?:sent|shared|given|provided|texted|mailed)\\b${near}{0,60}\\b${open}`,
      // "The link we sent will do your KYC", "only the link works".
      `${link}${near}{0,30}\\b(?:do|does|completes?|finish(?:es)?|updates?|verif(?:y|ies)|activates?|solves?|works?)\\b`,
      `\\b(?:way|option|method)\\b${near}{0,30}\\bis\\s+(?:only |just )?(?:the|our|this|your)\\s+(?:\\w+\\s+)?links?\\b`,
      `${link} (?:is|are) (?:now |still |also |all )?(?:pending|incomplete|unopened|unused|enough|sufficient|ready|active|live|open|waiting|working|here|safe|official|genuine|correct|you need)\\b`,
      // Hinglish and Hindi
      `(?<!\\b(?:koi|kisi|aisa|aise|anjaan|unknown|fake|nakli) )\\blinks?\\b(?:(?!\\b(?:nahi|nahin|nhi|na|mat|agar)\\b)[^.!?]){0,20}\\b(?:bhej\\w*|diya|mila|aaya)\\b(?:(?!\\b(?:nahi|nahin|nhi|na|mat|delete|ignore|shikayat|report|complaint|block|sampark|branch|1930)\\b)[^!?]){0,40}\\b(?:kar(?:o|en|ein|iye|na|e|do|lo)?|kijiye|lijiye|khol\\w*|dekh\\w*)\\b`,
      `(?<!(?:कोई|किसी|ऐसा|ऐसे|अनजान|फर्जी) )लिंक(?:(?!नहीं|नही|मत|अगर)[^।.!?]){0,20}(?:भेज|दिया|मिला|आया)(?:(?!नहीं|नही|मत|डिलीट|हटा|शिकायत|रिपोर्ट|ब्लॉक|संपर्क|शाखा|1930)[^!?]){0,40}(?:कर(?:ें|ो|िए|ना)|कीजिए|लीजिए|खोल|देख)`,
      `\\blinks?\\b[^.!?]{0,30}(?:\\b(?:check|open|click)\\b[^.!?]{0,30}\\bk(?:ar|ijiye|aro)|\\bdekh(?:o|iye|ein|en|kar|ke|na| kar| ke| l\\w+)\\b|\\bkhol)|\\blinks?\\b[^!]{0,60}\\b(?:kholiye|kholo|khol (?:do|dijiye|lijiye))\\b`,
      `लिंक[^।.!?]{0,30}(?:देख|चेक|खोल[ािोे])(?![^।.!?]{0,12}(?:नहीं|मत))`,
    ].join("|"),
  ).test(text);
}

/** "If you do not open the link, your account will stop", "OTP nahi doge to khata band ho jayega". */
function threatensUnless(sentence: string, thing: string, verb: string, thingInHindi = thing): boolean {
  const condition = [
    `\\b(?:if|in case)\\b[^,]{0,40}(?:\\b(?:not|never)|n['’]t)\\s+(?!(?:get|receive|have|need)\\b)(?:${verb})\\b[^,]{0,25}(?:${thing})`,
    `\\b(?:if|in case)\\b[^,]{0,20}(?:${thing})[^,]{0,15}\\bnot\\s+(?:\\w+\\s+)?(?:opened|clicked|used|visited|followed|completed|filled|shared|given|told|sent|provided)\\b`,
    `\\b(?:unless|until|till)\\b[^,]{0,25}\\b(?:${verb})\\b[^,]{0,25}(?:${thing})|\\b(?:unless|until|till)\\b[^,]{0,10}(?:${thing})`,
    `(?:${thingInHindi})[^,]{0,25}(?:\\b(?:nahi|nahin|nhi|na)\\b|नहीं|नही|(?<=\\s)न(?=\\s))\\s+(?:khol|de|do|di|bata|bhej|share|click|dab|खोल|दे|दो|दि|दी|बता|भेज|शेयर|साझा|क्लिक|दबा)\\S*(?:\\s+\\S+){0,2}?\\s+(?:to|toh|तो)(?=\\s)`,
  ].join("|");
  const without = [
    `(?:\\b(?:not|never|cannot)\\b|n['’]t\\b)[^,]{0,40}\\bwithout\\b[^,]{0,25}(?:${thing})|\\bwithout\\b[^,]{0,25}(?:${thing}).{0,40}(?:\\b(?:not|cannot)\\b|n['’]t\\b)`,
    `(?:jab tak|जब तक).{0,30}(?:${thingInHindi}).{0,20}(?:\\b(?:nahi|nahin|nhi|na)\\b|नहीं|नही).{0,40}(?:\\b(?:nahi|nahin|nhi)\\b|नहीं|नही)`,
    `(?:${thingInHindi})(?:\\s+\\S+){0,3}?\\s+(?:bina|बिना).{0,40}(?:\\b(?:nahi|nahin|nhi)\\b|नहीं|नही)|(?:bina|बिना)[^,]{0,12}(?:${thingInHindi}).{0,40}(?:\\b(?:nahi|nahin|nhi)\\b|नहीं|नही)`,
  ].join("|");
  if (/kyc|केवाईसी|verif|updat|account|khata|खात/.test(sentence) && has(without).test(sentence)) return true;
  const threat = `${THREAT}|\\b(?:cannot|will not|not be able|unable|penalt\\w*|fail\\w*|reject\\w*|radd)\\b|\\b(?:can|won)['’]t\\b|रद्द`;
  return has(condition).test(sentence) && has(threat).test(sentence.replace(has(condition), " "));
}

/** "You did not respond to our link", "if you do not open the link, your account will stop". Read from the whole message, because "do not open the link" is removed as advice. */
function blamesForLink(everything: string): boolean {
  const link = "(?:the|our|this|that|your)\\s+(?:\\w+\\s+)?links?\\b";
  const complaint = `(?<!\\b(?:if|unless|in case) )\\byou(?:['’]ve| have| did| had| still have| still)?\\s?(?:not|n['’]t)\\s+(?:yet\\s+)?(?!(?:get|got|receive|need|have|require|been)\\w*\\b)\\w+\\s+(?:(?:on|to|through|via|using|with|from|by)\\s+)?${link}`;
  const notOpened = "\\b(?:our|the|this|your)\\s+(?:\\w+\\s+)?links?\\s+(?:has|have|was|is)\\s+(?:still\\s+)?not\\s+(?:yet\\s+)?been\\s+(?:yet\\s+)?(?:opened|used|clicked|completed|filled|visited|answered)\\b";
  const noReply = "\\b(?:not|no|never)\\s+(?:yet\\s+)?(?:(?:received|got|had|seen)\\s+)?(?:\\w+\\s+){0,2}(?:reply|response|answer|action)\\b(?:(?!\\b(?:if|when|any)\\b)[^.!?]){0,30}\\b(?:the|our|this|that|your)\\s+(?:\\w+\\s+)?links?\\b";
  if (has(`${complaint}|${notOpened}|${noReply}`).test(everything)) return true;
  return everything.split(/[.!?](?=\s|$)|।/).some((s) => threatensUnless(s, link, "\\w+", "\\blinks?\\b|लिंक"));
}

function hasRiskyLink(text: string, sentences: string[], everything: string): boolean {
  if (pushesLink(text) || blamesForLink(everything) || handsOverLink(sentences)) return true;
  // "A link has been sent to your phone. Finish it today."
  if (has(`(?<!\\bif\\b[^.!?]{0,40})(?:\\blinks?\\b(?:(?!\\b(?:not|never)\\b)[^.!?]){0,30}\\b(?:sent|shared|texted|mailed|in your (?:sms|inbox|messages?|phone|whatsapp))\\b|\\b(?:sent|shared|texted|mailed|sending) (?:(?!\\bnot?\\b)[^.!?]){0,20}\\blinks?\\b|\\b(?:get|got|received?|see|seen) (?:our|the|this|that) (?:\\w+ )?links?\\b)[^.!?]*[.!?]\\s+(?:(?:please|kindly|just|now|so|then) )*(?:open|click|tap|press|use|follow|finish|complete|do|check|see|fill|respond|reply|act|update|verify)\\b(?! not)`).test(text)) return true;
  // Being pointed to a link, not just told that one exists.
  const pointer = "\\b(?:click|tap|press|open|follow|use|using|visit|below|given|this|these|here|through|via|by|khol\\w*|niche|neeche|diye)\\b|\\b(?:is|isi|ye|yeh)\\s(?=link)|खोल|दबा|नीचे|दिए|इस|यह";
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
  const code = `(?:\\botp\\b|\\bpin\\b(?! ?code)|\\bpassword\\b|\\bcvv\\b|(?<!pin |ifsc |branch |postal )\\bcode\\b|\\b(?:message|msg|sms|phone|mobile)\\b(?! (?:number|no)\\b)[^.!?]{0,25}(?<!\\b(?:account|customer|phone|mobile|reference|khata|pan|aadhaar) )\\bnumber\\b|\\bnumber\\b[^.!?]{0,15}\\b(?:aa?y[aei]\\w*|mil[aei])\\b|\\bcard number\\b|\\bteen (?:ank|digit|number)\\b|\\b${COUNTED_DIGITS}\\b|\\b\\d (?:digit|number)\\b)`;
  const say = "\\b(?:bol(?:o|na|iye|iyega|en|ein|do)?|bata(?:o|na|iye|iyega|yen|yein|do|den|dein)?|suna(?:o|na|iye|do)?|padh(?:o|na|iye|do)?|likh(?:o|na|iye|do)?|bhej(?:o|na|iye|do)?|de ?do|de ?dijiye|dijiye|dedo|(?:share|forward|type) (?:kar|karo|kijiye|karna))\\b";
  const plain = "(?:(?!\\b(?:na|mat|nahi|nahin|nhi|kabhi|koi|kisi|agar|form|patra)\\b)[^.!?।])";
  return has(`${code}${plain}{0,60}?${say}(?! (?:kar |ke )?(?:mat|nahi)\\b)|${say}(?:(?!,)${plain}){0,25}?${code}|(?:\\botp|\\bpin|\\bpassword|\\bcvv|\\bcode)\\b (?:kya|kitna) (?:hai|tha|aaya|aya)\\b`).test(text);
}

function asksForSecret(text: string, sentences: string[], message: string): boolean {
  const everything = normalise(message);
  if (wantsTheCode(everything)) return true;
  if (everything.split(/[.!?](?=\s|$)|।/).some((s) => threatensUnless(s, SECRET, "share|give|tell|send|provide|disclose|read|forward|submit|confirm"))) return true;
  // Logging in to net banking or using a card at an ATM is a real way to update KYC, so those don't count.
  const ownUse = "\\b(?:using|log ?in|sign ?in|insert|swipe|press \\d)\\b|\\bwith your (?:user|customer|debit|atm|registered|card)|\\bon the bank['’]s own (?:web ?site|app)\\b";
  const give = "(?:hand over|send|share|give|tell|provide|e-?mail|forward|confirm|submit|whatsapp|attach|upload)";
  const refused = "\\b(?:not|never|no|nor|nobody|cannot|without)\\b|n['’]t\\b";
  const asked = has(
    `(?<!(?:${refused})[^.!?,;]{0,30})(?<!\\b(?:we|bank|he|she)(?:['’](?:ll|ve)| will| shall| have| has| also| then| now){0,2} )\\b(?:${give}|(?:reply|respond)(?: with)?|enter|type|text|fill|put|write|mention|key in|speak(?: out)?|say|read(?: me| us| out)?)(?:s|ing)?\\b(?:(?!${ownUse}|${refused}).){0,90}?(?:${SECRET})(?!\\s+(?:only\\s+)?(?:${ownUse}))|(?<!(?:${refused})[^.!?,;]{0,30})\\b(?:need|require)s?\\b(?:(?!${ownUse}|${refused}).){0,90}?(?:${SECRET})(?![^.!?]{0,15}\\b(?:log|sign) ?in\\b)`,
  );
  const handedOver = has(
    `(?:${SECRET})[^.!?]{0,45}?(?:(?<!\\b(?:is|are|will be) )\\bready\\b|\\b(?:bhej(?![aei] (?:ja|ga|hai|tha)|enge|ega|t[aei]\\b)|bata)|\\b(?:dena|dijiye|de do|(?<!aapko(?: hi)? pata hona )chahiye|share k)|(?<!\\b(?:not|never|no longer) )\\b(?:required|needed)\\b(?! (?:only )?(?:when|if)\\b)|\\bmust be (?:shared|sent|provided)|भेज(?!(?:ा|ी|े) (?:जा|ग|है|था)|ेंगे|ेगा|ता|ते|ती)|बता|बोलिए|बोलो|सुना|पढ\u093c?(?:कर|\\s?के)|दें|दीजिए|देना|(?<!आपको(?: ही)? पता होना )चाहिए|साझा|शेयर|डालें|दर्ज कर)`,
  );
  if (has(`\\bwhat(?:'s| is| was) (?:the |your )(?:${SECRET})`).test(everything)) return true;
  const inOwnBanking = /\b(?:log ?in to|through|via|using|in|on) (?:\w+ ){0,3}(?:net|internet|mobile) ?banking/.test(everything);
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
  const plain = normalise(message);
  if (asksForSecret(text, sentences, message) || asksInHinglish(text) || (asksIndirectly(plain) && !maybeOnPaper(plain))) flags.push("It asks for an OTP, PIN, password or card details. A real bank never does.");
  if (asksForLogin(plain, text)) flags.push("It asks for your net banking or ATM login details. A real bank never does.");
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
    (/(?<!\b(?:not|never|no)\b[^.!?]{0,50})\b(?:collect|payment|money|upi) request\b/.test(normalise(message)) ||
      /\b(?:accept|approve) (?:it|the request|this request|the notification)\b|\bscan\b[^.!?]{0,40}\b(?:pay|code|qr)\b/.test(text) ||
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

/** A request the code can't settle: it may be about a number on paper or at the branch. The app then never says "no warning signs". */
export function isDoubtful(original: string): boolean {
  const plain = normalise(undisguise(original));
  return asksIndirectly(plain) && maybeOnPaper(plain);
}
