import { normalise } from "./dates";
import { onlyLetterWording } from "./letter-wording";
import { findScamFlags, withoutSafetyAdvice } from "./scam-check";

/**
 * Finds the bank's own safety sentence, such as "The Bank never asks for your OTP". The letter reader sometimes quotes it as a warning sign.
 *
 * A fraud can copy that sentence too, so it is ignored only when (owner's rule, 25 Dec):
 * - the whole sentence is safety advice, with nothing else in it, and
 * - the rest of the message says nothing about a code, a link, an app or a payment, and doesn't ask to be told anything, and
 * - the rest says only what banks' KYC letters say. See letter-wording.ts.
 */

/** Sentences end at a full stop or an empty line. A line that simply wraps isn't an end: the next one may say "except to me". */
const sentencesOf = (message: string) => message.split(/(?<=[.!?])\s+|(?<=।)|\n\s*\n/).map((part) => part.trim()).filter(Boolean);

/** What may be left of a safety sentence once the advice is taken out: "The bank …", "… kisi ko". Any other word and it isn't only advice. */
const HARMLESS = new Set(
  ("a an the any and or nor is are be was it its this that these them they you your with to of for by in on at from do does did not never no will shall would should must may can have has " +
    "we our bank banks bank's branch staff employee employees officer officers official officials representative representatives remember note important warning alert caution fraud safety tip dear customer customers please kindly always " +
    "kyc update updating updation otp otps pin pins cvv password passwords card details number anyone anybody someone person people others strangers unknown persons even including through over call calls phone sms email emails message messages " +
    "aap aapse aapka aapki aapke apna apni apne kisi koi bhi ko se ka ki ke hai hain ho hota hoti kabhi nahi na mat kripya grahak suraksha savdhan dhyan rakhein hum bhejte karte karta karti " +
    "आप आपसे आपका आपकी आपके अपना अपनी अपने किसी कोई भी को से का की के है हैं हो होता होती कभी नहीं न मत कृपया ग्राहक सुरक्षा सावधान ध्यान रखें हम भेजते करते करता करती बैंक कर्मचारी अधिकारी शाखा या और केवाईसी अनजान").split(" ").map(normalise),
);
/** The other words a safety sentence is made of. If the sentence has any word that isn't here or above, such as "read", "yours" or "here", it isn't only advice. */
const ADVICE = new Set(
  ("ask asks asked asking share shared sharing disclose reveal give tell send sends sent sending click open opened install download scan make pay respond reply answer trust believe ignore beware careful avoid request requests require need needs needed want use used using accept accepted collect charge charges fee fees " +
    "link links app apps apk web website url qr code codes whatsapp cash transfer payment money upi amount atm m-pin mpin debit credit personal confidential details secret " +
    "fake fraud frauds fraudster fraudsters scam scams scammer scammers false callers caller claiming who say says saying suspicious such threatening blocked done completed possible part through via without there if time customer's safe safely write store them their he she " +
    "bank's not don't can't won't doesn't isn't aren't didn't haven't shouldn't cannot require necessary allowed trusted ever " +
    "share karein karen kare batayein bataye bataiye batana dein den de maangta maangte mangta mangte poochta puchhta puchta bhejta bheja jata link par click bharosa zaroorat nahin zaroori dene sath saath " +
    "ओटीपी पिन पासवर्ड सीवीवी कार्ड नंबर की जानकारी लिंक ऐप कॉल फोन पर एसएमएस ईमेल संदेश संदेशों साझा शेयर करें करे क्लिक खोलें बताएँ बताएं बताए बताना दें माँगता मांगता माँगते मांगते माँगेगा मांगेगा पूछता पूछते पूछेगा भेजता भेजते कहता कहते करने साथ भरोसा ना नही ज़रूरत जरूरत देने लिए जरिए माध्यम ज़रिए").split(" ").map(normalise),
);
/** "Only", "except", "me": words that turn advice into a request. The bank's plain sentence has none. */
const TURNS = /\b(?:except\w*|but|only|just|other than|apart from|besides|unless|until|instead|however|me|us|myself|sirf|bas|keval|alawa|alava|siwa\w*|siva\w*|chh?od\w*|mujh\w*|hum(?:ko|se|ein|en|hein|mein)|ham(?:ko|se|ein|en|hein)|lekin|magar|warna|varna|to|toh)\b(?! (?:anyone|anybody|any|no|others|strangers|you|share|tell|give|click|ask|update|send|open|install|the bank)\b)|सिर्फ|केवल|अलावा|सिवा|छोड|मुझ|हमें|हमे|हमको|हमसे|लेकिन|मगर|वरना|(?<=\s)(?:बस|तो)(?=\s)/;

