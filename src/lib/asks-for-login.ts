/**
 * Finds a request for bank login details: "Submit your net banking details", "tell us your ATM details" (owner's rule, 25 Dec).
 * What is handed over must be the login itself. "Submit the form to get your net banking user ID" and "submit the form through internet
 * banking" aren't requests for it.
 * It has to be asked for in the message as written and once the bank's safety advice is taken out: "do not share, send or give" is one refusal.
 */
const BANKING = "(?:(?:inter)?net|mobile|online|phone|e-?) ?-?banking";
const DETAILS = "(?:log ?-?in(?: (?:id|name|details?|credentials?|information|info|data))?|sign ?-?in (?:id|details?)|user ?-?(?:id|name)s?|customer id|credentials?|id|details?|information|info|data|password)";
/** "Net banking user ID", "ATM card details", "login credentials". */
const LOGIN = `(?:${BANKING}(?: account)? (?:user |login |access )?${DETAILS}|\\batm(?: card)? (?:details?|information|info|data|credentials?|log ?-?in)|\\b(?:bank(?:ing)? |account )?(?:log ?-?in|sign ?-?in) (?:id|name|details?|credentials?|information)|\\b(?:details?|credentials?|user id|log ?-?in|id) (?:of|for) (?:your |the )?(?:${BANKING}|atm(?: card)?)\\b)\\b(?! (?:(?:change|update|request|reset|activation|registration|application) )?(?:forms?|requests?|applications?|activation|registration|services?|facility)\\b)`;
const LOGIN_HI = `(?:${BANKING}|(?:नेट|इंटरनेट|मोबाइल|ऑनलाइन) ?-?बैंकिंग|\\batm(?: card)?|एटीएम(?: कार्ड)?|atm कार्ड) (?:ka |ki |ke |का |की |के )?(?:user ?-?(?:id|name)|log ?-?in(?: id)?|id|details?|jaa?nkari|vivaran|password|यूजर ?-?(?:आईडी|नेम|id)|लॉगिन(?: आईडी| id)?|आईडी|डिटेल\\S*|जानकारी|विवरण|पासवर्ड)`;
const NOT = "(?:\\b(?:not|never|no|nor|nobody|cannot|without)\\b|n['’]t\\b)";
const GIVE = "(?:share|send|give|tell|submit|provide|confirm|reply|respond|forward|e-?mail|whatsapp|text|sms|message|disclose|furnish|upload|attach|mention|state|supply|hand over|let (?:me|us) (?:have|know)|verify|write)";
/** Where the words stop being about what is handed over: "to get", "so that", "if", "before", "and collect", "for your new". */
const PURPOSE =
  "\\b(?:to (?!(?:us|me|him|her|them|our|my|the|this|bank|kyc|officers?|staff)\\b|\\+?\\d)|so\\b|if\\b|before\\b|after\\b|when\\b|once\\b|until\\b|till\\b|unless\\b|because\\b|where\\b|about\\b|regarding\\b|for (?:your|the|an?|new)\\b|(?:and|then|or) (?:we |you )?(?:will |can )?(?:get|receive|collect|obtain|change|reset|know|find|check|view|register|activate|create|choose|block|unlock)\\b)";
