import { KYC_TYPES, type KycType } from "@/lib/doc-types";
import { REQUEST } from "@/lib/facts";
import type { AppLanguage } from "@/lib/languages";
import { fill } from "@/lib/safe-text";
import { textIn, translate } from "@/lib/translate";

/**
 * The screens up to "Is this right?". The Hindi is in Part 11 of docs/hindi-review.md, apart from the lines the owner had approved before.
 * The nine translated languages are found by the English lines, so a line that changes shows in English until it is translated again.
 */
export const SCREENS = {
  en: {
    intro: "Got a KYC letter from your bank? Take a photo of the whole letter, and check what it asks and by when.",
    takePhoto: "Take a photo",
    choosePhoto: "Choose a photo",
    sample: "Try a sample letter",
    goBack: "Go back to your letter",
    tasks: "Your tasks",
    photoNote: "Your photo is sent to Sarvam's document reader, which may keep it for up to 45 days. Nipta's website doesn't keep a copy.",
    disclaimer: "Nipta explains letters. It is not legal or financial advice. The bank's own letter and branch have the final word.",

    reading: "Reading your letter…",
    wait: "This can take up to a minute. Please keep this page open.",

    clearer: "Can you take a clearer photo?",
    problem: {
      small: "This picture is too small to read safely.",
      dark: "This photo is too dark to read safely.",
      blurry: "This photo looks blurry, so we might misread a date.",
    },
    layFlat: "Lay the letter flat in good light, and keep the whole page in view.",
    useAnyway: "Use this photo anyway",

    failed: "That didn't work",
    tryAgain: "Try again",
    anotherPhoto: "Choose another photo",
    noInternet: "We couldn't reach Nipta. Check your internet and try again. Your photo is still here.",
    badFile: "We couldn't open that file. Please choose a photo (JPG or PNG).",
    noSample: "We couldn't load the sample letter. Check your internet and try again.",

    scam: "Stop. Likely a scam",
    itSays: "It says: “{quote}”",
    dont: "Don't click any link, don't share an OTP, PIN or card number, and don't install anything.",
    report: "Report it at cybercrime.gov.in or call 1930.",
    checkAnother: "Check another letter",
    notSure: "Not sure about this one",
    fromThem: "I called my bank's official number, and it's from them",
    notKyc: "This doesn't look like a bank KYC letter",
    onlyKyc: "Nipta only helps with bank KYC letters.",

    isRight: "Is this right?",
    yourLetter: "Your letter",
    showAll: "Show the whole letter",
    showLess: "Show less",
    notAll: "We couldn't read everything.",
    noDeadline: "We couldn't find a deadline we're sure of in this photo.",
    fillIn: "Take a photo of the whole letter, or fill in what's missing from the letter yourself.",
    from: "From",
    bankAndBranch: "Bank and branch",
    deadline: "Deadline",
    deadlineField: "Deadline (leave empty if you can't see one)",
    asks: "What the letter asks",
    chooseOne: "Choose one",
    holdersField: "Account holders, one name on each line",
    holders: "Account holders (joint account)",
    holder: "Account holder",
    dayAgo: "1 day ago",
    daysAgo: "{n} days ago",
    changedDate: "You changed this date.",
    letterSays: "The letter says: “{words}”",
    ifNothing: "If nothing is done, the letter says",
    maybeJoint: {
      editing: "This could be a joint account. If yours has another holder, add their name above.",
      reading: "This could be a joint account. If yours has another holder, tap “{button}” and add their name.",
    },
    useDetails: "Use these details",
    correct: "Correct",
    fix: "Fix something",
    retake: "Use another photo",
  },
  hi: {
    intro: "बैंक से KYC का पत्र आया है? पूरे पत्र की फ़ोटो खींचें, और देखें कि बैंक क्या चाहता है और कब तक।",
    takePhoto: "फ़ोटो खींचें",
    choosePhoto: "फ़ोटो चुनें",
    sample: "नमूना पत्र आज़माएँ",
    goBack: "अपने पत्र पर वापस जाएँ",
    tasks: "आपके काम",
    photoNote: "आपकी फ़ोटो पढ़ने के लिए Sarvam को भेजी जाती है, जो इसे 45 दिन तक रख सकता है। Nipta की वेबसाइट इसकी कॉपी नहीं रखती।",
    disclaimer: "Nipta पत्र समझाता है। यह क़ानूनी या पैसों से जुड़ी सलाह नहीं है। आख़िरी फ़ैसला आपके बैंक के पत्र और शाखा का है।",

    reading: "आपका पत्र पढ़ रहे हैं…",
    wait: "इसमें एक मिनट तक लग सकता है। कृपया यह पेज खुला रखें।",

    clearer: "क्या आप और साफ़ फ़ोटो खींच सकते हैं?",
    problem: {
      small: "यह फ़ोटो इतनी छोटी है कि इसे ठीक से पढ़ा नहीं जा सकता।",
      dark: "इस फ़ोटो में इतना अँधेरा है कि इसे ठीक से पढ़ा नहीं जा सकता।",
      blurry: "यह फ़ोटो धुँधली लग रही है, इसलिए हम कोई तारीख़ ग़लत पढ़ सकते हैं।",
    },
    layFlat: "पत्र को अच्छी रोशनी में सीधा फैलाकर रखें, और पूरा पन्ना फ़ोटो में आने दें।",
    useAnyway: "फिर भी यही फ़ोटो इस्तेमाल करें",

    failed: "यह नहीं हो पाया",
    tryAgain: "फिर कोशिश करें",
    anotherPhoto: "दूसरी फ़ोटो चुनें",
    noInternet: "Nipta से संपर्क नहीं हो पाया। अपना इंटरनेट जाँचें और फिर कोशिश करें। आपकी फ़ोटो यहीं है।",
    badFile: "हम यह फ़ाइल खोल नहीं पाए। कृपया कोई फ़ोटो चुनें (JPG या PNG)।",
    noSample: "नमूना पत्र खुल नहीं पाया। अपना इंटरनेट जाँचें और फिर कोशिश करें।",

    scam: "रुकिए। यह धोखाधड़ी लग रही है",
    itSays: "इसमें लिखा है: “{quote}”",
    dont: "किसी भी लिंक पर क्लिक न करें। किसी को OTP, PIN या कार्ड नंबर न दें। कुछ भी इंस्टॉल न करें।",
    report: "इसकी शिकायत cybercrime.gov.in पर करें या 1930 पर कॉल करें।",
    checkAnother: "दूसरा पत्र जाँचें",
    notSure: "इसके बारे में पक्का नहीं कह सकते",
    fromThem: "मैंने बैंक के आधिकारिक नंबर पर कॉल करके पूछ लिया, यह बैंक का ही है",
    notKyc: "यह बैंक का KYC पत्र नहीं लगता",
    onlyKyc: "Nipta सिर्फ़ बैंक के KYC पत्रों में मदद करता है।",

    isRight: "क्या यह सही है?",
    yourLetter: "आपका पत्र",
    showAll: "पूरा पत्र दिखाएँ",
    showLess: "कम दिखाएँ",
    notAll: "हम सब कुछ पढ़ नहीं पाए।",
    noDeadline: "हमें इस फ़ोटो में पक्की आख़िरी तारीख़ नहीं मिली।",
    fillIn: "पूरे पत्र की फ़ोटो खींचें, या जो जानकारी छूट गई है, उसे पत्र में देखकर ख़ुद भरें।",
    from: "किसने भेजा",
    bankAndBranch: "बैंक और शाखा",
    deadline: "आख़िरी तारीख़",
    deadlineField: "आख़िरी तारीख़ (न दिखे, तो खाली छोड़ दें)",
    asks: "बैंक क्या चाहता है",
    chooseOne: "एक चुनें",
    holdersField: "खाताधारक, हर लाइन में एक नाम",
    holders: "खाताधारक (संयुक्त खाता)",
    holder: "खाताधारक",
    dayAgo: "1 दिन पहले निकल चुकी है",
    daysAgo: "{n} दिन पहले निकल चुकी है",
    changedDate: "यह तारीख़ आपने बदली है।",
    letterSays: "पत्र में लिखा है: “{words}”",
    ifNothing: "पत्र के अनुसार, कुछ न करने पर",
    maybeJoint: {
      editing: "यह संयुक्त खाता हो सकता है। अगर इस खाते में कोई और खाताधारक भी है, तो उनका नाम ऊपर जोड़ें।",
      reading: "यह संयुक्त खाता हो सकता है। अगर इस खाते में कोई और खाताधारक भी है, तो “{button}” दबाएँ और उनका नाम जोड़ें।",
    },
    useDetails: "यह जानकारी इस्तेमाल करें",
    correct: "हाँ, सही है",
    fix: "कुछ ठीक करना है",
    retake: "दूसरी फ़ोटो इस्तेमाल करें",
  },
};

