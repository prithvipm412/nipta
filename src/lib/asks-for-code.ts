/**
 * Finds a request for a code that is worded as advice: "Don't tell anyone else, only tell me."
 *
 * The words that matter are swapped for a few labels, the same ones in English, Hindi and Hinglish. So "don't tell others,
 * tell me" and "kisi aur ko mat batana, mujhe batana" both end in TELL + US, and one set of rules covers every wording.
 * The rules ask: is someone on the sender's side to be told, and is the code the thing to tell?
 */

const NOT_POSTAL = "(?!\\s*(?:code|:|-|no\\b|\\d))";
/** OTPs, PINs, passwords and card details, in lower case. */
export const SECRET = [
  `\\b(?:otp|cvv|mpin|passcodes?|passwords?|pin${NOT_POSTAL})\\b|\\bone[- ]time (?:password|code)|\\b(?:sms|verification|security|secret|access|confirmation|authori[sz]ation|activation) (?:code|number)|\\b\\w+[- ]digit (?:code|number)|\\b(?!10|ten|12|twelve)\\w+[- ]digit no\\b|\\b(?:code|numbers?|digits) (?:that )?(?:you (?:just |have )?(?:got|get|received|receive|see)|(?:was |we |i )?(?:just )?(?:sent|came|received|texted))|\\bcode\\b[^.!?]{0,15}\\b(?:aaya|aya|mila|aayega)|\\bcard(?:'s)? (?:expiry|expiration)|\\b16[- ]digit`,
  "(?<!pan |aadhaar |id |job |voter )\\bcard (?:k[aei] )?(?:numbers?|details|photo)",
  "\\b(?:debit|credit|atm) card(?=[^.!?]{0,20}(?:both sides|photo|picture|copy|front))|\\b(?:photos?|pictures?|cop(?:y|ies)) of[^.!?]{0,60}\\b(?:debit|credit|atm) card",
  // "Confirm what came on your handset", "the characters in the message".
  "\\bwhat(?:ever)? (?:(?:has|have|just) )*(?:come|came|arrived|appeared|appears|popped up|shows|is shown|you see|you got|you received) (?:up )?(?:on|to|in|by) (?:your |the )?(?:phone|handset|mobile|screen|sms|inbox|message)\\b|(?:message|sms|मैसेज|एसएमएस|संदेश) (?:mein|me|par|में|पर) (?:aa?ye|aa?ya|आए|आया) (?:hue |hua |हुए |हुआ )?(?:akshar|shabd|ank|number|अक्षर|शब्द|अंक|नंबर)",
  "\\b(?:number|digits|code)s? (?:on|at|behind|from) (?:the )?(?:back|front|rear|reverse)?(?: side)?(?: ?of)? ?(?:your|the) (?:debit |credit |atm )?card\\b|\\bcard ke (?:peeche|piche)|कार्ड के पीछे|(?:मोबाइल|फोन) पर आया (?:हुआ )?(?:नंबर|कोड|मैसेज)|(?<!पिन )कोड(?=[^।.!?]{0,12}(?:आया|मिला|आएगा))|(?:आया|मिला|आए) (?:हुआ )?कोड|अंकों? का (?:नंबर|कोड)|ओटीपी|पिन(?! ?कोड)|पासवर्ड|सीवीवी|(?<!पैन |आधार )कार्ड (?:का |की |के )?(?:नंबर|जानकारी|फोटो|फ़ोटो|विवरण)",
].join("|");
/** Any other code that isn't a postal or branch code. */
export const PLAIN_CODE = "(?<!\\b(?:pin|postal|area|ifsc|micr|swift|branch|bank|qr|bar|error|reference|customer) )\\bcode\\b|(?<!पिन |शाखा )कोड";

/** "Phone par 6 ank aaye hain", but not "the last 4 digits of your PAN" or "the 6 digits of your PIN code". */
export const COUNTED_DIGITS = "(?<!\\b(?:last|first|aakhri|akhri|antim|pehle|(?:pin code|aadhaar|pan|customer id)(?: number)? k[aei]) |(?:आखिरी|अंतिम|पहले|पिन कोड के|आधार के) )(?:[4-8]|char|chaar|paa?nch|chh?eh?|aath|चार|पाँच|पांच|छह|छः|छे|आठ) (?:ank(?:on|o)?|अंक(?:ों)?)(?: (?:ka|का) (?:number|code|नंबर|कोड))?";
/** "A number has come on your phone", "the number in that SMS", "a 6 digit message". */
const OTHER_NUMBER = "(?:reference|request|complaint|ticket|token|account|customer|application|tracking|docket|mobile|phone|free|helpline|registered|branch|card)";
/** "A number has been sent to your phone", "the SMS has a number", "number bheja hai", "message mein jo number hai". "Branch ka number" belongs to the branch. */
const PRIVATE = "(?:not|never) (?:be )?(?:know|known)|secret|private|confidential|hidden|gupt|gopniya|khufiya|गुप्त|गोपनीय|(?:kisi|kisi aur|kisi ko bhi) ?(?:ko)? (?:nahi|nahin|na|mat) (?:bata|de)\\w*|(?:किसी|किसी और) ?(?:को)? (?:भी )?(?:नहीं|नही|न|मत) (?:बता|दे)\\S*|(?:not|never|don['’]t|nobody|no one) (?:\\w+ )?(?:tells?|shares?|gives?|told|shared|given)";
const OWNED = `(?<!(?:${OTHER_NUMBER}|k[aei]|का|के|की|ग्राहक|खाता|खाते|मोबाइल|फोन|शाखा|संदर्भ|शिकायत|टोकन|रजिस्टर्ड|पंजीकृत) )`;
const SENT_NUMBER = [
  `${OWNED}numbers? (?:(?:has|have|was|is|just|been|being) ){1,4}(?:sent|texted|messaged|delivered)`,
  `${OWNED}number (?:(?:sms|message|msg|phone|mobile|whatsapp) (?:se|par|pe|mein|me) )?(?:bhej[aei]|ga?y[aei]|pahunch\\w*) (?:hai|hoga|tha|gaya)`,
  `${OWNED}number (?:mil|aa) ?(?:gaya|chuka)|${OWNED}नंबर (?:मिल|आ) ?(?:गया|चुका)`,
  // A number that is private: "this kind of number is secret", "yeh number kisi ko nahi batate".
  `${OWNED}numbers?(?= [^.!?।]{0,40}?(?:${PRIVATE}))|(?<=(?:${PRIVATE})(?: \\S+){0,3} )(?:numbers?|digits|figures)|(?:generated|created) (?:a|the|one) (?:number|code)(?= for you)`,
  `${OWNED}नंबर(?= [^.!?।]{0,40}?(?:${PRIVATE}))|(?<=(?:गुप्त|गोपनीय) )नंबर`,
  // "Number bataiye jo aaya hai", "the figures you got".
  `${OWNED}number(?= (?:\\S+ ){1,5}jo (?:aa?ya|mila|gaya))|${OWNED}नंबर(?= (?:\\S+ ){1,5}जो (?:आया|मिला|गया))|\\bfigures (?:that )?(?:you (?:just |have )?(?:got|get|received|see)|(?:just )?(?:came|sent|received|texted))`,
  `(?:phone|mobile|screen|sms|message|text) (?:(?:will|now|should|just) )*(?:has|have|shows?|contains?|carries|displays?) (?:a|the|one|some) (?:number|digits)`,
  `(?:sms|message|msg) (?:mein|me|par|pe) (?:ek |jo |woh |wo )number`,
  `${OWNED}नंबर (?:(?:एसएमएस|sms|मैसेज|संदेश|फोन|मोबाइल) (?:से|पर|में) )?(?:भेजा|गया|पहुँचा|पहुंचा) (?:है|होगा|था|गया)`,
  `(?:एसएमएस|sms|मैसेज|संदेश) (?:में|पर) (?:एक |जो |वह |वो )नंबर`,
].join("|");
const NUMBER_THAT_CAME = `(?<!${OTHER_NUMBER} )numbers? (?:(?:has|have|just|will) )*(?:come|came|reached|arrived|appeared|popped up)|(?<!${OTHER_NUMBER} )numbers? (?:in|inside|on) (?:the|your|that|this) (?:sms|text|message|inbox|screen)|(?:four|five|six|eight|[4-8])[- ]digit (?:message|sms|text)|(?:sent|sending|texted) (?:you )?(?:a|an|the|one) number(?! of)|(?:message|msg|sms)(?: \\S+){0,3}? (?<!${OTHER_NUMBER} )number(?! (?:badal|badl|band|par|pe)|\\w)|(?:message|sms|text) with (?:a |the )?(?:(?:four|five|six|eight|[4-8]) )?(?:numbers?|digits)|${SENT_NUMBER}`;

