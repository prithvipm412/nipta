import type { AppLanguage } from "@/lib/languages";
import type { ScamResult } from "@/lib/read-letter";
import { lineIn } from "@/lib/translate";
import { card } from "./styles";

/** Shown with every result. The app never says a message is safe. */
export const SCAM_RESULT: Record<ScamResult, { en: string; hi: string }> = {
  likely: {
    en: "Likely a scam. Contact your bank only through its official number or branch, never through this message.",
    hi: "यह धोखाधड़ी लग रही है। बैंक से सिर्फ़ उसके आधिकारिक नंबर या शाखा से संपर्क करें, इस संदेश के ज़रिए कभी नहीं।",
  },
  "not-sure": {
    en: "Not sure. Check with your bank's official number before doing anything.",
    hi: "पक्का नहीं कह सकते। कुछ भी करने से पहले बैंक के आधिकारिक नंबर पर पूछ लें।",
  },
  "no-signs": {
    en: "No warning signs found. Still, only contact your bank through its official number or branch.",
    hi: "धोखाधड़ी का कोई संकेत नहीं मिला। फिर भी, बैंक से सिर्फ़ उसके आधिकारिक नंबर या शाखा से ही संपर्क करें।",
  },
};

export const OFFICIAL_NUMBER = {
  en: "The official number is on your card, passbook or the bank's own website.",
  hi: "आधिकारिक नंबर आपके कार्ड, पासबुक या बैंक की अपनी वेबसाइट पर मिलेगा।",
};

/** Always in English too, under the person's own language (owner's rule, 25 Dec). In English it has the Hindi, for someone who hasn't chosen a language. */
export function ScamResultNote({ result, language }: { result: ScamResult; language: AppLanguage }) {
  const warn = result !== "no-signs";
  const { en, hi } = SCAM_RESULT[result];
  const own = lineIn(SCAM_RESULT[result], language);
  const number = lineIn(OFFICIAL_NUMBER, language);
  return (
    <div className={warn ? "space-y-1 rounded-xl border border-warn bg-amber-50 p-4 text-warn" : `${card} space-y-1`}>
      <p className="font-semibold">{own}</p>
      {language === "en" ? <p lang="hi">{hi}</p> : number !== OFFICIAL_NUMBER.en && <p className="text-sm">{number}</p>}
      {own !== en && (
        <p lang="en" className="pt-2">
          {en}
        </p>
      )}
      <p lang="en" className="text-sm">
        {OFFICIAL_NUMBER.en}
      </p>
    </div>
  );
}
