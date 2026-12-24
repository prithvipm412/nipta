import { normalise } from "./dates";
import type { QuestionId } from "./practice";

/**
 * How people say the documents in docs/kyc-rules.md, in English, Hindi and Hinglish. It's an allow-list: a document that
 * isn't here, such as a ration card, has no way to count.
 */
const IDS = [
  // R6, in the order of ID_NAMES. A "passport size photo" isn't a passport.
  "(?:passport|पासपोर्ट)(?! ?(?:size|photo|साइज|फोटो))",
  "(?<!learner |learner s |learning )(?:driving|drivers?|driver s|ड्राइविंग) ?(?:licen[cs]e|lisence|लाइसेंस|लाइसेन्स|लायसेंस)|dl|डीएल",
  "(?:a{1,2}dha{1,2}r|a{1,2}da{1,2}r(?= card)|आधार)(?: ?(?:card|कार्ड))?(?! ?(?:enrol|form|receipt|slip|रसीद|पर्ची|नामांकन))",
  "voter(?: s)? ?(?:photo )?(?:i ?d|identity|card|pehchan)|epic|election (?:i ?d|identity|card)|(?:matdata|chunav) (?:pehchan|card)|(?:वोटर|मतदाता|चुनाव|इलेक्शन) ?(?:आई ?डी|आइडी|i ?d|कार्ड|पहचान)",
  "(?:mg ?|m|ma)?na?rega(?: job)?(?: card)?|(?:म)?नरेगा(?: जॉब)?(?: कार्ड)?|(?:job|जॉब) ?(?:card|कार्ड)",
  "(?:national )?population register|npr|(?:राष्ट्रीय )?(?:जनसंख्या|पॉपुलेशन) रजिस्टर|एनपीआर",
];
const PAN = "pan(?: ?card| number)?|permanent account number|पैन(?: ?कार्ड| नंबर)?";
const FORM_60 = "form ?(?:number |no )?(?:60|sixty|saath)|(?:फॉर्म|फार्म) ?(?:नंबर |संख्या )?(?:60|साठ|सिक्सटी)";
const PHOTO = "(?:passport ?size )?(?:photo(?:graph)?s?|pictures?|tasveer|tasvir)|(?:पासपोर्ट ?साइज )?(?:फोटो(?:ग्राफ)?|तस्वीर)";
const SELF_DECLARATION = "(?:self )?declaration|letter|application|(?:स्व ?)?घोषणा|(?<!पहचान )पत्र|चिट्ठी|लेटर|आवेदन|एप्लीकेशन|(?<!pehchan )patra|chitthi|ghoshna";
/** Signs that some document is being named, for questions where a plain "yes" would do. */
const ANY_DOCUMENT = [
  ...IDS,
  PAN,
  FORM_60,
  "(?:cards?|bills?|certificates?|pass ?books?|statements?|cheque ?books?|agreements?|receipts?|licen[cs]es?|slips?|mark ?sheets?|policy|deed|affidavit|papers?|ration|bijli|raseed|kirayanama|praman patra)",
  "(?:office|college|school|company|student|staff) i ?d",
  "कार्ड|बिल|प्रमाण|प्रमाणपत्र|पास ?बुक|स्टेटमेंट|चेक ?बुक|एग्रीमेंट|किरायानामा|रसीद|लाइसेंस|पर्ची|मार्कशीट|राशन|बिजली|शपथ|कागज|कागजात",
].join("|");

const LETTER = "[\\p{L}\\p{M}\\p{N}]";
const plain = (text: string) => normalise(text).replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
const says = (text: string, names: string) => new RegExp(`(?<!${LETTER})(?:${names})(?!${LETTER})`, "u").test(text);

const NOT = "not|no|don t|dont|didn t|haven t|without|neither|nor|lost|forgot|forgotten|left|at home|instead|nahi|nahin|nhi|bina|bhool|jagah|ghar p[ae]r?|chh?oo?t \\w+|नहीं|नही|बिना|भूल|जगह|बदले|घर पर|घर पे|छूट";
/** The parts of an answer that offer something, so "PAN नहीं है, फ़ॉर्म 60 दूँगा" offers Form 60 and not a PAN. */
function offers(words: string): string[] {
  return normalise(words)
    .replace(/\b(?:[a-z]\.)+[a-z]\b\.?/g, (initials) => initials.replaceAll(".", "")) // I.D.
    .replace(/आई\. ?डी\.?/g, "आईडी")
    .replace(/(?:नहीं|नही|\bnah?in?\b|\bnhi\b)(?: है| हैं| hai| hain)?/g, "$&,")
    .split(/[,.;:!?।()]+|\b(?:but|so|because|lekin|magar|isliye|kyunki|kyonki)\b| (?:लेकिन|मगर|तो|इसलिए|बल्कि|क्योंकि) /)
    .map(plain)
    .filter((part) => !says(part, NOT));
}

/**
 * Sarvam's AI quotes the words that did the job. When the question is about a document, code has the last word: the quote
 * must name one the rules accept. So must the whole answer, in case the quote is "my Aadhaar" from "I forgot my Aadhaar".
 * Otherwise the answer doesn't count, and the clerk asks again.
 */
export function checkAnswer(id: QuestionId, quote: string | null, answer: string): { covered: boolean; named?: number } {
  if (!quote) return { covered: false };
  const offered = [offers(quote), offers(answer)];
  const isOffered = (names: string) => offered.every((parts) => parts.some((part) => says(part, names)));
  // "Yes, here it is" is enough for these, unless it's another document that is here.
  const yesOr = (names: string) => ({ covered: [plain(quote), plain(answer)].every((said) => says(said, names) || !says(said, ANY_DOCUMENT)) });
  switch (id) {
    case "id": {
      const named = IDS.findIndex(isOffered);
      return named === -1 ? { covered: false } : { covered: true, named };
    }
    case "pan":
      return { covered: isOffered(PAN) || isOffered(FORM_60) };
    case "id_address":
      return yesOr(IDS.join("|"));
    case "declaration":
      return yesOr(SELF_DECLARATION);
    case "photo":
      return yesOr(PHOTO);
    default:
      return { covered: true };
  }
}