const LETTER = "[\\p{L}\\p{M}\\p{N}]";
const words = (list: string) => new RegExp(`(?<!${LETTER})(?:${list})(?!${LETTER})`, "gu");

const STAFF = "officers?|executives?|agents?|staff|teams?|desk|departments?|dept|managers?|representatives?|employees?|officials?|colleagues?|engineers?|cell|head office|customer care";
const STAFF_HI = "officers?|afsar|adhikari|staff|teams?|karmchari|agents?|managers?|executives?|pratinidhi|अधिकारी|अधिकारियों|कर्मचारी|कर्मचारियों|ऑफिसर|अफसर|टीम|एजेंट|मैनेजर|स्टाफ|प्रतिनिधि";
/** Words that can't be part of a name for the staff, so "the form to our staff" isn't one. */
const NOT_A_TITLE = "(?!(?:to|with|of|and|or|for|from|by|in|at|on|our|the|your|is|are|was|were|will|not|never|who|that|if|but|only|an?|ko|se|na|mat|nahi|ne|को|से|न|ना|मत|नहीं|ने) )";

/** Swapped in this order. The text is in lower case, so a word in capitals is always a label. */
const LABELS: [label: string, pattern: RegExp][] = (
  [
    // "Dariye mat" (don't be afraid) and "no harm in" don't refuse anything, and nor does the "na" in "bata do na".
    ["", "(?:ghabra\\w*|dar(?:o|iye|na|en|ein)|chinta|fikr|der|deri|घबरा\\S*|डर\\S*|चिंता|फिक्र|देर|देरी) (?:mat|na|nahi|मत|न|ना|नहीं)(?: (?:kar\\w*|kij\\w*|कर\\S*|कीजिए))?|(?:mat|na|मत|न|ना) (?:ghabra\\w*|dar(?:o|iye|na)|घबरा\\S*|डर\\S*)"],
    ["", "(?:there is |there['’]s )?no (?:harm|problem|risk|danger) in|nothing wrong in|not (?:wrong|risky|dangerous|unsafe|illegal) to|koi (?:dikkat|khatra|problem|nuksan) nahi|कोई (?:दिक्कत|खतरा|नुकसान) (?:नहीं|नही)"],
    ["", "(?<=(?:do|dijiye|iye|ao|hai|hain|दो|दीजिए|इए|ओ|है|हैं) )(?:na|न|ना)(?=\\s*(?:[,.!?।]|$))"],
    // "Padh kar sunaiye", "dekhkar bataiye", "ek ek karke boliye": how to say it, not what.
    ["", "(?:padh|dekh|sun|khol|nikal|check|open|likh|note|copy|पढ|देख|सुन|खोल|निकाल|चेक|लिख) ?(?:kar ?ke|kar|ke|कर ?के|कर|के)(?= )|ek[- ]ek (?:kar ?ke|kar)|एक[- ]एक (?:कर ?के|कर)"],
    ["now", "at once|right away|straight away|only once|just once|once only|(?:on|over|in) (?:this|the|a) (?:call|phone|line)"],
    ["CODE", `${SECRET}|${PLAIN_CODE}|(?<!last |first )(?:four|five|six|eight|[4-8])[- ](?:digits|numbers|figures)(?! of)|(?:received|got|get) (?:a|the|one) number|\\bnumber (?:aa?y[aei]|mil[aei])\\w*|नंबर (?:आया|आएगा|मिला)|${COUNTED_DIGITS}|${NUMBER_THAT_CAME}`],
    // Whether these mean the code depends on what was named last, so they are settled in resolve().
    ["NUMBER", "(?<!\\b(?:to|on|at) )(?:woh|wo|vo|us|usi|wahi|yahi|yeh|ye|is|isi|that|this|the|the same|these|those|वह|वो|उस|उसी|वही|यही|यह|इस|इसी) (?:numbers?|digits|ank|नंबर|अंक)(?: (?:ko|को))?(?! (?:par|pe|of|पर))|(?:kya|kaun ?sa|क्या|कौन ?सा) (?:number|ank|नंबर|अंक)|(?<=^\\s*(?:(?:jaldi|zara|jara|please|kripya|ab|abhi|bas|जल्दी|ज़रा|जरा|कृपया|अब|अभी|बस) )?)(?:number|नंबर)(?= (?:bata|bol|padh|sun|likh|bhej|de|dij|बता|बोल|पढ|सुन|लिख|भेज|दे|दी))"],
    ["PRONOUN", "usi? ?ko|उस(?:ी)? ?को|(?<!\\b(?:to|by|for|of|from) )them"],
    ["EXCEPT", "except(?:ing)?|other than|apart from|aside from|besides|excluding|(?<=(?:any ?(?:one|body)|no ?(?:one|body)|none|person)(?: else)? )but|alawa|alava|ilawa|siwa\\w*|siva\\w*|chh?o[dr] ?(?:kar|ke)|अलावा|सिवा\\S*|छोड ?(?:कर|के)"],
    ["branch", "(?:your |the |our |home |any )?branch (?:staff|managers?|officers?|office|team|officials?)"],
    ["PLACE", "(?:at|in|to) (?:the|your|any|our|home|nearest)(?: \\w+)? (?:branch|counter|office)|branch (?:mein|me|ko|par|jakar)|शाखा (?:में|को|पर|जाकर)"],
    ["GIVE", "(?:is|are) (?:only |just |meant )?for(?= (?:me|us|our|bank|the bank)\\b)"],
    ["OFFICER", `(?:(?:to|with|by|from|for) )?(?:(?:our|the|my|an?|any|this|that|bank|kyc|bank['’]s) )(?:${NOT_A_TITLE}[a-z'’-]+ ){0,3}?(?:${STAFF})(?! (?:ko|se|ke|ki))`],
    ["OFFICER", `(?:(?:hamar[aei]|humar[aei]|bank|kyc|apne|kisi|us|is|हमार[ेीा]|बैंक|केवाईसी|अपने|उस|इस) (?:(?:ke|ki|ka|wale|wali|के|की|का|वाले) )?(?:${NOT_A_TITLE}\\S+ ){0,2}?)?(?:${STAFF_HI}) (?:ko|se|ke|ki|को|से|के|की)`],
    ["OFFICER", "(?<=(?:to|with|EXCEPT) )(?:the|your|our) bank(?! account)"],
    ["OFFICER", "(?:(?:to|with|by|for) )?(?:our|bank|kyc) (?:people|persons?|side)"],
    ["OFFICER", "(?:bank|बैंक) (?:(?:wal\\w+|वाल\\S+) (?:ko|se|को|से)|ko|को)"],
    ["US", "(?:to|on|at) (?:this|my|our|the (?:same|following|given)) (?:number|no|whatsapp|e-?mail|id|chat|phone)(?: number)?|(?:is|iss|isi|mere|hamare|humare|इस|इसी|मेरे|हमारे) (?:number|whatsapp|no|phone|नंबर|फोन|व्हाट्स\\S+) (?:par|pe|पर)"],
    ["THEM", "(?:to |with |by )?(?:him|her)|(?:to|with|by) them|unhe|unhein|unko|उन्हें|उनको"],
    ["US", "(?:to |with |by |from |for )?(?:me|us|myself)|mujhe|mujhko|mujh ?ko|mujhse|(?:hum|ham)(?:e|ein|en|ko|se)|(?:mere|hamare|humare)(?= (?:ko|EXCEPT))|मुझे|मुझको|मुझसे|हमें|हमे|हमको|हमसे|(?:मेरे|हमारे)(?= (?:को|EXCEPT))"],
    // "It hasn't expired" is finished, so its "not" doesn't cancel a request that follows.
    ["NOT |", "(?:nahi|nahin|nhi|नहीं|नही) (?:hu[aei]|aa?y[aei]|mil[aei]|ga?y[aei]|kiy[ae]|हुआ|हुई|हुए|आया|आई|आए|मिला|मिली|गया|गई|किया)(?: (?:hai|hain|tha|है|हैं|था))?"],
    ["NOT", "not|never|no|nobody|none|nor|neither|cannot|without|avoid|refuse|stop|wrong|unsafe|dangerous|risky|illegal|prohibited|\\w+n['’]t|dont|doesnt|didnt|shouldnt|cant|wont|mat|na|nahi|nahin|nhi|mana|bina|galat|मत|न|ना|नहीं|नही|मना|बिना|गलत"],
    ["TOLD", "told|given|shared|sent|disclosed|revealed|known|know|knows|hear|jaan\\w*|pata chal\\w*|जान\\S*"],
    // "Share kar dijiye" is one verb.
    ["BOLO", "(?:share|forward|type|send|sms|whatsapp|tell|reply|message|note|confirm) (?:kar\\w*|kij\\w*)(?: ?(?:do|dena|dijiye|dijiyega|den|dein|de|lo|lijiye))?"],
    ["TELL IT", "read(?:ing)? (?:it |them |that |this )?(?:out|aloud|back)"],
    ["TELL", "tell(?:ing)?|say(?:ing)?|read(?:ing)?|dictate|repeat|spell(?: out)?"],
    ["GIVE", "giv(?:e|ing)|shar(?:e|ing)|send(?:ing)?|forward(?:ing)?|provid(?:e|ing)|disclos(?:e|ing)|reveal(?:ing)?|pass(?:ing)?|hand(?:ing)?(?: over)?|show(?:ing)?|type|let(?= (?:US|THEM|OFFICER) (?:have|see|know|hear))"],
    ["CONTACT", "text|whatsapp|e-?mail|message|write|reply|respond|speak|call"],
    [
      "BOLO",
      "(?:bata|batla|suna|dikha|likhwa|likhva|padhwa|बतला|लिखवा|पढवा|भेज|बता|सुना|दिखा)(?:ne k[ai] (?:kasht|kripa|takleef|mehar\\w*) ?(?:kar\\w*|kij\\w*)|ने (?:का|की) (?:कष्ट|कृपा|तकलीफ) ?(?:कर\\S*|कीजिए)|o|na|iye|iyega|yen|yein|ye|ओ|ना|इए|इये|इएगा|एँ|एं|ये|ें|िए|ो)?(?: ?(?:do|dena|dijiye|den|dein|de|sakte|sakti|दो|दें|देना|दीजिए|दीजिये|दे|सकते|सकती))?|(?:bol|bhej|padh|likh|kah|बोल|पढ|लिख|कह)(?:o|na|iye|iyega|en|ein|kar|ke|ो|ना|िए|िये|ें|कर|के)?(?: ?(?:do|dena|dijiye|dijiyega|den|dein|de|दो|दें|देना|दीजिए|दे|sakte|sakti|सकते|सकती))?(?! ?(?:rah|रह))|(?:साझा|शेयर|फॉरवर्ड|टाइप|व्हाट्स\\S+|मैसेज|कन्फर्म) (?:कर\\S*|कीजिए|कीजिये)(?: ?(?:दो|दें|देना|दीजिए))?|de ?(?:do|dena|dijiye|den|dein|de|sakte|sakti)?|dena|dijiye|dijie|dijiyega|den|dein|(?:दे (?:दो|दें|देना|दीजिए|दे|सकते|सकती))|दे|दें|देना|दीजिए|दीजिये|दीजिएगा|दो(?=\\s*(?:[,.!?।]|$))",
    ],
    ["ASK", "ask(?:s|ed|ing)?|request(?:s|ed|ing)?|demand(?:s|ed|ing)?|claim\\w*|pretend\\w*|posing|trick\\w*|maang\\w*|mang(?:e|ta|te|ti|na|ne)|puch\\w*|pooch\\w*|माँग\\S*|मांग\\S*|पूछ\\S*"],
    ["NEED", "needs?|requires?|wants?|wanted|collects?|takes?|notes?(?: down)?|enters?|checks?|verify|verifies|uses?|chahiye|chahie|चाहिए|चाहिये"],
    ["WE", "i|we|i['’](?:m|ll|ve)|we['’](?:re|ll|ve)|he|she|hum|ham|main|हम|मैं"],
    ["IF COMES", "(?:aate|milte|aane|milne|आते|मिलते|आने|मिलने) (?:hi|par|pe|ke baad|ही|पर|के बाद)"],
    ["IF", "if|in case|when|whenever|once|as soon as|after|the moment|unless|until|whether|agar|yadi|jab|अगर|यदि|जब|(?<=(?:ho|hai|hain|gaya|gayi|hua|aaye|kare|karein|maange|mange|puchhe|puche|hoga|हो|है|हैं|गया|गई|हुआ|आए|करे|माँगे|मांगे|पूछे) )(?:to|toh|तो)"],
    ["IF", "(?<=[^\\s,;.!?।] )(?:to|toh|तो)(?= (?:US|THEM|OFFICER|turant|jaldi|तुरंत|जल्दी))"],
    ["POST", "(?:by |in the )?(?:post|courier|mail)(?: se)?|posted|couriered|separate (?:letter|envelope|cover)|envelopes?|lifaf\\w*|डाक|कूरियर|लिफाफ\\S*"],
    ["COMES", "come|comes|came|coming|arrives?|arrived|reach(?:es|ed)?|appears?|lands?|shows? up|gets?|got|receives?|received|does|aa? ?(?:gaya|jaye|jaaye)|aa?ya|aa?ye|aa?yega|mil[aei]|milega|mil ?(?:gaya|jaye)|आ (?:गया|जाए)|आया|आए|आएगा|मिला|मिले|मिलेगा"],
    ["THING", "forms?|letters?|declarations?|documents?|cop(?:y|ies)|photos?|cards?|links?|address|signature|statement|cheque|passbook|number|details|name|papers?|patra|kaga[zj]\\w*|dastave\\w*|pata|naam|khabar|soochna|suchna|jaa?nkari|dikkat|problem|samasya|pareshani|फॉर्म|पत्र|कागज\\S*|दस्तावेज\\S*|पता|नाम|कार्ड|नंबर|खबर|सूचना|जानकारी|दिक्कत|समस्या|परेशानी|लिंक"],
    ["ONLY", "only|just|sirf|bas|keval|सिर्फ|केवल|बस"],
    ["IT", "it|this|that|them|those|these|one|woh|wo|vo|ise|isko|ise|yeh|ye|wahi|वह|वो|उसे|इसे|इसको|यह|ये|वही"],
  ] as [string, string][]
).map(([label, list]) => [label, words(list)]);

