import type { Language } from "./facts";

const list = (words: string) => words.split(" ");

/**
 * The nine languages whose text Sarvam Translate wrote, once, from the app's English. No person has checked it, and the app says so.
 * `Language` is English and Hindi, which are checked. The voice practice and the letter to the bank take only those two.
 * Month names are Unicode's own. They are kept here because some phones don't have them all.
 */
export const TRANSLATED = {
  bn: { own: "বাংলা", english: "Bengali", sarvam: "bn-IN", months: list("জানুয়ারি ফেব্রুয়ারি মার্চ এপ্রিল মে জুন জুলাই আগস্ট সেপ্টেম্বর অক্টোবর নভেম্বর ডিসেম্বর") },
  gu: { own: "ગુજરાતી", english: "Gujarati", sarvam: "gu-IN", months: list("જાન્યુઆરી ફેબ્રુઆરી માર્ચ એપ્રિલ મે જૂન જુલાઈ ઑગસ્ટ સપ્ટેમ્બર ઑક્ટોબર નવેમ્બર ડિસેમ્બર") },
  kn: { own: "ಕನ್ನಡ", english: "Kannada", sarvam: "kn-IN", months: list("ಜನವರಿ ಫೆಬ್ರವರಿ ಮಾರ್ಚ್ ಏಪ್ರಿಲ್ ಮೇ ಜೂನ್ ಜುಲೈ ಆಗಸ್ಟ್ ಸೆಪ್ಟೆಂಬರ್ ಅಕ್ಟೋಬರ್ ನವೆಂಬರ್ ಡಿಸೆಂಬರ್") },
  ml: { own: "മലയാളം", english: "Malayalam", sarvam: "ml-IN", months: list("ജനുവരി ഫെബ്രുവരി മാർച്ച് ഏപ്രിൽ മേയ് ജൂൺ ജൂലൈ ഓഗസ്റ്റ് സെപ്റ്റംബർ ഒക്‌ടോബർ നവംബർ ഡിസംബർ") },
  mr: { own: "मराठी", english: "Marathi", sarvam: "mr-IN", months: list("जानेवारी फेब्रुवारी मार्च एप्रिल मे जून जुलै ऑगस्ट सप्टेंबर ऑक्टोबर नोव्हेंबर डिसेंबर") },
  or: { own: "ଓଡ଼ିଆ", english: "Odia", sarvam: "od-IN", months: list("ଜାନୁଆରୀ ଫେବୃଆରୀ ମାର୍ଚ୍ଚ ଅପ୍ରେଲ ମଇ ଜୁନ ଜୁଲାଇ ଅଗଷ୍ଟ ସେପ୍ଟେମ୍ବର ଅକ୍ଟୋବର ନଭେମ୍ବର ଡିସେମ୍ବର") },
  pa: { own: "ਪੰਜਾਬੀ", english: "Punjabi", sarvam: "pa-IN", months: list("ਜਨਵਰੀ ਫ਼ਰਵਰੀ ਮਾਰਚ ਅਪ੍ਰੈਲ ਮਈ ਜੂਨ ਜੁਲਾਈ ਅਗਸਤ ਸਤੰਬਰ ਅਕਤੂਬਰ ਨਵੰਬਰ ਦਸੰਬਰ") },
  ta: { own: "தமிழ்", english: "Tamil", sarvam: "ta-IN", months: list("ஜனவரி பிப்ரவரி மார்ச் ஏப்ரல் மே ஜூன் ஜூலை ஆகஸ்ட் செப்டம்பர் அக்டோபர் நவம்பர் டிசம்பர்") },
  te: { own: "తెలుగు", english: "Telugu", sarvam: "te-IN", months: list("జనవరి ఫిబ్రవరి మార్చి ఏప్రిల్ మే జూన్ జులై ఆగస్టు సెప్టెంబర్ అక్టోబర్ నవంబర్ డిసెంబర్") },
} as const;

export type Translated = keyof typeof TRANSLATED;
export type AppLanguage = Language | Translated;

export const TRANSLATED_LANGUAGES = Object.keys(TRANSLATED) as [Translated, ...Translated[]];
export const APP_LANGUAGES = ["en", "hi", ...TRANSLATED_LANGUAGES] as const;

export const isTranslated = (language: AppLanguage): language is Translated => language in TRANSLATED;
/** Sarvam's own code for a language. Odia is the odd one: "or" everywhere else, "od-IN" for Sarvam. */
export const sarvamCode = (language: AppLanguage) => (isTranslated(language) ? TRANSLATED[language].sarvam : `${language}-IN`);