export const screensIn = (language: AppLanguage) => textIn(SCREENS, language);

const { en, hi } = SCREENS;
/**
 * Hindi for lines that arrive in English: the reasons for a scam warning, whose rules are frozen, and the answers of the server about a photo.
 * One that isn't here would show in English. A test makes sure that none is missing and that the numbers are the same.
 */
const ARRIVES: Record<string, string> = {
  "It asks you to use a link. Banks don't ask you to update KYC through a link in a message.": "इसमें लिंक इस्तेमाल करने को कहा गया है। बैंक संदेश में लिंक भेजकर KYC अपडेट करने को नहीं कहते।",
  "It asks for an OTP, PIN, password or card details. A real bank never does.": "इसमें OTP, PIN, पासवर्ड या कार्ड की जानकारी माँगी गई है। असली बैंक यह कभी नहीं माँगता।",
  "It asks for your net banking or ATM login details. A real bank never does.": "इसमें आपकी नेट बैंकिंग या ATM की लॉगिन जानकारी माँगी गई है। असली बैंक यह कभी नहीं माँगता।",
  "It asks you to install an app.": "इसमें ऐप इंस्टॉल करने को कहा गया है।",
  "It uses a personal email address, not a bank's.": "इसमें किसी का निजी ईमेल है, बैंक का नहीं।",
  "It asks for a payment by UPI. Updating KYC doesn't need one.": "इसमें UPI से पैसे देने को कहा गया है। KYC अपडेट करने के लिए पैसे देने की ज़रूरत नहीं होती।",
  "It rushes you with a deadline of hours or today.": "इसमें जल्दी करने का दबाव डाला गया है: कुछ ही घंटों में या आज ही।",
  "It comes from an ordinary mobile number.": "यह एक आम मोबाइल नंबर से आया है।",
  "It pushes you to contact an ordinary mobile number.": "इसमें एक आम मोबाइल नंबर पर संपर्क करने का दबाव डाला गया है।",

  "Nipta can only read the sample letter for now. Reading your own photos is coming soon. Please try the sample letter.": "अभी Nipta सिर्फ़ नमूना पत्र पढ़ सकता है। आपकी अपनी फ़ोटो पढ़ने की सुविधा जल्द आ रही है। कृपया नमूना पत्र आज़माएँ।",
  "Nipta has reached its reading limit for now. Please try the sample letter.": "Nipta की पत्र पढ़ने की सीमा अभी पूरी हो गई है। कृपया नमूना पत्र आज़माएँ।",
  "Nipta has read as many letters as it can today. Please try the sample letter now, and come back tomorrow with your own.": "Nipta आज जितने पत्र पढ़ सकता था, पढ़ चुका है। अभी नमूना पत्र आज़माएँ, और कल अपने पत्र के साथ फिर आएँ।",
  "This phone has used its 5 letter readings for today. Please try the sample letter now, and come back tomorrow with your own.": "इस फ़ोन से आज के 5 पत्र पढ़े जा चुके हैं। अभी नमूना पत्र आज़माएँ, और कल अपने पत्र के साथ फिर आएँ।",
  "The phones on this internet connection have used their 20 letter readings for today. Please try the sample letter now, and come back tomorrow with your own.": "इस इंटरनेट कनेक्शन वाले फ़ोनों से आज के 20 पत्र पढ़े जा चुके हैं। अभी नमूना पत्र आज़माएँ, और कल अपने पत्र के साथ फिर आएँ।",
  "Letter reading isn't set up yet. Please try the sample letter.": "पत्र पढ़ने की सुविधा अभी चालू नहीं है। कृपया नमूना पत्र आज़माएँ।",
  "Reading is taking longer than usual. Your photo is still here. Please try again.": "पत्र पढ़ने में सामान्य से ज़्यादा समय लग रहा है। आपकी फ़ोटो यहीं है। कृपया फिर कोशिश करें।",
  "We couldn't read the letter just now. Your photo is still here. Please try again.": "अभी हम पत्र पढ़ नहीं पाए। आपकी फ़ोटो यहीं है। कृपया फिर कोशिश करें।",
  "We couldn't read this photo. Please take a new one in good light, with the whole letter in view.": "हम यह फ़ोटो पढ़ नहीं पाए। कृपया अच्छी रोशनी में नई फ़ोटो खींचें, जिसमें पूरा पत्र दिखे।",
  "Please choose a photo of your letter.": "कृपया अपने पत्र की फ़ोटो चुनें।",
  "That photo is too large. Please take a new one.": "यह फ़ोटो बहुत बड़ी है। कृपया नई फ़ोटो खींचें।",
  "Please use a photo (JPG or PNG).": "कृपया फ़ोटो चुनें (JPG या PNG)।",

  [en.noInternet]: hi.noInternet,
  [en.badFile]: hi.badFile,
  [en.noSample]: hi.noSample,
};

/** A message that is kept in English until it is shown, so it follows when the language is changed. */
export const messageIn = (line: string, language: AppLanguage): string => (language === "hi" ? (ARRIVES[line] ?? line) : translate(line, language));

/** A reason from the scam check. It arrives in English, sometimes with a quote from the message, which stays as it is. */
export function reasonIn(reason: string, language: AppLanguage): string {
  const quote = /^It says: “([\s\S]*)”$/.exec(reason)?.[1];
  return quote === undefined ? messageIn(reason, language) : fill(screensIn(language).itSays, { quote });
}

/** What a letter asks for. The Hindi is the approved one from the explanation, and says which letter is a reminder. */
export function askIn(docType: KycType, language: AppLanguage): string {
  if (language !== "hi") return translate(KYC_TYPES[docType], language);
  return docType === "rekyc_reminder" ? `${REQUEST.hi[docType]} (यह याद दिलाने के लिए है)` : REQUEST.hi[docType];
}
