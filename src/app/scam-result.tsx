import type { ScamResult } from "@/lib/read-letter";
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

export function ScamResultNote({ result }: { result: ScamResult }) {
  const warn = result !== "no-signs";
  return (
    <div className={warn ? "space-y-1 rounded-xl border border-warn bg-amber-50 p-4 text-warn" : `${card} space-y-1`}>
      <p className="font-semibold">{SCAM_RESULT[result].en}</p>
      <p lang="hi">{SCAM_RESULT[result].hi}</p>
      <p className="text-sm">The official number is on your card, passbook or the bank&apos;s own website.</p>
    </div>
  );
}