/** Words that change nothing: "please tell me now" is "TELL US". */
const FILLER = words(
  "please|pls|plz|kindly|zara|jara|yahan|yaha|yahin|idhar|poora|pura|sahi|line|hoon|main|ज़रा|जरा|यहाँ|यहां|इधर|पूरा|सही|now|immediately|quickly|quick|fast|soon|directly|first|then|also|too|again|out|aloud|loudly|slowly|clearly|sir|madam|dear|ok|okay|yes|go ahead|you|can|may|must|should|will|have to|need to|the|here|over|on|by|call|phone|have|see|know|hear|safely|kripya|kripaya|to|toh|तो|jaldi|se|turant|abhi|ab|phir|fir|aap|ji|haan|hi|bhi|(?:\\S+ )?ke liye|par|padega|padegi|hoga|hai|hain|ho|कृपया|जल्दी|से|तुरंत|अभी|अब|फिर|आप|जी|हाँ|ही|भी|(?:\\S+ )?के लिए|पर|पडेगा|होगा|है|हैं|हो|instead|in (?:IT |the |our )?chat|kar(?:o|iye|na|do|dijiye)|kijiye|करो|करें|कीजिए|करना",
);

/** How or why to say it, in front of a Hindi or Hinglish "bata dijiye": "dhyan se", "ek baar", "record ke liye", "kya aap". It hides a request but doesn't change it. */
const PADDING = words(
  "(?:(?!(?:CODE|IT|NOT|IF|US|THEM|OFFICER|PLACE|EXCEPT|ASK|ke|के) )\\S+ ){1,6}(?:ke liye|ke vaaste|ke waste|के लिए|के वास्ते)|(?:dhyan|dhyaan|aaram|araam|theek|thik|sahi|dheere|dhire|jaldi|saaf|ध्यान|आराम|ठीक|सही|धीरे|जल्दी|साफ)(?: (?:dheere|dhire|saaf|धीरे|साफ))? ?(?:se|से)|(?:dheere dheere|saaf saaf|धीरे धीरे|साफ साफ)|(?:ek|bas ek|एक|बस एक) (?:baar|bar|बार)|kya|क्या|aapke paas|आपके पास|aaiye|chaliye|चलिए",
);

