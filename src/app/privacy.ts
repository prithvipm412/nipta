import type { Language } from "@/lib/facts";

/** What Nipta stores about a visitor. Shown wherever a use is counted, so it must match src/lib/daily-limits.ts. */
export const COUNT_NOTE: Record<Language, string> = {
  en: "Everyone gets a daily share, so Nipta counts uses with a scrambled code made from your internet (IP) address. The code is deleted after 24 hours. Nipta stores nothing else about you.",
  hi: "हर व्यक्ति के लिए रोज़ की एक सीमा है। इसलिए Nipta आपके इंटरनेट (IP) पते से एक गुप्त कोड बनाकर गिनता है कि ऐप कितनी बार इस्तेमाल हुआ। यह कोड 24 घंटे बाद मिटा दिया जाता है। Nipta आपके बारे में और कुछ सेव नहीं करता।",
};
