import { normalise } from "./dates";

/**
 * Whether a text says only what banks' KYC letters say. Used for the text around a safety sentence: a list of suspicious words always
 * misses some, so here every word has to be known instead. "Dictate it slowly", "Hand your phone to our agent" and "dot com" are not.
 */

/** Words from real KYC letters. Left out on purpose, because a request can be built with them: number, it, call, phone, send, tell, give, officer, card. */
const KNOWN = new Set(
  ("a an the and or to of for from in on at by with within after before through until under as if is are was were be been being has have had will may can must should not no your our you we this that these same all any each other own new nothing " +
    "dear customer sir madam yours faithfully sincerely regards thank account accounts savings current joint ending holder holders bank branch branches manager date due day days week weeks month months year years " +
    "january february march april june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec monday tuesday wednesday thursday friday saturday sunday " +
    "kyc re-kyc rekyc know updation update updated updating periodic first second third final last reminder notice intimation letter earlier written already still now please kindly complete completed submit submitted visit required needed pending " +
    "change changed changes unchanged details information address addresses self declaration self-declaration declare signed form forms proof photograph original copy copies document documents officially valid ovd ovds pan aadhaar passport driving licence license voter id identity nrega job " +
    "internet net banking netbanking atm channels option options applies apply choose ways following one two three such as transactions debit credits restricted restrictions limited stopped closed temporarily partially operations operate continue " +
    "turned turning becoming minor major guardian records record per rules some about also yet which separately overdue submission falls avoid name signature specimen services re time nearest hours open opens working holiday subject ref reference " +
    "aapka aapke khata khate ka ki ke mein tak hai hona karein karna jama kisi bhi shakha nahi hua " +
    "अद्यतन अनदेखा अनुसार अनुस्मारक अन्य अन्यथा अपडेट अपनी अपना अपने अभी अवसर अस्थायी आएँ आधार आपका आपकी आपके आपको आवधिक आवश्यक इंटरनेट इन्हीं इस ईमेल उपलब्ध और या कर करना करने करें करेगा का की के किसी भी कुछ कृपया केवल कोई को खाता खाते ग्राहक घोषणा चुनें जनवरी फरवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर " +
    "जमा जाए जानकारी जैसे ड्राइविंग तक तरीके तिथि तो था दस्तावेज दिनांक दिन दूसरा दूसरी तीसरा अंतिम दें देकर दो न नए नया नहीं निकासी नियत नेट पंजीकृत पता पते पत्र पर पहले पास पासपोर्ट पुष्टि पूरा प्रति प्रबंधक प्रिय फॉर्म बचत बदला बदलाव बदली बाद बिना बैंक बैंकिंग भवदीय भीतर महीने माध्यमों में यदि रिकॉर्ड रूप रोक लग लंबित लाइसेंस लिए लिमिटेड लेन देन विकल्प विषय वैध वोटर शाखा सकता सकती सकते संख्या संचालन संदर्भ संबंध समय सहायता साथ सीमित सूचना से सेवा स्थिति स्व हमारे हस्ताक्षरित ही हुआ है हैं होना होने हो आपने ऐसा भरा देय केवाईसी पैन एटीएम").split(" ").map(normalise),
);
/** Fixed phrases with a word that isn't known on its own. */
const PHRASES = [
  /\bregistered (?:mobile|phone)(?: (?:number|no\b\.?))?/g,
  /\bregistered e-?mail(?: (?:id|address))?/g,
  /\bmobile banking\b/g,
  /\bonly your address\b/g,
  /\b(?:our )?records show\b/g,
  /\bgive (?:us )?(?:a |the |your )?(?:signed )?self-? ?declaration\b/g,
  /\bif you do not\b/g,
  /\b(?:complete|update|submit) it (?=by |on or before |before )|\bconfirm it within\b|\bit (?=is due|falls due|was due)|\bignore this (?:letter|notice|reminder)\b/g,
  /\b(?:pan|aadhaar|voter id) card\b|(?:pan|पैन|आधार) कार्ड/g,
  // The branch's own contact line, with a landline: "For help, contact the branch manager, Pune Camp Branch, on 020-0000-4417, or write to care@bank.example".
  /\bfor help,? contact\b|\bcontact ?(?=:)|\bhelp ?desk ?(?=:)|\bhelp ?(?=:)|\bescalation: nodal officer\b|\b(?:on|phone|call) (?=0\d{2,4}[ -]\d)/g,
  /(?<=(?:0\d{2,4}[ -][\d -]+|\bnodal officer), )(?:or write to )?[\w.-]+@[\w-]+(?:\.[\w-]+)+/g,
  /पंजीकृत मोबाइल (?:नंबर|नं)|मोबाइल बैंकिंग|(?:फोन|दूरभाष)(?= *:? *0\d)|सहायता के लिए|संपर्क ?(?=:)/g,
  // The hidden part of an account number.
  /\bx{2,}[\dx]*/g,
];
const TITLE = /^(?:to\b[\s,:]*)?(?:mr|mrs|ms|miss|dr|smt|shri|sri|kum|m\/s|श्रीमती|श्रीमान|श्री|सुश्री|कुमारी|डॉ)[\s.]/i;
const GREETING = /^(?:dear|sub(?:ject)?\b|प्रिय|विषय|महोदय)/i;
const wordsOf = (text: string) => text.match(/(?<![\p{L}\p{M}\p{N}])\p{L}[\p{L}\p{M}\p{N}'’]*/gu) ?? [];

/** The lines above the greeting: the bank's name, reference, date, and who the letter is for. A plain message has none. */
function headerOf(lines: string[]): number {
  const top = lines.slice(0, 14);
  const greeting = top.findIndex((line) => GREETING.test(line));
  const end = greeting !== -1 ? greeting : top.findLastIndex((line) => /(?<!\d)\d{6}(?!\d)/.test(line)) + 1;
  return top.slice(0, end).some((line) => TITLE.test(line)) ? end : 0;
}

export function onlyLetterWording(text: string): boolean {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const end = headerOf(lines);
  const names = new Set<string>();
  for (const line of lines.slice(0, end)) {
    // Names of people, places and banks. English ones start with a capital. A Hindi line has to look like a name or an address.
    const isAddress = TITLE.test(line) || /शाखा|बैंक|(?<!\d)\d{6}(?!\d)/.test(line);
    for (const word of wordsOf(line.replace(/\bwww\.\S+/gi, " "))) {
      if (KNOWN.has(normalise(word))) continue;
      if (/^[a-z]/.test(word) || (!/^[A-Z]/.test(word) && !isAddress)) return false;
      names.add(normalise(word));
    }
  }
  // Lines wrap in the middle of a phrase, so the rest is read as one text.
  const body = lines.slice(end).join(" ");
  let plain = normalise(body);
  // The nodal officer's address comes after their title, so addresses go first.
  for (const phrase of [...PHRASES].reverse()) plain = plain.replace(phrase, " ");
  if (/@|https?:|[a-z]\.[a-z]{2,}/.test(plain)) return false;
  const words = wordsOf(plain);
  /** "Kesari Bank": the word before "bank" is its name, if it has a capital. */
  const isBankName = (word: string, next = "") => next === "bank" && new RegExp(`\\b${word[0].toUpperCase()}${word.slice(1)} Bank\\b`).test(body);
  return words.every((word, i) => KNOWN.has(word) || names.has(word) || isBankName(word, words[i + 1]));
}