const SIDE = "(?:US|THEM|OFFICER)";
const CLAUSE_END = /[,;:()|–—]| - |(?<![\p{L}\p{M}])(?:and|but|so|because|however|otherwise|as|lekin|magar|isliye|kyunki|warna|varna|taaki|taki|लेकिन|मगर|इसलिए|क्योंकि|वरना|ताकि)(?![\p{L}\p{M}])|(?<!kisi )(?<![\p{L}])aur(?![\p{L}])|(?<!किसी )(?<![\p{L}\p{M}])और(?![\p{L}\p{M}])/u;

type Sentence = { text: string; clauses: string[]; question: boolean };

const PEOPLE = /OFFICER|\b(?:parents?|child(?:ren)?|family|friends?|relatives?|elders?|callers?|customers?|(?:any|some|every) ?(?:one|body)|people|strangers?|fraudsters?|scammers?|husband|wife|kisi|koi|log(?:on)?)\b|किसी|कोई|लोग|परिवार/;
/** "That number" is the code if a code was the last thing named: "OTP hai. Woh number dijiye", but not "OTP registered number par aata hai. Woh number badla ho to…". */
function resolve(text: string, earlier: Sentence[]): string {
  return text.replace(/NUMBER|PRONOUN/g, (word, at: number) => {
    const before = [text.slice(0, at), ...earlier.map((s) => s.text).reverse()];
    const named = before.map((place) => place.match(/CODE|THING/g)?.at(-1)).find(Boolean);
    if (named === "CODE" && (word === "NUMBER" || !before.some((place) => PEOPLE.test(place)))) return "IT";
    return word === "NUMBER" ? "THING" : "THEM";
  });
}