const PARTS = /[,;:–—]| - |\b(?:and|then|aur|phir)\b|(?<=\s)(?:और|फिर)(?=\s)/;
const REFUSES = /\b(?:not|never|no|nobody|none|nor|cannot|without|avoid|ignore|beware|careful|fake|false|frauds?|fraudsters?|scams?|scammers?|na|nahi|nahin|mat)\b|n['’]t\b|(?<=\s)(?:न|ना|मत|नहीं|नही)(?=\s|$|[।.,!])/;
const ACTION = /\b(?:share|disclose|reveal|give|tell|send|click|open|install|download|scan|make|pay|respond|reply|trust|believe|accept|use|transfer|write|kare|karein|karen|bat[a]\w*|dein|den|de)\b|साझा|शेयर|क्लिक|खोल|बता|दें|भरोसा/;
/** "Never pay fees to others, pay the bank by UPI": every part that names something to do has to refuse it. */
const refusesThroughout = (text: string) => text.split(PARTS).every((part) => !ACTION.test(part) || REFUSES.test(part));

function isSafetyLine(sentence: string): boolean {
  const text = normalise(sentence);
  const left = withoutSafetyAdvice(sentence);
  const wordsOf = (s: string) => s.match(/[\p{L}\p{M}\p{N}']+/gu) ?? [];
  if (wordsOf(left).length >= wordsOf(text).length || TURNS.test(text) || !refusesThroughout(text) || findScamFlags(sentence).length) return false;
  return wordsOf(left).every((word) => HARMLESS.has(word)) && wordsOf(text).every((word) => HARMLESS.has(word) || ADVICE.has(word));
}

/** Any mention at all, not only a request. In a message like this a quoted safety sentence may be there to win trust. */
const CODE = "\\b(?:otps?|m?pins?|cvv|passcodes?|passwords?|codes?|digits?|ank)\\b(?! ?:? ?\\d{6})|\\b(?:one[- ]time|card number|card details)\\b|ओटीपी|पिन|पासवर्ड|सीवीवी|कोड|अंक";
const LINK = "\\b(?:links?|url|click\\w*|tap|qr)\\b|https?:|\\w\\.\\w+/\\w|लिंक|क्लिक";
const APP = "\\b(?:apps?|apk|application|software|download\\w*|install\\w*|screen|remote|anydesk|teamviewer)\\b|ऐप|एप|डाउनलोड|इंस्टॉल|स्क्रीन";
const PAYMENT = "\\b(?:pay|paid|pays|payable|payments?|fees?|charges?|upi|deposit|transfer|refund|rs|inr|rupees?|paytm|phonepe|gpay|amount|paisa|paise|shulk)\\b|₹|शुल्क|भुगतान|रुप|यूपीआई|पैसे|पैसा";
const TELLING = "\\b(?:on|in|from) (?:your|the) (?:phone|mobile|screen|sms|message|inbox)\\b|\\b(?:phone|mobile|screen|sms|message) (?:par|pe|mein|me)\\b|(?:फोन|मोबाइल|एसएमएस|मैसेज) (?:पर|में)|\\b(?:tell\\w*|say|saying|read (?:it|out|me|them|that)|reply|respond|whatsapp|bata\\w*|bol(?:o|iye|na|en|ein|do|kar)?|suna\\w*|padh\\w*|bhej\\w*|pahunch\\w*|share|forward|me|mujh\\w*)\\b|बता|बोल|सुना|पढ|भेज|साझा|शेयर|मुझ|व्हाट्स";
const ASKS_FOR_SOMETHING = new RegExp([CODE, LINK, APP, PAYMENT, TELLING].join("|"));

/** The bank's safety sentences in this message that may be ignored. None if the rest of the message asks for something. */
export function safetyLines(message: string): string[] {
  const sentences = sentencesOf(message);
  const safety = sentences.filter(isSafetyLine);
  if (!safety.length || findScamFlags(message).length) return [];
  const rest = safety.reduce((text, sentence) => text.split(sentence).join("\n"), message);
  return ASKS_FOR_SOMETHING.test(normalise(rest)) || TURNS_ALONE.test(normalise(rest)) || !onlyLetterWording(rest) ? [] : safety;
}
/** "Never share your OTP. Except with me." */
const TURNS_ALONE = /\b(?:except\w*|other than|apart from|besides|alawa|alava|siwa\w*|siva\w*)\b|अलावा|सिवा/;