const HOW = "\\b(?:through|via|using|by|with|on|at|from)\\b";
/** "Send you your user ID" is the bank's own doing. */
const HANDS_OVER = new RegExp(`\\b${GIVE}\\b(?! you\\b)(?:(?!${NOT}|${HOW}|${PURPOSE})[^.!?;]){0,60}?${LOGIN}`, "y");
const BANK_DOES = /\b(?:we|bank|he|she|they|branch|staff|officers?|teams?)(?:['’](?:ll|ve)| will| shall| have| has| also| then| now){0,2} $/;

const LISTED = `(?:${GIVE}|reveal|post|enter|type|store|save|record|write down|read out)`;
const LIST = `(?:${LISTED}(?:,? (?:or|nor|and) |, ))*`;
const ASKS = "(?:ask|asks|asked|asking|tell|tells|telling|request|requests|requesting|urge|urges|urging) (?:(?:you|them|customers?|people|anyone) )?to (?:\\w+ (?:or|nor) )?";
/** "Do not share, send or give", "no employee will ever ask you to share". */
const REFUSED = new RegExp(`${NOT}[^.!?,;]{0,40}$|${NOT} (?:ever |please )?${LIST}$|${NOT}[^.!?,;]{0,80}\\b${ASKS}${LIST}$`);
/** "Any email that asks you to confirm". */
const QUOTED = new RegExp(
  `\\b((?:any|anyone|anybody|someone|somebody|those|people|fraudsters?|scammers?|callers|strangers?|fake|unknown|suspicious|(?:an?|the) (?:e-?mail|call|caller|message|sms|link|letter|website|person)|e-?mails|calls|messages|links|websites|letters)\\b[^.!?;]{0,60})\\b${ASKS}${LIST}$`,
);
const FROM_THE_BANK = /\b(?:we|our|us|this|official|genuine|real)\b/;
const WARNS = /\b(?:ignore|report|beware|avoid|delete|disconnect|hang up|fraud\w*|fake|scams?|scammers?|phishing|suspicious|not|never|careful|cautious|alert|refuse|inform|1930)\b|n['’]t\b/;
/** "Do not ignore", "is from us", "send them to our officer only". */
const TURNS_ROUND = /(?:\b(?:not|never)|n['’]t) (?:ignore|refuse|avoid|delete|disconnect|report)\b|\b(?:only|instead)\b|\b(?:is|are) (?:from |by )?(?:us|our|genuine|official|real|safe)\b|\b(?:send|share|give|submit|provide|mail|tell) (?:them|it|those|these|this|that)\b/;

/** A warning word alone never clears a request. Only a request that some call, email or stranger is said to make is left out. */
function isWarnedAgainst(sentence: string, before: string): boolean {
  const quoted = QUOTED.exec(before);
  return quoted !== null && !FROM_THE_BANK.test(quoted[1]) && WARNS.test(sentence) && !TURNS_ROUND.test(sentence);
}

function handsOver(sentence: string): boolean {
  return [...sentence.matchAll(new RegExp(`\\b${GIVE}\\b`, "g"))].some(({ index }) => {
    HANDS_OVER.lastIndex = index;
    if (!HANDS_OVER.test(sentence)) return false;
    const before = sentence.slice(0, index);
    return !REFUSED.test(before) && !BANK_DOES.test(before) && !isWarnedAgainst(sentence, before);
  });
}

const REQUESTS = [
  `(?<!${NOT}[^.!?,;]{0,40})\\b(?:reply|respond|call|write)(?: (?:back|to (?:us|me|this \\w+)))? with (?:your |the )?(?:\\w+ ){0,3}?${LOGIN}`,
  `(?<!${NOT}[^.!?,;]{0,40})\\b(?:we|i|officers?|staff|team|bank|kyc)(?: (?:will|shall|also|only|just))* (?:need|require|want|collect|ask for)s?\\b(?:(?!${NOT}|${PURPOSE})[^.!?;]){0,40}?${LOGIN}`,
  `(?:your|the|full|complete) (?:\\w+ ){0,2}?${LOGIN} (?:is|are|will be) (?:also |still )?(?:needed|required|necessary|pending|missing|awaited)(?! (?:to (?:log|sign|use|access|open)|for (?:logging|signing|using))\\b)`,
  `\\bwhat(?:['’]s| is| are) your ${LOGIN}`,
].map((pattern) => new RegExp(pattern));
const TELL_HI = "(?:bhej|bata|share|de(?:n|in|ijiye)?\\b(?! ?(?:nge|ga))|dijiye|likh|chahiye|jama|submit|confirm|भेज|बता|साझा|शेयर|दें(?!गे)|दीजिए|दे (?:दें|दो|दीजिए)|लिख|चाहिए|जमा|कन्फर्म)";
/** "Bhej di jayegi", "भेजेंगे", "bhejne ko kahe": what the bank will do, or what a stranger may ask. */
const NOT_ASKED_HI = "(?!(?:i|enge|ega)\\b|(?:ेंगे|ेगा|ी)(?=[\\s,]|$)| (?:di|denge|dega|kar(?:enge|ega)|ki ja\\w+|दी|देंगे|देगा|करेंगे|करेगा|की जा\\S+)(?=[\\s,]|$)|(?:ne|ने) (?:ko|ke liye|को|के लिए) (?:kahe|kahein|kahen|bole|bolein|कहे|कहें|बोले|बोलें)(?=[\\s,]|$))";
const REQUESTS_HI = new RegExp(
  `${LOGIN_HI}(?: (?:ko|को|bhi|भी|turant|तुरंत|jaldi|जल्दी|humein|hamein|mujhe|हमें|मुझे|yahan|यहाँ|और|aur|ya|या|sms|whatsapp|phone|par|se|पर|से|hamare|humare|hamari|officer|staff|team|हमारे|अधिकारी)){0,6} ${TELL_HI}${NOT_ASKED_HI}`,
);
const REFUSES_HI = /\b(?:na|nahi|nahin|nhi|mat|kabhi|koi)\b|(?<=\s)(?:न|ना|मत|नहीं|नही|कभी|कोई)(?=\s|$)/;
/** "Log in with your user ID on the bank's own site." */
const OWN_USE = /\b(?:log ?in|sign ?in|logging in|enter|use|using)\b[^.!?;]*\b(?:bank['’]s own|own (?:web ?site|app)|official (?:web ?site|app))\b/;

export function asksForLogin(message: string, withoutAdvice: string): boolean {
  return asksIn(message) && asksIn(withoutAdvice);
}

function asksIn(text: string): boolean {
  return text.split(/[.!?](?=\s|$)|।/).some((sentence) => {
    if (OWN_USE.test(sentence)) return false;
    if (handsOver(sentence) || REQUESTS.some((pattern) => pattern.test(sentence))) return true;
    const found = REQUESTS_HI.exec(sentence);
    return found !== null && !REFUSES_HI.test(sentence.slice(Math.max(0, found.index - 25), found.index + found[0].length + 12));
  });
}