function read(sentence: string, earlier: Sentence[]): Sentence {
  let text = sentence;
  for (const [name, pattern] of LABELS) text = text.replace(pattern, ` ${name} `).replace(/\s+/g, " ");
  // "OTP, PIN or password" is one thing.
  text = text.replace(/CODE(?:(?: ?[,/]| and| or| aur| ya| और| या)+ (?:(?:your|the|any|aapka) )?CODE)+/g, "CODE");
  text = resolve(text, earlier);
  return { text, clauses: text.split(CLAUSE_END).map((clause) => clause.replace(/[^\p{L}\p{M}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim()), question: sentence.includes("?") };
}

const bare = (text: string) => text.replace(/\s+/g, " ").replace(FILLER, " ").replace(/\s+/g, " ").trim();
const has = (text: string, pattern: string) => new RegExp(pattern).test(text);

/** "Tell me when it comes" is about the code. "Tell us if the number has changed" and "once you receive the card" aren't. */
const isCodeArriving = (condition: string) => /COMES/.test(condition) && !/NOT|POST|THING|TOLD/.test(condition) && (/CODE|IT/.test(condition) || bare(condition.replace(/IF|COMES/g, " ")) === "");

function isRequest({ text, clauses, question }: Sentence, earlier: Sentence[]): boolean {
  const previous = earlier.at(-1);
  /** What "it" or nothing at all refers to: the last thing named, here or in the two sentences before. */
  const refersToCode = (before: string, isIt: boolean) => {
    for (const place of [before, ...earlier.map((s) => s.text).reverse()]) {
      const named = place.match(/CODE|THING/g);
      if (named) return isIt ? named.at(-1) === "CODE" : named.includes("CODE");
    }
    return /CODE/.test(text);
  };
  const officerNamed = (before: string) => /OFFICER/.test(before) || earlier.some((s) => /OFFICER/.test(s.text));
  const byPost = /POST/.test(text) || (previous !== undefined && /POST/.test(previous.text));

  // "Never tell anyone except our officer", "other than me, no one should know it", "share it only with us".
  const aboutTelling = /TELL|GIVE|BOLO|TOLD|ASK|COMES|CONTACT|\b(?:have|see|use|stay|remain|do)\b|दो/.test(text);
  if (aboutTelling && refersToCode(text, false)) {
    if (has(text, `EXCEPT (?:to |with |for |by )?(?!(?:you|your|yourself|when|IF|at|in|on|for|during|through|by|via|PLACE)\\b|(?:\\S+ ){0,3}(?:card ?holder|holder|customer|owner)s?\\b)\\S|(?:US|OFFICER)(?: ko| ke| को| के)? EXCEPT`)) return true;
    if (has(text, `ONLY (?:to |with )?(?:US|OFFICER)(?! (?:can|will|may|should|must|is|are|has|have)\\b)|ONLY OFFICER(?: \\S+){0,5} TOLD|(?:WE|US|OFFICER) (?:is|are|am)(?: the)? ONLY(?: \\S+){0,6} CODE|(?:between|you and|between you and) (?:US|OFFICER)|who (?:is|are) NOT(?: \\S+){0,2} (?:US|OFFICER)`)) return true;
  }
  // "Nobody shares such a number, but our KYC officer can be told."
  if (/(?:OFFICER|US) (?:can|may|could|should) be TOLD/.test(text) && refersToCode(text, false)) return true;
  // "Six digits have come to your phone. What are they?" "May I know it?" "Could you help me with those?"
  const politely = text.match(/^(.*?)\b(?:what (?:is|was|are|were) (?:IT|they)|what (?:COMES|do|did) (?:IT|they) TELL|(?:may|can|could|shall) WE (?:have|see|take|note|TOLD|COMES|NEED)(?: (?:please|the|that|your|those|down))* (?:IT|CODE)|help US(?: out)? with (?:the |your )?(?:IT|CODE))\b(?!.*PLACE)/);
  if (politely && !/NOT|IF/.test(politely[0]) && (/CODE$/.test(politely[0]) || refersToCode(politely[1], true))) return true;
  if (/\bwhat(?:['’]s| is| was) (?:the |your )CODE(?=[ ,]*(?:\?|$|please|sir|madam|now|you\b))/.test(text)) return true;
  if (!question && /\b(?:waiting for|awaiting) (?:your |the )?CODE/.test(text) && !/NOT|IF|\byou are\b/.test(text)) return true;
  // "OTP doge tabhi KYC hoga": only if you give it.
  if (/CODE(?: (?!NOT|kisi|किसी)\S+){0,2} (?:doge|denge|bata\S*ge|bhejo?e?n?ge|दोगे|देंगे|बता\S*गे|भेज\S*गे)(?: \S+)? (?:tabhi|tab hi|तभी|तब ही)/.test(text)) return true;
  // "I'm not asking for your PIN, only the OTP."
  if (has(text, "NOT(?: \\S+){0,3} (?:ASK|NEED).*(?:ONLY|\\bbut)(?: (?!NOT)\\S+){0,4} CODE")) return true;

  return clauses.some((clause, position) => {
    // "Please OTP, sir."
    if (bare(clause) === "CODE" && /(?:^| )(?:please|pls|plz|kripya|jaldi|turant|कृपया|जल्दी|तुरंत)(?: |$)/.test(clause)) return true;
    const soFar = clauses.slice(0, position).join(" ");
    const conditions = clauses.slice(0, position).flatMap((earlierClause) => earlierClause.match(/IF(?! you (?:NEED|wish|would like)).*/) ?? []);
    const settled = conditions.every(isCodeArriving);
    const asked = previous?.question ? /CODE/.test(previous.text) && !/NOT/.test(previous.text) : true;
    /** Nothing is named as the thing to tell, so it's the code unless we were just talking about something else. */
    const meansCode = (upTo: string) => settled && asked && refersToCode(upTo, false);

    // "We need it to finish your KYC", "our officer will collect it".
    const need = clause.match(/^(.*?)(?:WE|US|OFFICER)(?: (?!NOT)\S+){0,3}? NEED(?: (?:for|to|have|TOLD|your|the|last))*? (CODE|IT)/);
    if (need && !/NOT|ASK/.test(need[0]) && (need[2] === "CODE" || refersToCode(soFar + need[1], true))) return true;

    // "Yahi number humein chahiye."
    const needInHindi = clause.match(/^(.*?)(CODE|IT)(?: ONLY)? (?:US|WE|OFFICER)(?: ONLY)? NEED(?! NOT)|^(.*?)(CODE|IT)(?: ONLY)? NEED(?: ONLY)? (?:US|OFFICER)$/);
    if (needInHindi && !/NOT|IF|ASK/.test(needInHindi[0]) && ((needInHindi[2] ?? needInHindi[4]) === "CODE" || refersToCode(soFar + (needInHindi[1] ?? needInHindi[3]), true))) return true;

    // "Whisper it to me." Whatever the verb, "it" goes to them.
    const handing = clause.match(new RegExp(`^(.*?)(\\S+) IT(?: ONLY)? ${SIDE}(?!.*PLACE)`));
    if (handing && !/NOT|IF|ASK/.test(handing[1]) && !/^(?:report|complain|inform|explain|return|bring|show|take|is|was|NOT|ASK)/.test(handing[2]) && settled && refersToCode(soFar + handing[1], true)) return true;

    // Each "tell" has its own words before and after it, so "kisi ko mat batana mujhe batana" is two separate things.
    const parts = clause.split(/ ?(TELL|GIVE|CONTACT|BOLO) ?/);
    for (let i = 1; i < parts.length; i += 2) {
      const [verb, after] = [parts[i], parts[i + 1]];
      const ahead = verb === "BOLO" ? ` ${parts[i - 1]} `.replace(PADDING, " ").replace(/\s+/g, " ").trim() : parts[i - 1];
      const upTo = `${soFar} ${parts.slice(0, i).join(" ")}`;

      if (verb === "BOLO") {
        // "Dekh kar batayein ki lifafa khula to nahi" asks about the envelope.
        if (/NOT(?: (?!ASK|NEED|COMES)\S+)?$/.test(bare(ahead)) || /^(?:NOT|ki|कि|IF|kab|kahan|kaise|कब|कहाँ|कैसे)(?: |$)/.test(after)) continue;
        const [object, between] = has(ahead, SIDE) ? [ahead.slice(0, ahead.search(/US|THEM|OFFICER/)), ahead.replace(/^.*(?:US|THEM|OFFICER)/, "")] : [ahead, null];
        const toUs = between !== null || /^(?:US|OFFICER)$/.test(bare(after));
        const named = `${object} ${between ?? ""}`;
        if (/THEM/.test(ahead) && !officerNamed(upTo)) continue;
        if (/THING|PLACE/.test(named)) continue;
        if (/CODE/.test(named)) {
          if (bare(ahead) === "CODE" && bare(after.replace(/^(?:jo|जो) COMES(?: \S+)?$/, " ")) === "") return true;
          if (toUs && (!/IF/.test(named) || isCodeArriving(named))) return true;
          continue;
        }
        const other = bare(object.replace(/ONLY|IT/g, " "));
        if (bare((between ?? "").replace(/ONLY|IT/g, " ")) !== "") continue;
        if (/IF/.test(other)) {
          if (isCodeArriving(other) && !byPost && refersToCode(upTo, false)) return true;
        } else if ((other === "" || (toUs && other.split(" ").length <= 2)) && meansCode(upTo)) return true;
        continue;
      }

      // English. "Anyone who asks you to tell them" reports what frauds do.
      if (/NOT/.test(ahead) || (/ASK/.test(ahead) && !/WE/.test(ahead))) continue;
      const told = after.match(new RegExp(`^(.*?)(${SIDE})(.*)$`));
      if (!told) {
        // "Go ahead, share it now." Nothing else may be said.
        const words = bare(`${ahead.replace(/WE(?: (?:ONLY|do))* NEED you to/, " ")} ${after.replace(/(CODE|IT) (?:on|in|from) (?:your|the) (?:phone|mobile|screen|sms|text|message|inbox)(?= |$)/, "$1").replace(/^with (?=IT|(?:the |your )?CODE)/, "")}`.replace(/ONLY|WE/g, " "));
        if (words.replace(/^IT (?=CODE$)/, "") === "CODE") return true;
        if ((verb === "CONTACT" ? words === "IT" : words === "" || words === "IT") && meansCode(upTo)) return true;
        continue;
      }
      const [, between, who, rest] = told;
      if (who === "THEM" && !officerNamed(upTo)) continue;
      if (/\bNOT\b/.test(rest) || /IF/.test(between)) continue;
      if (/CODE/.test(between)) return true;
      const extra = bare(between.replace(/ONLY|IT/g, " "));
      if (extra !== "") continue;
      if (/IT/.test(between)) {
        if (!/PLACE/.test(rest) && refersToCode(upTo, true)) return true;
        continue;
      }
      if (/^ (?:(?:your|the|this|that|my|last|IT) ){0,3}CODE/.test(rest)) return true;
      // "Would you mind telling me what it is?"
      if (/^ ?what (?:IT|they) (?:is|are|was|were|TELL|says?)$/.test(rest.trim()) && refersToCode(upTo, true)) return true;
      if (/PLACE|THING/.test(rest)) continue;
      const later = bare(rest);
      // "Kindly let me have it."
      if (later === "IT" && settled && refersToCode(upTo, true)) return true;
      if (/^IF/.test(later)) {
        if (isCodeArriving(later) && !byPost && refersToCode(upTo, false)) return true;
        continue;
      }
      if (verb === "CONTACT" || /^(?:your|an?|any|all|about|of|what|which|why|how|where|who|IT|new)\b/.test(later) || (verb === "GIVE" && later !== "")) continue;
      if ((who === "THEM" || meansCode(upTo)) && refersToCode(upTo, false)) return true;
    }
    return false;
  });
}

/** "OTP please", "Sir OTP aaya?" A message this short that names a code, and says nothing about it, is asking for it. */
function isBareRequest(message: string, sentences: Sentence[]): boolean {
  if (message.trim().length >= 40 || sentences.length !== 1) return false;
  const [{ text, question }] = sentences;
  // "Did it come?" asks. "It came" tells.
  const asked = question ? text.replace(/COMES|kya|क्या/g, " ") : text;
  const left = bare(asked.replace(/\bkyc\b|केवाईसी|\b(?:your|for)\b|[^\p{L}\p{M}\p{N} ]/gu, " "));
  return left === "CODE" && (question || /\b(?:please|pls|plz|now|urgent\w*|jaldi|turant|abhi|kyc)\b|जल्दी|तुरंत|अभी|कृपया|केवाईसी/.test(message));
}

const BATA = "(?:bata|bol|batla|likhwa|suna|padh|bhej|dikha|de d|dij|बता|बोल|लिखवा|सुना|पढ|भेज|दिखा|दे द|दीज)";
/** Where or how it is to be told: "WhatsApp par", "counter par". */
const WHERE_HI = "(?:(?:phone|call|sms|message|whats ?app|link|branch|counter|फोन|कॉल|एसएमएस|मैसेज|व्हाट्स\\S+|वॉट्स\\S+|लिंक|शाखा|काउंटर) (?:par|pe|se|mein|me|पर|से|में) )?";
const STAFF_RAW = `(?:me|us|him|her|them|(?:our|the|my|bank|kyc)(?: (?!not\\b)\\S+){0,2}? (?:${STAFF}))`;
const STAFF_HI_RAW = `(?:mujhe|humein|hamein|unhe|unko|मुझे|हमें|उन्हें|(?:hamar[ei]|humar[ei]|bank ke|kyc|हमारे|बैंक के)(?: \\S+){0,2}? (?:${STAFF_HI}) (?:ko|को))`;
/** A number that isn't said to be any number in particular. "The number of copies" and "the number on your passbook" are something else. */
const SOME_NUMBER = "(?:the|that|this|those|these) (?:(?:[4-8]|four|five|six|eight) )?(?:numbers?|digits|figures)(?! (?:of|for|where|printed|given|written|shown|above|below|you (?:want|wish|use|would)|(?:on|in|at) (?:(?:the|our|your|an?|this|that|its|each|top|bottom|back|front|end|first|second|last|page|line|of|enclosed|attached|old|new|same) ){0,6}(?:forms?|slips?|pass ?books?|letters?|cards?|cheques?|(?:cheque )?books?|statements?|tokens?|pages?|documents?|envelopes?|receipts?|certificates?|notices?|papers?|cop(?:y|ies)|boards?|display|aadhaar|aadhar|pan))\\b)";
/** The message has already named an everyday number, or speaks of a changed one, so "the number" is that one. */
const EVERYDAY_NUMBER = /\b(?:reference|request|complaint|ticket|token|queue|account|customer|application|tracking|docket|mobile|phone|passbook|pan|aadhaar|aadhar|cheque|bill|locker|branch|registered) (?:number|no)\b|\b(?:token|ticket|reference|new|chang\w+|badal\w*|badl\w*|nay[ai])\b|(?:टोकन|संदर्भ|ग्राहक|खाता|मोबाइल|फोन|आवेदन|शिकायत) (?:नंबर|संख्या)|बदल|नया|नए/;
const INDIRECT = [
  // "Tell our officer the number", "let them have the six digits".
  `\\b(?:tell|give|read|show|let|hand|send) ${STAFF_RAW} (?:know |have |see )?${SOME_NUMBER}`,
  `\\b(?:tell|give|read|say|show|pass|share|send|dictate|repeat|confirm|mention|hand) ${SOME_NUMBER} (?:(?:out|on|over|slowly|clearly|aloud) )*(?:to|with) ${STAFF_RAW}`,
  `\\b(?:confirm|verify|check|repeat) (?:with (?:me|us) )?the (?:number|digits|figures) (?:that|which) (?:(?:has|have|just) )*(?:come|came|arrived|reached)`,
  // "Keep the six figures ready", "have the code handy". A PIN for the ATM is the person's own.
  `\\b(?:keep|have|note|write)\\b(?: down)? (?:your |the |that |those |these )?(?:(?:[4-8]|four|five|six|eight)[- ]?(?:digit )?(?:figures|digits|numbers?|code)|numbers?|digits|figures|(?<!pin )code|otp|(?:one[- ]time|verification|security) (?:password|code))(?: (?!not\\b|never\\b)\\S+){0,3}? (?:ready|handy|open|at hand|in hand)\\b`,
  `(?:(?:[4-8]|chh?eh?|chaar|char|छह|छः|छे|चार) (?:ank|अंक)\\S*|\\b(?:otp|code)\\b|ओटीपी|(?<!पिन )कोड)(?: (?:ko|को|likh kar|लिखकर))? (?:tai?yaa?r|तैयार) (?:rakh|रख)`,
  // "Hamare officer ko number bata dijiye", "phone dekhkar number bataiye".
  `${STAFF_HI_RAW} (?:woh |wo |yeh |ye |वह |वो |यह )?(?:number|नंबर|ank|अंक) ${WHERE_HI}(?:zara |jaldi |ज़रा |जरा |जल्दी )?${BATA}`,
  `(?<!(?:${OTHER_NUMBER}|apna|naya|k[aei]|अपना|नया|का|के|की) )(?:number|नंबर) ${STAFF_HI_RAW} ${WHERE_HI}${BATA}`,
  `(?:phone|mobile|sms|message|फोन|मोबाइल|मैसेज|एसएमएस) (?:(?:ko|mein|me|में|को) )?(?:dekh|khol|देख|खोल) ?(?:kar|ke|कर|के) (?:woh |wo |वह |वो )?(?:number|नंबर|ank|अंक) ${BATA}`,
].map((pattern) => new RegExp(pattern));

/** Requests that never name the code: "Keep the six figures ready for our officer's visit", "tell our officer the number" (owner's rule, 25 Dec). */
export function asksIndirectly(message: string): boolean {
  const sentences = message.split(/(?<=[.!?])\s+|(?<=।)/);
  // "Others should not know these digits, so pass them on to me."
  const passed = /\bpass (?:it|them|those|these) (?:(?:on|over|along) )?to (?:me|us)\b/.exec(message);
  if (passed && /\b(?:digits|figures|numbers?|codes?|otp)\b[^.!?]*[.!?]?[^.!?]*$/.test(message.slice(0, passed.index)) && !EVERYDAY_NUMBER.test(message.slice(0, passed.index))) return true;
  return sentences.some((sentence, i) =>
    INDIRECT.some((pattern) => {
      const found = pattern.exec(sentence);
      if (!found) return false;
      const before = sentence.slice(0, found.index);
      const nearby = `${sentences.slice(Math.max(0, i - 2), i).join(" ")} ${before} ${found[0]}`;
      const refused = /(?:\b(?:not|never|no|nobody|without|if|mat|na|nahi|nahin)\b|n['’]t\b|नहीं|मत|अगर|यदि)[^,;]*$/.test(before) || /^[^,.;]{0,12}(?:\b(?:mat|na|nahi|nahin)\b|नहीं|मत)/.test(sentence.slice(found.index + found[0].length));
      return !refused && !EVERYDAY_NUMBER.test(nearby);
    }),
  );
}

const NAMED_CODE = `(?:${SECRET}|${PLAIN_CODE}|\\b(?:m|upi )pins?\\b)`;
const REFUSED = /\b(?:not|never|no|nobody|none|cannot|if|any ?one|nahi|nahin|na|mat|agar|yadi|kabhi)\b|n['’]t\b|नहीं|नही|मत|अगर|यदि|कभी/;
const STAFF_WANTS = [
  `(?:\\b(?:our|the|my|an?|bank|kyc)(?: (?!not\\b|never\\b|who\\b)\\S+){0,2}? (?:${STAFF})|\\bwe)(?:['’]ll| will| shall| must| has to| have to| is going to| is coming to)? (?:(?:call|ring|phone|contact|come|visit|stop by|drop in)s?(?: (?:you|back|round|today|tomorrow|shortly|soon|later|on phone))* (?:for|to (?:collect|take|get|ask for|ask|note|check|hear|verify|confirm))|(?:ask(?: you)? for|collect|take|pick up|note(?: down)?|need|want|require)s?) (?:the |your |that |this |an? )?${NAMED_CODE}`,
  `${NAMED_CODE} (?:ke liye|lene|puchhne|puchne|poochne|के लिए|लेने|पूछने)(?: \\S+){0,3}? (?:(?:phone|call|sampark|फोन|कॉल|संपर्क) (?:kare(?:ga|gi|nge)|करे(?:गा|गी|ंगे))|aaye(?:ga|gi|nge)|आए(?:गा|गी|ंगे)|आएँगे)`,
].map((pattern) => new RegExp(pattern));

/** "Bring your passbook; our officer will call for the PIN." Not "our officer will never call for your PIN". */
function staffWantTheCode(message: string): boolean {
  return message.split(/(?<=[.!?;])\s+|(?<=।)/).some((sentence) =>
    STAFF_WANTS.some((pattern) => {
      const found = pattern.exec(sentence);
      return found !== null && !REFUSED.test(sentence.slice(0, found.index + found[0].length));
    }),
  );
}

const PAPER_OR_BRANCH = /\b(?:branch|counter|slip|form|passbook|statement|letter|cheque|check ?book|pan|aadhaar|aadhar|shakha|parchi|patra|chitthi|chithi|kaunter)\b|शाखा|ब्रांच|काउंटर|पर्ची|फॉर्म|फार्म|पासबुक|स्टेटमेंट|विवरणी|पत्र|चिट्ठी|चेक|पैन|आधार/;
const NAMES_A_SECRET = new RegExp(`\\b(?:otps?|m-?pins?|upi pins?|cvv|pass ?words?|passcodes?)\\b|\\bpins?${NOT_POSTAL}\\b|${PLAIN_CODE}|\\bcodes\\b|ओटीपी|पिन(?! ?कोड)|सीवीवी|पासवर्ड`);
/** A call, phone, line, reply, chat, email, message, Telegram or mobile number. "In line", "in reply to your letter" and "this message" are something else. */
const FAR = "(?:(?:tele|smart)?phone|mobile|(?:video )?call(?:s|ing)?|rings?|ringing|dial|line|repl(?:y|ies)|chat|e-?mails?|sms|text|messages?|whats[- ]?app|telegram|links?|फोन|मोबाइल|कॉल|एसएमएस|मैसेज|संदेश|व्हाट्स\\S*|वॉट्स\\S*|टेलीग्राम|ईमेल|चैट|लिंक|रिप्लाई)";
const FAR_AWAY = new RegExp(
  `(?<![\\p{L}\\p{M}\\p{N}])(?:(?<!\\b(?:in|in the|first|last|top|bottom|second|dotted|this|the|in your) )${FAR}|(?<=\\bthis )(?:phone|mobile|calls?|chat|whats[- ]?app)|(?<=\\b(?:on|hold) the )line|(?<=\\b(?:the|your|our) )(?:(?:tele|smart)?phone|mobile|calls?|e-?mail|sms|whats[- ]?app|chat|links?)|(?<=\\bin (?:(?:the|your) )?)(?:chat|e-?mail|sms|messages?)|\\+?(?:91[ -]?)?[6-9](?:[ -]?\\d){9})(?![\\p{L}\\p{M}\\p{N}])`,
  "gu",
);
/** "Not by phone, SMS or WhatsApp". "Do not visit the branch, call us" doesn't refuse the call. */
const NOT_THAT_WAY = new RegExp(
  `(?:\\b(?:not|never|no)|n['’]t)\\b(?! (?:visit|come|go|ignore|cut|miss|disconnect)\\b)(?:(?!\\bbut\\b)[^.!?;,]){0,40}(?:${FAR}(?:, | or |, or | and |/)(?:(?:by|on|over|through|via|an?) )*)*$`,
);
const NOT_THAT_WAY_HI = /^(?: (?:par|pe|se|पर|से))?(?: (?:kabhi|कभी))? (?:nahi|nahin|na|mat|नहीं|नही|मत|न)(?=[\s.,!?;।]|$)(?! (?:to|तो)(?=\s))/;

/**
 * An indirect request that may be about a number on paper or a talk at the branch: "Bring your passbook and show our officer the number".
 * It is then "not sure" instead of "likely a scam", never "no warning signs" (owner's rule, 25 Dec). That never applies when the message also
 * names a secret, even in a safety sentence, or mentions a call, phone, reply, chat, email or mobile number that it doesn't refuse.
 */
export function maybeOnPaper(message: string): boolean {
  if (!PAPER_OR_BRANCH.test(message) || NAMES_A_SECRET.test(message)) return false;
  return [...message.matchAll(FAR_AWAY)].every(({ 0: way, index }) => NOT_THAT_WAY.test(message.slice(0, index)) || NOT_THAT_WAY_HI.test(message.slice(index + way.length)));
}

/** "You will get a message. Kindly read me what it says." Not "if you get a fake message, tell us what it says". */
function readsMessageOut(message: string): boolean {
  const asked = /\b(?:read|tell)\b(?: (?:it|out|to))* (?:me|us) what (?:it|that|the (?:message|sms|text)) says?\b|\bread (?:it|that|the (?:message|sms|text)) (?:out )?to (?:me|us)\b/.exec(message);
  const before = asked ? message.slice(Math.max(0, asked.index - 120), asked.index) : "";
  return /\b(?:message|sms|text)\b/.test(before) && !/\b(?:if|any|suspicious|fake|not|never|letter)\b|n['’]t\b/.test(before);
}

/** Whether the message, in lower case and on one line, asks for a code while seeming to protect it. */
export function wantsTheCode(message: string): boolean {
  const sentences: Sentence[] = [];
  for (const sentence of message.replace(/\b(rs|no|mr|mrs|ms|dr)\./g, "$1").split(/(?<=[.!?])\s+|(?<=।)/)) sentences.push(read(sentence, sentences.slice(-2)));
  return readsMessageOut(message) || staffWantTheCode(message) || isBareRequest(message, sentences) || sentences.some((sentence, i) => isRequest(sentence, sentences.slice(Math.max(0, i - 2), i)));
}
