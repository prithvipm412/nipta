/**
 * Finds a message that gives you a link without telling you to press it: "KYC link is in the SMS", "your link is valid till 6 pm".
 *
 * The bank's safety advice is taken out before this runs. A message that still speaks of a link has one for you, is talking
 * about links in general ("a link may look like ours"), or says the link is a fake. Only the first kind counts.
 */

/** "Link your PAN", "PAN-Aadhaar link", "खाते से लिंक": joining two things, not a web link. */
const JOINING = new RegExp(
  [
    "(?<=(?:^|[.,;:]|\\b(?:please|kindly|to|and|or|must|should|also|now|can))\\s*)link (?=(?:your|the|both|my|it|them|pan|aadhaar|aadhar)\\b)",
    "\\b(?:pan|aadhaar|aadhar)(?: (?:card|number))?(?:(?: ?[-/&] ?| and | aur )(?:pan|aadhaar|aadhar)(?: (?:card|number))?)?[ -]link\\b",
    "(?:पैन|आधार|pan|aadhaar)(?: कार्ड| नंबर)? लिंक|(?:से |\\bse )(?:लिंक|link\\b)(?= ?(?:है|हो|कर|नहीं|नही|hai|ho|kar|nahi|nahin|$))",
  ].join("|"),
  "g",
);
const LINK_WORD = /\b(?:links?|url)\b|लिंक/g;
const CLAUSE = /[,;:()]| - |[–—]|\b(?:so|but|because|and|lekin|isliye|magar)\b|इसलिए|लेकिन|मगर/;
const KYC = /\bkyc\b|केवाईसी|verif|updat|\baccount\b|\bkhat[ae]\b|खात|\bpan\b|aadhaar|आधार|\bdetails\b|document/;

/** Words just before "link" that make it any link at all. */
const GENERAL = /(?:\b(?:an?|any|no|such|every|each|some|other|unknown|suspicious|fake|strange|koi|kisi|ais[aei]|anjaan|nakli)|कोई|किसी|ऐस[ाेी]|अनजान|नकली)\s+(?:(?!(?:with|for|in|on|and|to|has|have|of|about)\b)\S+\s+){0,2}$/;
const DEFINITE_PLURAL = /\b(?:the|our|your|these|those|my)\s+(?:\S+\s+){0,2}$/;

/** The sentence says the link is false, or tells you to leave it alone. */
const FALSE = "\\b(?:fake|false|frauds?|fraudulent|scams?|cheat\\w*|phishing|ignore|delete|report|beware|careful|cautious|alert|avoid|far[zj]i|dhokh?a|jhoot\\w*|nakli|galat)\\b|फर्जी|धोख|नकली|झूठ|गलत|डिलीट";
const NEGATIVE = "\\b(?:not|never|no|nor|neither|cannot|without|nahi|nahin|nhi|na|mat|bina)\\b|n['’]t\\b|नहीं|नही|बिना|(?<=\\s)(?:मत|न|ना)(?=\\s|$)";
const IF = "\\b(?:if|agar|yadi)\\b|अगर|यदि|\\b(?:hai|ho|aaye|aye|aata hai|mile|dikhe|jaye) toh?\\b|(?:है|हो|आए|मिले|दिखे) तो(?=\\s)";
const MAYBE = "\\b(?:when|whenever|may|might|can|could|someone|anyone|they|people|who)\\b";
/** "Don't ignore the link" and "KYC not done, link attached" don't refuse the link. */
const REFUSES_NOTHING = /(?:\b(?:not|never)|n['’]t)\s+(?:yet\s+|been\s+|to\s+)*(?:ignore|miss|delay|delete|forget|skip|avoid|lose|share|forward|fake|fraud|(?:a )?scam|only|\w+ed|done|complete|active|matching|found|ok)\b/g;
const NOT_OPENED = /^\s*(?:(?:is|was|has|still|yet)\s+)*(?:not|n['’]t|never|unopened)\s*(?:yet\s+|been\s+)*(?:opened|clicked|visited|completed|filled|answered|checked|seen)\b(?! by\b)/;
const WILL_STOP = /^[^.!?]{0,20}\b(?:not|n['’]t|stop)\s+(?:be\s+)?(?:work|open|valid|available|active)(?:ing)?\b[^.!?]{0,20}\b(?:after|from|later|tomorrow|again|once)\b/;
const NOT_OPENING = /^\s*(?:(?:is|does|do)\s?)?(?:not|n['’]t|nahi|nahin|नहीं)\s+(?:open|work|load|khul|खुल)/;

const TO_YOU = /\b(?:send(?:ing)?|sent|shar(?:e|ed|ing)|text(?:ed|ing)?|mail(?:ed|ing)?|forward(?:ed|ing)?|giv(?:e|en|ing))\b(?: \S+){0,3}? (?:you|your)\b|\byou(?:['’]ll| will| shall| have| should)? (?:soon |shortly |just |now )?(?:get|got|receive|received)\b/;
/** The next sentence takes it back: "Some of you got a KYC link. It was not from us." */
const DISOWNED = /(?:\bnot|\bnever|n['’]t)\b[^.!?]{0,20}\b(?:from|by) (?:us|(?:the|our|your) bank)\b|\bnot (?:ours|genuine|real|official)\b|\b(?:we|bank)\b(?: \w+)?(?: not|n['’]t) (?:send|sent|share|shared)\b|\b(?:is|are|was|were) (?:an? |all |always )?(?:fake|fraud|scams?)\b/;

/** Whether one of the sentences, in lower case and without the safety advice, speaks of a link the reader has or will get. */
export function handsOverLink(sentences: string[]): boolean {
  if (!sentences.some((sentence) => KYC.test(sentence))) return false;
  return sentences.some((sentence, i) => {
    // "Is the link from the bank? No."
    if (DISOWNED.test(sentences[i + 1] ?? "") || /^\W*(?:is|are|was|were) (?:the|your|that|this|it)\b/.test(sentence)) return false;
    return sentence
      .replace(JOINING, " ")
      .split(CLAUSE)
      .some((clause) =>
        [...clause.matchAll(LINK_WORD)].some((link) => {
          const before = clause.slice(0, link.index).replace(REFUSES_NOTHING, " ");
          const after = clause.slice(link.index + link[0].length);
          if (NOT_OPENED.test(after) || WILL_STOP.test(after) || NOT_OPENING.test(after)) return true;
          const said = `${before} ${after}`;
          if (new RegExp(`${FALSE}|${NEGATIVE}|${IF}`).test(said.replace(REFUSES_NOTHING, " "))) return false;
          if (GENERAL.test(before) || (link[0] === "links" && !DEFINITE_PLURAL.test(before))) return KYC.test(clause) && TO_YOU.test(clause) && !new RegExp(MAYBE).test(clause);
          // A form that is on the bank's own website isn't a link in a message.
          return !/^[^.!?]{0,40}\b(?:on|in) (?:our|the bank['’]s|the official) (?:own |official )?(?:web ?site|app|home ?page|portal)\b/.test(after);
        }),
      );
  });
}
