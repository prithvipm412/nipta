/**
 * Finds a request for bank login details: "Submit your net banking details", "tell us your ATM details" (owner's rule, 25 Dec).
 * Using net banking or an ATM is a real way to update KYC, so "submit the form through internet banking" isn't one.
 * The bank's safety advice is taken out before this runs.
 */
const BANKING = "(?:(?:inter)?net|mobile|online|phone|e-?) ?-?banking";
const DETAILS = "(?:log ?-?in(?: (?:id|name|details?|credentials?|information|info|data))?|sign ?-?in (?:id|details?)|user ?-?(?:id|name)s?|customer id|credentials?|id|details?|information|info|data|password)";
/** "Net banking user ID", "ATM card details", "login credentials". */
const LOGIN = `(?:${BANKING}(?: account)? (?:user |login |access )?${DETAILS}|\\batm(?: card)? (?:details?|information|info|data|credentials?|log ?-?in)|\\b(?:bank(?:ing)? |account )?(?:log ?-?in|sign ?-?in) (?:id|name|details?|credentials?|information)|\\b(?:details?|credentials?|user id|log ?-?in|id) (?:of|for) (?:your |the )?(?:${BANKING}|atm(?: card)?)\\b)`;
const LOGIN_HI = `(?:${BANKING}|(?:नेट|इंटरनेट|मोबाइल|ऑनलाइन) ?-?बैंकिंग|\\batm(?: card)?|एटीएम(?: कार्ड)?|atm कार्ड) (?:ka |ki |ke |का |की |के )?(?:user ?-?(?:id|name)|log ?-?in(?: id)?|id|details?|jaa?nkari|vivaran|password|यूजर ?-?(?:आईडी|नेम|id)|लॉगिन(?: आईडी| id)?|आईडी|डिटेल\\S*|जानकारी|विवरण|पासवर्ड)`;
const REFUSES = "\\b(?:not|never|no|nor|nobody|cannot|without)\\b|n['’]t\\b";
const GIVE = "(?:share|send|give|tell|submit|provide|confirm|reply|respond|forward|e-?mail|whatsapp|text|sms|message|disclose|furnish|upload|attach|mention|state|supply|hand over|let (?:me|us) (?:have|know)|verify|write)";
/** "We will send you your user ID by post" is the bank's own doing. */
const BANK_DOES = "(?<!\\b(?:we|bank|he|she)(?:['’](?:ll|ve)| will| shall| have| has| also| then| now){0,2} )";
const REQUESTS = [
  `(?<!(?:${REFUSES})[^.!?,;]{0,40})${BANK_DOES}\\b${GIVE}\\b(?:(?!${REFUSES}|\\b(?:through|via|using|by|with|on|at|from)\\b)[^.!?;]){0,60}?${LOGIN}`,
  `(?<!(?:${REFUSES})[^.!?,;]{0,40})\\b(?:reply|respond|call|write)(?: (?:back|to (?:us|me|this \\w+)))? with (?:your |the )?(?:\\w+ ){0,3}?${LOGIN}`,
  `(?<!(?:${REFUSES})[^.!?,;]{0,40})\\b(?:we|i|officers?|staff|team|bank|kyc)(?: (?:will|shall|also|only|just))* (?:need|require|want|collect|ask for)s?\\b(?:(?!${REFUSES})[^.!?;]){0,40}?${LOGIN}`,
  `(?:your|the|full|complete) (?:\\w+ ){0,2}?${LOGIN} (?:is|are|will be) (?:also |still )?(?:needed|required|necessary|pending|missing|awaited)`,
  `\\bwhat(?:['’]s| is| are) your ${LOGIN}`,
];
const TELL_HI = "(?:bhej|bata|share|de(?:n|in|ijiye)?\\b(?! ?(?:nge|ga))|dijiye|likh|chahiye|jama|submit|confirm|भेज|बता|साझा|शेयर|दें(?!गे)|दीजिए|दे (?:दें|दो|दीजिए)|लिख|चाहिए|जमा|कन्फर्म)";
const REQUESTS_HI = `${LOGIN_HI}(?: (?:ko|को|bhi|भी|turant|तुरंत|jaldi|जल्दी|humein|hamein|mujhe|हमें|मुझे|yahan|यहाँ|और|aur|ya|या|sms|whatsapp|phone|par|se|पर|से|hamare|humare|hamari|officer|staff|team|हमारे|अधिकारी)){0,6} ${TELL_HI}`;
const REFUSES_HI = /\b(?:na|nahi|nahin|nhi|mat|kabhi|koi)\b|(?<=\s)(?:न|ना|मत|नहीं|नही|कभी|कोई)(?=\s|$)/;
/** "Log in with your user ID on the bank's own site." */
const OWN_USE = /\b(?:log ?in|sign ?in|logging in|enter|use|using)\b[^.!?;]*\b(?:bank['’]s own|own (?:web ?site|app)|official (?:web ?site|app))\b/;

export function asksForLogin(text: string): boolean {
  return text.split(/[.!?](?=\s|$)|।/).some((sentence) => {
    if (OWN_USE.test(sentence)) return false;
    if (REQUESTS.some((pattern) => new RegExp(pattern).test(sentence))) return true;
    const found = new RegExp(REQUESTS_HI).exec(sentence);
    return found !== null && !REFUSES_HI.test(sentence.slice(Math.max(0, found.index - 25), found.index + found[0].length + 12));
  });
}
